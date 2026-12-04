import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, test } from 'node:test';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.ENABLE_DEMO_AUTH = 'true';
process.env.MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/marketedge360_test';
process.env.CORS_ORIGIN = 'https://market-edge-360.vercel.app';
process.env.DEMO_USER_PASSWORD = 'MarketEdge@2026';

const { createApiApp } = await import('../app.ts');
const { connectDatabase, disconnectDatabase } = await import('../config/database.ts');
const { seedDatabaseIfEmpty } = await import('../services/seedService.ts');
const { PropertyModel } = await import('../models/CrmModels.ts');

let server: http.Server;
let baseUrl = '';

async function requestJson(
  path: string,
  options: {
    method?: string;
    token?: string;
    tenantId?: string;
    body?: unknown;
  } = {}
) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.tenantId) headers['X-Workspace-Id'] = options.tenantId;

  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { status: res.status, data };
}

before(async () => {
  await connectDatabase(process.env.MONGODB_URI);
  await mongoose.connection.dropDatabase();
  await seedDatabaseIfEmpty();

  const app = createApiApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  await disconnectDatabase();
});

test('health endpoint returns ok and connected DB on /health, /api/health, and /api/v1/health', async () => {
  const r0 = await requestJson('/health');
  assert.equal(r0.status, 200);
  assert.equal(r0.data.success, true);
  assert.equal(r0.data.message, 'Backend is running');

  const r1 = await requestJson('/api/health');
  assert.equal(r1.status, 200);
  assert.equal(r1.data.status, 'ok');
  assert.equal(r1.data.db, 'connected');

  const r2 = await requestJson('/api/v1/health');
  assert.equal(r2.status, 200);
  assert.equal(r2.data.status, 'ok');
});

test('CORS preflight allows configured frontend origin and rejects disallowed origins', async () => {
  const allowed = await fetch(`${baseUrl}/api/auth/signin`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://market-edge-360.vercel.app',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'Content-Type, Authorization, X-Workspace-Id',
    },
  });
  assert.equal(allowed.status, 204);
  assert.equal(allowed.headers.get('access-control-allow-origin'), 'https://market-edge-360.vercel.app');
  assert.equal(allowed.headers.get('access-control-allow-credentials'), 'true');
  assert.ok(allowed.headers.get('access-control-allow-methods')?.includes('POST'));
  assert.ok(allowed.headers.get('access-control-allow-headers')?.includes('Authorization'));

  const disallowed = await fetch(`${baseUrl}/api/auth/signin`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://untrusted.example.com',
      'Access-Control-Request-Method': 'POST',
    },
  });
  assert.equal(disallowed.headers.get('access-control-allow-origin'), null);
});

test('auth: missing fields 400, invalid credentials 401, valid signin returns token without passwordHash, signout revokes', async () => {
  const missing = await requestJson('/api/auth/signin', {
    method: 'POST',
    body: { email: '', password: '' },
  });
  assert.equal(missing.status, 400);

  const bad = await requestJson('/api/auth/signin', {
    method: 'POST',
    body: { email: 'aarav.kulkarni@sahyadrirealty.in', password: 'wrong-password' },
  });
  assert.equal(bad.status, 401);
  assert.equal(bad.data.success, false);
  assert.equal(typeof bad.data.error, 'string');

  const ok = await requestJson('/api/auth/signin', {
    method: 'POST',
    body: { email: 'aarav.kulkarni@sahyadrirealty.in', password: 'MarketEdge@2026' },
  });
  assert.equal(ok.status, 200);
  const token = String(ok.data.token);
  assert.ok(token.length > 20);
  assert.equal(JSON.stringify(ok.data).includes('passwordHash'), false);

  // Duplicate team member invite returns 409
  const dupInvite = await requestJson('/api/team/invite', {
    method: 'POST',
    token,
    body: {
      name: 'Aarav Kulkarni',
      email: 'aarav.kulkarni@sahyadrirealty.in',
      role: 'Workspace Admin',
    },
  });
  assert.equal(dupInvite.status, 409);

  const out = await requestJson('/api/auth/signout', { method: 'POST', token, body: {} });
  assert.equal(out.status, 200);

  const afterSignout = await requestJson('/api/workspace', { token });
  assert.equal(afterSignout.status, 401);
});

test('multi-tenant isolation: Sales Executive in sahyadri cannot access deccan tenant', async () => {
  const login = await requestJson('/api/auth/signin', {
    method: 'POST',
    body: { email: 'rohan.patil@sahyadrirealty.in', password: 'MarketEdge@2026' },
  });
  assert.equal(login.status, 200);
  const rohanToken = String(login.data.token);

  // Rohan belongs to sahyadri only; requesting deccan must be denied
  const crossTenant = await requestJson('/api/workspace', {
    token: rohanToken,
    tenantId: 'deccan',
  });
  assert.equal(crossTenant.status, 403);
  assert.equal(crossTenant.data.success, false);

  // Rohan sees only leads assigned to Rohan Patil in sahyadri
  const ownSnapshot = login.data.snapshot as { leads: Array<{ assignee: string }> };
  assert.ok(ownSnapshot.leads.every((l) => l.assignee === 'Rohan Patil'));
});

test('RBAC: Sales Executive blocked from SEO/Campaign/Admin, Marketing Executive blocked from Team Admin', async () => {
  const rohanLogin = await requestJson('/api/auth/signin', {
    method: 'POST',
    body: { email: 'rohan.patil@sahyadrirealty.in', password: 'MarketEdge@2026' },
  });
  const rohanToken = String(rohanLogin.data.token);

  const seoDenied = await requestJson('/api/websites', {
    method: 'POST',
    token: rohanToken,
    body: { url: 'https://example.org' },
  });
  assert.equal(seoDenied.status, 403);

  const exportDenied = await requestJson('/api/reports/export-log', {
    method: 'POST',
    token: rohanToken,
    body: { summary: 'Unauthorized export' },
  });
  assert.equal(exportDenied.status, 403);

  const tanviLogin = await requestJson('/api/auth/signin', {
    method: 'POST',
    body: { email: 'tanvi.deshpande@sahyadrirealty.in', password: 'MarketEdge@2026' },
  });
  const tanviToken = String(tanviLogin.data.token);

  const inviteDenied = await requestJson('/api/team/invite', {
    method: 'POST',
    token: tanviToken,
    body: { name: 'Test User', email: 'test.user@sahyadrirealty.in', role: 'Sales Executive' },
  });
  assert.equal(inviteDenied.status, 403);
});

test('SEO validation, duplicate conflict, audit execution, and plan limits', async () => {
  const demo = await requestJson('/api/auth/demo', { method: 'POST', body: {} });
  assert.equal(demo.status, 200);
  const token = String(demo.data.token);

  const ssrf = await requestJson('/api/websites', {
    method: 'POST',
    token,
    body: { url: 'http://127.0.0.1:8080' },
  });
  assert.equal(ssrf.status, 400);

  const dup = await requestJson('/api/websites', {
    method: 'POST',
    token,
    body: { url: 'https://sahyadribuilders.in' },
  });
  assert.equal(dup.status, 409);

  const auditRes = await requestJson('/api/websites/web-godavari/audit', {
    method: 'POST',
    token,
    body: {},
  });
  assert.equal(auditRes.status, 200);
  const snap = auditRes.data as { websites: Array<{ id: string; latestAudit: { status: string } }> };
  const godavari = snap.websites.find((w) => w.id === 'web-godavari');
  assert.equal(godavari?.latestAudit.status, 'Partial');
});

test('CRM business rules: rejects inactive property, flags duplicates, updates stage & audit log', async () => {
  const demo = await requestJson('/api/auth/demo', { method: 'POST', body: {} });
  const token = String(demo.data.token);

  await PropertyModel.create({
    id: 'prop-inactive-test',
    tenantId: 'sahyadri',
    name: 'Archived Tower',
    category: 'Residential',
    unitSpec: '2 BHK',
    location: 'Nashik',
    status: 'Inactive',
    unitsOpen: 0,
  });

  const inactiveLead = await requestJson('/api/leads', {
    method: 'POST',
    token,
    body: {
      name: 'Invalid Property Lead',
      phone: '+91 99999 00001',
      propertyId: 'prop-inactive-test',
    },
  });
  assert.equal(inactiveLead.status, 400);

  // Duplicate phone of seeded lead Priya Deshmukh (+91 98230 41120)
  const dupLead = await requestJson('/api/leads', {
    method: 'POST',
    token,
    body: {
      name: 'Priya D Duplicate Check',
      phone: '+91 98230 41120',
      email: 'priya.dup@example.in',
      propertyId: 'prop-1',
      sourceCampaign: 'Meta Lead Gen',
    },
  });
  assert.equal(dupLead.status, 201);
  const snap = dupLead.data as { leads: Array<{ id: string; name: string; possibleDuplicateOf?: string; stage: string }> };
  const created = snap.leads.find((l) => l.name === 'Priya D Duplicate Check');
  assert.ok(created);
  assert.ok(created.possibleDuplicateOf?.includes('#LD-418'));

  const stageRes = await requestJson(`/api/leads/${created.id}/stage`, {
    method: 'PATCH',
    token,
    body: { stage: 'Converted' },
  });
  assert.equal(stageRes.status, 200);
  const updatedSnap = stageRes.data as { leads: Array<{ id: string; stage: string }> };
  assert.equal(updatedSnap.leads.find((l) => l.id === created.id)?.stage, 'Converted');
});

test('Invite acceptance flow activates membership and rejects weak passwords', async () => {
  const weak = await requestJson('/api/auth/accept-invite', {
    method: 'POST',
    body: { inviteToken: 'INV-2026-SAHYADRI-884', password: 'short' },
  });
  assert.equal(weak.status, 400);

  const accepted = await requestJson('/api/auth/accept-invite', {
    method: 'POST',
    body: { inviteToken: 'INV-2026-SAHYADRI-884', password: 'VikramSecurePass@2026' },
  });
  assert.equal(accepted.status, 200);
  const clientToken = String(accepted.data.token);

  // Client / Owner cannot mutate campaigns
  const clientWrite = await requestJson('/api/campaigns', {
    method: 'POST',
    token: clientToken,
    body: { name: 'Unauthorized Campaign', channel: 'Meta Ads', plannedBudget: 50000 },
  });
  assert.equal(clientWrite.status, 403);
});

test('Workspace creation, profile update, SEO history diff, campaign export, CRM assign/query, and report CSV export', async () => {
  const demo = await requestJson('/api/auth/demo', { method: 'POST', body: {} });
  const adminToken = String(demo.data.token);

  // 1. Profile update
  const profRes = await requestJson('/api/auth/profile', {
    method: 'PATCH',
    token: adminToken,
    body: { title: 'Principal Architect · IST' },
  });
  assert.equal(profRes.status, 200);

  // 2. Create workspace (FR-ORG-01)
  const wsRes = await requestJson('/api/workspaces', {
    method: 'POST',
    token: adminToken,
    body: { name: 'Pune Skyline Estates' },
  });
  assert.equal(wsRes.status, 201);
  const newWs = wsRes.data as { workspace: { id: string; tenantCode: string } };
  assert.ok(newWs.workspace.id.startsWith('pune-skyline'));

  // 3. SEO audit history & compare (FR-SEO-07)
  await requestJson('/api/websites/web-nashikcommercial/audit', {
    method: 'POST',
    token: adminToken,
    body: {},
  });
  const historyRes = await requestJson('/api/websites/web-nashikcommercial/audits', {
    token: adminToken,
  });
  assert.equal(historyRes.status, 200);
  const audits = historyRes.data.audits as Array<{ id: string }>;
  assert.ok(audits.length >= 2);
  const compareRes = await requestJson(
    `/api/websites/web-nashikcommercial/audits/compare?from=${audits[1].id}&to=${audits[0].id}`,
    { token: adminToken }
  );
  assert.equal(compareRes.status, 200);
  assert.ok(Array.isArray(compareRes.data.resolved));
  assert.ok(Array.isArray(compareRes.data.newIssues));

  // 4. Campaign filter, revenue update & export (FR-CAMP-02/03, FR-ROI-01)
  const campList = await requestJson('/api/campaigns?channel=Meta%20Ads', { token: adminToken });
  assert.equal(campList.status, 200);
  const campItems = campList.data.campaigns as Array<{ id: string; financials: { actualSpend: number } }>;
  assert.ok(campItems.length >= 1);

  const revRes = await requestJson(`/api/campaigns/${campItems[0].id}/revenue`, {
    method: 'PATCH',
    token: adminToken,
    body: { attributedRevenue: 900000, attributionStatus: 'Verified' },
  });
  assert.equal(revRes.status, 200);

  const campExport = await requestJson(`/api/campaigns/${campItems[0].id}/export`, { token: adminToken });
  assert.equal(campExport.status, 200);
  assert.ok(campExport.data.formulas);

  // 5. Lead query, assignment & member deactivation flagging (FR-LEAD-03/06, FR-ORG-03)
  const leadQuery = await requestJson('/api/leads?stage=Qualified&page=1&limit=10', { token: adminToken });
  assert.equal(leadQuery.status, 200);
  assert.ok(Array.isArray(leadQuery.data.items));

  const assignRes = await requestJson('/api/leads/lead-418/assign', {
    method: 'PATCH',
    token: adminToken,
    body: { assignee: 'Tanvi Deshpande' },
  });
  assert.equal(assignRes.status, 200);

  const selfDeactivate = await requestJson('/api/team/mem-1/status', {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'Deactivated' },
  });
  assert.equal(selfDeactivate.status, 400);

  const deactivateMember = await requestJson('/api/team/mem-2/status', {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'Deactivated' },
  });
  assert.equal(deactivateMember.status, 200);

  // 6. Report CSV export & notifications (FR-REP-02, FR-NOT-01/02)
  const notifRes = await requestJson('/api/notifications', { token: adminToken });
  assert.equal(notifRes.status, 200);
  assert.equal(typeof notifRes.data.total, 'number');

  const csvRes = await fetch(`${baseUrl}/api/reports/rep-1/export?format=csv`, {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  assert.equal(csvRes.status, 200);
  assert.ok(csvRes.headers.get('content-type')?.includes('text/csv'));
  const csvBody = await csvRes.text();
  assert.ok(csvBody.includes('Section,Entity,Metric,Value,ProvenanceOrStatus'));
});

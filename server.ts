import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  CampaignRecord,
  LeadStage,
  PropertyAvailability,
  UserRole,
} from './src/types.ts';
import { runRuleBasedSeoAudit, validatePublicHttpUrl } from './server/seoEngine.ts';
import { TenantBundle } from './server/seed.ts';
import { hashPassword, nowIstTimestamp, store, todayIstDate, verifyPassword } from './server/store.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const revokedTokenIds = new Set<string>();

interface TokenPayload {
  jti: string;
  userId: string;
  exp: number;
}

function signSessionToken(userId: string): string {
  const payload: TokenPayload = {
    jti: crypto.randomUUID(),
    userId,
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

function verifySessionToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, signature] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as TokenPayload;
    if (!parsed.userId || !parsed.jti || parsed.exp < Date.now() || revokedTokenIds.has(parsed.jti)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

interface AuthedRequest extends Request {
  auth?: {
    userId: string;
    jti: string;
    tenant: TenantBundle;
    role: UserRole;
  };
}

function requireAuthAndTenant(req: AuthedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in to access this workspace.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  const verified = verifySessionToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Session expired or signed out. Please sign in again.' });
    return;
  }

  const user = store.findUserById(verified.userId);
  if (!user) {
    res.status(401).json({ error: 'User account not found.' });
    return;
  }

  const requestedTenantId = typeof req.headers['x-workspace-id'] === 'string'
    ? req.headers['x-workspace-id']
    : typeof req.query.tenantId === 'string'
      ? req.query.tenantId
      : undefined;

  const resolved = store.resolveTenantForUser(user.id, requestedTenantId);
  if (!resolved) {
    res.status(403).json({ error: 'Access denied. You do not belong to the requested organization.' });
    return;
  }

  req.auth = {
    userId: user.id,
    jti: verified.jti,
    tenant: resolved.tenant,
    role: resolved.role,
  };
  next();
}

type PermissionAction =
  | 'seo_write'
  | 'competitor_write'
  | 'campaign_write'
  | 'crm_write'
  | 'export_report'
  | 'admin_manage';

const PERMISSION_MAP: Record<PermissionAction, UserRole[]> = {
  seo_write: ['Workspace Admin', 'Marketing Executive', 'Platform Admin'],
  competitor_write: ['Workspace Admin', 'Marketing Executive', 'Platform Admin'],
  campaign_write: ['Workspace Admin', 'Marketing Executive', 'Platform Admin'],
  crm_write: ['Workspace Admin', 'Sales Executive', 'Marketing Executive', 'Platform Admin'],
  export_report: ['Workspace Admin', 'Marketing Executive', 'Platform Admin'],
  admin_manage: ['Workspace Admin', 'Platform Admin'],
};

function requirePermission(action: PermissionAction) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const allowed = PERMISSION_MAP[action];
    if (!allowed.includes(req.auth.role)) {
      res.status(403).json({
        error: `Permission denied. Role "${req.auth.role}" is not authorized for this action.`,
      });
      return;
    }
    next();
  };
}

function formatRoleAccessSummary(role: UserRole): string {
  switch (role) {
    case 'Workspace Admin':
      return 'Full workspace, RBAC, exports';
    case 'Marketing Executive':
      return 'SEO, Competitors, Campaigns';
    case 'Sales Executive':
      return 'Assigned leads & properties';
    case 'Client / Owner':
      return 'Read-only dashboard & ROI';
    case 'Platform Admin':
      return 'Platform operations & audit';
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'MarketEdge 360 API' });
  });

  // --- Authentication Routes ---
  app.post('/api/auth/demo', (_req, res) => {
    const demoUser = store.findUserById('usr-aarav');
    if (!demoUser) {
      res.status(500).json({ error: 'Demo workspace unavailable.' });
      return;
    }
    const token = signSessionToken(demoUser.id);
    const resolved = store.resolveTenantForUser(demoUser.id);
    if (!resolved) {
      res.status(403).json({ error: 'No workspace membership available.' });
      return;
    }
    res.json({
      token,
      snapshot: store.buildSnapshot(demoUser, resolved.tenant, resolved.role),
    });
  });

  app.post('/api/auth/signin', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Work email and password are required.' });
      return;
    }

    const user = store.findUserByEmail(email);
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials or inactive workspace membership.' });
      return;
    }

    // If user has a stored password hash, verify it with scrypt; if first-time workspace claim without hash yet, require min 8 chars and store hash
    if (user.passwordHash) {
      if (!verifyPassword(password, user.passwordHash)) {
        res.status(401).json({ error: 'Invalid credentials or inactive workspace membership.' });
        return;
      }
    } else {
      if (password.length < 8) {
        res.status(400).json({ error: 'Initial workspace sign-in requires a password of at least 8 characters.' });
        return;
      }
      user.passwordHash = hashPassword(password);
      store.persist();
    }

    const resolved = store.resolveTenantForUser(user.id);
    if (!resolved) {
      res.status(403).json({ error: 'Your membership is inactive or pending invitation acceptance.' });
      return;
    }

    const token = signSessionToken(user.id);
    store.appendAuditLog(resolved.tenant, user.name, 'User signed in', `${user.email} (${resolved.role})`);
    res.json({
      token,
      snapshot: store.buildSnapshot(user, resolved.tenant, resolved.role),
    });
  });

  app.post('/api/auth/accept-invite', (req, res) => {
    const inviteToken = typeof req.body?.inviteToken === 'string' ? req.body.inviteToken.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!inviteToken) {
      res.status(400).json({ error: 'Invitation token is required.' });
      return;
    }
    if (password.length < 12) {
      res.status(400).json({ error: 'Password must be at least 12 characters.' });
      return;
    }

    const found = store.findInviteByToken(inviteToken);
    if (!found) {
      res.status(400).json({ error: 'Invitation token is invalid or has already been claimed. Request a fresh invite from your Workspace Admin.' });
      return;
    }

    const member = found.tenant.teamMembers[found.memberIndex];
    const user = store.findUserById(member.userId);
    if (!user) {
      res.status(404).json({ error: 'Invited user record could not be located.' });
      return;
    }

    user.passwordHash = hashPassword(password);
    member.status = 'Active';
    delete member.inviteToken;
    store.appendAuditLog(
      found.tenant,
      member.name,
      'Invitation accepted',
      `${member.name} joined as ${member.role}`
    );

    const token = signSessionToken(user.id);
    res.json({
      token,
      snapshot: store.buildSnapshot(user, found.tenant, member.role),
    });
  });

  app.post('/api/auth/signout', requireAuthAndTenant, (req: AuthedRequest, res) => {
    if (req.auth) {
      revokedTokenIds.add(req.auth.jti);
      const user = store.findUserById(req.auth.userId);
      if (user) {
        store.appendAuditLog(req.auth.tenant, user.name, 'User signed out', user.email);
      }
    }
    res.json({ ok: true });
  });

  // --- Workspace Snapshot & Settings ---
  app.get('/api/workspace', requireAuthAndTenant, (req: AuthedRequest, res) => {
    const user = store.findUserById(req.auth!.userId)!;
    res.json(store.buildSnapshot(user, req.auth!.tenant, req.auth!.role));
  });

  app.patch('/api/workspace/settings', requireAuthAndTenant, requirePermission('admin_manage'), (req: AuthedRequest, res) => {
    const user = store.findUserById(req.auth!.userId)!;
    const { tenant } = req.auth!;
    const basis = req.body?.roiCostBasis;
    const dateRangeLabel = typeof req.body?.dateRangeLabel === 'string' ? req.body.dateRangeLabel.trim() : '';

    if (basis === 'total_marketing_cost' || basis === 'ad_spend_only') {
      const prev = tenant.workspace.roiCostBasis;
      tenant.workspace.roiCostBasis = basis;
      if (prev !== basis) {
        store.appendAuditLog(
          tenant,
          user.name,
          'ROI cost basis updated',
          `${prev === 'total_marketing_cost' ? 'Total marketing cost' : 'Ad spend only'} → ${basis === 'total_marketing_cost' ? 'Total marketing cost' : 'Ad spend only'}`
        );
      }
    }
    if (dateRangeLabel) {
      tenant.workspace.dateRangeLabel = dateRangeLabel;
    }
    store.persist();
    res.json(store.buildSnapshot(user, tenant, req.auth!.role));
  });

  // --- SEO & Websites ---
  app.post('/api/websites', requireAuthAndTenant, requirePermission('seo_write'), async (req: AuthedRequest, res) => {
    const user = store.findUserById(req.auth!.userId)!;
    const { tenant } = req.auth!;
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';

    const activeCount = tenant.websites.filter((w) => w.status !== 'Archived').length;
    if (activeCount >= tenant.workspace.plan.maxWebsites) {
      res.status(403).json({
        error: `Plan entitlement reached (${activeCount}/${tenant.workspace.plan.maxWebsites} websites on ${tenant.workspace.plan.name}).`,
      });
      return;
    }

    const validated = validatePublicHttpUrl(rawUrl);
    if (!validated.valid) {
      res.status(400).json({ error: validated.error });
      return;
    }

    if (tenant.websites.some((w) => w.domain.toLowerCase() === validated.domain.toLowerCase() && w.status !== 'Archived')) {
      res.status(409).json({ error: `Website ${validated.domain} is already registered in this workspace.` });
      return;
    }

    const auditNum = store.nextAuditNumber();
    const newSite = {
      id: `web-${Date.now()}`,
      tenantId: tenant.workspace.id,
      domain: validated.domain,
      url: validated.url.toString(),
      status: 'Active' as const,
      latestAudit: {
        id: `aud-${Date.now()}`,
        auditNumber: auditNum,
        date: todayIstDate(),
        status: 'Queued' as const,
        score: null,
        scoreDeltaText: 'Awaiting rule-based crawl execution',
        pagesCrawled: 0,
        pagesTotal: 1,
        crawlSummary: 'Rule check pending',
        historyDeltaSummary: 'Newly registered domain',
        historyDeltaHighlight: 'Queued',
        issues: [],
        keywords: [],
      },
    };

    tenant.websites.push(newSite);
    store.appendAuditLog(tenant, user.name, 'Website added', `${newSite.domain} (${auditNum})`);
    res.status(201).json(store.buildSnapshot(user, tenant, req.auth!.role));
  });

  app.post('/api/websites/:websiteId/audit', requireAuthAndTenant, requirePermission('seo_write'), async (req: AuthedRequest, res) => {
    const user = store.findUserById(req.auth!.userId)!;
    const { tenant } = req.auth!;
    const site = tenant.websites.find((w) => w.id === req.params.websiteId && w.tenantId === tenant.workspace.id);
    if (!site) {
      res.status(404).json({ error: 'Website not found in this workspace.' });
      return;
    }

    const nextNum = store.nextAuditNumber();
    const result = await runRuleBasedSeoAudit(site.domain, site.url, site.latestAudit, nextNum);
    site.latestAudit = result;
    store.appendAuditLog(
      tenant,
      user.name,
      `SEO audit ${result.status.toLowerCase()}`,
      `${site.domain} (${result.auditNumber}, ${result.score != null ? `score ${result.score}` : result.status})`
    );
    res.json(store.buildSnapshot(user, tenant, req.auth!.role));
  });

  app.patch('/api/websites/:websiteId/issues/:issueId', requireAuthAndTenant, requirePermission('seo_write'), (req: AuthedRequest, res) => {
    const user = store.findUserById(req.auth!.userId)!;
    const { tenant } = req.auth!;
    const site = tenant.websites.find((w) => w.id === req.params.websiteId && w.tenantId === tenant.workspace.id);
    if (!site) {
      res.status(404).json({ error: 'Website not found.' });
      return;
    }
    const issue = site.latestAudit.issues.find((i) => i.id === req.params.issueId);
    if (!issue) {
      res.status(404).json({ error: 'SEO issue not found.' });
      return;
    }

    const nextStatus = req.body?.status;
    if (!['Open', 'In progress', 'Resolved', 'Ignored'].includes(nextStatus)) {
      res.status(400).json({ error: 'Invalid issue status.' });
      return;
    }

    const prevStatus = issue.status;
    issue.status = nextStatus;
    store.appendAuditLog(
      tenant,
      user.name,
      'SEO issue updated',
      `${site.domain} ${issue.pageUrl}: ${prevStatus} → ${nextStatus}`
    );
    res.json(store.buildSnapshot(user, tenant, req.auth!.role));
  });

  app.post('/api/websites/:websiteId/keywords', requireAuthAndTenant, requirePermission('seo_write'), (req: AuthedRequest, res) => {
    const user = store.findUserById(req.auth!.userId)!;
    const { tenant } = req.auth!;
    const site = tenant.websites.find((w) => w.id === req.params.websiteId && w.tenantId === tenant.workspace.id);
    if (!site) {
      res.status(404).json({ error: 'Website not found.' });
      return;
    }
    const phrase = typeof req.body?.phrase === 'string' ? req.body.phrase.trim() : '';
    const targetUrl = typeof req.body?.targetUrl === 'string' ? req.body.targetUrl.trim() : '/';
    if (!phrase) {
      res.status(400).json({ error: 'Keyword phrase is required.' });
      return;
    }

    site.latestAudit.keywords.push({
      id: `kw-${Date.now()}`,
      phrase,
      targetUrl: targetUrl.startsWith('/') ? targetUrl : `/${targetUrl}`,
      onPageStatus: 'User-entered target · Pending next crawl',
    });
    store.appendAuditLog(tenant, user.name, 'Keyword added', `${site.domain}: "${phrase}"`);
    res.status(201).json(store.buildSnapshot(user, tenant, req.auth!.role));
  });

  // --- Competitor Intelligence ---
  app.post('/api/competitors', requireAuthAndTenant, requirePermission('competitor_write'), (req: AuthedRequest, res) => {
    const user = store.findUserById(req.auth!.userId)!;
    const { tenant } = req.auth!;
    const rawUrl = typeof req.body?.domain === 'string' ? req.body.domain.trim() : '';
    const activeAdsText = typeof req.body?.activeAdsLabel === 'string' && req.body.activeAdsLabel.trim()
      ? req.body.activeAdsLabel.trim()
      : 'Not entered';
    const crawlBlocked = Boolean(req.body?.crawlBlocked);
    const manualScore = typeof req.body?.onPageScore === 'number' && !Number.isNaN(req.body.onPageScore)
      ? Math.max(0, Math.min(100, Math.round(req.body.onPageScore)))
      : null;

    const validated = validatePublicHttpUrl(rawUrl);
    if (!validated.valid) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const comparisonSet = tenant.competitors[0]?.comparisonSet ?? `${tenant.workspace.name} Set`;
    tenant.competitors.push({
      id: `comp-${Date.now()}`,
      tenantId: tenant.workspace.id,
      comparisonSet,
      domain: validated.domain,
      onPageScore: crawlBlocked ? null : manualScore,
      onPageLabel: crawlBlocked
        ? 'Unavailable (crawl blocked)'
        : manualScore != null
          ? `${manualScore} / 100`
          : 'Unavailable',
      httpsSchema: crawlBlocked ? 'Unavailable' : `${validated.url.protocol === 'https:' ? 'HTTPS' : 'HTTP'} · Pending check`,
      activeAdsLabel: activeAdsText,
      source: crawlBlocked ? 'Blocked' : 'User-entered',
      observedDate: todayIstDate(),
    });

    store.appendAuditLog(tenant, user.name, 'Competitor added', `${validated.domain} (${crawlBlocked ? 'Blocked' : 'User-entered'})`);
    res.status(201).json(store.buildSnapshot(user, tenant, req.auth!.role));
  });

  app.post('/api/competitors/observations', requireAuthAndTenant, requirePermission('competitor_write'), (req: AuthedRequest, res) => {
    const user = store.findUserById(req.auth!.userId)!;
    const { tenant } = req.auth!;
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
    if (!title || !note) {
      res.status(400).json({ error: 'Observation title and details are required.' });
      return;
    }

    tenant.observations.unshift({
      id: `obs-${Date.now()}`,
      tenantId: tenant.workspace.id,
      title,
      provenance: 'User-entered',
      note,
      author: user.name,
      date: todayIstDate(),
    });
    store.appendAuditLog(tenant, user.name, 'Competitor observation logged', title);
    res.status(201).json(store.buildSnapshot(user, tenant, req.auth!.role));
  });

  // --- Campaigns & ROI ---
  app.post('/api/campaigns', requireAuthAndTenant, requirePermission('campaign_write'), (req: AuthedRequest, res) => {
    const user = store.findUserById(req.auth!.userId)!;
    const { tenant } = req.auth!;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const channel = typeof req.body?.channel === 'string' ? req.body.channel.trim() : 'Meta Ads';
    const plannedBudget = Number(req.body?.plannedBudget ?? 0);
    const attributedRevenueRaw = req.body?.attributedRevenue;
    const attributedRevenue = attributedRevenueRaw === '' || attributedRevenueRaw == null ? null : Number(attributedRevenueRaw);

    if (!name) {
      res.status(400).json({ error: 'Campaign name is required.' });
      return;
    }
    if (Number.isNaN(plannedBudget) || plannedBudget < 0) {
      res.status(400).json({ error: 'Planned budget must be zero or a positive INR amount.' });
      return;
    }
    if (attributedRevenue !== null && (Number.isNaN(attributedRevenue) || attributedRevenue < 0)) {
      res.status(400).json({ error: 'Attributed revenue must be non-negative.' });
      return;
    }

    const isAdChannel = channel === 'Meta Ads' || channel === 'Google Ads';
    const newCampaign: CampaignRecord = {
      id: `cmp-${Date.now()}`,
      code: store.nextCampaignCode(),
      tenantId: tenant.workspace.id,
      name,
      shortName: name.length > 26 ? `${name.slice(0, 24)}…` : name,
      channel,
      status: 'Active',
      startDate: todayIstDate(),
      endDate: '31 Dec 2026',
      plannedBudget,
      attributedRevenue,
      adAttributedRevenue: isAdChannel ? attributedRevenue : 0,
      attributionStatus: attributedRevenue == null ? 'Pending' : isAdChannel ? 'Verified' : 'Unverified',
      attributionNotes: attributedRevenue == null
        ? 'Pending revenue attribution'
        : isAdChannel
          ? 'CRM source-matched'
          : 'Manual entry (Unverified)',
      conversionsCount: attributedRevenue != null && attributedRevenue > 0 ? 1 : 0,
      expenses: [],
    };

    tenant.campaigns.push(newCampaign);
    store.appendAuditLog(tenant, user.name, 'Campaign created', `${newCampaign.name} (${newCampaign.code}, ₹${plannedBudget.toLocaleString('en-IN')})`);
    res.status(201).json(store.buildSnapshot(user, tenant, req.auth!.role));
  });

  app.post('/api/campaigns/:campaignId/expenses', requireAuthAndTenant, requirePermission('campaign_write'), (req: AuthedRequest, res) => {
    const user = store.findUserById(req.auth!.userId)!;
    const { tenant } = req.auth!;
    const campaign = tenant.campaigns.find((c) => c.id === req.params.campaignId && c.tenantId === tenant.workspace.id);
    if (!campaign) {
      res.status(404).json({ error: 'Campaign not found in this workspace.' });
      return;
    }

    const category = typeof req.body?.category === 'string' ? req.body.category.trim() : '';
    const amount = Number(req.body?.amount ?? 0);
    const isAdSpend = req.body?.isAdSpend !== false && (campaign.channel === 'Meta Ads' || campaign.channel === 'Google Ads');

    if (!category) {
      res.status(400).json({ error: 'Expense category is required.' });
      return;
    }
    if (Number.isNaN(amount) || amount <= 0) {
      res.status(400).json({ error: 'Expense amount must be greater than ₹0.' });
      return;
    }

    campaign.expenses.unshift({
      id: `exp-${Date.now()}`,
      date: todayIstDate(),
      category,
      recordedBy: user.name,
      amount,
      isAdSpend,
    });
    store.appendAuditLog(
      tenant,
      user.name,
      'Expense recorded',
      `${campaign.shortName}: ₹${amount.toLocaleString('en-IN')} (${category})`
    );
    res.status(201).json(store.buildSnapshot(user, tenant, req.auth!.role));
  });

  // --- Real-Estate CRM ---
  app.post('/api/properties', requireAuthAndTenant, requirePermission('crm_write'), (req: AuthedRequest, res) => {
    const user = store.findUserById(req.auth!.userId)!;
    const { tenant } = req.auth!;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const category = req.body?.category === 'Commercial' ? 'Commercial' : 'Residential';
    const unitSpec = typeof req.body?.unitSpec === 'string' ? req.body.unitSpec.trim() : '';
    const location = typeof req.body?.location === 'string' ? req.body.location.trim() : '';
    const status: PropertyAvailability = ['Available', 'Reserved', 'Sold', 'Inactive'].includes(req.body?.status)
      ? req.body.status
      : 'Available';
    const unitsOpen = Math.max(0, Number(req.body?.unitsOpen ?? 1) || 1);

    if (!name || !unitSpec || !location) {
      res.status(400).json({ error: 'Property title, unit configuration, and location are required.' });
      return;
    }

    tenant.properties.push({
      id: `prop-${Date.now()}`,
      tenantId: tenant.workspace.id,
      name,
      category,
      unitSpec,
      location,
      status,
      unitsOpen,
    });
    store.appendAuditLog(tenant, user.name, 'Property added', `${name} (${category} · ${location})`);
    res.status(201).json(store.buildSnapshot(user, tenant, req.auth!.role));
  });

  app.post('/api/leads', requireAuthAndTenant, requirePermission('crm_write'), (req: AuthedRequest, res) => {
    const user = store.findUserById(req.auth!.userId)!;
    const { tenant } = req.auth!;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const propertyId = typeof req.body?.propertyId === 'string' ? req.body.propertyId : '';
    const sourceCampaign = typeof req.body?.sourceCampaign === 'string' && req.body.sourceCampaign.trim()
      ? req.body.sourceCampaign.trim()
      : 'Unknown';
    const assignee = typeof req.body?.assignee === 'string' && req.body.assignee.trim()
      ? req.body.assignee.trim()
      : user.name;

    if (!name || !phone) {
      res.status(400).json({ error: 'Lead name and contact phone are required.' });
      return;
    }

    const property = tenant.properties.find((p) => p.id === propertyId);
    if (property && property.status === 'Inactive') {
      res.status(400).json({ error: 'Cannot associate new leads with an inactive/archived property.' });
      return;
    }

    // Duplicate check (FR-LEAD-07: flag possible duplicates, never silently merge)
    const normalizedPhone = phone.replace(/\D/g, '').slice(-10);
    const duplicate = tenant.leads.find(
      (l) =>
        (normalizedPhone && l.phone.replace(/\D/g, '').slice(-10) === normalizedPhone) ||
        (email && l.email.toLowerCase() === email.toLowerCase())
    );

    const leadNumber = store.nextLeadNumber();
    const matchedCampaign = tenant.campaigns.find(
      (c) => c.name.toLowerCase().includes(sourceCampaign.toLowerCase()) || c.shortName.toLowerCase().includes(sourceCampaign.toLowerCase())
    );

    const newLead = {
      id: `lead-${Date.now()}`,
      leadNumber,
      tenantId: tenant.workspace.id,
      name,
      phone,
      email: email || 'Not provided',
      propertyId: property?.id ?? '',
      propertyLabel: property ? `${property.name} · ${property.unitSpec}` : 'General Inquiry',
      sourceCampaign,
      campaignId: matchedCampaign?.id,
      assignee,
      stage: 'New' as LeadStage,
      followUpText: `Due ${todayIstDate().slice(0, 6)}`,
      isOverdue: false,
      possibleDuplicateOf: duplicate ? `${duplicate.name} (${duplicate.leadNumber})` : undefined,
      activities: [
        {
          id: `act-${Date.now()}`,
          title: `Lead captured from ${sourceCampaign}`,
          meta: `${nowIstTimestamp()} IST · Assigned to ${assignee}${duplicate ? ` · Flagged possible duplicate of ${duplicate.leadNumber}` : ''}`,
          badgeLabel: 'System' as const,
          badgeVariant: 'neutral' as const,
        },
      ],
    };

    tenant.leads.unshift(newLead);
    tenant.funnelBaseline.New += 1;
    store.appendAuditLog(tenant, user.name, 'Lead captured', `${name} (${leadNumber}) · ${sourceCampaign}`);
    res.status(201).json(store.buildSnapshot(user, tenant, req.auth!.role));
  });

  app.post('/api/leads/:leadId/followups', requireAuthAndTenant, requirePermission('crm_write'), (req: AuthedRequest, res) => {
    const user = store.findUserById(req.auth!.userId)!;
    const { tenant } = req.auth!;
    const lead = tenant.leads.find((l) => l.id === req.params.leadId && l.tenantId === tenant.workspace.id);
    if (!lead) {
      res.status(404).json({ error: 'Lead not found in this workspace.' });
      return;
    }

    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : '';
    const resolveOverdue = req.body?.resolveOverdue !== false;
    if (!title) {
      res.status(400).json({ error: 'Follow-up activity title is required.' });
      return;
    }

    if (resolveOverdue && lead.isOverdue) {
      lead.isOverdue = false;
      lead.followUpText = `Logged ${todayIstDate().slice(0, 6)}`;
      tenant.funnelBaseline.overdueCount = Math.max(0, tenant.funnelBaseline.overdueCount - 1);
      tenant.funnelBaseline.compliancePct = Math.min(100, tenant.funnelBaseline.compliancePct + 2);
      lead.activities = lead.activities.map((a) =>
        a.isOverdue ? { ...a, isOverdue: false, badgeLabel: 'Logged', badgeVariant: 'success' } : a
      );
    }

    lead.activities.unshift({
      id: `act-${Date.now()}`,
      title,
      meta: `${nowIstTimestamp()} IST · By ${user.name}${notes ? ` · ${notes}` : ''}`,
      badgeLabel: 'Logged',
      badgeVariant: 'success',
    });

    store.appendAuditLog(tenant, user.name, 'Follow-up logged', `${lead.name} (${lead.leadNumber}): ${title}`);
    res.status(201).json(store.buildSnapshot(user, tenant, req.auth!.role));
  });

  app.patch('/api/leads/:leadId/stage', requireAuthAndTenant, requirePermission('crm_write'), (req: AuthedRequest, res) => {
    const user = store.findUserById(req.auth!.userId)!;
    const { tenant } = req.auth!;
    const lead = tenant.leads.find((l) => l.id === req.params.leadId && l.tenantId === tenant.workspace.id);
    if (!lead) {
      res.status(404).json({ error: 'Lead not found in this workspace.' });
      return;
    }

    const nextStage = req.body?.stage as LeadStage;
    const validStages: LeadStage[] = ['New', 'Contacted', 'Qualified', 'Converted', 'Lost'];
    if (!validStages.includes(nextStage)) {
      res.status(400).json({ error: 'Invalid pipeline stage.' });
      return;
    }

    const prevStage = lead.stage;
    if (prevStage !== nextStage) {
      tenant.funnelBaseline[prevStage] = Math.max(0, tenant.funnelBaseline[prevStage] - 1);
      tenant.funnelBaseline[nextStage] += 1;
      lead.stage = nextStage;
      if (nextStage === 'Converted' || nextStage === 'Lost') {
        if (lead.isOverdue) {
          lead.isOverdue = false;
          tenant.funnelBaseline.overdueCount = Math.max(0, tenant.funnelBaseline.overdueCount - 1);
        }
        lead.followUpText = 'Closed';
      }

      lead.activities.unshift({
        id: `act-${Date.now()}`,
        title: `Stage moved: ${prevStage} → ${nextStage}`,
        meta: `${nowIstTimestamp()} IST · By ${user.name}`,
        badgeLabel: 'Logged',
        badgeVariant: 'success',
      });
      store.appendAuditLog(tenant, user.name, 'Lead stage changed', `${lead.name}: ${prevStage} → ${nextStage}`);
    }

    res.json(store.buildSnapshot(user, tenant, req.auth!.role));
  });

  // --- Reports & Exports ---
  app.post('/api/reports', requireAuthAndTenant, requirePermission('export_report'), (req: AuthedRequest, res) => {
    const user = store.findUserById(req.auth!.userId)!;
    const { tenant } = req.auth!;
    const title = typeof req.body?.title === 'string' && req.body.title.trim()
      ? req.body.title.trim()
      : `${todayIstDate()} Executive Review`;
    const scope = typeof req.body?.scope === 'string' && req.body.scope.trim()
      ? req.body.scope.trim()
      : 'All 4 modules';

    const blockedCompetitors = tenant.competitors.filter((c) => c.source === 'Blocked').map((c) => c.domain);
    const unverifiedCampaigns = tenant.campaigns.filter((c) => c.attributionStatus === 'Unverified').length;
    const partialAudits = tenant.websites.filter((w) => w.latestAudit.status === 'Partial').map((w) => w.domain);

    const caveatParts: string[] = [];
    if (blockedCompetitors.length > 0) {
      caveatParts.push(`Competitor crawl blocked for ${blockedCompetitors.join(', ')} (marked Unavailable).`);
    }
    if (partialAudits.length > 0) {
      caveatParts.push(`Partial SEO crawl coverage on ${partialAudits.join(', ')}.`);
    }
    if (unverifiedCampaigns > 0) {
      caveatParts.push(`${unverifiedCampaigns} campaign(s) contain unverified revenue attribution.`);
    }
    if (caveatParts.length === 0) {
      caveatParts.push(`All modules verified as of ${todayIstDate()}.`);
    }

    const report = {
      id: `rep-${Date.now()}`,
      tenantId: tenant.workspace.id,
      title,
      period: tenant.workspace.dateRangeLabel,
      scope,
      createdBy: user.name,
      generatedDate: todayIstDate(),
      status: 'Generated' as const,
      caveat: `Data caveat: ${caveatParts.join(' ')}`,
    };

    tenant.reports.unshift(report);
    store.appendAuditLog(tenant, user.name, 'Report generated', `${report.title} (${report.scope})`);
    res.status(201).json(store.buildSnapshot(user, tenant, req.auth!.role));
  });

  app.post('/api/reports/export-log', requireAuthAndTenant, requirePermission('export_report'), (req: AuthedRequest, res) => {
    const user = store.findUserById(req.auth!.userId)!;
    const { tenant } = req.auth!;
    const summary = typeof req.body?.summary === 'string' && req.body.summary.trim()
      ? req.body.summary.trim()
      : 'Workspace Summary Export (CSV)';

    store.appendAuditLog(tenant, user.name, 'Report exported', summary);
    res.json(store.buildSnapshot(user, tenant, req.auth!.role));
  });

  // --- Team & Roles ---
  app.post('/api/team/invite', requireAuthAndTenant, requirePermission('admin_manage'), (req: AuthedRequest, res) => {
    const user = store.findUserById(req.auth!.userId)!;
    const { tenant } = req.auth!;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const role: UserRole = ['Workspace Admin', 'Marketing Executive', 'Sales Executive', 'Client / Owner'].includes(req.body?.role)
      ? req.body.role
      : 'Marketing Executive';

    if (!name || !email || !email.includes('@')) {
      res.status(400).json({ error: 'Valid name and work email are required.' });
      return;
    }

    const activeSeats = tenant.teamMembers.filter((m) => m.status !== 'Deactivated').length;
    if (activeSeats >= tenant.workspace.plan.maxSeats) {
      res.status(403).json({
        error: `Seat entitlement reached (${activeSeats}/${tenant.workspace.plan.maxSeats} seats on ${tenant.workspace.plan.name}).`,
      });
      return;
    }

    if (tenant.teamMembers.some((m) => m.email.toLowerCase() === email)) {
      res.status(409).json({ error: `${email} is already a member or invited in this workspace.` });
      return;
    }

    let targetUser = store.findUserByEmail(email);
    if (!targetUser) {
      const parts = name.split(/\s+/).filter(Boolean);
      const initials = (parts[0]?.[0] ?? 'U') + (parts[1]?.[0] ?? '');
      targetUser = {
        id: `usr-${Date.now()}`,
        name,
        initials: initials.toUpperCase(),
        email,
        title: `${role} · IST`,
      };
      store.getUsers().push(targetUser);
    }

    const inviteToken = `INV-2026-${tenant.workspace.id.toUpperCase().slice(0, 8)}-${Math.floor(100 + Math.random() * 900)}`;
    tenant.teamMembers.push({
      id: `mem-${Date.now()}`,
      tenantId: tenant.workspace.id,
      userId: targetUser.id,
      name,
      email,
      role,
      moduleAccess: formatRoleAccessSummary(role),
      status: 'Invited',
      inviteToken,
    });

    store.appendAuditLog(tenant, user.name, 'Member invited', `${name} (${role}) · Token ${inviteToken}`);
    res.status(201).json(store.buildSnapshot(user, tenant, req.auth!.role));
  });

  app.patch('/api/team/:memberId/role', requireAuthAndTenant, requirePermission('admin_manage'), (req: AuthedRequest, res) => {
    const user = store.findUserById(req.auth!.userId)!;
    const { tenant } = req.auth!;
    const member = tenant.teamMembers.find((m) => m.id === req.params.memberId && m.tenantId === tenant.workspace.id);
    if (!member) {
      res.status(404).json({ error: 'Team member not found.' });
      return;
    }

    const nextRole = req.body?.role as UserRole;
    if (!['Workspace Admin', 'Marketing Executive', 'Sales Executive', 'Client / Owner'].includes(nextRole)) {
      res.status(400).json({ error: 'Invalid role selection.' });
      return;
    }

    const prevRole = member.role;
    member.role = nextRole;
    member.moduleAccess = formatRoleAccessSummary(nextRole);
    store.appendAuditLog(tenant, user.name, 'Role changed', `${member.name}: ${prevRole} → ${nextRole}`);
    res.json(store.buildSnapshot(user, tenant, req.auth!.role));
  });

  // --- Vite / Static Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MarketEdge 360 server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

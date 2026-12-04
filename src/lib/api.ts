import { WorkspaceSnapshot } from '../types';

const RAW_API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL ?? '').trim();
const NORMALIZED_API_BASE_URL = RAW_API_BASE_URL
  .replace(/\/+$/, '')
  .replace(/\/api(?:\/v1)?$/i, '');

export function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return NORMALIZED_API_BASE_URL ? `${NORMALIZED_API_BASE_URL}${normalizedPath}` : normalizedPath;
}

let inMemoryToken: string | null = null;
let activeTenantId: string = 'sahyadri';

export function setSessionToken(token: string | null): void {
  inMemoryToken = token;
}

export function getSessionToken(): string | null {
  return inMemoryToken;
}

export function setActiveTenantId(tenantId: string): void {
  activeTenantId = tenantId;
}

export function getActiveTenantId(): string {
  return activeTenantId;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  tenantOverride?: string
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (inMemoryToken) {
    headers['Authorization'] = `Bearer ${inMemoryToken}`;
  }
  const tenantId = tenantOverride ?? activeTenantId;
  if (tenantId) {
    headers['X-Workspace-Id'] = tenantId;
  }

  const res = await fetch(buildApiUrl(path), {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg =
      typeof data.error === 'string'
        ? data.error
        : typeof data.message === 'string'
          ? data.message
          : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export async function bootstrapDemoSession(): Promise<{ token: string; snapshot: WorkspaceSnapshot }> {
  const result = await apiRequest<{ token: string; snapshot: WorkspaceSnapshot }>('/api/auth/demo', {
    method: 'POST',
    body: JSON.stringify({}),
  });
  setSessionToken(result.token);
  setActiveTenantId(result.snapshot.workspace.id);
  return result;
}

export async function signInWithCredentials(email: string, password: string): Promise<{ token: string; snapshot: WorkspaceSnapshot }> {
  const result = await apiRequest<{ token: string; snapshot: WorkspaceSnapshot }>('/api/auth/signin', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  setSessionToken(result.token);
  setActiveTenantId(result.snapshot.workspace.id);
  return result;
}

export async function acceptWorkspaceInvitation(inviteToken: string, password: string): Promise<{ token: string; snapshot: WorkspaceSnapshot }> {
  const result = await apiRequest<{ token: string; snapshot: WorkspaceSnapshot }>('/api/auth/accept-invite', {
    method: 'POST',
    body: JSON.stringify({ inviteToken, password }),
  });
  setSessionToken(result.token);
  setActiveTenantId(result.snapshot.workspace.id);
  return result;
}

export async function signOutSession(): Promise<void> {
  try {
    await apiRequest('/api/auth/signout', { method: 'POST', body: JSON.stringify({}) });
  } finally {
    setSessionToken(null);
  }
}

export async function fetchWorkspaceSnapshot(tenantId?: string): Promise<WorkspaceSnapshot> {
  if (tenantId) setActiveTenantId(tenantId);
  return apiRequest<WorkspaceSnapshot>('/api/workspace', { method: 'GET' }, tenantId);
}

export async function updateWorkspaceSettings(payload: {
  roiCostBasis?: 'total_marketing_cost' | 'ad_spend_only';
  dateRangeLabel?: string;
}): Promise<WorkspaceSnapshot> {
  return apiRequest<WorkspaceSnapshot>('/api/workspace/settings', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function addWebsite(url: string): Promise<WorkspaceSnapshot> {
  return apiRequest<WorkspaceSnapshot>('/api/websites', {
    method: 'POST',
    body: JSON.stringify({ url }),
  });
}

export async function runWebsiteAudit(websiteId: string): Promise<WorkspaceSnapshot> {
  return apiRequest<WorkspaceSnapshot>(`/api/websites/${websiteId}/audit`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function updateSeoIssueStatus(
  websiteId: string,
  issueId: string,
  status: string
): Promise<WorkspaceSnapshot> {
  return apiRequest<WorkspaceSnapshot>(`/api/websites/${websiteId}/issues/${issueId}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function addWebsiteKeyword(
  websiteId: string,
  phrase: string,
  targetUrl: string
): Promise<WorkspaceSnapshot> {
  return apiRequest<WorkspaceSnapshot>(`/api/websites/${websiteId}/keywords`, {
    method: 'POST',
    body: JSON.stringify({ phrase, targetUrl }),
  });
}

export async function addCompetitor(payload: {
  domain: string;
  onPageScore?: number | null;
  activeAdsLabel?: string;
  crawlBlocked?: boolean;
}): Promise<WorkspaceSnapshot> {
  return apiRequest<WorkspaceSnapshot>('/api/competitors', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function addCompetitorObservation(title: string, note: string): Promise<WorkspaceSnapshot> {
  return apiRequest<WorkspaceSnapshot>('/api/competitors/observations', {
    method: 'POST',
    body: JSON.stringify({ title, note }),
  });
}

export async function createCampaign(payload: {
  name: string;
  channel: string;
  plannedBudget: number;
  attributedRevenue?: number | null;
}): Promise<WorkspaceSnapshot> {
  return apiRequest<WorkspaceSnapshot>('/api/campaigns', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function recordCampaignExpense(
  campaignId: string,
  payload: { category: string; amount: number; isAdSpend?: boolean }
): Promise<WorkspaceSnapshot> {
  return apiRequest<WorkspaceSnapshot>(`/api/campaigns/${campaignId}/expenses`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function addProperty(payload: {
  name: string;
  category: 'Residential' | 'Commercial';
  unitSpec: string;
  location: string;
  status: string;
  unitsOpen: number;
}): Promise<WorkspaceSnapshot> {
  return apiRequest<WorkspaceSnapshot>('/api/properties', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function captureLead(payload: {
  name: string;
  phone: string;
  email: string;
  propertyId: string;
  sourceCampaign: string;
  assignee: string;
}): Promise<WorkspaceSnapshot> {
  return apiRequest<WorkspaceSnapshot>('/api/leads', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function logLeadFollowup(
  leadId: string,
  payload: { title: string; notes: string; resolveOverdue: boolean }
): Promise<WorkspaceSnapshot> {
  return apiRequest<WorkspaceSnapshot>(`/api/leads/${leadId}/followups`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateLeadStage(leadId: string, stage: string): Promise<WorkspaceSnapshot> {
  return apiRequest<WorkspaceSnapshot>(`/api/leads/${leadId}/stage`, {
    method: 'PATCH',
    body: JSON.stringify({ stage }),
  });
}

export async function generateReport(title: string, scope: string): Promise<WorkspaceSnapshot> {
  return apiRequest<WorkspaceSnapshot>('/api/reports', {
    method: 'POST',
    body: JSON.stringify({ title, scope }),
  });
}

export async function logReportExport(summary: string): Promise<WorkspaceSnapshot> {
  return apiRequest<WorkspaceSnapshot>('/api/reports/export-log', {
    method: 'POST',
    body: JSON.stringify({ summary }),
  });
}

export async function inviteTeamMember(payload: {
  name: string;
  email: string;
  role: string;
}): Promise<WorkspaceSnapshot> {
  return apiRequest<WorkspaceSnapshot>('/api/team/invite', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateMemberRole(memberId: string, role: string): Promise<WorkspaceSnapshot> {
  return apiRequest<WorkspaceSnapshot>(`/api/team/${memberId}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
}

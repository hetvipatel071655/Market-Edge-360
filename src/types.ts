export type UserRole =
  | 'Workspace Admin'
  | 'Marketing Executive'
  | 'Sales Executive'
  | 'Client / Owner'
  | 'Platform Admin';

export type MembershipStatus = 'Active' | 'Invited' | 'Deactivated';

export interface WorkspacePlan {
  name: string;
  maxWebsites: number;
  maxSeats: number;
}

export interface Workspace {
  id: string;
  tenantCode: string;
  name: string;
  currency: string;
  timezone: string;
  roiCostBasis: 'total_marketing_cost' | 'ad_spend_only';
  plan: WorkspacePlan;
  dateRangeLabel: string;
}

export interface SessionUser {
  id: string;
  name: string;
  initials: string;
  email: string;
  title: string;
}

export interface TeamMember {
  id: string;
  tenantId: string;
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  moduleAccess: string;
  status: MembershipStatus;
  inviteToken?: string;
}

export type AuditStatus = 'Completed' | 'Partial' | 'Queued' | 'Running' | 'Failed';
export type IssueSeverity = 'High' | 'Medium' | 'Low';
export type IssueStatus = 'Open' | 'In progress' | 'Resolved' | 'Ignored';

export interface SeoIssue {
  id: string;
  severity: IssueSeverity;
  category: string;
  pageUrl: string;
  description: string;
  status: IssueStatus;
}

export interface TargetKeyword {
  id: string;
  phrase: string;
  targetUrl: string;
  onPageStatus: string;
}

export interface WebsiteAudit {
  id: string;
  auditNumber: string;
  date: string;
  status: AuditStatus;
  score: number | null;
  scoreDeltaText: string;
  pagesCrawled: number;
  pagesTotal: number;
  crawlSummary: string;
  historyDeltaSummary: string;
  historyDeltaHighlight: string;
  limitationNote?: string;
  issues: SeoIssue[];
  keywords: TargetKeyword[];
}

export interface WebsiteRecord {
  id: string;
  tenantId: string;
  domain: string;
  url: string;
  status: 'Active' | 'Paused' | 'Archived';
  latestAudit: WebsiteAudit;
}

export type ProvenanceType = 'Observed' | 'User-entered' | 'Imported' | 'Blocked';

export interface CompetitorRecord {
  id: string;
  tenantId: string;
  comparisonSet: string;
  domain: string;
  isOwnSite?: boolean;
  onPageScore: number | null;
  onPageLabel: string;
  httpsSchema: string;
  activeAdsLabel: string;
  source: ProvenanceType;
  observedDate: string;
}

export interface CompetitorObservation {
  id: string;
  tenantId: string;
  title: string;
  provenance: 'User-entered' | 'Observed';
  note: string;
  author: string;
  date: string;
}

export interface CampaignExpense {
  id: string;
  date: string;
  category: string;
  recordedBy: string;
  amount: number;
  isAdSpend: boolean;
}

export interface CampaignRecord {
  id: string;
  code: string;
  tenantId: string;
  name: string;
  shortName: string;
  channel: string;
  status: 'Active' | 'Planned' | 'Completed' | 'Paused';
  startDate: string;
  endDate: string;
  plannedBudget: number;
  attributedRevenue: number | null;
  adAttributedRevenue: number | null;
  attributionStatus: 'Verified' | 'Unverified' | 'Pending';
  attributionNotes: string;
  conversionsCount: number;
  expenses: CampaignExpense[];
}

export type PropertyAvailability = 'Available' | 'Reserved' | 'Sold' | 'Inactive';

export interface PropertyRecord {
  id: string;
  tenantId: string;
  name: string;
  category: 'Residential' | 'Commercial';
  unitSpec: string;
  location: string;
  status: PropertyAvailability;
  unitsOpen: number;
}

export type LeadStage = 'New' | 'Contacted' | 'Qualified' | 'Converted' | 'Lost';

export interface LeadActivity {
  id: string;
  title: string;
  meta: string;
  badgeLabel: 'Overdue' | 'Logged' | 'System' | 'Scheduled';
  badgeVariant: 'error' | 'success' | 'neutral' | 'warning';
  isOverdue?: boolean;
}

export interface LeadRecord {
  id: string;
  leadNumber: string;
  tenantId: string;
  name: string;
  phone: string;
  email: string;
  propertyId: string;
  propertyLabel: string;
  sourceCampaign: string;
  campaignId?: string;
  assignee: string;
  stage: LeadStage;
  followUpText: string;
  isOverdue: boolean;
  possibleDuplicateOf?: string;
  activities: LeadActivity[];
}

export interface FunnelCounts {
  New: number;
  Contacted: number;
  Qualified: number;
  Converted: number;
  Lost: number;
  overdueCount: number;
  compliancePct: number;
}

export interface ReportRecord {
  id: string;
  tenantId: string;
  title: string;
  period: string;
  scope: string;
  createdBy: string;
  generatedDate: string;
  status: 'Generated' | 'Failed';
  caveat: string;
}

export interface AuditLogEntry {
  id: string;
  tenantId: string;
  timestampIst: string;
  actor: string;
  action: string;
  targetSummary: string;
}

export interface WorkspaceSnapshot {
  workspace: Workspace;
  availableWorkspaces: Array<{ id: string; tenantCode: string; name: string; role: UserRole }>;
  currentUser: SessionUser;
  currentRole: UserRole;
  websites: WebsiteRecord[];
  competitors: CompetitorRecord[];
  observations: CompetitorObservation[];
  campaigns: CampaignRecord[];
  properties: PropertyRecord[];
  leads: LeadRecord[];
  funnelCounts: FunnelCounts;
  reports: ReportRecord[];
  teamMembers: TeamMember[];
  auditLogs: AuditLogEntry[];
}

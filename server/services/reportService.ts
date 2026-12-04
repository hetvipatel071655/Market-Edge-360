import { AuthContext } from '../middlewares/auth.ts';
import { campaignRepo } from '../repositories/campaignRepo.ts';
import { competitorRepo } from '../repositories/competitorRepo.ts';
import { crmRepo } from '../repositories/crmRepo.ts';
import { platformRepo } from '../repositories/platformRepo.ts';
import { reportRepo } from '../repositories/reportRepo.ts';
import { seoRepo } from '../repositories/seoRepo.ts';
import { NotFoundError } from '../utils/appError.ts';
import { todayIstDate } from '../utils/dates.ts';
import { calculateCampaignFinancials } from '../utils/financials.ts';
import { buildWorkspaceSnapshot } from './snapshotService.ts';

export const reportService = {
  async generateReport(
    auth: AuthContext,
    payload: { title?: string; scope?: string },
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    const title = payload.title?.trim() || `${todayIstDate()} Executive Review`;
    const scope = payload.scope?.trim() || 'All 4 modules';

    const [competitors, campaigns, websites] = await Promise.all([
      competitorRepo.listCompetitors(tenantId),
      campaignRepo.listCampaigns(tenantId),
      seoRepo.listWebsites(tenantId),
    ]);

    const blockedCompetitors = competitors.filter((c) => c.source === 'Blocked').map((c) => c.domain);
    const unverifiedCampaigns = campaigns.filter((c) => c.attributionStatus === 'Unverified').length;
    const partialAudits = websites.filter((w) => w.latestAudit.status === 'Partial').map((w) => w.domain);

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
      tenantId,
      title,
      period: auth.tenant.dateRangeLabel,
      scope,
      createdBy: auth.user.name,
      generatedDate: todayIstDate(),
      status: 'Generated' as const,
      caveat: `Data caveat: ${caveatParts.join(' ')}`,
    };

    await reportRepo.createReport(report);
    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Report generated',
      `${report.title} (${report.scope})`,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },

  async logExport(auth: AuthContext, summary: string | undefined, correlationId?: string) {
    const tenantId = auth.tenant.id;
    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Report exported',
      summary?.trim() || 'Workspace Summary Export (CSV)',
      auth.user.id,
      correlationId
    );
    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },

  async exportReport(
    auth: AuthContext,
    reportId: string,
    format: 'csv' | 'json',
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    const report = await reportRepo.findReportById(tenantId, reportId);
    if (!report) {
      throw new NotFoundError('Report not found in this workspace.');
    }

    const [websites, competitors, campaigns, leads] = await Promise.all([
      seoRepo.listWebsites(tenantId),
      competitorRepo.listCompetitors(tenantId),
      campaignRepo.listCampaigns(tenantId),
      crmRepo.listLeads(tenantId),
    ]);

    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Report exported',
      `${report.title} (${format.toUpperCase()})`,
      auth.user.id,
      correlationId
    );

    if (format === 'csv') {
      const lines = [
        'Section,Entity,Metric,Value,ProvenanceOrStatus',
        ...websites.map(
          (w) =>
            `SEO,"${w.domain}",Score,${w.latestAudit.score ?? 'Unavailable'},"${w.latestAudit.status}"`
        ),
        ...competitors.map(
          (c) => `Competitor,"${c.domain}",OnPageScore,${c.onPageScore ?? 'Unavailable'},"${c.source}"`
        ),
        ...campaigns.map((c) => {
          const fin = calculateCampaignFinancials(c, auth.tenant.roiCostBasis);
          return `Campaign,"${c.name}",ROI_Pct,${fin.roiPct ?? 'Not calculable'},"${c.attributionStatus}"`;
        }),
        `CRM,"Lead Pipeline",TotalLeads,${leads.length},"Active"`
      ];
      return {
        contentType: 'text/csv; charset=utf-8',
        filename: `${report.id}.csv`,
        body: lines.join('\n'),
      };
    }

    return {
      contentType: 'application/json; charset=utf-8',
      filename: `${report.id}.json`,
      body: JSON.stringify(
        {
          report,
          workspace: auth.tenant.name,
          period: report.period,
          caveat: report.caveat,
          summary: {
            websites: websites.length,
            competitors: competitors.length,
            campaigns: campaigns.map((c) => ({
              id: c.id,
              name: c.name,
              financials: calculateCampaignFinancials(c, auth.tenant.roiCostBasis),
            })),
            leadsCount: leads.length,
          },
        },
        null,
        2
      ),
    };
  },

  async getNotifications(auth: AuthContext) {
    const tenantId = auth.tenant.id;
    const isSalesOnly = auth.role === 'Sales Executive';

    const [leads, websites] = await Promise.all([
      crmRepo.listLeads(tenantId, isSalesOnly ? auth.user.name : undefined),
      isSalesOnly ? Promise.resolve([]) : seoRepo.listWebsites(tenantId),
    ]);

    const leadAlerts = leads
      .filter((l) => l.isOverdue || l.stage === 'New')
      .map((l) => ({
        id: `notif-lead-${l.id}`,
        type: l.isOverdue ? 'lead_overdue' : 'lead_new',
        severity: l.isOverdue ? 'high' : 'info',
        title: l.isOverdue ? `Overdue follow-up: ${l.name}` : `New lead: ${l.name}`,
        detail: `${l.propertyLabel} · ${l.followUpText}`,
        targetRoute: `/crm/leads/${l.id}`,
      }));

    const auditAlerts = websites
      .filter((w) => ['Completed', 'Partial', 'Failed'].includes(w.latestAudit.status))
      .map((w) => ({
        id: `notif-audit-${w.latestAudit.id}`,
        type: 'seo_audit',
        severity: w.latestAudit.status === 'Failed' ? 'high' : w.latestAudit.status === 'Partial' ? 'medium' : 'info',
        title: `SEO audit ${w.latestAudit.status.toLowerCase()}: ${w.domain}`,
        detail: w.latestAudit.limitationNote || w.latestAudit.crawlSummary,
        targetRoute: `/seo/${w.id}`,
      }));

    return {
      total: leadAlerts.length + auditAlerts.length,
      items: [...leadAlerts, ...auditAlerts],
    };
  },
};

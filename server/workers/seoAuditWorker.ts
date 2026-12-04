import { WebsiteAudit } from '../../src/types.ts';
import { logger } from '../config/logger.ts';
import { platformRepo } from '../repositories/platformRepo.ts';
import { seoRepo } from '../repositories/seoRepo.ts';
import { runRuleBasedSeoAudit } from '../seoEngine.ts';
import { todayIstDate } from '../utils/dates.ts';

export async function executeSeoAuditJob(params: {
  tenantId: string;
  websiteId: string;
  domain: string;
  url: string;
  previousAudit: WebsiteAudit | undefined;
  auditNumber: string;
  actorName: string;
  actorUserId: string;
  correlationId?: string;
}): Promise<WebsiteAudit> {
  const runningAudit: WebsiteAudit = {
    id: `aud-${Date.now()}`,
    auditNumber: params.auditNumber,
    date: todayIstDate(),
    status: 'Running',
    score: params.previousAudit?.score ?? null,
    scoreDeltaText: 'Crawl in progress…',
    pagesCrawled: 0,
    pagesTotal: 1,
    crawlSummary: 'Running rule-based checks…',
    historyDeltaSummary: 'Audit execution started',
    historyDeltaHighlight: 'Running',
    issues: params.previousAudit?.issues ?? [],
    keywords: params.previousAudit?.keywords ?? [],
  };

  await seoRepo.saveAuditResult(params.tenantId, params.websiteId, runningAudit, params.actorUserId);

  try {
    const result = await runRuleBasedSeoAudit(
      params.domain,
      params.url,
      params.previousAudit,
      params.auditNumber
    );
    // Keep stable audit ID across Running -> Completed/Partial/Failed transition
    result.id = runningAudit.id;

    await seoRepo.saveAuditResult(params.tenantId, params.websiteId, result, params.actorUserId);
    await platformRepo.appendAuditLog(
      params.tenantId,
      params.actorName,
      `SEO audit ${result.status.toLowerCase()}`,
      `${params.domain} (${result.auditNumber}, ${result.score != null ? `score ${result.score}` : result.status})`,
      params.actorUserId,
      params.correlationId
    );
    return result;
  } catch (err) {
    logger.error('SEO audit worker failed unexpectedly', {
      tenantId: params.tenantId,
      websiteId: params.websiteId,
      auditNumber: params.auditNumber,
      error: err instanceof Error ? err.message : String(err),
    });

    const failedAudit: WebsiteAudit = {
      ...runningAudit,
      status: 'Failed',
      score: null,
      scoreDeltaText: 'Audit worker failed unexpectedly',
      crawlSummary: '0 / 1 pages · Failed',
      historyDeltaSummary: 'Execution interrupted',
      historyDeltaHighlight: 'Failed',
      limitationNote: 'Audit job failed due to an unexpected worker error.',
    };
    await seoRepo.saveAuditResult(params.tenantId, params.websiteId, failedAudit, params.actorUserId);
    return failedAudit;
  }
}

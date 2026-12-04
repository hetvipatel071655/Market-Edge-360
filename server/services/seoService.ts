import { IssueStatus, WebsiteRecord } from '../../src/types.ts';
import { AuthContext } from '../middlewares/auth.ts';
import { platformRepo } from '../repositories/platformRepo.ts';
import { seoRepo } from '../repositories/seoRepo.ts';
import { validatePublicHttpUrl } from '../seoEngine.ts';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/appError.ts';
import { todayIstDate } from '../utils/dates.ts';
import { executeSeoAuditJob } from '../workers/seoAuditWorker.ts';
import { buildWorkspaceSnapshot } from './snapshotService.ts';

export const seoService = {
  async addWebsite(auth: AuthContext, rawUrl: string, correlationId?: string) {
    const tenantId = auth.tenant.id;
    const activeCount = await seoRepo.countActiveWebsites(tenantId);
    if (activeCount >= auth.tenant.plan.maxWebsites) {
      throw new ForbiddenError(
        `Plan entitlement reached (${activeCount}/${auth.tenant.plan.maxWebsites} websites on ${auth.tenant.plan.name}).`,
        'PLAN_LIMIT_REACHED'
      );
    }

    const validated = validatePublicHttpUrl(rawUrl);
    if (!validated.valid) {
      throw new BadRequestError(validated.error);
    }

    const existing = await seoRepo.findActiveWebsiteByDomain(tenantId, validated.domain);
    if (existing) {
      throw new ConflictError(`Website ${validated.domain} is already registered in this workspace.`);
    }

    const auditNum = await platformRepo.nextSequenceNumber(tenantId, 'audit');
    const newSite: WebsiteRecord = {
      id: `web-${Date.now()}`,
      tenantId,
      domain: validated.domain,
      url: validated.url.toString(),
      status: 'Active',
      latestAudit: {
        id: `aud-${Date.now()}`,
        auditNumber: auditNum,
        date: todayIstDate(),
        status: 'Queued',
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

    await seoRepo.createWebsite(newSite);
    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Website added',
      `${newSite.domain} (${auditNum})`,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },

  async runAudit(auth: AuthContext, websiteId: string, correlationId?: string, asyncMode = false) {
    const tenantId = auth.tenant.id;
    const site = await seoRepo.findWebsiteById(tenantId, websiteId);
    if (!site) {
      throw new NotFoundError('Website not found in this workspace.');
    }

    const auditNumber = await platformRepo.nextSequenceNumber(tenantId, 'audit');
    const jobParams = {
      tenantId,
      websiteId: site.id,
      domain: site.domain,
      url: site.url,
      previousAudit: site.latestAudit,
      auditNumber,
      actorName: auth.user.name,
      actorUserId: auth.user.id,
      correlationId,
    };

    if (asyncMode) {
      await seoRepo.saveAuditResult(
        tenantId,
        site.id,
        {
          id: `aud-${Date.now()}`,
          auditNumber,
          date: todayIstDate(),
          status: 'Queued',
          score: site.latestAudit?.score ?? null,
          scoreDeltaText: 'Audit queued in background worker…',
          pagesCrawled: 0,
          pagesTotal: 1,
          crawlSummary: 'Queued',
          historyDeltaSummary: 'Pending execution',
          historyDeltaHighlight: 'Queued',
          issues: site.latestAudit?.issues ?? [],
          keywords: site.latestAudit?.keywords ?? [],
        },
        auth.user.id
      );
      setImmediate(() => {
        void executeSeoAuditJob(jobParams);
      });
      return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
    }

    await executeSeoAuditJob(jobParams);
    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },

  async updateWebsiteStatus(
    auth: AuthContext,
    websiteId: string,
    status: 'Active' | 'Paused' | 'Archived',
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    const site = await seoRepo.findWebsiteById(tenantId, websiteId);
    if (!site) {
      throw new NotFoundError('Website not found in this workspace.');
    }

    await seoRepo.updateWebsiteStatus(tenantId, websiteId, status);
    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Website status updated',
      `${site.domain}: ${site.status} → ${status}`,
      auth.user.id,
      correlationId
    );
    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },

  async listAudits(auth: AuthContext, websiteId: string) {
    const tenantId = auth.tenant.id;
    const site = await seoRepo.findWebsiteById(tenantId, websiteId);
    if (!site) {
      throw new NotFoundError('Website not found in this workspace.');
    }
    const audits = await seoRepo.listAuditHistory(tenantId, websiteId);
    return { websiteId, domain: site.domain, audits };
  },

  async compareAudits(auth: AuthContext, websiteId: string, fromAuditId: string, toAuditId: string) {
    const tenantId = auth.tenant.id;
    const [fromAudit, toAudit] = await Promise.all([
      seoRepo.findAuditById(tenantId, websiteId, fromAuditId),
      seoRepo.findAuditById(tenantId, websiteId, toAuditId),
    ]);
    if (!fromAudit || !toAudit) {
      throw new NotFoundError('One or both requested audits were not found in this workspace.');
    }

    const keyOf = (i: { category: string; pageUrl: string }) => `${i.category}::${i.pageUrl}`;
    const fromKeys = new Map(fromAudit.issues.map((i) => [keyOf(i), i]));
    const toKeys = new Map(toAudit.issues.map((i) => [keyOf(i), i]));

    const resolved = fromAudit.issues.filter((i) => !toKeys.has(keyOf(i)));
    const newIssues = toAudit.issues.filter((i) => !fromKeys.has(keyOf(i)));
    const unchanged = toAudit.issues.filter((i) => fromKeys.has(keyOf(i)));

    return {
      websiteId,
      fromAudit: { id: fromAudit.id, auditNumber: fromAudit.auditNumber, date: fromAudit.date, score: fromAudit.score },
      toAudit: { id: toAudit.id, auditNumber: toAudit.auditNumber, date: toAudit.date, score: toAudit.score },
      scoreDelta:
        fromAudit.score != null && toAudit.score != null ? toAudit.score - fromAudit.score : null,
      resolved,
      newIssues,
      unchanged,
    };
  },

  async removeKeyword(auth: AuthContext, websiteId: string, keywordId: string, correlationId?: string) {
    const tenantId = auth.tenant.id;
    const site = await seoRepo.findWebsiteById(tenantId, websiteId);
    if (!site) {
      throw new NotFoundError('Website not found.');
    }
    const removed = await seoRepo.removeKeyword(tenantId, websiteId, keywordId);
    if (!removed) {
      throw new NotFoundError('Target keyword not found.');
    }
    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Keyword archived',
      `${site.domain} (${keywordId})`,
      auth.user.id,
      correlationId
    );
    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },

  async updateIssueStatus(
    auth: AuthContext,
    websiteId: string,
    issueId: string,
    nextStatus: IssueStatus,
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    const site = await seoRepo.findWebsiteById(tenantId, websiteId);
    if (!site) {
      throw new NotFoundError('Website not found.');
    }
    const issue = site.latestAudit.issues.find((i) => i.id === issueId);
    if (!issue) {
      throw new NotFoundError('SEO issue not found.');
    }

    const prevStatus = issue.status;
    await seoRepo.updateIssueStatus(tenantId, websiteId, issueId, nextStatus);
    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'SEO issue updated',
      `${site.domain} ${issue.pageUrl}: ${prevStatus} → ${nextStatus}`,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },

  async addKeyword(
    auth: AuthContext,
    websiteId: string,
    phrase: string,
    targetUrl: string,
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    const site = await seoRepo.findWebsiteById(tenantId, websiteId);
    if (!site) {
      throw new NotFoundError('Website not found.');
    }

    const normalizedUrl = targetUrl ? (targetUrl.startsWith('/') ? targetUrl : `/${targetUrl}`) : '/';
    await seoRepo.addKeyword(tenantId, websiteId, {
      id: `kw-${Date.now()}`,
      phrase,
      targetUrl: normalizedUrl,
      onPageStatus: 'User-entered target · Pending next crawl',
    });

    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Keyword added',
      `${site.domain}: "${phrase}"`,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },
};

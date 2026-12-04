import { AuthContext } from '../middlewares/auth.ts';
import { competitorRepo } from '../repositories/competitorRepo.ts';
import { platformRepo } from '../repositories/platformRepo.ts';
import { validatePublicHttpUrl } from '../seoEngine.ts';
import { BadRequestError } from '../utils/appError.ts';
import { todayIstDate } from '../utils/dates.ts';
import { buildWorkspaceSnapshot } from './snapshotService.ts';

export const competitorService = {
  async addCompetitor(
    auth: AuthContext,
    payload: {
      domain: string;
      onPageScore?: number | null;
      activeAdsLabel?: string;
      crawlBlocked?: boolean;
    },
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    const validated = validatePublicHttpUrl(payload.domain);
    if (!validated.valid) {
      throw new BadRequestError(validated.error);
    }

    const existing = await competitorRepo.listCompetitors(tenantId);
    const comparisonSet = existing[0]?.comparisonSet ?? `${auth.tenant.name} Set`;
    const crawlBlocked = Boolean(payload.crawlBlocked);
    const manualScore =
      typeof payload.onPageScore === 'number' && !Number.isNaN(payload.onPageScore)
        ? Math.max(0, Math.min(100, Math.round(payload.onPageScore)))
        : null;

    await competitorRepo.createCompetitor({
      id: `comp-${Date.now()}`,
      tenantId,
      comparisonSet,
      domain: validated.domain,
      onPageScore: crawlBlocked ? null : manualScore,
      onPageLabel: crawlBlocked
        ? 'Unavailable (crawl blocked)'
        : manualScore != null
          ? `${manualScore} / 100`
          : 'Unavailable',
      httpsSchema: crawlBlocked
        ? 'Unavailable'
        : `${validated.url.protocol === 'https:' ? 'HTTPS' : 'HTTP'} · Pending check`,
      activeAdsLabel: payload.activeAdsLabel?.trim() || 'Not entered',
      source: crawlBlocked ? 'Blocked' : 'User-entered',
      observedDate: todayIstDate(),
    });

    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Competitor added',
      `${validated.domain} (${crawlBlocked ? 'Blocked' : 'User-entered'})`,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },

  async addObservation(
    auth: AuthContext,
    payload: { title: string; note: string },
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    await competitorRepo.createObservation({
      id: `obs-${Date.now()}`,
      tenantId,
      title: payload.title,
      provenance: 'User-entered',
      note: payload.note,
      author: auth.user.name,
      date: todayIstDate(),
    });

    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Competitor observation logged',
      payload.title,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },
};

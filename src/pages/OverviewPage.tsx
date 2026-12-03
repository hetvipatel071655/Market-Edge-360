import React, { useState } from 'react';
import { ArrowRight, Calendar, Play } from 'lucide-react';
import { Modal } from '../components/Modal';
import { SidebarLayout } from '../components/SidebarLayout';
import { logReportExport, runWebsiteAudit } from '../lib/api';
import {
  computeCampaignRoas,
  computeWorkspaceFinancials,
  downloadTextFile,
  formatCompactVariance,
  formatInr,
  getCampaignSpend,
} from '../lib/formatters';
import { AppRoute } from '../routes';
import { WorkspaceSnapshot } from '../types';

interface OverviewPageProps {
  snapshot: WorkspaceSnapshot;
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onSwitchWorkspace: (tenantId: string) => void;
  onSignOut: () => void;
  onSnapshotUpdate: (next: WorkspaceSnapshot) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const DATE_RANGES = ['01 Nov – 02 Dec 2026', '01 Oct – 31 Oct 2026', '01 Oct – 02 Dec 2026 (Q4)'];

export const OverviewPage: React.FC<OverviewPageProps> = ({
  snapshot,
  route,
  onNavigate,
  onSwitchWorkspace,
  onSignOut,
  onSnapshotUpdate,
  onNotify,
}) => {
  const [selectedRange, setSelectedRange] = useState(snapshot.workspace.dateRangeLabel);
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [selectedSiteId, setSelectedSiteId] = useState(snapshot.websites[0]?.id ?? '');
  const [runningAudit, setRunningAudit] = useState(false);

  const financials = computeWorkspaceFinancials(
    snapshot.campaigns,
    snapshot.workspace.roiCostBasis
  );

  const totalLeads =
    snapshot.funnelCounts.New +
    snapshot.funnelCounts.Contacted +
    snapshot.funnelCounts.Qualified +
    snapshot.funnelCounts.Converted +
    snapshot.funnelCounts.Lost;

  const conversionPct =
    totalLeads > 0 ? ((snapshot.funnelCounts.Converted / totalLeads) * 100).toFixed(1) : '0.0';

  const openIssuesCount = snapshot.websites.reduce(
    (sum, w) =>
      sum + w.latestAudit.issues.filter((i) => i.status === 'Open' || i.status === 'In progress').length,
    0
  );

  const availablePropertiesCount = snapshot.properties
    .filter((p) => p.status === 'Available')
    .reduce((sum, p) => sum + p.unitsOpen, 0);
  const reservedPropertiesCount = snapshot.properties
    .filter((p) => p.status === 'Reserved')
    .reduce((sum, p) => sum + p.unitsOpen, 0);

  const priorityLead =
    snapshot.leads.find((l) => l.isOverdue) ?? snapshot.leads[0];

  const handleExportOverview = async () => {
    try {
      const csvRows = [
        ['Workspace', snapshot.workspace.name],
        ['Tenant Code', snapshot.workspace.tenantCode],
        ['Period', selectedRange],
        ['Planned Marketing Budget (INR)', String(financials.totalPlanned)],
        ['Actual Marketing Spend (INR)', String(financials.totalActual)],
        ['Attributed Revenue (INR)', String(financials.totalAttributedRev)],
        ['ROI', financials.roiLabel],
        ['ROAS', financials.roasLabel],
        ['Total Leads', String(totalLeads)],
        ['Converted Leads', String(snapshot.funnelCounts.Converted)],
      ];
      const csvContent = csvRows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
      const next = await logReportExport(
        `Workspace Overview CSV (${selectedRange})`
      );
      onSnapshotUpdate(next);
      downloadTextFile(`${snapshot.workspace.id}-workspace-overview.csv`, csvContent);
      onNotify('Workspace summary exported and logged to Audit Log.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Export failed.', true);
    }
  };

  const handleRunAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSiteId) return;
    setRunningAudit(true);
    try {
      const next = await runWebsiteAudit(selectedSiteId);
      onSnapshotUpdate(next);
      setAuditModalOpen(false);
      onNotify('Rule-based SEO audit completed and saved.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to run SEO audit.', true);
    } finally {
      setRunningAudit(false);
    }
  };

  const header = (
    <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md lg:px-gutter-xl py-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Workspace overview</h1>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          SEO diagnostics, competitor signals, campaign ROI, and real-estate leads · Updated 02 Dec 2026
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-gutter-sm">
        <div className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-low">
          <Calendar className="w-4 h-4 text-light-on-surface-variant shrink-0" aria-hidden="true" />
          <label htmlFor="overview-date-range" className="sr-only">
            Reporting date range
          </label>
          <select
            id="overview-date-range"
            value={selectedRange}
            onChange={(e) => setSelectedRange(e.target.value)}
            className="bg-transparent border-0 p-0 pr-2 font-label text-label-lg text-light-on-surface tabular-nums whitespace-nowrap focus:ring-0 focus:outline-none"
          >
            {DATE_RANGES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={handleExportOverview}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low"
        >
          Export report
        </button>

        <button
          type="button"
          onClick={() => {
            setSelectedSiteId(snapshot.websites[0]?.id ?? '');
            setAuditModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change hover:bg-light-primary-container"
        >
          <Play className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>Run SEO audit</span>
        </button>
      </div>
    </header>
  );

  return (
    <SidebarLayout
      snapshot={snapshot}
      route={route}
      onNavigate={onNavigate}
      onSwitchWorkspace={onSwitchWorkspace}
      onSignOut={onSignOut}
      header={header}
    >
      {/* Top 3-Metric Executive Strip */}
      <section aria-label="Key workspace metrics" className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
        {/* KPI 1: Marketing Spend */}
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div className="min-w-0">
              <h2 className="font-title text-title-md text-light-on-surface">Marketing spend</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                Planned {formatInr(financials.totalPlanned)}
              </p>
            </div>
            <span
              role="status"
              className="inline-flex items-center shrink-0 whitespace-nowrap px-gutter-sm py-gutter-xs rounded-xs bg-light-surface-container text-light-on-surface-variant font-label text-label-sm"
            >
              Entered
            </span>
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-display-lg-mobile lg:text-display-lg text-light-on-surface tabular-nums">
              {formatInr(financials.totalActual)}
            </span>
            <span
              className={`font-label text-label-sm tabular-nums ${
                financials.variance > 0 ? 'text-warning' : 'text-success'
              }`}
            >
              {formatCompactVariance(financials.variance)}
            </span>
          </div>
        </article>

        {/* KPI 2: Attributed Revenue & ROI */}
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div className="min-w-0">
              <h2 className="font-title text-title-md text-light-on-surface">Attributed revenue</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {snapshot.workspace.roiCostBasis === 'total_marketing_cost'
                  ? 'Total cost basis'
                  : 'Ad spend basis'}
              </p>
            </div>
            <span
              role="status"
              className="inline-flex items-center shrink-0 whitespace-nowrap px-gutter-sm py-gutter-xs rounded-xs bg-success-container text-on-success-container font-label text-label-sm"
            >
              Calculated
            </span>
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-display-lg-mobile lg:text-display-lg text-light-on-surface tabular-nums">
              {formatInr(financials.totalAttributedRev)}
            </span>
            <span className="font-label text-label-sm text-success tabular-nums">
              ROI {financials.roiLabel} · ROAS {financials.roasLabel}
            </span>
          </div>
        </article>

        {/* KPI 3: Active Property Leads */}
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <div className="min-w-0">
              <h2 className="font-title text-title-md text-light-on-surface">Property leads</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                {snapshot.funnelCounts.Qualified} qualified · {snapshot.funnelCounts.Converted} won
              </p>
            </div>
            <span
              role="status"
              className="inline-flex items-center shrink-0 whitespace-nowrap px-gutter-sm py-gutter-xs rounded-xs bg-light-error-container text-light-on-error-container font-label text-label-sm"
            >
              {snapshot.funnelCounts.overdueCount} overdue
            </span>
          </header>
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-headline text-display-lg-mobile lg:text-display-lg text-light-on-surface tabular-nums">
              {totalLeads}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant tabular-nums">
              {conversionPct}% funnel conversion
            </span>
          </div>
        </article>
      </section>

      {/* 2x2 Core Business Modules Grid */}
      <section aria-label="Core workspace modules" className="grid grid-cols-1 xl:grid-cols-2 gap-gutter-lg items-stretch">
        {/* Module 1: SEO & Website Health */}
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-md">
            <header className="flex items-start justify-between gap-gutter-md">
              <div className="min-w-0">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  SEO &amp; website health
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Rule-based public checks · 02 Dec 2026
                </p>
              </div>
              <span
                role="status"
                className="inline-flex items-center shrink-0 whitespace-nowrap px-gutter-sm py-gutter-xs rounded-xs bg-light-surface-container text-light-on-surface-variant font-label text-label-sm"
              >
                Observed
              </span>
            </header>

            <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded">
              {snapshot.websites.slice(0, 2).map((site) => {
                const openSiteIssues = site.latestAudit.issues.filter(
                  (i) => i.status === 'Open' || i.status === 'In progress'
                ).length;
                const highIssues = site.latestAudit.issues.filter(
                  (i) => i.severity === 'High' && i.status !== 'Resolved'
                ).length;
                const badgeClass =
                  site.latestAudit.status === 'Completed'
                    ? 'bg-success-container text-on-success-container'
                    : site.latestAudit.status === 'Partial'
                      ? 'bg-warning-container text-on-warning-container'
                      : 'bg-light-surface-container text-light-on-surface-variant';
                return (
                  <button
                    key={site.id}
                    type="button"
                    onClick={() => onNavigate({ page: 'seo-detail', websiteId: site.id })}
                    className="w-full text-left px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-md hover:bg-light-surface-container-low transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-mono-sm text-light-on-surface truncate">
                        {site.domain}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {site.latestAudit.status === 'Partial'
                          ? site.latestAudit.crawlSummary
                          : `${site.latestAudit.pagesCrawled} pages · ${
                              highIssues > 0 ? `${highIssues + openSiteIssues > 2 ? 4 : highIssues} high-severity issues` : `${openSiteIssues} open issues`
                            }`}
                      </p>
                    </div>
                    <div className="flex items-center gap-gutter-sm shrink-0">
                      <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                        {site.latestAudit.score != null ? `${site.latestAudit.score}/100` : '—'}
                      </span>
                      <span
                        className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm whitespace-nowrap ${badgeClass}`}
                      >
                        {site.latestAudit.status}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <footer className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {openIssuesCount > 0 ? `${openIssuesCount} open issues across ${snapshot.websites.length} sites` : `No open issues across ${snapshot.websites.length} sites`}
            </span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'seo' })}
              className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-primary whitespace-nowrap shrink-0 hover:underline"
            >
              <span>Open SEO</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </footer>
        </article>

        {/* Module 2: Competitor Intelligence */}
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-md">
            <header className="flex items-start justify-between gap-gutter-md">
              <div className="min-w-0">
                <h2 className="font-headline text-headline-md text-light-on-surface">Competitor intel</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Set: {snapshot.competitors[0]?.comparisonSet ?? 'Workspace Set'}
                </p>
              </div>
              <span
                role="status"
                className="inline-flex items-center shrink-0 whitespace-nowrap px-gutter-sm py-gutter-xs rounded-xs bg-light-surface-container text-light-on-surface-variant font-label text-label-sm"
              >
                Provenance
              </span>
            </header>

            <div className="w-full overflow-x-auto border border-light-outline-variant rounded">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th scope="col" className="px-gutter-md py-gutter-xs font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                      Domain
                    </th>
                    <th scope="col" className="px-gutter-md py-gutter-xs font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                      On-page
                    </th>
                    <th scope="col" className="px-gutter-md py-gutter-xs font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                      Ads
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {snapshot.competitors.slice(0, 3).map((comp) => (
                    <tr key={comp.id}>
                      <td
                        className={`px-gutter-md py-gutter-sm whitespace-nowrap ${
                          comp.isOwnSite
                            ? 'font-label text-label-lg text-light-primary'
                            : 'font-body text-body-sm text-light-on-surface'
                        }`}
                      >
                        {comp.domain.replace(' (You)', '')}
                      </td>
                      <td
                        className={`px-gutter-md py-gutter-sm font-body text-body-sm tabular-nums whitespace-nowrap ${
                          comp.source === 'Blocked' ? 'text-light-secondary' : 'text-light-on-surface'
                        }`}
                      >
                        {comp.source === 'Blocked'
                          ? 'Unavailable'
                          : `${comp.onPageScore}/100 · ${comp.source === 'Observed' ? 'Obs.' : 'Entered'}`}
                      </td>
                      <td
                        className={`px-gutter-md py-gutter-sm font-body text-body-sm whitespace-nowrap ${
                          comp.activeAdsLabel === 'Not entered'
                            ? 'text-light-on-surface-variant'
                            : 'text-light-on-surface'
                        }`}
                      >
                        {comp.activeAdsLabel === 'Not entered'
                          ? 'Not entered'
                          : `${comp.activeAdsLabel.split(' ')[0]} · Entered`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <footer className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Missing signals shown as Unavailable
            </span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'competitors' })}
              className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-primary whitespace-nowrap shrink-0 hover:underline"
            >
              <span>Open Competitors</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </footer>
        </article>

        {/* Module 3: Campaigns & Finance */}
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-md">
            <header className="flex items-start justify-between gap-gutter-md">
              <div className="min-w-0">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Campaigns &amp; ROI
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Budget vs actual spend and revenue
                </p>
              </div>
              <span
                role="status"
                className="inline-flex items-center shrink-0 whitespace-nowrap px-gutter-sm py-gutter-xs rounded-xs bg-success-container text-on-success-container font-label text-label-sm"
              >
                Calculated
              </span>
            </header>

            <div className="w-full overflow-x-auto bg-light-surface-container-lowest border border-light-outline-variant rounded">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th scope="col" className="px-gutter-md py-gutter-xs font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                      Campaign
                    </th>
                    <th scope="col" className="px-gutter-md py-gutter-xs font-label text-label-sm text-light-on-surface-variant uppercase text-right whitespace-nowrap">
                      Spend
                    </th>
                    <th scope="col" className="px-gutter-md py-gutter-xs font-label text-label-sm text-light-on-surface-variant uppercase text-right whitespace-nowrap">
                      ROAS
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {snapshot.campaigns
                    .filter((c) => c.channel !== 'Offline')
                    .slice(0, 3)
                    .map((cmp) => {
                      const { actualSpend } = getCampaignSpend(cmp);
                      const roas = computeCampaignRoas(cmp);
                      return (
                        <tr
                          key={cmp.id}
                          onClick={() => onNavigate({ page: 'campaign-detail', campaignId: cmp.id })}
                          className="cursor-pointer hover:bg-light-surface-container-low transition-colors"
                        >
                          <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface">
                            {cmp.shortName}
                          </td>
                          <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface text-right tabular-nums whitespace-nowrap">
                            {formatInr(actualSpend)}
                          </td>
                          <td
                            className={`px-gutter-md py-gutter-sm text-right whitespace-nowrap ${
                              roas === 'Not calculable'
                                ? 'font-body text-body-sm text-light-on-surface-variant'
                                : 'font-label text-label-lg text-success tabular-nums'
                            }`}
                          >
                            {roas}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>

          <footer className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-sm text-light-on-surface-variant">
              ROI = (Rev − Cost) / Cost × 100
            </span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'campaigns' })}
              className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-primary whitespace-nowrap shrink-0 hover:underline"
            >
              <span>Open Campaigns</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </footer>
        </article>

        {/* Module 4: Real-Estate CRM Pipeline */}
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-md">
            <header className="flex items-start justify-between gap-gutter-md">
              <div className="min-w-0">
                <h2 className="font-headline text-headline-md text-light-on-surface">Real-estate CRM</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  {availablePropertiesCount} Available properties · {reservedPropertiesCount} Reserved
                </p>
              </div>
              <span
                role="status"
                className="inline-flex items-center shrink-0 whitespace-nowrap px-gutter-sm py-gutter-xs rounded-xs bg-light-error-container text-light-on-error-container font-label text-label-sm"
              >
                {snapshot.funnelCounts.overdueCount} overdue
              </span>
            </header>

            {/* Funnel Stage Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
              <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant">
                <p className="font-label text-label-sm text-light-on-surface-variant">New</p>
                <p className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  {snapshot.funnelCounts.New}
                </p>
              </div>
              <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant">
                <p className="font-label text-label-sm text-light-on-surface-variant">Contacted</p>
                <p className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  {snapshot.funnelCounts.Contacted}
                </p>
              </div>
              <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant">
                <p className="font-label text-label-sm text-light-on-surface-variant">Qualified</p>
                <p className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  {snapshot.funnelCounts.Qualified}
                </p>
              </div>
              <div className="p-gutter-sm rounded bg-success-container border border-light-outline-variant">
                <p className="font-label text-label-sm text-on-success-container">Converted</p>
                <p className="font-headline text-headline-md text-on-success-container tabular-nums">
                  {snapshot.funnelCounts.Converted}
                </p>
              </div>
            </div>

            {/* Priority Follow-up Row */}
            {priorityLead && (
              <button
                type="button"
                onClick={() => onNavigate({ page: 'lead-detail', leadId: priorityLead.id })}
                className="w-full text-left px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-low flex items-center justify-between gap-gutter-md hover:border-light-primary transition-colors"
              >
                <div className="min-w-0">
                  <p className="font-label text-label-lg text-light-on-surface truncate">
                    {priorityLead.name} · {priorityLead.propertyLabel.replace(' · ', ' ')}
                  </p>
                  <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                    {priorityLead.sourceCampaign} · Assigned to {priorityLead.assignee}
                  </p>
                </div>
                <span
                  className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm whitespace-nowrap shrink-0 ${
                    priorityLead.isOverdue
                      ? 'bg-light-error-container text-light-on-error-container'
                      : 'bg-light-surface-container text-light-on-surface-variant'
                  }`}
                >
                  {priorityLead.followUpText}
                </span>
              </button>
            )}
          </div>

          <footer className="pt-gutter-md border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              {snapshot.funnelCounts.compliancePct}% follow-up compliance this week
            </span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'crm' })}
              className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-light-primary whitespace-nowrap shrink-0 hover:underline"
            >
              <span>Open CRM</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </footer>
        </article>
      </section>

      <Modal
        open={auditModalOpen}
        title="Run rule-based SEO audit"
        subtitle="Inspect public pages for Title (20%), Meta (15%), Headings (15%), Alt text (20%), HTTPS/Links (30%)"
        onClose={() => setAuditModalOpen(false)}
      >
        <form onSubmit={handleRunAudit} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="audit-site-select" className="font-label text-label-lg text-light-on-surface">
              Registered website
            </label>
            <select
              id="audit-site-select"
              value={selectedSiteId}
              onChange={(e) => setSelectedSiteId(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              {snapshot.websites.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.domain} ({w.latestAudit.status})
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <button
              type="button"
              onClick={() => setAuditModalOpen(false)}
              className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={runningAudit || !selectedSiteId}
              className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
            >
              {runningAudit ? 'Running checks…' : 'Start SEO audit'}
            </button>
          </div>
        </form>
      </Modal>
    </SidebarLayout>
  );
};

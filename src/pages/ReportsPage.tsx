import React, { useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { Modal } from '../components/Modal';
import { SidebarLayout } from '../components/SidebarLayout';
import { generateReport, logReportExport } from '../lib/api';
import {
  computeCampaignRoas,
  computeCampaignRoi,
  computeWorkspaceFinancials,
  downloadTextFile,
  formatInr,
  getCampaignSpend,
} from '../lib/formatters';
import { AppRoute } from '../routes';
import { ReportRecord, WorkspaceSnapshot } from '../types';

interface ReportsPageProps {
  snapshot: WorkspaceSnapshot;
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onSwitchWorkspace: (tenantId: string) => void;
  onSignOut: () => void;
  onSnapshotUpdate: (next: WorkspaceSnapshot) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({
  snapshot,
  route,
  onNavigate,
  onSwitchWorkspace,
  onSignOut,
  onSnapshotUpdate,
  onNotify,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [scope, setScope] = useState('All 4 modules');
  const [submitting, setSubmitting] = useState(false);

  const latestReport = snapshot.reports[0];
  const costBasisDisplay =
    snapshot.workspace.roiCostBasis === 'ad_spend_only' ? 'Ad spend only' : 'Total marketing cost';

  const handleGenerateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const next = await generateReport(title, scope);
      onSnapshotUpdate(next);
      setTitle('');
      setModalOpen(false);
      onNotify('Monthly consolidated report generated with provenance caveats.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to generate report.', true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportReport = async (report: ReportRecord) => {
    try {
      // Verify server-side export permission first and append audit log
      const next = await logReportExport(`${report.title} (CSV)`);
      onSnapshotUpdate(next);

      const financials = computeWorkspaceFinancials(
        snapshot.campaigns,
        snapshot.workspace.roiCostBasis
      );
      const csvRows: string[][] = [
        ['MarketEdge 360 Consolidated Report', report.title],
        ['Organization', snapshot.workspace.name],
        ['Tenant Code', snapshot.workspace.tenantCode],
        ['Period', report.period],
        ['ROI Cost Basis', costBasisDisplay],
        ['Generated Date', report.generatedDate],
        ['Caveats', report.caveat],
        [],
        ['--- Financial Summary (INR) ---'],
        ['Total Planned Budget', formatInr(financials.totalPlanned)],
        ['Total Actual Spend', formatInr(financials.totalActual)],
        ['Total Attributed Revenue', formatInr(financials.totalAttributedRev)],
        ['Overall ROI', financials.roiLabel],
        ['Overall ROAS (Ad spend only)', financials.roasLabel],
        [],
        ['Campaign', 'Channel', 'Planned (INR)', 'Actual (INR)', 'Attributed Rev (INR)', 'Attribution', 'ROI', 'ROAS'],
        ...snapshot.campaigns.map((c) => {
          const { actualSpend } = getCampaignSpend(c);
          return [
            c.name,
            c.channel,
            String(c.plannedBudget),
            String(actualSpend),
            c.attributedRevenue != null ? String(c.attributedRevenue) : 'Pending',
            c.attributionStatus,
            computeCampaignRoi(c),
            computeCampaignRoas(c),
          ];
        }),
      ];

      const csvContent = csvRows
        .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');

      const slug = report.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      downloadTextFile(`${snapshot.workspace.id}-${slug || 'report'}.csv`, csvContent);
      onNotify(`Exported "${report.title}" as CSV and logged in audit trail.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Export permission denied.', true);
    }
  };

  const header = (
    <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md lg:px-gutter-xl py-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Reports</h1>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Consolidated monthly reviews with freshness, coverage, and missing-data caveats
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-gutter-sm">
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change hover:bg-light-primary-container"
        >
          <FileText className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>Generate monthly report</span>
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
      {/* Report Scope & Caveats */}
      {latestReport ? (
        <section
          aria-label="Report scope"
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
        >
          <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-gutter-md">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">{latestReport.title}</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Period: {latestReport.period} · Cost basis: {costBasisDisplay} · Organization: {snapshot.workspace.name.split('—')[0].trim()}
              </p>
            </div>
            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                onClick={() => handleExportReport(latestReport)}
                className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded border border-light-outline-variant bg-light-surface-container-lowest font-label text-label-sm text-light-on-surface hover:bg-light-surface-container-low whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Export CSV</span>
              </button>
              <span className="px-gutter-sm py-gutter-xs rounded-xs bg-success-container text-on-success-container font-label text-label-sm whitespace-nowrap">
                Ready
              </span>
            </div>
          </header>
          <p className="font-body text-body-sm text-light-on-surface-variant bg-light-surface-container-low border border-light-outline-variant rounded p-gutter-md">
            {latestReport.caveat}
          </p>
        </section>
      ) : (
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg">
          <p className="font-body text-body-md text-light-on-surface-variant">
            No reports generated yet. Use Generate monthly report to assemble a cross-module summary.
          </p>
        </section>
      )}

      {/* Report History Table */}
      <section
        aria-label="Generated reports"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
      >
        <h2 className="font-headline text-headline-md text-light-on-surface">Report history</h2>
        <div className="w-full overflow-x-auto bg-light-surface-container-lowest border border-light-outline-variant rounded">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Report title
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Scope
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Created by
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Generated
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Status
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase text-right whitespace-nowrap">
                  Export
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {snapshot.reports.map((rep) => (
                <tr key={rep.id}>
                  <td className="px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-surface whitespace-nowrap">
                    {rep.title}
                  </td>
                  <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                    {rep.scope}
                  </td>
                  <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface whitespace-nowrap">
                    {rep.createdBy}
                  </td>
                  <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                    {rep.generatedDate}
                  </td>
                  <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                    <span className="px-gutter-sm py-gutter-xs rounded-xs bg-success-container text-on-success-container font-label text-label-sm">
                      {rep.status}
                    </span>
                  </td>
                  <td className="px-gutter-md py-gutter-sm text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleExportReport(rep)}
                      className="font-label text-label-sm text-light-primary hover:underline"
                    >
                      Download CSV
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={modalOpen}
        title="Generate monthly report"
        subtitle="Compiles verified records and surfaces missing-data caveats automatically"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleGenerateReport} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="report-title" className="font-label text-label-lg text-light-on-surface">
              Report title
            </label>
            <input
              id="report-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Dec 2026 Consolidated Package"
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="report-scope" className="font-label text-label-lg text-light-on-surface">
              Module scope
            </label>
            <select
              id="report-scope"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              <option value="All 4 modules">All 4 modules</option>
              <option value="Campaigns & ROI">Campaigns &amp; ROI</option>
              <option value="SEO & Websites">SEO &amp; Websites</option>
              <option value="Real-Estate CRM">Real-Estate CRM</option>
            </select>
          </div>
          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
            >
              {submitting ? 'Generating…' : 'Generate report'}
            </button>
          </div>
        </form>
      </Modal>
    </SidebarLayout>
  );
};

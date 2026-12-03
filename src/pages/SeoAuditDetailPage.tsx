import React, { useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { Modal } from '../components/Modal';
import { SidebarLayout } from '../components/SidebarLayout';
import { addWebsiteKeyword, logReportExport } from '../lib/api';
import { downloadTextFile } from '../lib/formatters';
import { AppRoute } from '../routes';
import { WorkspaceSnapshot } from '../types';

interface SeoAuditDetailPageProps {
  snapshot: WorkspaceSnapshot;
  websiteId: string;
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onSwitchWorkspace: (tenantId: string) => void;
  onSignOut: () => void;
  onSnapshotUpdate: (next: WorkspaceSnapshot) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const SeoAuditDetailPage: React.FC<SeoAuditDetailPageProps> = ({
  snapshot,
  websiteId,
  route,
  onNavigate,
  onSwitchWorkspace,
  onSignOut,
  onSnapshotUpdate,
  onNotify,
}) => {
  const site = snapshot.websites.find((w) => w.id === websiteId) ?? snapshot.websites[0];
  const [kwModalOpen, setKwModalOpen] = useState(false);
  const [phrase, setPhrase] = useState('');
  const [targetUrl, setTargetUrl] = useState('/projects/');
  const [submitting, setSubmitting] = useState(false);

  if (!site) {
    return null;
  }

  const audit = site.latestAudit;

  const handleExportAudit = async () => {
    try {
      const lines = [
        `MarketEdge 360 — SEO Audit Report`,
        `Domain: ${site.domain}`,
        `Audit ID: ${audit.auditNumber}`,
        `Date: ${audit.date}`,
        `Status: ${audit.status}`,
        `Rule-Based Score: ${audit.score != null ? `${audit.score}/100` : 'Unavailable'}`,
        `Crawl Coverage: ${audit.crawlSummary}`,
        audit.limitationNote ? `Limitation: ${audit.limitationNote}` : `Limitation: None`,
        ``,
        `Severity,Category,Page URL,Status,Description`,
        ...audit.issues.map(
          (i) => `"${i.severity}","${i.category}","${i.pageUrl}","${i.status}","${i.description.replace(/"/g, '""')}"`
        ),
      ];
      const next = await logReportExport(`${site.domain} ${audit.auditNumber} Audit CSV`);
      onSnapshotUpdate(next);
      downloadTextFile(`${site.domain}-${audit.auditNumber.replace('#', '')}.csv`, lines.join('\n'));
      onNotify('Audit report exported and logged.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Export failed.', true);
    }
  };

  const handleAddKeyword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const next = await addWebsiteKeyword(site.id, phrase, targetUrl);
      onSnapshotUpdate(next);
      setPhrase('');
      setTargetUrl('/projects/');
      setKwModalOpen(false);
      onNotify('Target keyword added.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not add keyword.', true);
    } finally {
      setSubmitting(false);
    }
  };

  const statusBadgeClass =
    audit.status === 'Completed'
      ? 'bg-success-container text-on-success-container'
      : audit.status === 'Partial'
        ? 'bg-warning-container text-on-warning-container'
        : 'bg-light-surface-container text-light-on-surface-variant';

  const header = (
    <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md lg:px-gutter-xl py-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
      <div className="flex flex-col gap-gutter-xs">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'seo' })}
          className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-primary hover:underline w-fit"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to SEO &amp; Websites</span>
        </button>
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          Audit {audit.auditNumber} · {site.domain}
        </h1>
      </div>
      <button
        type="button"
        onClick={handleExportAudit}
        className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low"
      >
        Export audit report
      </button>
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
      {/* Score & Historical Comparison Strip */}
      <section aria-label="Audit score and comparison" className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-title text-title-md text-light-on-surface">Rule-based score</h2>
            <span className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm whitespace-nowrap ${statusBadgeClass}`}>
              {audit.status}
            </span>
          </div>
          <p className="font-headline text-display-lg-mobile lg:text-display-lg text-light-on-surface tabular-nums">
            {audit.score != null ? `${audit.score} / 100` : 'Unavailable'}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            {audit.scoreDeltaText}
          </p>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <h2 className="font-title text-title-md text-light-on-surface">Crawl coverage</h2>
          <p className="font-headline text-display-lg-mobile lg:text-display-lg text-light-on-surface tabular-nums">
            {audit.pagesCrawled} / {audit.pagesTotal}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {audit.limitationNote ?? 'Public HTML pages · HTTPS enforced'}
          </p>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <h2 className="font-title text-title-md text-light-on-surface">History delta</h2>
          <p className="font-headline text-display-lg-mobile lg:text-display-lg text-success tabular-nums">
            {audit.historyDeltaHighlight}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            {audit.historyDeltaSummary}
          </p>
        </article>
      </section>

      {/* Target Keywords & Notes (FR-SEO-08) */}
      <section
        aria-label="Target keywords"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
      >
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Tracked target keywords
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Manual keyword targets and page mapping (no external rank claim in MVP)
            </p>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <span className="px-gutter-sm py-gutter-xs rounded-xs bg-light-surface-container text-light-on-surface-variant font-label text-label-sm whitespace-nowrap">
              User-entered
            </span>
            <button
              type="button"
              onClick={() => setKwModalOpen(true)}
              className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded border border-light-outline-variant font-label text-label-sm text-light-primary hover:bg-light-surface-container-low whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add keyword</span>
            </button>
          </div>
        </header>

        <div className="w-full overflow-x-auto bg-light-surface-container-lowest border border-light-outline-variant rounded">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Keyword phrase
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Target URL
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  On-page status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {audit.keywords.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-gutter-md py-gutter-md font-body text-body-sm text-light-on-surface-variant">
                    No target keywords recorded yet for {site.domain}.
                  </td>
                </tr>
              ) : (
                audit.keywords.map((kw) => (
                  <tr key={kw.id}>
                    <td className="px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-surface whitespace-nowrap">
                      {kw.phrase}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface whitespace-nowrap">
                      {kw.targetUrl}
                    </td>
                    <td
                      className={`px-gutter-md py-gutter-sm font-body text-body-sm whitespace-nowrap ${
                        kw.onPageStatus.toLowerCase().includes('aligned')
                          ? 'text-success'
                          : 'text-light-secondary'
                      }`}
                    >
                      {kw.onPageStatus}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={kwModalOpen}
        title="Add tracked target keyword"
        subtitle="Associate a target search phrase with a page on this website"
        onClose={() => setKwModalOpen(false)}
      >
        <form onSubmit={handleAddKeyword} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="kw-phrase" className="font-label text-label-lg text-light-on-surface">
              Keyword phrase
            </label>
            <input
              id="kw-phrase"
              type="text"
              value={phrase}
              onChange={(e) => setPhrase(e.target.value)}
              placeholder="e.g. 3 BHK flats College Road Nashik"
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="kw-url" className="font-label text-label-lg text-light-on-surface">
              Target page path
            </label>
            <input
              id="kw-url"
              type="text"
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <button
              type="button"
              onClick={() => setKwModalOpen(false)}
              className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
            >
              {submitting ? 'Saving…' : 'Save keyword'}
            </button>
          </div>
        </form>
      </Modal>
    </SidebarLayout>
  );
};

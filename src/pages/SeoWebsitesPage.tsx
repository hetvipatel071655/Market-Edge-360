import React, { useState } from 'react';
import { Play } from 'lucide-react';
import { Modal } from '../components/Modal';
import { SidebarLayout } from '../components/SidebarLayout';
import { addWebsite, runWebsiteAudit, updateSeoIssueStatus } from '../lib/api';
import { AppRoute } from '../routes';
import { IssueStatus, WorkspaceSnapshot } from '../types';

interface SeoWebsitesPageProps {
  snapshot: WorkspaceSnapshot;
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onSwitchWorkspace: (tenantId: string) => void;
  onSignOut: () => void;
  onSnapshotUpdate: (next: WorkspaceSnapshot) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const SeoWebsitesPage: React.FC<SeoWebsitesPageProps> = ({
  snapshot,
  route,
  onNavigate,
  onSwitchWorkspace,
  onSignOut,
  onSnapshotUpdate,
  onNotify,
}) => {
  const [selectedSiteId, setSelectedSiteId] = useState(snapshot.websites[0]?.id ?? '');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newUrl, setNewUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeSite =
    snapshot.websites.find((w) => w.id === selectedSiteId) ?? snapshot.websites[0];

  const handleAddWebsite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const next = await addWebsite(newUrl);
      onSnapshotUpdate(next);
      const newest = next.websites[next.websites.length - 1];
      if (newest) setSelectedSiteId(newest.id);
      setNewUrl('');
      setAddModalOpen(false);
      onNotify('Website registered and queued for SEO audit.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not add website.', true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRunAudit = async () => {
    if (!activeSite) return;
    setSubmitting(true);
    try {
      const next = await runWebsiteAudit(activeSite.id);
      onSnapshotUpdate(next);
      onNotify(`Audit completed for ${activeSite.domain}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to run SEO audit.', true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCycleIssueStatus = async (issueId: string, current: IssueStatus) => {
    if (!activeSite) return;
    const nextStatus: IssueStatus =
      current === 'Open' ? 'In progress' : current === 'In progress' ? 'Resolved' : 'Open';
    try {
      const next = await updateSeoIssueStatus(activeSite.id, issueId, nextStatus);
      onSnapshotUpdate(next);
      onNotify(`Issue marked ${nextStatus}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update issue.', true);
    }
  };

  const header = (
    <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md lg:px-gutter-xl py-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">SEO &amp; Websites</h1>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Registered domains, deterministic on-page &amp; technical checks, and audit history
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-gutter-sm">
        <button
          type="button"
          onClick={() => setAddModalOpen(true)}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low"
        >
          Add website
        </button>
        <button
          type="button"
          disabled={submitting || !activeSite}
          onClick={handleRunAudit}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change hover:bg-light-primary-container disabled:opacity-60"
        >
          <Play className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>{submitting ? 'Running…' : 'Run SEO audit'}</span>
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
      {/* Registered Websites Registry */}
      <section aria-label="Registered websites" className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
        {snapshot.websites.map((site) => {
          const isSelected = activeSite?.id === site.id;
          const statusBadgeClass =
            site.latestAudit.status === 'Completed'
              ? 'bg-success-container text-on-success-container'
              : site.latestAudit.status === 'Partial'
                ? 'bg-warning-container text-on-warning-container'
                : site.latestAudit.status === 'Failed'
                  ? 'bg-light-error-container text-light-on-error-container'
                  : 'bg-light-surface-container text-light-on-surface-variant';
          return (
            <article
              key={site.id}
              onClick={() => setSelectedSiteId(site.id)}
              className={`h-full bg-light-surface-container-lowest rounded p-gutter-lg flex flex-col justify-between gap-gutter-md cursor-pointer transition-colors ${
                isSelected
                  ? 'border-2 border-light-primary'
                  : 'border border-light-outline-variant hover:border-light-outline'
              }`}
            >
              <header className="flex items-start justify-between gap-gutter-sm">
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate({ page: 'seo-detail', websiteId: site.id });
                    }}
                    className={`font-mono text-mono-sm truncate hover:underline text-left ${
                      isSelected ? 'text-light-primary' : 'text-light-on-surface'
                    }`}
                  >
                    {site.domain}
                  </button>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Audit {site.latestAudit.auditNumber} · {site.latestAudit.date}
                  </p>
                </div>
                <span
                  role="status"
                  className={`inline-flex items-center shrink-0 whitespace-nowrap px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm ${statusBadgeClass}`}
                >
                  {site.latestAudit.status}
                </span>
              </header>
              <div className="flex items-baseline justify-between gap-gutter-sm">
                <span
                  className={`font-headline text-display-lg-mobile lg:text-display-lg tabular-nums ${
                    site.latestAudit.score != null
                      ? 'text-light-on-surface'
                      : 'text-light-on-surface-variant'
                  }`}
                >
                  {site.latestAudit.score != null ? site.latestAudit.score : '—'}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNavigate({ page: 'seo-detail', websiteId: site.id });
                  }}
                  className={`font-body text-body-sm tabular-nums hover:underline text-right ${
                    site.latestAudit.status === 'Partial'
                      ? 'text-light-secondary'
                      : 'text-light-on-surface-variant'
                  }`}
                >
                  {site.latestAudit.crawlSummary}
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {/* Audit Detail & Rule-Based Findings */}
      {activeSite && (
        <section
          aria-label="SEO audit issues"
          className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
        >
          <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
            <div>
              <div className="flex items-center gap-gutter-sm">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Open issues — {activeSite.domain}
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'seo-detail', websiteId: activeSite.id })}
                  className="font-label text-label-sm text-light-primary hover:underline whitespace-nowrap"
                >
                  View full audit →
                </button>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Explainable rule-based score: Title (20%), Meta (15%), Headings (15%), Alt text (20%), HTTPS/Links (30%) · Observed {activeSite.latestAudit.date}
              </p>
            </div>
            <span
              role="status"
              className="inline-flex items-center shrink-0 whitespace-nowrap px-gutter-sm py-gutter-xs rounded-xs bg-light-surface-container text-light-on-surface-variant font-label text-label-sm"
            >
              Rule-based
            </span>
          </header>

          {activeSite.latestAudit.issues.length === 0 ? (
            <div className="p-gutter-lg rounded border border-light-outline-variant bg-light-surface-container-low flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
              <p className="font-body text-body-md text-light-on-surface-variant">
                {activeSite.latestAudit.status === 'Queued'
                  ? `Audit ${activeSite.latestAudit.auditNumber} is queued. Run the rule-based SEO check to inspect pages.`
                  : 'No open SEO findings recorded in the latest audit.'}
              </p>
              <button
                type="button"
                onClick={handleRunAudit}
                className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg whitespace-nowrap"
              >
                Run check now
              </button>
            </div>
          ) : (
            <div className="w-full overflow-x-auto border border-light-outline-variant rounded">
              <table className="w-full text-left border-collapse">
                <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                  <tr>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                      Severity
                    </th>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                      Category
                    </th>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                      Page URL
                    </th>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                      Finding &amp; suggested action
                    </th>
                    <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {activeSite.latestAudit.issues.map((issue) => {
                    const sevClass =
                      issue.severity === 'High'
                        ? 'bg-light-error-container text-light-on-error-container'
                        : issue.severity === 'Medium'
                          ? 'bg-warning-container text-on-warning-container'
                          : 'bg-light-surface-container text-light-on-surface-variant';
                    const statusClass =
                      issue.status === 'Resolved'
                        ? 'text-success'
                        : issue.status === 'In progress'
                          ? 'text-light-primary'
                          : 'text-light-on-surface';
                    return (
                      <tr key={issue.id}>
                        <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                          <span className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm ${sevClass}`}>
                            {issue.severity}
                          </span>
                        </td>
                        <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface whitespace-nowrap">
                          {issue.category}
                        </td>
                        <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface whitespace-nowrap">
                          {issue.pageUrl}
                        </td>
                        <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant">
                          {issue.description}
                        </td>
                        <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleCycleIssueStatus(issue.id, issue.status)}
                            title="Click to update remediation status"
                            className={`font-label text-label-sm hover:underline ${statusClass}`}
                          >
                            {issue.status}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <Modal
        open={addModalOpen}
        title="Add website"
        subtitle={`Plan quota: ${snapshot.websites.filter((w) => w.status !== 'Archived').length} / ${snapshot.workspace.plan.maxWebsites} websites (${snapshot.workspace.plan.name})`}
        onClose={() => setAddModalOpen(false)}
      >
        <form onSubmit={handleAddWebsite} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="website-url" className="font-label text-label-lg text-light-on-surface">
              Public website URL
            </label>
            <input
              id="website-url"
              type="text"
              value={newUrl}
              onChange={(e) => setNewUrl(e.target.value)}
              placeholder="https://examplebuilders.in"
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
            >
              {submitting ? 'Saving…' : 'Register website'}
            </button>
          </div>
        </form>
      </Modal>
    </SidebarLayout>
  );
};

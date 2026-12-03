import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { Modal } from '../components/Modal';
import { SidebarLayout } from '../components/SidebarLayout';
import { addCompetitor, addCompetitorObservation } from '../lib/api';
import { AppRoute } from '../routes';
import { WorkspaceSnapshot } from '../types';

interface CompetitorsPageProps {
  snapshot: WorkspaceSnapshot;
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onSwitchWorkspace: (tenantId: string) => void;
  onSignOut: () => void;
  onSnapshotUpdate: (next: WorkspaceSnapshot) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const CompetitorsPage: React.FC<CompetitorsPageProps> = ({
  snapshot,
  route,
  onNavigate,
  onSwitchWorkspace,
  onSignOut,
  onSnapshotUpdate,
  onNotify,
}) => {
  const [compModalOpen, setCompModalOpen] = useState(false);
  const [obsModalOpen, setObsModalOpen] = useState(false);
  const [domainInput, setDomainInput] = useState('');
  const [scoreInput, setScoreInput] = useState('');
  const [adsInput, setAdsInput] = useState('');
  const [crawlBlocked, setCrawlBlocked] = useState(false);
  const [obsTitle, setObsTitle] = useState('');
  const [obsNote, setObsNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleAddCompetitor = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const next = await addCompetitor({
        domain: domainInput,
        onPageScore: scoreInput.trim() ? Number(scoreInput) : null,
        activeAdsLabel: adsInput.trim() || 'Not entered',
        crawlBlocked,
      });
      onSnapshotUpdate(next);
      setDomainInput('');
      setScoreInput('');
      setAdsInput('');
      setCrawlBlocked(false);
      setCompModalOpen(false);
      onNotify('Competitor added to comparison set.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to add competitor.', true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddObservation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const next = await addCompetitorObservation(obsTitle, obsNote);
      onSnapshotUpdate(next);
      setObsTitle('');
      setObsNote('');
      setObsModalOpen(false);
      onNotify('Observation note recorded with provenance.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save observation.', true);
    } finally {
      setSubmitting(false);
    }
  };

  const header = (
    <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md lg:px-gutter-xl py-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Competitor intelligence</h1>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Public signal comparison and manual observations with explicit provenance and timestamps
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-gutter-sm">
        <button
          type="button"
          onClick={() => setObsModalOpen(true)}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low"
        >
          Add observation
        </button>
        <button
          type="button"
          onClick={() => setCompModalOpen(true)}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change hover:bg-light-primary-container"
        >
          <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>Add competitor</span>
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
      {/* Comparison Matrix */}
      <section
        aria-label="Competitor comparison matrix"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
      >
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Comparison set: {snapshot.competitors[0]?.comparisonSet ?? snapshot.workspace.name}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Public signals refreshed 02 Dec 2026 · Blocked sites remain Unavailable, never zero
            </p>
          </div>
          <span
            role="status"
            className="inline-flex items-center shrink-0 whitespace-nowrap px-gutter-sm py-gutter-xs rounded-xs bg-light-surface-container text-light-on-surface-variant font-label text-label-sm"
          >
            Provenance
          </span>
        </header>

        <div className="w-full overflow-x-auto bg-light-surface-container-lowest border border-light-outline-variant rounded">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Organization / Domain
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  On-page score
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  HTTPS &amp; Schema
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Active ad creatives
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Source
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {snapshot.competitors.map((comp) => {
                const sourceClass =
                  comp.source === 'Observed'
                    ? 'bg-success-container text-on-success-container'
                    : comp.source === 'Blocked'
                      ? 'bg-warning-container text-on-warning-container'
                      : 'bg-light-surface-container text-light-on-surface-variant';
                return (
                  <tr key={comp.id} className={comp.isOwnSite ? 'bg-light-surface-container-low' : ''}>
                    <td
                      className={`px-gutter-md py-gutter-sm whitespace-nowrap ${
                        comp.isOwnSite
                          ? 'font-label text-label-lg text-light-primary'
                          : 'font-body text-body-sm text-light-on-surface'
                      }`}
                    >
                      {comp.domain}
                    </td>
                    <td
                      className={`px-gutter-md py-gutter-sm font-body text-body-sm tabular-nums whitespace-nowrap ${
                        comp.source === 'Blocked' ? 'text-light-secondary' : 'text-light-on-surface'
                      }`}
                    >
                      {comp.onPageLabel}
                    </td>
                    <td
                      className={`px-gutter-md py-gutter-sm font-body text-body-sm whitespace-nowrap ${
                        comp.httpsSchema.includes('RealEstateAgent') || comp.httpsSchema.includes('Organization')
                          ? 'text-success'
                          : comp.httpsSchema === 'Unavailable'
                            ? 'text-light-on-surface-variant'
                            : 'text-light-on-surface'
                      }`}
                    >
                      {comp.httpsSchema}
                    </td>
                    <td
                      className={`px-gutter-md py-gutter-sm font-body text-body-sm tabular-nums whitespace-nowrap ${
                        comp.activeAdsLabel === 'Not entered'
                          ? 'text-light-on-surface-variant'
                          : 'text-light-on-surface'
                      }`}
                    >
                      {comp.activeAdsLabel}
                    </td>
                    <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                      <span className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm ${sourceClass}`}>
                        {comp.source}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Manual Observation Log */}
      <section aria-label="Observation notes" className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
        {snapshot.observations.map((obs) => (
          <article
            key={obs.id}
            className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-sm"
          >
            <header className="flex items-start justify-between gap-gutter-sm">
              <h3 className="font-title text-title-md text-light-on-surface">{obs.title}</h3>
              <span
                className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm whitespace-nowrap ${
                  obs.provenance === 'Observed'
                    ? 'bg-warning-container text-on-warning-container'
                    : 'bg-light-surface-container text-light-on-surface-variant'
                }`}
              >
                {obs.provenance}
              </span>
            </header>
            <p className="font-body text-body-md text-light-on-surface-variant">{obs.note}</p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {obs.author === 'System check' ? 'System check' : `Recorded by ${obs.author}`} · {obs.date}
            </p>
          </article>
        ))}
      </section>

      {/* Add Competitor Modal */}
      <Modal
        open={compModalOpen}
        title="Add competitor"
        subtitle="Record a competitor domain and public observations without inferring private analytics"
        onClose={() => setCompModalOpen(false)}
      >
        <form onSubmit={handleAddCompetitor} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="comp-domain" className="font-label text-label-lg text-light-on-surface">
              Competitor website URL
            </label>
            <input
              id="comp-domain"
              type="text"
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="https://competitorbuilders.in"
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="comp-score" className="font-label text-label-lg text-light-on-surface">
                Public on-page score (optional)
              </label>
              <input
                id="comp-score"
                type="number"
                min={0}
                max={100}
                disabled={crawlBlocked}
                value={scoreInput}
                onChange={(e) => setScoreInput(e.target.value)}
                placeholder="0–100"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none disabled:bg-light-surface-container-low"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="comp-ads" className="font-label text-label-lg text-light-on-surface">
                Active ad creatives (Ad Library)
              </label>
              <input
                id="comp-ads"
                type="text"
                value={adsInput}
                onChange={(e) => setAdsInput(e.target.value)}
                placeholder="e.g. 6 active (Meta Ad Lib)"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-gutter-sm font-body text-body-sm text-light-on-surface">
            <input
              type="checkbox"
              checked={crawlBlocked}
              onChange={(e) => setCrawlBlocked(e.target.checked)}
              className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
            />
            <span>Automated crawl blocked (marks public score as Unavailable)</span>
          </label>

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <button
              type="button"
              onClick={() => setCompModalOpen(false)}
              className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
            >
              {submitting ? 'Saving…' : 'Add competitor'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Observation Modal */}
      <Modal
        open={obsModalOpen}
        title="Add observation note"
        subtitle="Manual observations are explicitly tagged User-entered with author and date"
        onClose={() => setObsModalOpen(false)}
      >
        <form onSubmit={handleAddObservation} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="obs-title" className="font-label text-label-lg text-light-on-surface">
              Subject / Competitor
            </label>
            <input
              id="obs-title"
              type="text"
              value={obsTitle}
              onChange={(e) => setObsTitle(e.target.value)}
              placeholder="e.g. Panchavati Homes — Festive Offer"
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="obs-note" className="font-label text-label-lg text-light-on-surface">
              Observation details
            </label>
            <textarea
              id="obs-note"
              rows={3}
              value={obsNote}
              onChange={(e) => setObsNote(e.target.value)}
              placeholder="Describe observed landing page changes, ad copy, or pricing structure..."
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <button
              type="button"
              onClick={() => setObsModalOpen(false)}
              className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
            >
              {submitting ? 'Saving…' : 'Save observation'}
            </button>
          </div>
        </form>
      </Modal>
    </SidebarLayout>
  );
};

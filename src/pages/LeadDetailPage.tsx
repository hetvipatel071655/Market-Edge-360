import React, { useState } from 'react';
import { AlertTriangle, ArrowLeft, Calendar } from 'lucide-react';
import { Modal } from '../components/Modal';
import { SidebarLayout } from '../components/SidebarLayout';
import { logLeadFollowup, updateLeadStage } from '../lib/api';
import { AppRoute } from '../routes';
import { LeadStage, WorkspaceSnapshot } from '../types';

interface LeadDetailPageProps {
  snapshot: WorkspaceSnapshot;
  route: AppRoute;
  leadId: string;
  onNavigate: (route: AppRoute) => void;
  onSwitchWorkspace: (tenantId: string) => void;
  onSignOut: () => void;
  onSnapshotUpdate: (next: WorkspaceSnapshot) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const STAGES: LeadStage[] = ['New', 'Contacted', 'Qualified', 'Converted', 'Lost'];

export const LeadDetailPage: React.FC<LeadDetailPageProps> = ({
  snapshot,
  route,
  leadId,
  onNavigate,
  onSwitchWorkspace,
  onSignOut,
  onSnapshotUpdate,
  onNotify,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [followupTitle, setFollowupTitle] = useState('');
  const [followupNotes, setFollowupNotes] = useState('');
  const [resolveOverdue, setResolveOverdue] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const lead = snapshot.leads.find((l) => l.id === leadId) ?? snapshot.leads[0];

  if (!lead) {
    return (
      <SidebarLayout
        snapshot={snapshot}
        route={route}
        onNavigate={onNavigate}
        onSwitchWorkspace={onSwitchWorkspace}
        onSignOut={onSignOut}
        header={
          <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md lg:px-gutter-xl py-gutter-md">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'crm' })}
              className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-primary hover:underline"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to Real-Estate CRM</span>
            </button>
            <h1 className="font-headline text-headline-lg text-light-on-surface mt-gutter-xs">Lead not found</h1>
          </header>
        }
      >
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg">
          <p className="font-body text-body-md text-light-on-surface-variant">
            No lead record exists in this workspace.
          </p>
        </div>
      </SidebarLayout>
    );
  }

  const handleStageChange = async (nextStage: string) => {
    try {
      const next = await updateLeadStage(lead.id, nextStage);
      onSnapshotUpdate(next);
      onNotify(`Lead stage updated to ${nextStage}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update stage.', true);
    }
  };

  const handleLogFollowup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const next = await logLeadFollowup(lead.id, {
        title: followupTitle,
        notes: followupNotes,
        resolveOverdue,
      });
      onSnapshotUpdate(next);
      setFollowupTitle('');
      setFollowupNotes('');
      setModalOpen(false);
      onNotify('Follow-up activity logged to timeline.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to log follow-up.', true);
    } finally {
      setSubmitting(false);
    }
  };

  const header = (
    <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md lg:px-gutter-xl py-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
      <div className="flex flex-col gap-gutter-xs">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'crm' })}
          className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-primary hover:underline w-fit"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Real-Estate CRM</span>
        </button>
        <h1 className="font-headline text-headline-lg text-light-on-surface">
          {lead.name} · Lead #{lead.leadNumber}
        </h1>
      </div>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change hover:bg-light-primary-container"
      >
        <Calendar className="w-[18px] h-[18px]" aria-hidden="true" />
        <span>Log follow-up</span>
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
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-lg items-start">
        {/* Lead Profile & Attribution */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex items-start justify-between gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-light-on-surface">Lead summary</h2>
            <span
              className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm whitespace-nowrap ${
                lead.isOverdue
                  ? 'bg-light-error-container text-light-on-error-container'
                  : lead.stage === 'Converted'
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-light-surface-container text-light-on-surface-variant'
              }`}
            >
              {lead.isOverdue ? lead.followUpText : lead.followUpText}
            </span>
          </header>

          {lead.possibleDuplicateOf && (
            <div className="flex items-start gap-gutter-sm rounded border border-warning/30 bg-warning-container p-gutter-sm text-on-warning-container">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="font-body text-body-sm">
                Flagged possible duplicate of {lead.possibleDuplicateOf}. Preserved as a separate record for review.
              </p>
            </div>
          )}

          <dl className="flex flex-col gap-gutter-sm">
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">Property</dt>
              <dd className="font-body text-body-md text-light-on-surface">{lead.propertyLabel}</dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">Campaign attribution</dt>
              <dd className="font-body text-body-md text-light-on-surface">{lead.sourceCampaign}</dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">Assigned executive</dt>
              <dd className="font-body text-body-md text-light-on-surface">{lead.assignee}</dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">Contact details</dt>
              <dd className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                {lead.phone} · {lead.email}
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-light-on-surface-variant">Current stage</dt>
              <dd className="mt-gutter-xs">
                <label htmlFor="lead-stage-select" className="sr-only">
                  Update pipeline stage
                </label>
                <select
                  id="lead-stage-select"
                  value={lead.stage}
                  onChange={(e) => handleStageChange(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs font-label text-label-lg text-light-primary focus:border-light-primary focus:outline-none"
                >
                  {STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </dd>
            </div>
          </dl>
        </article>

        {/* Follow-up & Stage History */}
        <section
          aria-label="Follow-up timeline"
          className="lg:col-span-2 bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
        >
          <h2 className="font-headline text-headline-md text-light-on-surface">Activity &amp; stage history</h2>
          <div className="divide-y divide-light-outline-variant border border-light-outline-variant rounded">
            {lead.activities.map((act) => {
              const badgeClass =
                act.badgeVariant === 'error'
                  ? 'bg-light-error-container text-light-on-error-container'
                  : act.badgeVariant === 'success'
                    ? 'bg-success-container text-on-success-container'
                    : act.badgeVariant === 'warning'
                      ? 'bg-warning-container text-on-warning-container'
                      : 'bg-light-surface-container text-light-on-surface-variant';
              return (
                <div key={act.id} className="p-gutter-md flex items-start justify-between gap-gutter-md">
                  <div>
                    <p className="font-label text-label-lg text-light-on-surface">{act.title}</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">{act.meta}</p>
                  </div>
                  <span className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm whitespace-nowrap ${badgeClass}`}>
                    {act.badgeLabel}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Log Follow-up Modal */}
      <Modal
        open={modalOpen}
        title="Log follow-up activity"
        subtitle={`Record contact attempt or scheduled task for ${lead.name}`}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleLogFollowup} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="followup-title" className="font-label text-label-lg text-light-on-surface">
              Activity summary
            </label>
            <input
              id="followup-title"
              type="text"
              value={followupTitle}
              onChange={(e) => setFollowupTitle(e.target.value)}
              placeholder="e.g. Site visit confirmed for Saturday 11:00 IST"
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="followup-notes" className="font-label text-label-lg text-light-on-surface">
              Notes (optional)
            </label>
            <textarea
              id="followup-notes"
              rows={3}
              value={followupNotes}
              onChange={(e) => setFollowupNotes(e.target.value)}
              placeholder="Budget discussion, unit preference, or next reminder..."
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>

          {lead.isOverdue && (
            <label className="flex items-center gap-gutter-sm font-body text-body-sm text-light-on-surface">
              <input
                type="checkbox"
                checked={resolveOverdue}
                onChange={(e) => setResolveOverdue(e.target.checked)}
                className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
              />
              <span>Resolve overdue follow-up alert</span>
            </label>
          )}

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
              {submitting ? 'Logging…' : 'Log follow-up'}
            </button>
          </div>
        </form>
      </Modal>
    </SidebarLayout>
  );
};

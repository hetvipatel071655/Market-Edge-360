import React, { useMemo, useState } from 'react';
import { AlertTriangle, UserPlus } from 'lucide-react';
import { Modal } from '../components/Modal';
import { SidebarLayout } from '../components/SidebarLayout';
import { addProperty, captureLead } from '../lib/api';
import { AppRoute } from '../routes';
import { LeadStage, WorkspaceSnapshot } from '../types';

interface RealEstateCrmPageProps {
  snapshot: WorkspaceSnapshot;
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onSwitchWorkspace: (tenantId: string) => void;
  onSignOut: () => void;
  onSnapshotUpdate: (next: WorkspaceSnapshot) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const STAGES: LeadStage[] = ['New', 'Contacted', 'Qualified', 'Converted', 'Lost'];

export const RealEstateCrmPage: React.FC<RealEstateCrmPageProps> = ({
  snapshot,
  route,
  onNavigate,
  onSwitchWorkspace,
  onSignOut,
  onSnapshotUpdate,
  onNotify,
}) => {
  const [stageFilter, setStageFilter] = useState<'All' | LeadStage>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [propertyModalOpen, setPropertyModalOpen] = useState(false);
  const [leadModalOpen, setLeadModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Add Property state
  const [propName, setPropName] = useState('');
  const [propCategory, setPropCategory] = useState<'Residential' | 'Commercial'>('Residential');
  const [propSpec, setPropSpec] = useState('');
  const [propLocation, setPropLocation] = useState('');
  const [propStatus, setPropStatus] = useState<'Available' | 'Reserved' | 'Sold'>('Available');
  const [propUnits, setPropUnits] = useState('4');

  // Capture Lead state
  const availableProps = useMemo(
    () => snapshot.properties.filter((p) => p.status !== 'Inactive'),
    [snapshot.properties]
  );
  const salesAssignees = useMemo(
    () => snapshot.teamMembers.filter((m) => m.status !== 'Deactivated'),
    [snapshot.teamMembers]
  );

  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadPropertyId, setLeadPropertyId] = useState(availableProps[0]?.id ?? '');
  const [leadSource, setLeadSource] = useState('Meta Lead Gen');
  const [leadAssignee, setLeadAssignee] = useState(
    salesAssignees.find((m) => m.role === 'Sales Executive')?.name ?? salesAssignees[0]?.name ?? ''
  );

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return snapshot.leads.filter((l) => {
      if (stageFilter !== 'All' && l.stage !== stageFilter) return false;
      if (
        q &&
        !l.name.toLowerCase().includes(q) &&
        !l.propertyLabel.toLowerCase().includes(q) &&
        !l.sourceCampaign.toLowerCase().includes(q) &&
        !l.assignee.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [snapshot.leads, stageFilter, searchQuery]);

  const handleAddProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const next = await addProperty({
        name: propName,
        category: propCategory,
        unitSpec: propSpec,
        location: propLocation,
        status: propStatus,
        unitsOpen: Number(propUnits),
      });
      onSnapshotUpdate(next);
      setPropName('');
      setPropSpec('');
      setPropLocation('');
      setPropUnits('4');
      setPropertyModalOpen(false);
      onNotify('Property inventory record added.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to add property.', true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCaptureLead = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const next = await captureLead({
        name: leadName,
        phone: leadPhone,
        email: leadEmail,
        propertyId: leadPropertyId,
        sourceCampaign: leadSource,
        assignee: leadAssignee,
      });
      onSnapshotUpdate(next);
      const newest = next.leads[0];
      setLeadName('');
      setLeadPhone('');
      setLeadEmail('');
      setLeadModalOpen(false);
      if (newest?.possibleDuplicateOf) {
        onNotify(`Lead saved & flagged as possible duplicate of ${newest.possibleDuplicateOf}.`);
      } else {
        onNotify('Lead captured and assigned.');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to capture lead.', true);
    } finally {
      setSubmitting(false);
    }
  };

  const header = (
    <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md lg:px-gutter-xl py-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Real-Estate CRM</h1>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Property inventory, source-attributed leads, sales assignments, and follow-up compliance
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-gutter-sm">
        <button
          type="button"
          onClick={() => setPropertyModalOpen(true)}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low"
        >
          <span>Add property</span>
        </button>
        <button
          type="button"
          onClick={() => {
            if (!leadPropertyId && availableProps[0]) setLeadPropertyId(availableProps[0].id);
            setLeadModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change hover:bg-light-primary-container"
        >
          <UserPlus className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>Capture lead</span>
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
      {/* Pipeline Funnel Counts */}
      <section aria-label="Lead pipeline stages" className="grid grid-cols-2 sm:grid-cols-5 gap-gutter-md">
        {STAGES.map((stage) => {
          const isConverted = stage === 'Converted';
          const isSelected = stageFilter === stage;
          const count = snapshot.funnelCounts[stage];
          return (
            <button
              key={stage}
              type="button"
              onClick={() => setStageFilter((prev) => (prev === stage ? 'All' : stage))}
              aria-pressed={isSelected}
              className={`text-left rounded p-gutter-md border transition-colors ${
                isConverted
                  ? 'bg-success-container border-light-outline-variant'
                  : 'bg-light-surface-container-lowest border-light-outline-variant hover:bg-light-surface-container-low'
              } ${isSelected ? 'ring-2 ring-light-primary' : ''}`}
            >
              <p
                className={`font-label text-label-sm ${
                  isConverted ? 'text-on-success-container' : 'text-light-on-surface-variant'
                }`}
              >
                {stage}
              </p>
              <p
                className={`font-headline text-headline-lg tabular-nums ${
                  isConverted
                    ? 'text-on-success-container'
                    : stage === 'Lost'
                      ? 'text-light-on-surface-variant'
                      : 'text-light-on-surface'
                }`}
              >
                {count}
              </p>
            </button>
          );
        })}
      </section>

      {/* Lead Inbox Table */}
      <section
        aria-label="Lead inbox"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
      >
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">Lead inbox &amp; follow-ups</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Potential duplicate inquiries are flagged for review, never silently merged
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <input
              type="search"
              aria-label="Search leads"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search lead, property, source..."
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
            />
            {stageFilter !== 'All' && (
              <button
                type="button"
                onClick={() => setStageFilter('All')}
                className="px-gutter-sm py-gutter-xs rounded border border-light-outline-variant font-label text-label-sm text-light-primary hover:bg-light-surface-container-low whitespace-nowrap"
              >
                Stage: {stageFilter} ×
              </button>
            )}
            <span
              role="status"
              className="inline-flex items-center shrink-0 whitespace-nowrap px-gutter-sm py-gutter-xs rounded-xs bg-light-error-container text-light-on-error-container font-label text-label-sm tabular-nums"
            >
              {snapshot.funnelCounts.overdueCount} overdue
            </span>
          </div>
        </header>

        <div className="w-full overflow-x-auto border border-light-outline-variant rounded">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Lead
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Property
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Source / Campaign
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Assignee
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Stage
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Follow-up
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {filteredLeads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-gutter-md py-gutter-lg text-center font-body text-body-sm text-light-on-surface-variant">
                    No leads match the selected filter.
                  </td>
                </tr>
              ) : (
                filteredLeads.map((lead) => {
                  const stageBadgeClass =
                    lead.stage === 'Converted'
                      ? 'bg-success-container text-on-success-container'
                      : lead.stage === 'Lost'
                        ? 'bg-light-surface-container-low text-light-on-surface-variant'
                        : 'bg-light-surface-container text-light-on-surface';

                  return (
                    <tr key={lead.id} className="hover:bg-light-surface-container-low/50 transition-colors">
                      <td className="px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-surface whitespace-nowrap">
                        <div className="flex items-center gap-gutter-sm">
                          <button
                            type="button"
                            onClick={() => onNavigate({ page: 'lead-detail', leadId: lead.id })}
                            className="text-light-primary hover:underline text-left"
                          >
                            {lead.name}
                          </button>
                          {lead.possibleDuplicateOf && (
                            <span
                              title={`Possible duplicate of ${lead.possibleDuplicateOf}`}
                              className="inline-flex items-center gap-gutter-xs px-gutter-xs py-gutter-xs rounded-xs bg-warning-container text-on-warning-container font-label text-label-sm"
                            >
                              <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                              <span>Possible duplicate</span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface whitespace-nowrap">
                        {lead.propertyLabel}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                        {lead.sourceCampaign}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface whitespace-nowrap">
                        {lead.assignee}
                      </td>
                      <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                        <span className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm ${stageBadgeClass}`}>
                          {lead.stage}
                        </span>
                      </td>
                      <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                        {lead.isOverdue ? (
                          <span className="px-gutter-sm py-gutter-xs rounded-xs bg-light-error-container text-light-on-error-container font-label text-label-sm">
                            {lead.followUpText}
                          </span>
                        ) : (
                          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                            {lead.followUpText}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Property Inventory Snapshot */}
      <section aria-label="Property inventory" className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
        {snapshot.properties.map((prop) => {
          const activeLeadsForProp = snapshot.leads.filter(
            (l) => l.propertyId === prop.id && l.stage !== 'Converted' && l.stage !== 'Lost'
          ).length;
          const badgeClass =
            prop.status === 'Available'
              ? 'bg-success-container text-on-success-container'
              : prop.status === 'Reserved'
                ? 'bg-warning-container text-on-warning-container'
                : 'bg-light-surface-container text-light-on-surface-variant';
          const unitsWord = prop.status === 'Reserved' ? 'reserved' : 'open';
          return (
            <article
              key={prop.id}
              className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm"
            >
              <header className="flex items-start justify-between gap-gutter-sm">
                <h3 className="font-title text-title-md text-light-on-surface">{prop.name}</h3>
                <span className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm whitespace-nowrap ${badgeClass}`}>
                  {prop.status}
                </span>
              </header>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {prop.category} · {prop.unitSpec} · {prop.location}
              </p>
              <p className="font-label text-label-lg text-light-on-surface tabular-nums">
                {prop.unitsOpen} units {unitsWord} · {activeLeadsForProp} active lead{activeLeadsForProp === 1 ? '' : 's'}
              </p>
            </article>
          );
        })}
      </section>

      {/* Add Property Modal */}
      <Modal
        open={propertyModalOpen}
        title="Add property inventory"
        subtitle="Register residential or commercial units for lead association"
        onClose={() => setPropertyModalOpen(false)}
      >
        <form onSubmit={handleAddProperty} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="prop-name" className="font-label text-label-lg text-light-on-surface">
              Property title
            </label>
            <input
              id="prop-name"
              type="text"
              value={propName}
              onChange={(e) => setPropName(e.target.value)}
              placeholder="e.g. Panchavati Residency"
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="prop-category" className="font-label text-label-lg text-light-on-surface">
                Category
              </label>
              <select
                id="prop-category"
                value={propCategory}
                onChange={(e) => setPropCategory(e.target.value as 'Residential' | 'Commercial')}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                <option value="Residential">Residential</option>
                <option value="Commercial">Commercial</option>
              </select>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="prop-spec" className="font-label text-label-lg text-light-on-surface">
                Unit configuration
              </label>
              <input
                id="prop-spec"
                type="text"
                value={propSpec}
                onChange={(e) => setPropSpec(e.target.value)}
                placeholder="e.g. 3 BHK"
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="prop-location" className="font-label text-label-lg text-light-on-surface">
              Location
            </label>
            <input
              id="prop-location"
              type="text"
              value={propLocation}
              onChange={(e) => setPropLocation(e.target.value)}
              placeholder="e.g. College Road, Nashik"
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="prop-status" className="font-label text-label-lg text-light-on-surface">
                Availability
              </label>
              <select
                id="prop-status"
                value={propStatus}
                onChange={(e) => setPropStatus(e.target.value as 'Available' | 'Reserved' | 'Sold')}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                <option value="Available">Available</option>
                <option value="Reserved">Reserved</option>
                <option value="Sold">Sold</option>
              </select>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="prop-units" className="font-label text-label-lg text-light-on-surface">
                Units
              </label>
              <input
                id="prop-units"
                type="number"
                min={0}
                value={propUnits}
                onChange={(e) => setPropUnits(e.target.value)}
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <button
              type="button"
              onClick={() => setPropertyModalOpen(false)}
              className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
            >
              {submitting ? 'Saving…' : 'Save property'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Capture Lead Modal */}
      <Modal
        open={leadModalOpen}
        title="Capture lead"
        subtitle="Associate property, campaign attribution, and sales owner"
        onClose={() => setLeadModalOpen(false)}
      >
        <form onSubmit={handleCaptureLead} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="lead-name" className="font-label text-label-lg text-light-on-surface">
              Prospect name
            </label>
            <input
              id="lead-name"
              type="text"
              value={leadName}
              onChange={(e) => setLeadName(e.target.value)}
              placeholder="e.g. Ananya Kulkarni"
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="lead-phone" className="font-label text-label-lg text-light-on-surface">
                Phone number
              </label>
              <input
                id="lead-phone"
                type="tel"
                value={leadPhone}
                onChange={(e) => setLeadPhone(e.target.value)}
                placeholder="+91 98230 11223"
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="lead-email" className="font-label text-label-lg text-light-on-surface">
                Email (optional)
              </label>
              <input
                id="lead-email"
                type="email"
                value={leadEmail}
                onChange={(e) => setLeadEmail(e.target.value)}
                placeholder="prospect@example.com"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="lead-property" className="font-label text-label-lg text-light-on-surface">
              Interested property
            </label>
            <select
              id="lead-property"
              value={leadPropertyId}
              onChange={(e) => setLeadPropertyId(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              {availableProps.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.unitSpec}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="lead-source" className="font-label text-label-lg text-light-on-surface">
                Source / Campaign
              </label>
              <select
                id="lead-source"
                value={leadSource}
                onChange={(e) => setLeadSource(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                <option value="Meta Lead Gen">Meta Lead Gen</option>
                <option value="Google Search">Google Search</option>
                <option value="Instagram">Instagram</option>
                <option value="Website">Website</option>
                <option value="Unknown (walk-in)">Unknown (walk-in)</option>
                {snapshot.campaigns.map((c) => (
                  <option key={c.id} value={c.shortName}>
                    {c.shortName}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="lead-assignee" className="font-label text-label-lg text-light-on-surface">
                Assign executive
              </label>
              <select
                id="lead-assignee"
                value={leadAssignee}
                onChange={(e) => setLeadAssignee(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                {salesAssignees.map((m) => (
                  <option key={m.id} value={m.name}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <button
              type="button"
              onClick={() => setLeadModalOpen(false)}
              className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
            >
              {submitting ? 'Capturing…' : 'Capture lead'}
            </button>
          </div>
        </form>
      </Modal>
    </SidebarLayout>
  );
};

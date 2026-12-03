import React, { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { Modal } from '../components/Modal';
import { SidebarLayout } from '../components/SidebarLayout';
import { createCampaign, recordCampaignExpense } from '../lib/api';
import {
  computeCampaignRoas,
  computeWorkspaceFinancials,
  formatInr,
  getCampaignSpend,
} from '../lib/formatters';
import { AppRoute } from '../routes';
import { WorkspaceSnapshot } from '../types';

interface CampaignsPageProps {
  snapshot: WorkspaceSnapshot;
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onSwitchWorkspace: (tenantId: string) => void;
  onSignOut: () => void;
  onSnapshotUpdate: (next: WorkspaceSnapshot) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const CampaignsPage: React.FC<CampaignsPageProps> = ({
  snapshot,
  route,
  onNavigate,
  onSwitchWorkspace,
  onSignOut,
  onSnapshotUpdate,
  onNotify,
}) => {
  const [channelFilter, setChannelFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [campaignModalOpen, setCampaignModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Record expense state
  const [expCampaignId, setExpCampaignId] = useState<string>(snapshot.campaigns[0]?.id ?? '');
  const [expCategory, setExpCategory] = useState<string>('');
  const [expAmount, setExpAmount] = useState<string>('');
  const [expIsAdSpend, setExpIsAdSpend] = useState<boolean>(true);

  // New campaign state
  const [campName, setCampName] = useState<string>('');
  const [campChannel, setCampChannel] = useState<string>('Meta Ads');
  const [campBudget, setCampBudget] = useState<string>('');
  const [campRevenue, setCampRevenue] = useState<string>('');

  const financials = useMemo(
    () => computeWorkspaceFinancials(snapshot.campaigns, snapshot.workspace.roiCostBasis),
    [snapshot.campaigns, snapshot.workspace.roiCostBasis]
  );

  const channels = useMemo(() => {
    const set = new Set(snapshot.campaigns.map((c) => c.channel));
    return ['All', ...Array.from(set)];
  }, [snapshot.campaigns]);

  const filteredCampaigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return snapshot.campaigns.filter((c) => {
      if (channelFilter !== 'All' && c.channel !== channelFilter) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.channel.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [snapshot.campaigns, channelFilter, searchQuery]);

  const costBasisLabel =
    snapshot.workspace.roiCostBasis === 'ad_spend_only' ? 'Ad spend basis' : 'Total cost basis';

  const openExpenseModal = () => {
    setExpCampaignId(snapshot.campaigns[0]?.id ?? '');
    setExpCategory('');
    setExpAmount('');
    setExpIsAdSpend(true);
    setExpenseModalOpen(true);
  };

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expCampaignId) {
      onNotify('Select a campaign first.', true);
      return;
    }
    setSubmitting(true);
    try {
      const next = await recordCampaignExpense(expCampaignId, {
        category: expCategory,
        amount: Number(expAmount),
        isAdSpend: expIsAdSpend,
      });
      onSnapshotUpdate(next);
      setExpenseModalOpen(false);
      onNotify('Campaign expense recorded.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to record expense.', true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const next = await createCampaign({
        name: campName,
        channel: campChannel,
        plannedBudget: Number(campBudget),
        attributedRevenue: campRevenue.trim() === '' ? null : Number(campRevenue),
      });
      onSnapshotUpdate(next);
      setCampName('');
      setCampChannel('Meta Ads');
      setCampBudget('');
      setCampRevenue('');
      setCampaignModalOpen(false);
      onNotify('Campaign created.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to create campaign.', true);
    } finally {
      setSubmitting(false);
    }
  };

  const header = (
    <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md lg:px-gutter-xl py-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Campaigns &amp; ROI</h1>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Planned budget, actual expenses, variance, attributed revenue, and ROI/ROAS calculations (INR)
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-gutter-sm">
        <button
          type="button"
          onClick={openExpenseModal}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low"
        >
          <span>Record expense</span>
        </button>
        <button
          type="button"
          onClick={() => setCampaignModalOpen(true)}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change hover:bg-light-primary-container"
        >
          <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>New campaign</span>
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
      {/* Financial Summary Strip */}
      <section aria-label="Financial summary" className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-title text-title-md text-light-on-surface">Planned vs actual</h2>
            <span
              className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm whitespace-nowrap ${
                financials.variance > 0
                  ? 'bg-warning-container text-on-warning-container'
                  : 'bg-success-container text-on-success-container'
              }`}
            >
              {financials.variance > 0 ? 'Overspend' : 'Within budget'}
            </span>
          </div>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {formatInr(financials.totalActual)} / {formatInr(financials.totalPlanned)}
          </p>
          <p
            className={`font-body text-body-sm tabular-nums ${
              financials.variance > 0 ? 'text-warning' : 'text-light-on-surface-variant'
            }`}
          >
            Variance: {financials.variance >= 0 ? `+${formatInr(financials.variance)}` : formatInr(financials.variance)} (actual − planned)
          </p>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-title text-title-md text-light-on-surface">ROI ({costBasisLabel})</h2>
            <span
              className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm whitespace-nowrap ${
                financials.roiLabel === 'Not calculable'
                  ? 'bg-light-surface-container text-light-on-surface-variant'
                  : 'bg-success-container text-on-success-container'
              }`}
            >
              {financials.roiLabel === 'Not calculable' ? 'Incomplete' : 'Calculated'}
            </span>
          </div>
          <p
            className={`font-headline text-headline-lg tabular-nums ${
              financials.roiLabel.startsWith('+') ? 'text-success' : 'text-light-on-surface'
            }`}
          >
            {financials.roiLabel}
          </p>
          <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            ({formatInr(financials.selectedRev).replace('₹', '')} − {formatInr(financials.selectedCost).replace('₹', '')}) /{' '}
            {formatInr(financials.selectedCost).replace('₹', '')}
          </p>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-title text-title-md text-light-on-surface">ROAS (Ad spend only)</h2>
            <span
              className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm whitespace-nowrap ${
                financials.roasLabel === 'Not calculable'
                  ? 'bg-light-surface-container text-light-on-surface-variant'
                  : 'bg-success-container text-on-success-container'
              }`}
            >
              {financials.roasLabel === 'Not calculable' ? 'Incomplete' : 'Calculated'}
            </span>
          </div>
          <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {financials.roasLabel}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            {formatInr(financials.totalAdAttributedRev)} ad rev / {formatInr(financials.totalAdSpend)} ad spend
          </p>
        </article>
      </section>

      {/* Campaigns Table */}
      <section
        aria-label="Campaigns list"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
      >
        <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">Active &amp; recent campaigns</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Zero ad spend shows Not calculable for ROAS; unverified attribution is labelled
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <label htmlFor="campaign-channel-filter" className="sr-only">
              Filter by channel
            </label>
            <select
              id="campaign-channel-filter"
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-label text-label-lg text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              {channels.map((ch) => (
                <option key={ch} value={ch}>
                  {ch === 'All' ? 'All channels' : ch}
                </option>
              ))}
            </select>
            <label htmlFor="campaign-search" className="sr-only">
              Search campaigns
            </label>
            <input
              id="campaign-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search campaigns..."
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
            />
            {(channelFilter !== 'All' || searchQuery !== '') && (
              <button
                type="button"
                onClick={() => {
                  setChannelFilter('All');
                  setSearchQuery('');
                }}
                className="font-label text-label-sm text-light-primary hover:underline whitespace-nowrap"
              >
                Clear
              </button>
            )}
          </div>
        </header>

        <div className="w-full overflow-x-auto border border-light-outline-variant rounded">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Campaign
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Channel
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase text-right whitespace-nowrap">
                  Planned
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase text-right whitespace-nowrap">
                  Actual
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase text-right whitespace-nowrap">
                  Attributed rev
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase text-right whitespace-nowrap">
                  ROAS
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {filteredCampaigns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-gutter-md py-gutter-lg text-center font-body text-body-sm text-light-on-surface-variant">
                    No campaigns match the active filter.
                  </td>
                </tr>
              ) : (
                filteredCampaigns.map((camp) => {
                  const { actualSpend } = getCampaignSpend(camp);
                  const roasStr = computeCampaignRoas(camp);
                  const revDisplay =
                    camp.attributedRevenue == null
                      ? 'Pending'
                      : camp.attributionStatus === 'Unverified'
                        ? `${formatInr(camp.attributedRevenue)} (Unverified)`
                        : formatInr(camp.attributedRevenue);
                  return (
                    <tr key={camp.id} className="hover:bg-light-surface-container-low/50 transition-colors">
                      <td className="px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-surface whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onNavigate({ page: 'campaign-detail', campaignId: camp.id })}
                          className="text-light-primary hover:underline text-left"
                        >
                          {camp.name}
                        </button>
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                        {camp.channel}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface text-right tabular-nums whitespace-nowrap">
                        {formatInr(camp.plannedBudget)}
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface text-right tabular-nums whitespace-nowrap">
                        {formatInr(actualSpend)}
                      </td>
                      <td
                        className={`px-gutter-md py-gutter-sm font-body text-body-sm text-right tabular-nums whitespace-nowrap ${
                          camp.attributedRevenue == null || camp.attributionStatus === 'Unverified'
                            ? 'text-light-on-surface-variant'
                            : 'text-light-on-surface'
                        }`}
                      >
                        {revDisplay}
                      </td>
                      <td
                        className={`px-gutter-md py-gutter-sm text-right tabular-nums whitespace-nowrap ${
                          roasStr === 'Not calculable'
                            ? 'font-body text-body-sm text-light-on-surface-variant'
                            : 'font-label text-label-lg text-success'
                        }`}
                      >
                        {roasStr}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Record Expense Modal */}
      <Modal
        open={expenseModalOpen}
        title="Record campaign expense"
        subtitle="Add an expense line item to update actual spend, variance, and ROI"
        onClose={() => setExpenseModalOpen(false)}
      >
        <form onSubmit={handleRecordExpense} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="exp-campaign" className="font-label text-label-lg text-light-on-surface">
              Campaign
            </label>
            <select
              id="exp-campaign"
              value={expCampaignId}
              onChange={(e) => setExpCampaignId(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              {snapshot.campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.channel})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="exp-category" className="font-label text-label-lg text-light-on-surface">
              Expense category
            </label>
            <input
              id="exp-category"
              type="text"
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value)}
              placeholder="e.g. Meta Lead Form Ad Spend"
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="exp-amount" className="font-label text-label-lg text-light-on-surface">
              Amount (INR)
            </label>
            <input
              id="exp-amount"
              type="number"
              min={1}
              step={1}
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              placeholder="e.g. 25000"
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-gutter-sm font-body text-body-sm text-light-on-surface">
            <input
              type="checkbox"
              checked={expIsAdSpend}
              onChange={(e) => setExpIsAdSpend(e.target.checked)}
              className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
            />
            <span>Direct advertising media spend (included in ROAS denominator)</span>
          </label>

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <button
              type="button"
              onClick={() => setExpenseModalOpen(false)}
              className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
            >
              {submitting ? 'Recording…' : 'Record expense'}
            </button>
          </div>
        </form>
      </Modal>

      {/* New Campaign Modal */}
      <Modal
        open={campaignModalOpen}
        title="New campaign"
        subtitle="Define planned budget, channel, and optional attributed revenue"
        onClose={() => setCampaignModalOpen(false)}
      >
        <form onSubmit={handleCreateCampaign} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="camp-name" className="font-label text-label-lg text-light-on-surface">
              Campaign name
            </label>
            <input
              id="camp-name"
              type="text"
              value={campName}
              onChange={(e) => setCampName(e.target.value)}
              placeholder="e.g. Indira Nagar Towers — Search"
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="camp-channel" className="font-label text-label-lg text-light-on-surface">
                Primary channel
              </label>
              <select
                id="camp-channel"
                value={campChannel}
                onChange={(e) => setCampChannel(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                <option value="Meta Ads">Meta Ads</option>
                <option value="Google Ads">Google Ads</option>
                <option value="Offline">Offline</option>
                <option value="Referral">Referral</option>
                <option value="Website">Website</option>
              </select>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="camp-budget" className="font-label text-label-lg text-light-on-surface">
                Planned budget (INR)
              </label>
              <input
                id="camp-budget"
                type="number"
                min={0}
                step={1}
                value={campBudget}
                onChange={(e) => setCampBudget(e.target.value)}
                placeholder="100000"
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="camp-revenue" className="font-label text-label-lg text-light-on-surface">
              Attributed revenue (INR, optional)
            </label>
            <input
              id="camp-revenue"
              type="number"
              min={0}
              step={1}
              value={campRevenue}
              onChange={(e) => setCampRevenue(e.target.value)}
              placeholder="Leave blank if pending"
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
            <button
              type="button"
              onClick={() => setCampaignModalOpen(false)}
              className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant font-label text-label-lg text-light-on-surface hover:bg-light-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-primary-container disabled:opacity-60"
            >
              {submitting ? 'Creating…' : 'Create campaign'}
            </button>
          </div>
        </form>
      </Modal>
    </SidebarLayout>
  );
};

import React, { useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { Modal } from '../components/Modal';
import { SidebarLayout } from '../components/SidebarLayout';
import { recordCampaignExpense } from '../lib/api';
import {
  computeCampaignRoas,
  computeCampaignRoi,
  formatCompactVariance,
  formatInr,
  getCampaignSpend,
} from '../lib/formatters';
import { AppRoute } from '../routes';
import { WorkspaceSnapshot } from '../types';

interface CampaignDetailPageProps {
  snapshot: WorkspaceSnapshot;
  route: AppRoute;
  campaignId: string;
  onNavigate: (route: AppRoute) => void;
  onSwitchWorkspace: (tenantId: string) => void;
  onSignOut: () => void;
  onSnapshotUpdate: (next: WorkspaceSnapshot) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const CampaignDetailPage: React.FC<CampaignDetailPageProps> = ({
  snapshot,
  route,
  campaignId,
  onNavigate,
  onSwitchWorkspace,
  onSignOut,
  onSnapshotUpdate,
  onNotify,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [isAdSpend, setIsAdSpend] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const campaign = snapshot.campaigns.find((c) => c.id === campaignId) ?? snapshot.campaigns[0];

  if (!campaign) {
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
              onClick={() => onNavigate({ page: 'campaigns' })}
              className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-primary hover:underline"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to Campaigns &amp; ROI</span>
            </button>
            <h1 className="font-headline text-headline-lg text-light-on-surface mt-gutter-xs">Campaign not found</h1>
          </header>
        }
      >
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg">
          <p className="font-body text-body-md text-light-on-surface-variant">
            No campaign record exists in this workspace.
          </p>
        </div>
      </SidebarLayout>
    );
  }

  const { actualSpend, variance } = getCampaignSpend(campaign);
  const roiStr = computeCampaignRoi(campaign);
  const roasStr = computeCampaignRoas(campaign);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const next = await recordCampaignExpense(campaign.id, {
        category,
        amount: Number(amount),
        isAdSpend,
      });
      onSnapshotUpdate(next);
      setCategory('');
      setAmount('');
      setModalOpen(false);
      onNotify('Expense added to campaign ledger.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to add expense.', true);
    } finally {
      setSubmitting(false);
    }
  };

  const header = (
    <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md lg:px-gutter-xl py-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
      <div className="flex flex-col gap-gutter-xs">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'campaigns' })}
          className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-primary hover:underline w-fit"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Campaigns &amp; ROI</span>
        </button>
        <h1 className="font-headline text-headline-lg text-light-on-surface">{campaign.name}</h1>
      </div>
      <button
        type="button"
        onClick={() => {
          setIsAdSpend(campaign.channel === 'Meta Ads' || campaign.channel === 'Google Ads');
          setModalOpen(true);
        }}
        className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change hover:bg-light-primary-container"
      >
        <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
        <span>Add expense</span>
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
      {/* Budget & ROI Breakdown */}
      <section aria-label="Campaign metrics" className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <h2 className="font-title text-title-md text-light-on-surface">Actual spend</h2>
          <p className="font-headline text-display-lg-mobile lg:text-display-lg text-light-on-surface tabular-nums">
            {formatInr(actualSpend)}
          </p>
          <p
            className={`font-body text-body-sm tabular-nums ${
              variance > 0 ? 'text-warning' : 'text-light-on-surface-variant'
            }`}
          >
            Planned {formatInr(campaign.plannedBudget)} ({formatCompactVariance(variance)})
          </p>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <h2 className="font-title text-title-md text-light-on-surface">Attributed revenue</h2>
          <p className="font-headline text-display-lg-mobile lg:text-display-lg text-light-on-surface tabular-nums">
            {campaign.attributedRevenue != null ? formatInr(campaign.attributedRevenue) : 'Pending'}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            {campaign.attributionNotes} · {campaign.conversionsCount} conversions
          </p>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <h2 className="font-title text-title-md text-light-on-surface">ROI &amp; ROAS</h2>
          <p
            className={`font-headline text-display-lg-mobile lg:text-display-lg tabular-nums ${
              roiStr.startsWith('+') ? 'text-success' : 'text-light-on-surface'
            }`}
          >
            {roiStr}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            ROAS {roasStr} · Ad-spend-only basis
          </p>
        </article>
      </section>

      {/* Expense Ledger */}
      <section
        aria-label="Expense ledger"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
      >
        <h2 className="font-headline text-headline-md text-light-on-surface">Recorded expenses</h2>
        <div className="w-full overflow-x-auto bg-light-surface-container-lowest border border-light-outline-variant rounded">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Date
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Category
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Recorded by
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase text-right whitespace-nowrap">
                  Amount (INR)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {campaign.expenses.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-gutter-md py-gutter-lg text-center font-body text-body-sm text-light-on-surface-variant">
                    No expenses recorded yet for this campaign. Use Add expense to log spend.
                  </td>
                </tr>
              ) : (
                campaign.expenses.map((exp) => (
                  <tr key={exp.id}>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      {exp.date}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-surface whitespace-nowrap">
                      {exp.category}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface whitespace-nowrap">
                      {exp.recordedBy}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface text-right tabular-nums whitespace-nowrap">
                      {formatInr(exp.amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={modalOpen}
        title="Add campaign expense"
        subtitle={`Record an expenditure for ${campaign.name}`}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleAddExpense} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="detail-exp-category" className="font-label text-label-lg text-light-on-surface">
              Category / Line item
            </label>
            <input
              id="detail-exp-category"
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. Meta Lead Form Ad Spend"
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="detail-exp-amount" className="font-label text-label-lg text-light-on-surface">
              Amount (INR)
            </label>
            <input
              id="detail-exp-amount"
              type="number"
              min={1}
              step={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 15000"
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-gutter-sm font-body text-body-sm text-light-on-surface">
            <input
              type="checkbox"
              checked={isAdSpend}
              onChange={(e) => setIsAdSpend(e.target.checked)}
              className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
            />
            <span>Direct advertising media spend (counts toward ROAS)</span>
          </label>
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
              {submitting ? 'Saving…' : 'Add expense'}
            </button>
          </div>
        </form>
      </Modal>
    </SidebarLayout>
  );
};

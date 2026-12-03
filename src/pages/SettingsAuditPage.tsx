import React, { useMemo, useState } from 'react';
import { SidebarLayout } from '../components/SidebarLayout';
import { updateWorkspaceSettings } from '../lib/api';
import { AppRoute } from '../routes';
import { WorkspaceSnapshot } from '../types';

interface SettingsAuditPageProps {
  snapshot: WorkspaceSnapshot;
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onSwitchWorkspace: (tenantId: string) => void;
  onSignOut: () => void;
  onSnapshotUpdate: (next: WorkspaceSnapshot) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const SettingsAuditPage: React.FC<SettingsAuditPageProps> = ({
  snapshot,
  route,
  onNavigate,
  onSwitchWorkspace,
  onSignOut,
  onSnapshotUpdate,
  onNotify,
}) => {
  const [auditQuery, setAuditQuery] = useState('');
  const [updatingBasis, setUpdatingBasis] = useState(false);

  const activeSites = snapshot.websites.filter((w) => w.status !== 'Archived').length;
  const activeSeats = snapshot.teamMembers.filter((m) => m.status !== 'Deactivated').length;
  const isAdmin = snapshot.currentRole === 'Workspace Admin' || snapshot.currentRole === 'Platform Admin';

  const filteredLogs = useMemo(() => {
    const q = auditQuery.trim().toLowerCase();
    if (!q) return snapshot.auditLogs;
    return snapshot.auditLogs.filter(
      (entry) =>
        entry.actor.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.targetSummary.toLowerCase().includes(q)
    );
  }, [snapshot.auditLogs, auditQuery]);

  const handleCostBasisChange = async (basis: 'total_marketing_cost' | 'ad_spend_only') => {
    if (basis === snapshot.workspace.roiCostBasis) return;
    setUpdatingBasis(true);
    try {
      const next = await updateWorkspaceSettings({ roiCostBasis: basis });
      onSnapshotUpdate(next);
      onNotify(
        `Default ROI cost basis updated to ${
          basis === 'total_marketing_cost' ? 'Total marketing cost' : 'Ad spend only'
        }.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Permission denied.', true);
    } finally {
      setUpdatingBasis(false);
    }
  };

  const header = (
    <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md lg:px-gutter-xl py-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Settings &amp; Audit Log</h1>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Tenant configuration, localization defaults, and append-only operational audit events
        </p>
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
      {/* Workspace Settings Summary */}
      <section aria-label="Workspace settings" className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col justify-between gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md text-light-on-surface">Localization &amp; ROI defaults</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Currency: Indian Rupee ({snapshot.workspace.currency}) · Timezone: {snapshot.workspace.timezone} (IST)
            </p>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant">
            <label htmlFor="roi-cost-basis-select" className="font-label text-label-sm text-light-on-surface-variant">
              Default ROI cost basis:
            </label>
            <select
              id="roi-cost-basis-select"
              disabled={!isAdmin || updatingBasis}
              value={snapshot.workspace.roiCostBasis}
              onChange={(e) =>
                handleCostBasisChange(e.target.value as 'total_marketing_cost' | 'ad_spend_only')
              }
              className="rounded border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface focus:border-light-primary focus:outline-none disabled:opacity-60"
            >
              <option value="total_marketing_cost">Total marketing cost</option>
              <option value="ad_spend_only">Ad spend only</option>
            </select>
          </div>
        </article>

        <article className="h-full bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-light-on-surface">Tenant isolation &amp; plan</h2>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Tenant ID: <span className="font-mono">{snapshot.workspace.tenantCode}</span> · Server-side tenantId scoping enforced
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            Entitlements: {snapshot.workspace.plan.name} ({activeSites}/{snapshot.workspace.plan.maxWebsites} websites,{' '}
            {activeSeats}/{snapshot.workspace.plan.maxSeats} seats)
          </p>
        </article>
      </section>

      {/* Audit Log Table */}
      <section
        aria-label="Operational audit log"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
      >
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-light-on-surface">Operational audit log</h2>
          <div className="flex items-center gap-gutter-sm">
            <input
              type="search"
              aria-label="Filter audit log"
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
              placeholder="Filter actor, action, target..."
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
            />
            <span className="px-gutter-sm py-gutter-xs rounded-xs bg-light-surface-container text-light-on-surface-variant font-label text-label-sm whitespace-nowrap">
              Append-only
            </span>
          </div>
        </header>

        <div className="w-full overflow-x-auto bg-light-surface-container-lowest border border-light-outline-variant rounded">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Timestamp (IST)
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Actor
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Action
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Target / Summary
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-gutter-md py-gutter-lg text-center font-body text-body-sm text-light-on-surface-variant">
                    No matching audit events.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-gutter-md py-gutter-sm font-mono text-mono-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
                      {entry.timestampIst}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface whitespace-nowrap">
                      {entry.actor}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-surface whitespace-nowrap">
                      {entry.action}
                    </td>
                    <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                      {entry.targetSummary}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </SidebarLayout>
  );
};

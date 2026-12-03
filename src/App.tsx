/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import {
  bootstrapDemoSession,
  fetchWorkspaceSnapshot,
  signOutSession,
} from './lib/api';
import { AppRoute } from './routes';
import { WorkspaceSnapshot } from './types';
import { CampaignDetailPage } from './pages/CampaignDetailPage';
import { CampaignsPage } from './pages/CampaignsPage';
import { CompetitorsPage } from './pages/CompetitorsPage';
import { LeadDetailPage } from './pages/LeadDetailPage';
import { OverviewPage } from './pages/OverviewPage';
import { RealEstateCrmPage } from './pages/RealEstateCrmPage';
import { ReportsPage } from './pages/ReportsPage';
import { SeoAuditDetailPage } from './pages/SeoAuditDetailPage';
import { SeoWebsitesPage } from './pages/SeoWebsitesPage';
import { SettingsAuditPage } from './pages/SettingsAuditPage';
import { SignInPage } from './pages/SignInPage';
import { TeamRolesPage } from './pages/TeamRolesPage';

interface ToastState {
  id: number;
  message: string;
  isError: boolean;
}

export default function App() {
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [route, setRoute] = useState<AppRoute>({ page: 'overview' });
  const [initializing, setInitializing] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback((message: string, isError = false) => {
    setToast({ id: Date.now(), message, isError });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((prev) => (prev?.id === toast.id ? null : prev));
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    let cancelled = false;
    bootstrapDemoSession()
      .then((res) => {
        if (!cancelled) {
          setSnapshot(res.snapshot);
          setRoute({ page: 'overview' });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRoute({ page: 'signin' });
        }
      })
      .finally(() => {
        if (!cancelled) {
          setInitializing(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleNavigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleSwitchWorkspace = useCallback(
    async (tenantId: string) => {
      try {
        const next = await fetchWorkspaceSnapshot(tenantId);
        setSnapshot(next);
        setRoute((prev) =>
          prev.page === 'seo-detail' ||
          prev.page === 'campaign-detail' ||
          prev.page === 'lead-detail'
            ? { page: 'overview' }
            : prev
        );
        notify(`Switched workspace to ${next.workspace.name}.`);
      } catch (err) {
        notify(err instanceof Error ? err.message : 'Unable to switch workspace.', true);
      }
    },
    [notify]
  );

  const handleSignOut = useCallback(async () => {
    await signOutSession();
    setSnapshot(null);
    setRoute({ page: 'signin' });
  }, []);

  const handleAuthenticated = useCallback((nextSnapshot: WorkspaceSnapshot) => {
    setSnapshot(nextSnapshot);
    setRoute({ page: 'overview' });
  }, []);

  if (initializing) {
    return (
      <div className="min-h-screen bg-light-background text-light-on-background flex items-center justify-center p-gutter-lg">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded px-gutter-lg py-gutter-md font-label text-label-lg text-light-on-surface-variant">
          Loading MarketEdge 360 workspace…
        </div>
      </div>
    );
  }

  if (route.page === 'signin' || !snapshot) {
    return <SignInPage onAuthenticated={handleAuthenticated} />;
  }

  const commonProps = {
    snapshot,
    route,
    onNavigate: handleNavigate,
    onSwitchWorkspace: handleSwitchWorkspace,
    onSignOut: handleSignOut,
    onSnapshotUpdate: setSnapshot,
    onNotify: notify,
  };

  let screen: React.ReactNode;
  switch (route.page) {
    case 'overview':
      screen = <OverviewPage {...commonProps} />;
      break;
    case 'seo':
      screen = <SeoWebsitesPage {...commonProps} />;
      break;
    case 'seo-detail':
      screen = <SeoAuditDetailPage {...commonProps} websiteId={route.websiteId} />;
      break;
    case 'competitors':
      screen = <CompetitorsPage {...commonProps} />;
      break;
    case 'campaigns':
      screen = <CampaignsPage {...commonProps} />;
      break;
    case 'campaign-detail':
      screen = <CampaignDetailPage {...commonProps} campaignId={route.campaignId} />;
      break;
    case 'crm':
      screen = <RealEstateCrmPage {...commonProps} />;
      break;
    case 'lead-detail':
      screen = <LeadDetailPage {...commonProps} leadId={route.leadId} />;
      break;
    case 'reports':
      screen = <ReportsPage {...commonProps} />;
      break;
    case 'team':
      screen = <TeamRolesPage {...commonProps} />;
      break;
    case 'settings':
      screen = <SettingsAuditPage {...commonProps} />;
      break;
    default:
      screen = <OverviewPage {...commonProps} />;
  }

  return (
    <>
      {screen}
      {toast && (
        <div
          role={toast.isError ? 'alert' : 'status'}
          className={`fixed bottom-gutter-md right-gutter-md z-50 max-w-md flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded border shadow-md font-body text-body-sm ${
            toast.isError
              ? 'bg-light-error-container border-light-error/30 text-light-on-error-container'
              : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface'
          }`}
        >
          {toast.isError ? (
            <AlertCircle className="w-4 h-4 shrink-0 text-light-error" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-success" aria-hidden="true" />
          )}
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss message"
            className="p-0.5 rounded hover:bg-black/5"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  );
}

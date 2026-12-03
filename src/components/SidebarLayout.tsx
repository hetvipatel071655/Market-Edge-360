import React, { useState } from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Building2,
  CreditCard,
  FileText,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { AppRoute } from '../routes';
import { WorkspaceSnapshot } from '../types';

interface SidebarLayoutProps {
  snapshot: WorkspaceSnapshot;
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onSwitchWorkspace: (tenantId: string) => void;
  onSignOut: () => void;
  header: React.ReactNode;
  children: React.ReactNode;
}

export const SidebarLayout: React.FC<SidebarLayoutProps> = ({
  snapshot,
  route,
  onNavigate,
  onSwitchWorkspace,
  onSignOut,
  header,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeSitesCount = snapshot.websites.filter((w) => w.status !== 'Archived').length;
  const overdueCount = snapshot.funnelCounts.overdueCount;

  const isActive = (target: AppRoute['page'], detailAlias?: AppRoute['page']) =>
    route.page === target || (detailAlias ? route.page === detailAlias : false);

  const navBtnClass = (active: boolean) =>
    active
      ? 'w-full flex items-center gap-gutter-sm px-gutter-sm py-gutter-sm rounded bg-light-surface-container-low text-light-primary font-label text-label-lg text-left whitespace-nowrap'
      : 'w-full flex items-center gap-gutter-sm px-gutter-sm py-gutter-sm rounded text-light-on-surface-variant hover:bg-light-surface-container-low hover:text-light-on-surface font-label text-label-lg transition-colors duration-state-change ease-state-change text-left whitespace-nowrap';

  const navigateAndClose = (nextRoute: AppRoute) => {
    setMobileMenuOpen(false);
    onNavigate(nextRoute);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-light-background text-light-on-background">
      {/* Persistent Left Navigation Rail */}
      <aside
        id="sidebar-nav"
        className="w-full lg:w-[248px] lg:min-h-screen shrink-0 bg-light-surface-container-lowest border-b lg:border-b-0 lg:border-r border-light-outline-variant flex flex-col justify-between"
      >
        <div>
          {/* Brand & Tenant Workspace Selector */}
          <div className="p-gutter-md border-b border-light-outline-variant flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-gutter-sm">
              <button
                type="button"
                onClick={() => navigateAndClose({ page: 'overview' })}
                className="flex items-center gap-gutter-sm text-left"
              >
                <div className="w-7 h-7 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                  <BarChart3 className="w-[18px] h-[18px]" aria-hidden="true" />
                </div>
                <span className="font-headline text-headline-md text-light-on-surface whitespace-nowrap">
                  MarketEdge 360
                </span>
              </button>
              <button
                type="button"
                id="mobile-menu-toggle"
                aria-label="Toggle navigation menu"
                aria-expanded={mobileMenuOpen}
                className="lg:hidden p-gutter-xs rounded border border-light-outline-variant text-light-on-surface-variant"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
              >
                <Menu className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Workspace Switcher */}
            <div className="mt-gutter-xs">
              <label htmlFor="workspace-select" className="sr-only">
                Active workspace
              </label>
              <select
                id="workspace-select"
                value={snapshot.workspace.id}
                onChange={(e) => onSwitchWorkspace(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-low px-gutter-sm py-gutter-xs font-label text-label-lg text-light-on-surface focus:border-light-primary focus:outline-none"
              >
                {snapshot.availableWorkspaces.map((ws) => (
                  <option key={ws.id} value={ws.id}>
                    {ws.name}
                  </option>
                ))}
              </select>
              <div className="mt-gutter-xs flex items-center justify-between gap-gutter-xs">
                <span className="font-mono text-mono-sm text-light-on-surface-variant">
                  {snapshot.workspace.tenantCode}
                </span>
                <span className="px-gutter-xs py-gutter-xs rounded-xs bg-light-surface-container text-light-on-surface-variant font-label text-label-sm whitespace-nowrap">
                  {snapshot.currentRole}
                </span>
              </div>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav
            id="nav-links"
            aria-label="Main navigation"
            className={`${mobileMenuOpen ? 'flex' : 'hidden'} lg:flex flex-col p-gutter-sm gap-gutter-xs`}
          >
            <button
              type="button"
              onClick={() => navigateAndClose({ page: 'overview' })}
              aria-current={isActive('overview') ? 'page' : undefined}
              className={navBtnClass(isActive('overview'))}
            >
              <LayoutDashboard className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span>Overview</span>
            </button>

            <button
              type="button"
              onClick={() => navigateAndClose({ page: 'seo' })}
              aria-current={isActive('seo', 'seo-detail') ? 'page' : undefined}
              className={navBtnClass(isActive('seo', 'seo-detail'))}
            >
              <Globe className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span>SEO &amp; Websites</span>
            </button>

            <button
              type="button"
              onClick={() => navigateAndClose({ page: 'competitors' })}
              aria-current={isActive('competitors') ? 'page' : undefined}
              className={navBtnClass(isActive('competitors'))}
            >
              <ArrowLeftRight className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span>Competitor Intel</span>
            </button>

            <button
              type="button"
              onClick={() => navigateAndClose({ page: 'campaigns' })}
              aria-current={isActive('campaigns', 'campaign-detail') ? 'page' : undefined}
              className={navBtnClass(isActive('campaigns', 'campaign-detail'))}
            >
              <CreditCard className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span>Campaigns &amp; ROI</span>
            </button>

            <button
              type="button"
              onClick={() => navigateAndClose({ page: 'crm' })}
              aria-current={isActive('crm', 'lead-detail') ? 'page' : undefined}
              className={`${navBtnClass(isActive('crm', 'lead-detail'))} justify-between`}
            >
              <span className="flex items-center gap-gutter-sm">
                <Building2 className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span>Real-Estate CRM</span>
              </span>
              {overdueCount > 0 && (
                <span
                  role="status"
                  aria-label={`${overdueCount} overdue follow-ups`}
                  className="inline-flex items-center justify-center shrink-0 min-w-[20px] px-gutter-xs py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm tabular-nums whitespace-nowrap"
                >
                  {overdueCount}
                </span>
              )}
            </button>

            <div className="my-gutter-sm border-t border-light-outline-variant" />

            <button
              type="button"
              onClick={() => navigateAndClose({ page: 'reports' })}
              aria-current={isActive('reports') ? 'page' : undefined}
              className={navBtnClass(isActive('reports'))}
            >
              <FileText className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span>Reports</span>
            </button>

            <button
              type="button"
              onClick={() => navigateAndClose({ page: 'team' })}
              aria-current={isActive('team') ? 'page' : undefined}
              className={navBtnClass(isActive('team'))}
            >
              <Users className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span>Team &amp; Roles</span>
            </button>

            <button
              type="button"
              onClick={() => navigateAndClose({ page: 'settings' })}
              aria-current={isActive('settings') ? 'page' : undefined}
              className={navBtnClass(isActive('settings'))}
            >
              <ShieldCheck className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
              <span>Settings &amp; Audit Log</span>
            </button>
          </nav>
        </div>

        {/* User & Entitlement Footer */}
        <div className="hidden lg:flex flex-col gap-gutter-sm p-gutter-md border-t border-light-outline-variant bg-light-surface-container-low">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              {snapshot.workspace.plan.name}
            </span>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
              {activeSitesCount}/{snapshot.workspace.plan.maxWebsites} sites
            </span>
          </div>
          <div className="flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm min-w-0">
              <div className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center shrink-0 font-label text-label-sm">
                {snapshot.currentUser.initials}
              </div>
              <div className="min-w-0">
                <p className="font-label text-label-lg text-light-on-surface truncate">
                  {snapshot.currentUser.name}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                  {snapshot.currentUser.title}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              title="Sign out / Switch account"
              aria-label="Sign out or switch account"
              className="p-1.5 rounded text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {header}
        <main className="flex-1 p-gutter-md lg:p-gutter-xl max-w-[1440px] w-full mx-auto flex flex-col gap-gutter-lg">
          {children}
        </main>
      </div>
    </div>
  );
};

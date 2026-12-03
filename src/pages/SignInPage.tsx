import React, { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { acceptWorkspaceInvitation, bootstrapDemoSession, signInWithCredentials } from '../lib/api';
import { WorkspaceSnapshot } from '../types';

interface SignInPageProps {
  onAuthenticated: (snapshot: WorkspaceSnapshot) => void;
}

export const SignInPage: React.FC<SignInPageProps> = ({ onAuthenticated }) => {
  const [tab, setTab] = useState<'signin' | 'invite'>('signin');
  const [email, setEmail] = useState('aarav.kulkarni@sahyadrirealty.in');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('INV-2026-SAHYADRI-884');
  const [invitePassword, setInvitePassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      const res = await signInWithCredentials(email, password);
      onAuthenticated(res.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      const res = await acceptWorkspaceInvitation(inviteCode, invitePassword);
      onAuthenticated(res.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to accept invitation.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoEnter = async () => {
    setError(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      const res = await bootstrapDemoSession();
      onAuthenticated(res.snapshot);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open demo workspace.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-gutter-md lg:p-gutter-xl bg-light-background text-light-on-background">
      <main className="w-full max-w-[420px] flex flex-col gap-gutter-lg">
        {/* Brand Header */}
        <div className="flex items-center justify-center gap-gutter-sm">
          <div className="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5" aria-hidden="true" />
          </div>
          <span className="font-headline text-headline-lg text-light-on-surface">MarketEdge 360</span>
        </div>

        {/* Auth Card */}
        <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md">
          <header className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-md text-light-on-surface">
              Sign in to your workspace
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Access SEO diagnostics, competitor benchmarks, campaign ROI, and real-estate leads.
            </p>
          </header>

          {/* Mode Tabs: Sign In vs Accept Invite */}
          <div className="grid grid-cols-2 gap-gutter-xs p-gutter-xs rounded bg-light-surface-container-low border border-light-outline-variant">
            <button
              type="button"
              onClick={() => {
                setTab('signin');
                setError(null);
                setInfoMsg(null);
              }}
              className={
                tab === 'signin'
                  ? 'px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest text-light-primary font-label text-label-lg border border-light-outline-variant whitespace-nowrap'
                  : 'px-gutter-sm py-gutter-xs rounded text-light-on-surface-variant font-label text-label-lg hover:text-light-on-surface whitespace-nowrap'
              }
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('invite');
                setError(null);
                setInfoMsg(null);
              }}
              className={
                tab === 'invite'
                  ? 'px-gutter-sm py-gutter-xs rounded bg-light-surface-container-lowest text-light-primary font-label text-label-lg border border-light-outline-variant whitespace-nowrap'
                  : 'px-gutter-sm py-gutter-xs rounded text-light-on-surface-variant font-label text-label-lg hover:text-light-on-surface whitespace-nowrap'
              }
            >
              Accept invitation
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="p-gutter-sm rounded bg-light-error-container text-light-on-error-container font-body text-body-sm"
            >
              {error}
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-body text-body-sm"
            >
              {infoMsg}
            </div>
          )}

          {tab === 'signin' ? (
            <form onSubmit={handleSignIn} className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="email" className="font-label text-label-lg text-light-on-surface">
                  Work email
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <label htmlFor="password" className="font-label text-label-lg text-light-on-surface">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setInfoMsg(
                        'First-time sign-in lets you set a password (min 8 chars), or contact your Workspace Admin to issue a new invitation token.'
                      )
                    }
                    className="font-label text-label-sm text-light-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password (min 8 chars for initial setup)"
                  required
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-light-primary-container disabled:opacity-60"
              >
                {submitting ? 'Signing in…' : 'Sign in to workspace'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleAcceptInvite} className="flex flex-col gap-gutter-md">
              <div className="p-gutter-sm rounded bg-light-surface-container-low border border-light-outline-variant">
                <p className="font-label text-label-sm text-light-on-surface">Workspace invitation</p>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Sahyadri Realty — Nashik (TN-042) · Pending invite activation
                </p>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="invite-code" className="font-label text-label-lg text-light-on-surface">
                  Invitation token
                </label>
                <input
                  id="invite-code"
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  required
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-mono text-mono-sm text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="invite-pass" className="font-label text-label-lg text-light-on-surface">
                  Set password
                </label>
                <input
                  id="invite-pass"
                  type="password"
                  value={invitePassword}
                  onChange={(e) => setInvitePassword(e.target.value)}
                  placeholder="Minimum 12 characters"
                  minLength={12}
                  required
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg transition-colors duration-state-change ease-state-change hover:bg-light-primary-container disabled:opacity-60"
              >
                {submitting ? 'Activating…' : 'Accept & join workspace'}
              </button>
            </form>
          )}

          <footer className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Organization-isolated RBAC
            </span>
            <button
              type="button"
              onClick={handleDemoEnter}
              disabled={submitting}
              className="font-label text-label-sm text-light-primary hover:underline whitespace-nowrap"
            >
              Demo workspace →
            </button>
          </footer>
        </article>
      </main>
    </div>
  );
};

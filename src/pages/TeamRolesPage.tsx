import React, { useState } from 'react';
import { Copy, UserPlus } from 'lucide-react';
import { Modal } from '../components/Modal';
import { SidebarLayout } from '../components/SidebarLayout';
import { inviteTeamMember, updateMemberRole } from '../lib/api';
import { AppRoute } from '../routes';
import { UserRole, WorkspaceSnapshot } from '../types';

interface TeamRolesPageProps {
  snapshot: WorkspaceSnapshot;
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onSwitchWorkspace: (tenantId: string) => void;
  onSignOut: () => void;
  onSnapshotUpdate: (next: WorkspaceSnapshot) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

const ASSIGNABLE_ROLES: UserRole[] = [
  'Workspace Admin',
  'Marketing Executive',
  'Sales Executive',
  'Client / Owner',
];

export const TeamRolesPage: React.FC<TeamRolesPageProps> = ({
  snapshot,
  route,
  onNavigate,
  onSwitchWorkspace,
  onSignOut,
  onSnapshotUpdate,
  onNotify,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('Marketing Executive');
  const [submitting, setSubmitting] = useState(false);

  const isAdmin = snapshot.currentRole === 'Workspace Admin' || snapshot.currentRole === 'Platform Admin';

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const next = await inviteTeamMember({ name, email, role });
      onSnapshotUpdate(next);
      const newest = next.teamMembers[next.teamMembers.length - 1];
      setName('');
      setEmail('');
      setRole('Marketing Executive');
      setModalOpen(false);
      onNotify(
        newest?.inviteToken
          ? `Invitation created (${newest.inviteToken}). Share this token to claim access.`
          : 'Team member invited.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to invite member.', true);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoleChange = async (memberId: string, nextRole: string) => {
    try {
      const next = await updateMemberRole(memberId, nextRole);
      onSnapshotUpdate(next);
      onNotify('Member role updated and logged to audit trail.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update role.', true);
    }
  };

  const copyToken = async (token: string) => {
    try {
      await navigator.clipboard.writeText(token);
      onNotify(`Copied token ${token}`);
    } catch {
      onNotify(`Invite token: ${token}`);
    }
  };

  const header = (
    <header className="bg-light-surface-container-lowest border-b border-light-outline-variant px-gutter-md lg:px-gutter-xl py-gutter-md flex flex-col sm:flex-row sm:items-center sm:justify-between gap-gutter-md">
      <div>
        <h1 className="font-headline text-headline-lg text-light-on-surface">Team &amp; Roles</h1>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Organization memberships and server-enforced RBAC permissions for {snapshot.workspace.name.split('—')[0].trim()}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-gutter-sm">
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-lg whitespace-nowrap transition-colors duration-state-change ease-state-change hover:bg-light-primary-container"
        >
          <UserPlus className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>Invite member</span>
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
      {/* Members Table */}
      <section
        aria-label="Workspace members"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded p-gutter-lg flex flex-col gap-gutter-md"
      >
        <header className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Active members ({snapshot.teamMembers.length})
          </h2>
          <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
            {snapshot.teamMembers.filter((m) => m.status !== 'Deactivated').length}/{snapshot.workspace.plan.maxSeats} seats used
          </span>
        </header>

        <div className="w-full overflow-x-auto bg-light-surface-container-lowest border border-light-outline-variant rounded">
          <table className="w-full text-left border-collapse">
            <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
              <tr>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Member
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Role
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Module access
                </th>
                <th scope="col" className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant uppercase whitespace-nowrap">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant">
              {snapshot.teamMembers.map((member) => (
                <tr key={member.id}>
                  <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                    <p className="font-label text-label-lg text-light-on-surface">{member.name}</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">{member.email}</p>
                  </td>
                  <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface whitespace-nowrap">
                    {isAdmin && member.userId !== snapshot.currentUser.id ? (
                      <select
                        aria-label={`Role for ${member.name}`}
                        value={member.role}
                        onChange={(e) => handleRoleChange(member.id, e.target.value)}
                        className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs font-body text-body-sm text-light-on-surface focus:border-light-primary focus:outline-none"
                      >
                        {ASSIGNABLE_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    ) : (
                      member.role
                    )}
                  </td>
                  <td className="px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                    {member.moduleAccess}
                  </td>
                  <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                    <div className="flex items-center gap-gutter-sm">
                      <span
                        className={`px-gutter-sm py-gutter-xs rounded-xs font-label text-label-sm ${
                          member.status === 'Active'
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-light-surface-container text-light-on-surface-variant'
                        }`}
                      >
                        {member.status}
                      </span>
                      {member.status === 'Invited' && member.inviteToken && (
                        <button
                          type="button"
                          onClick={() => copyToken(member.inviteToken!)}
                          title="Copy invitation token"
                          className="inline-flex items-center gap-gutter-xs font-mono text-mono-sm text-light-primary hover:underline"
                        >
                          <span>{member.inviteToken}</span>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={modalOpen}
        title="Invite workspace member"
        subtitle="Generates a one-time invitation token for invite-only onboarding"
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleInvite} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="invite-name" className="font-label text-label-lg text-light-on-surface">
              Full name
            </label>
            <input
              id="invite-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sneha Kulkarni"
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="invite-email" className="font-label text-label-lg text-light-on-surface">
              Work email
            </label>
            <input
              id="invite-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="sneha@sahyadrirealty.in"
              required
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            />
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <label htmlFor="invite-role" className="font-label text-label-lg text-light-on-surface">
              Assigned role
            </label>
            <select
              id="invite-role"
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-body text-body-md text-light-on-surface focus:border-light-primary focus:outline-none"
            >
              {ASSIGNABLE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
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
              {submitting ? 'Inviting…' : 'Send invitation'}
            </button>
          </div>
        </form>
      </Modal>
    </SidebarLayout>
  );
};

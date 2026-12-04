import { UserRole } from '../../src/types.ts';
import { AuthContext } from '../middlewares/auth.ts';
import { crmRepo } from '../repositories/crmRepo.ts';
import { platformRepo } from '../repositories/platformRepo.ts';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../utils/appError.ts';
import { buildWorkspaceSnapshot } from './snapshotService.ts';

function formatRoleAccessSummary(role: UserRole): string {
  switch (role) {
    case 'Workspace Admin':
      return 'Full workspace, RBAC, exports';
    case 'Marketing Executive':
      return 'SEO, Competitors, Campaigns';
    case 'Sales Executive':
      return 'Assigned leads & properties';
    case 'Client / Owner':
      return 'Read-only dashboard & ROI';
    case 'Platform Admin':
      return 'Platform operations & audit';
  }
}

export const teamService = {
  async inviteMember(
    auth: AuthContext,
    payload: { name: string; email: string; role: UserRole },
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    const members = await platformRepo.listTeamMembers(tenantId);
    const activeSeats = members.filter((m) => m.status !== 'Deactivated').length;

    if (activeSeats >= auth.tenant.plan.maxSeats) {
      throw new ForbiddenError(
        `Seat entitlement reached (${activeSeats}/${auth.tenant.plan.maxSeats} seats on ${auth.tenant.plan.name}).`,
        'PLAN_LIMIT_REACHED'
      );
    }

    const existingMember = await platformRepo.findMembershipByEmail(tenantId, payload.email);
    if (existingMember) {
      throw new ConflictError(`${payload.email} is already a member or invited in this workspace.`);
    }

    let targetUser = await platformRepo.findUserByEmailWithSecret(payload.email);
    if (!targetUser) {
      const parts = payload.name.split(/\s+/).filter(Boolean);
      const initials = ((parts[0]?.[0] ?? 'U') + (parts[1]?.[0] ?? '')).toUpperCase();
      const newUserId = `usr-${Date.now()}`;
      await platformRepo.createUser({
        id: newUserId,
        name: payload.name,
        initials,
        email: payload.email,
        title: `${payload.role} · IST`,
        status: 'Invited',
      });
      targetUser = await platformRepo.findUserById(newUserId);
    }

    const inviteToken = `INV-2026-${tenantId.toUpperCase().slice(0, 8)}-${Math.floor(100 + Math.random() * 900)}`;
    await platformRepo.createMembership({
      id: `mem-${Date.now()}`,
      tenantId,
      userId: targetUser!.id,
      name: payload.name,
      email: payload.email,
      role: payload.role,
      moduleAccess: formatRoleAccessSummary(payload.role),
      status: 'Invited',
      inviteToken,
    });

    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Member invited',
      `${payload.name} (${payload.role}) · Token ${inviteToken}`,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },

  async updateMemberRole(
    auth: AuthContext,
    memberId: string,
    nextRole: UserRole,
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    const member = await platformRepo.findMembershipById(tenantId, memberId);
    if (!member) {
      throw new NotFoundError('Team member not found.');
    }

    const prevRole = member.role;
    await platformRepo.updateMembershipRole(tenantId, memberId, nextRole, formatRoleAccessSummary(nextRole));
    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Role changed',
      `${member.name}: ${prevRole} → ${nextRole}`,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },

  async updateMemberStatus(
    auth: AuthContext,
    memberId: string,
    nextStatus: 'Active' | 'Deactivated',
    correlationId?: string
  ) {
    const tenantId = auth.tenant.id;
    const member = await platformRepo.findMembershipById(tenantId, memberId);
    if (!member) {
      throw new NotFoundError('Team member not found.');
    }
    if (member.userId === auth.user.id && nextStatus === 'Deactivated') {
      throw new BadRequestError('You cannot deactivate your own active workspace membership.');
    }

    const prevStatus = member.status;
    await platformRepo.updateMembershipStatus(tenantId, memberId, nextStatus);

    let flaggedCount = 0;
    if (nextStatus === 'Deactivated' && prevStatus !== 'Deactivated') {
      flaggedCount = await crmRepo.flagLeadsForReassignment(tenantId, member.name, auth.user.name);
    }

    await platformRepo.appendAuditLog(
      tenantId,
      auth.user.name,
      'Membership status changed',
      `${member.name}: ${prevStatus} → ${nextStatus}${flaggedCount > 0 ? ` (${flaggedCount} open lead(s) flagged)` : ''}`,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(auth.user, tenantId, auth.role);
  },
};

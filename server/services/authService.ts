import { env } from '../config/env.ts';
import { AuthContext } from '../middlewares/auth.ts';
import { platformRepo } from '../repositories/platformRepo.ts';
import { BadRequestError, ForbiddenError, NotFoundError, UnauthorizedError } from '../utils/appError.ts';
import { hashPassword, signSessionToken, verifyPassword } from '../utils/crypto.ts';
import { buildWorkspaceSnapshot } from './snapshotService.ts';

export const authService = {
  async demoSignIn() {
    if (!env.enableDemoAuth) {
      throw new ForbiddenError('Demo authentication is disabled in this environment.');
    }

    const demoUser = await platformRepo.findUserById('usr-aarav');
    if (!demoUser) {
      throw new NotFoundError('Demo workspace unavailable.');
    }
    const resolved = await platformRepo.resolveTenantForUser(demoUser.id);
    if (!resolved) {
      throw new ForbiddenError('No workspace membership available.');
    }

    const token = signSessionToken(demoUser.id);
    const snapshot = await buildWorkspaceSnapshot(demoUser, resolved.tenant.id, resolved.role);
    return { token, snapshot };
  },

  async signIn(email: string, password: string, correlationId?: string) {
    const user = await platformRepo.findUserByEmailWithSecret(email);
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      // Safe generic error without disclosing account existence (PRD Section 10)
      throw new UnauthorizedError('Invalid credentials or inactive workspace membership.');
    }

    const resolved = await platformRepo.resolveTenantForUser(user.id);
    if (!resolved) {
      throw new ForbiddenError('Your membership is inactive or pending invitation acceptance.');
    }

    const token = signSessionToken(user.id);
    await platformRepo.appendAuditLog(
      resolved.tenant.id,
      user.name,
      'User signed in',
      `${user.email} (${resolved.role})`,
      user.id,
      correlationId
    );

    const snapshot = await buildWorkspaceSnapshot(user, resolved.tenant.id, resolved.role);
    return { token, snapshot };
  },

  async acceptInvite(inviteToken: string, password: string, correlationId?: string) {
    const membership = await platformRepo.findMembershipByInviteToken(inviteToken);
    if (!membership) {
      throw new BadRequestError(
        'Invitation token is invalid or has already been claimed. Request a fresh invite from your Workspace Admin.'
      );
    }

    const user = await platformRepo.findUserById(membership.userId);
    if (!user) {
      throw new NotFoundError('Invited user record could not be located.');
    }

    await platformRepo.setUserPasswordAndActivate(user.id, hashPassword(password));
    await platformRepo.activateMembership(membership.id, membership.tenantId);

    await platformRepo.appendAuditLog(
      membership.tenantId,
      membership.name,
      'Invitation accepted',
      `${membership.name} joined as ${membership.role}`,
      user.id,
      correlationId
    );

    const token = signSessionToken(user.id);
    const snapshot = await buildWorkspaceSnapshot(user, membership.tenantId, membership.role);
    return { token, snapshot };
  },

  async signOut(auth: AuthContext, correlationId?: string) {
    await platformRepo.revokeToken(auth.jti, auth.tokenExp);
    await platformRepo.appendAuditLog(
      auth.tenant.id,
      auth.user.name,
      'User signed out',
      auth.user.email,
      auth.user.id,
      correlationId
    );
    return { ok: true };
  },

  async updateProfile(
    auth: AuthContext,
    payload: { name?: string; title?: string },
    correlationId?: string
  ) {
    const updates: { name?: string; title?: string; initials?: string } = {};
    if (payload.name) {
      updates.name = payload.name;
      const parts = payload.name.split(/\s+/).filter(Boolean);
      updates.initials = ((parts[0]?.[0] ?? 'U') + (parts[1]?.[0] ?? '')).toUpperCase();
    }
    if (payload.title) {
      updates.title = payload.title;
    }

    await platformRepo.updateUserProfile(auth.user.id, updates);
    const updatedUser = (await platformRepo.findUserById(auth.user.id)) ?? auth.user;

    await platformRepo.appendAuditLog(
      auth.tenant.id,
      updatedUser.name,
      'Profile updated',
      `${updatedUser.email}`,
      auth.user.id,
      correlationId
    );

    return buildWorkspaceSnapshot(updatedUser, auth.tenant.id, auth.role);
  },
};

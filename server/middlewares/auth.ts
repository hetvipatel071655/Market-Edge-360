import { NextFunction, Response } from 'express';
import { UserRole } from '../../src/types.ts';
import { platformRepo, TenantDoc, UserWithSecret } from '../repositories/platformRepo.ts';
import { ForbiddenError, UnauthorizedError } from '../utils/appError.ts';
import { verifySessionToken } from '../utils/crypto.ts';
import { RequestWithContext } from './requestContext.ts';

export type PermissionAction =
  | 'seo_read'
  | 'seo_write'
  | 'competitor_write'
  | 'campaign_read'
  | 'campaign_write'
  | 'crm_write'
  | 'export_report'
  | 'admin_manage';

const PERMISSION_MAP: Record<PermissionAction, UserRole[]> = {
  seo_read: ['Workspace Admin', 'Marketing Executive', 'Client / Owner', 'Platform Admin'],
  seo_write: ['Workspace Admin', 'Marketing Executive', 'Platform Admin'],
  competitor_write: ['Workspace Admin', 'Marketing Executive', 'Platform Admin'],
  campaign_read: ['Workspace Admin', 'Marketing Executive', 'Client / Owner', 'Platform Admin'],
  campaign_write: ['Workspace Admin', 'Marketing Executive', 'Platform Admin'],
  crm_write: ['Workspace Admin', 'Sales Executive', 'Marketing Executive', 'Platform Admin'],
  export_report: ['Workspace Admin', 'Marketing Executive', 'Platform Admin'],
  admin_manage: ['Workspace Admin', 'Platform Admin'],
};

export interface AuthContext {
  user: UserWithSecret;
  jti: string;
  tokenExp: number;
  tenant: TenantDoc;
  role: UserRole;
}

export interface AuthedRequest extends RequestWithContext {
  auth?: AuthContext;
}

export async function requireAuthAndTenant(
  req: AuthedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Authentication required. Please sign in to access this workspace.');
    }

    const token = authHeader.slice(7).trim();
    const verified = verifySessionToken(token);
    if (!verified) {
      throw new UnauthorizedError('Session expired or signed out. Please sign in again.');
    }

    const revoked = await platformRepo.isTokenRevoked(verified.jti);
    if (revoked) {
      throw new UnauthorizedError('Session has been signed out. Please sign in again.');
    }

    const user = await platformRepo.findUserById(verified.userId);
    if (!user || user.status === 'Deactivated') {
      throw new UnauthorizedError('User account not found or deactivated.');
    }

    const requestedTenantId =
      typeof req.headers['x-workspace-id'] === 'string' && req.headers['x-workspace-id'].trim()
        ? req.headers['x-workspace-id'].trim()
        : typeof req.query.tenantId === 'string' && req.query.tenantId.trim()
          ? req.query.tenantId.trim()
          : undefined;

    const resolved = await platformRepo.resolveTenantForUser(user.id, requestedTenantId);
    if (!resolved) {
      throw new ForbiddenError('Access denied. You do not belong to the requested organization.');
    }

    req.auth = {
      user,
      jti: verified.jti,
      tokenExp: verified.exp,
      tenant: resolved.tenant,
      role: resolved.role,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function requirePermission(action: PermissionAction) {
  return (req: AuthedRequest, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new UnauthorizedError('Authentication required.'));
      return;
    }
    const allowed = PERMISSION_MAP[action];
    if (!allowed.includes(req.auth.role)) {
      next(
        new ForbiddenError(
          `Permission denied. Role "${req.auth.role}" is not authorized for this action.`
        )
      );
      return;
    }
    next();
  };
}

import { AuditLogEntry, SessionUser, TeamMember, UserRole, Workspace } from '../../src/types.ts';
import {
  AuditLogModel,
  MembershipModel,
  RevokedTokenModel,
  TenantModel,
  UserModel,
} from '../models/PlatformModels.ts';
import { nowIstTimestamp } from '../utils/dates.ts';

export interface UserWithSecret extends SessionUser {
  passwordHash?: string;
  status: string;
}

export interface TenantDoc extends Workspace {
  status: string;
  sequences: { audit: number; lead: number; campaign: number };
}

function cleanDoc<T extends Record<string, unknown>>(doc: T): T {
  const { _id: _omitId, __v: _omitV, createdAt: _omitC, updatedAt: _omitU, ...rest } = doc;
  return rest as T;
}

export const platformRepo = {
  async findUserById(userId: string): Promise<UserWithSecret | null> {
    const doc = await UserModel.findOne({ id: userId }).lean<Record<string, unknown> | null>();
    return doc ? (cleanDoc(doc) as unknown as UserWithSecret) : null;
  },

  async findUserByEmailWithSecret(email: string): Promise<UserWithSecret | null> {
    const doc = await UserModel.findOne({ email: email.trim().toLowerCase() })
      .select('+passwordHash')
      .lean<Record<string, unknown> | null>();
    return doc ? (cleanDoc(doc) as unknown as UserWithSecret) : null;
  },

  async createUser(user: SessionUser & { passwordHash?: string; status?: string }): Promise<void> {
    await UserModel.create(user);
  },

  async setUserPasswordAndActivate(userId: string, passwordHash: string): Promise<void> {
    await UserModel.updateOne({ id: userId }, { $set: { passwordHash, status: 'Active' } });
  },

  async updateUserProfile(userId: string, updates: { name?: string; title?: string; initials?: string }): Promise<void> {
    await UserModel.updateOne({ id: userId }, { $set: updates });
    if (updates.name) {
      await MembershipModel.updateMany({ userId }, { $set: { name: updates.name } });
    }
  },

  async isTokenRevoked(jti: string): Promise<boolean> {
    const exists = await RevokedTokenModel.exists({ jti });
    return Boolean(exists);
  },

  async revokeToken(jti: string, expMs: number): Promise<void> {
    await RevokedTokenModel.updateOne(
      { jti },
      { $setOnInsert: { jti, expiresAt: new Date(expMs) } },
      { upsert: true }
    );
  },

  async listAuthorizedWorkspacesForUser(
    userId: string
  ): Promise<Array<{ id: string; tenantCode: string; name: string; role: UserRole }>> {
    const memberships = await MembershipModel.find({ userId, status: 'Active' })
      .lean<Array<{ tenantId: string; role: UserRole }>>();
    if (memberships.length === 0) return [];

    const tenantIds = memberships.map((m) => m.tenantId);
    const tenants = await TenantModel.find({ id: { $in: tenantIds }, status: { $ne: 'Archived' } })
      .lean<Array<{ id: string; tenantCode: string; name: string }>>();

    const tenantMap = new Map(tenants.map((t) => [t.id, t]));
    const result: Array<{ id: string; tenantCode: string; name: string; role: UserRole }> = [];
    for (const m of memberships) {
      const t = tenantMap.get(m.tenantId);
      if (t) {
        result.push({ id: t.id, tenantCode: t.tenantCode, name: t.name, role: m.role });
      }
    }
    return result;
  },

  async resolveTenantForUser(
    userId: string,
    requestedTenantId?: string
  ): Promise<{ tenant: TenantDoc; role: UserRole } | null> {
    const memberships = await MembershipModel.find({ userId, status: 'Active' })
      .lean<Array<{ tenantId: string; role: UserRole }>>();
    if (memberships.length === 0) return null;

    const targetMembership = requestedTenantId
      ? memberships.find((m) => m.tenantId === requestedTenantId)
      : memberships[0];

    if (!targetMembership) return null;

    const tenant = await TenantModel.findOne({
      id: targetMembership.tenantId,
      status: { $ne: 'Archived' },
    }).lean<Record<string, unknown> | null>();

    if (!tenant) return null;
    return {
      tenant: cleanDoc(tenant) as unknown as TenantDoc,
      role: targetMembership.role,
    };
  },

  async findTenantById(tenantId: string): Promise<TenantDoc | null> {
    const doc = await TenantModel.findOne({ id: tenantId }).lean<Record<string, unknown> | null>();
    return doc ? (cleanDoc(doc) as unknown as TenantDoc) : null;
  },

  async updateTenantSettings(
    tenantId: string,
    updates: Partial<Pick<Workspace, 'roiCostBasis' | 'dateRangeLabel'>>
  ): Promise<void> {
    await TenantModel.updateOne({ id: tenantId }, { $set: updates });
  },

  async createTenant(tenant: TenantDoc & { funnelBaseline: Record<string, number> }): Promise<void> {
    await TenantModel.create(tenant);
  },

  async countTenants(): Promise<number> {
    return TenantModel.countDocuments();
  },

  async nextSequenceNumber(tenantId: string, kind: 'audit' | 'lead' | 'campaign'): Promise<string> {
    const field = `sequences.${kind}`;
    const updated = await TenantModel.findOneAndUpdate(
      { id: tenantId },
      { $inc: { [field]: 1 } },
      { returnDocument: 'before' }
    ).lean<{ sequences?: { audit: number; lead: number; campaign: number } } | null>();

    const num = updated?.sequences?.[kind] ?? Math.floor(1000 + Math.random() * 9000);
    if (kind === 'audit') return `#AUD-${num}`;
    if (kind === 'lead') return `#LD-${num}`;
    return `#CMP-${num}`;
  },

  async listTeamMembers(tenantId: string): Promise<TeamMember[]> {
    const docs = await MembershipModel.find({ tenantId }).sort({ createdAt: 1 }).lean<Array<Record<string, unknown>>>();
    return docs.map((d) => cleanDoc(d) as unknown as TeamMember);
  },

  async findMembershipByInviteToken(token: string): Promise<TeamMember | null> {
    const doc = await MembershipModel.findOne({
      inviteToken: token.trim(),
      status: 'Invited',
    }).lean<Record<string, unknown> | null>();
    return doc ? (cleanDoc(doc) as unknown as TeamMember) : null;
  },

  async findMembershipById(tenantId: string, memberId: string): Promise<TeamMember | null> {
    const doc = await MembershipModel.findOne({ tenantId, id: memberId }).lean<Record<string, unknown> | null>();
    return doc ? (cleanDoc(doc) as unknown as TeamMember) : null;
  },

  async findMembershipByEmail(tenantId: string, email: string): Promise<TeamMember | null> {
    const doc = await MembershipModel.findOne({
      tenantId,
      email: email.trim().toLowerCase(),
    }).lean<Record<string, unknown> | null>();
    return doc ? (cleanDoc(doc) as unknown as TeamMember) : null;
  },

  async createMembership(member: TeamMember): Promise<void> {
    await MembershipModel.create(member);
  },

  async activateMembership(memberId: string, tenantId: string): Promise<void> {
    await MembershipModel.updateOne(
      { id: memberId, tenantId },
      { $set: { status: 'Active' }, $unset: { inviteToken: '' } }
    );
  },

  async updateMembershipRole(
    tenantId: string,
    memberId: string,
    role: UserRole,
    moduleAccess: string
  ): Promise<void> {
    await MembershipModel.updateOne(
      { id: memberId, tenantId },
      { $set: { role, moduleAccess } }
    );
  },

  async updateMembershipStatus(
    tenantId: string,
    memberId: string,
    status: 'Active' | 'Deactivated'
  ): Promise<void> {
    await MembershipModel.updateOne({ id: memberId, tenantId }, { $set: { status } });
  },

  async appendAuditLog(
    tenantId: string,
    actor: string,
    action: string,
    targetSummary: string,
    actorUserId?: string,
    correlationId?: string
  ): Promise<AuditLogEntry> {
    const entry: AuditLogEntry = {
      id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tenantId,
      timestampIst: nowIstTimestamp(),
      actor,
      action,
      targetSummary,
    };
    await AuditLogModel.create({
      ...entry,
      actorUserId,
      correlationId,
    });
    return entry;
  },

  async listAuditLogs(tenantId: string, excludeAdminChanges = false): Promise<AuditLogEntry[]> {
    const filter: Record<string, unknown> = { tenantId };
    if (excludeAdminChanges) {
      filter.action = { $nin: ['Role changed', 'Member invited'] };
    }
    const docs = await AuditLogModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(250)
      .lean<Array<Record<string, unknown>>>();
    return docs.map((d) => {
      const c = cleanDoc(d);
      return {
        id: String(c.id),
        tenantId: String(c.tenantId),
        timestampIst: String(c.timestampIst),
        actor: String(c.actor),
        action: String(c.action),
        targetSummary: String(c.targetSummary),
      };
    });
  },
};

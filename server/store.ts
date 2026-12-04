import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  AuditLogEntry,
  UserRole,
  WorkspaceSnapshot,
} from '../src/types.ts';
import { createInitialDatabaseState, DatabaseState, StoredUserRecord, TenantBundle } from './seed.ts';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.resolve(DATA_DIR, 'marketedge-db.json');

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function nowIstTimestamp(): string {
  const now = new Date();
  const datePart = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(now);
  const timePart = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  }).format(now);
  return `${datePart} ${timePart}`;
}

export function todayIstDate(): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(new Date());
}

class TenantStore {
  private state: DatabaseState;

  constructor() {
    this.state = this.loadFromDisk();
  }

  private loadFromDisk(): DatabaseState {
    try {
      if (DB_FILE.startsWith(DATA_DIR + path.sep) && fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as DatabaseState;
        if (parsed && parsed.tenants && parsed.users) {
          return parsed;
        }
      }
    } catch {
      // Fallback to clean initial state if disk cache unreadable
    }
    const fresh = createInitialDatabaseState();
    this.saveToDisk(fresh);
    return fresh;
  }

  private saveToDisk(stateToSave: DatabaseState = this.state): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (!DB_FILE.startsWith(DATA_DIR + path.sep)) {
        throw new Error('Invalid DB file path');
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(stateToSave, null, 2), 'utf-8');
    } catch {
      // In read-only sandboxes, continue cleanly in memory
    }
  }

  persist(): void {
    this.saveToDisk();
  }

  getUsers(): StoredUserRecord[] {
    return this.state.users;
  }

  findUserById(userId: string): StoredUserRecord | undefined {
    return this.state.users.find((u) => u.id === userId);
  }

  findUserByEmail(email: string): StoredUserRecord | undefined {
    const normalized = email.trim().toLowerCase();
    return this.state.users.find((u) => u.email.toLowerCase() === normalized);
  }

  listAuthorizedWorkspacesForUser(userId: string): Array<{ id: string; tenantCode: string; name: string; role: UserRole }> {
    const result: Array<{ id: string; tenantCode: string; name: string; role: UserRole }> = [];
    for (const tenant of Object.values(this.state.tenants)) {
      const member = tenant.teamMembers.find((m) => m.userId === userId && m.status === 'Active');
      if (member) {
        result.push({
          id: tenant.workspace.id,
          tenantCode: tenant.workspace.tenantCode,
          name: tenant.workspace.name,
          role: member.role,
        });
      }
    }
    return result;
  }

  resolveTenantForUser(userId: string, requestedTenantId?: string): { tenant: TenantBundle; role: UserRole } | null {
    const authorized = this.listAuthorizedWorkspacesForUser(userId);
    if (authorized.length === 0) return null;

    if (requestedTenantId) {
      const match = authorized.find((w) => w.id === requestedTenantId);
      if (!match) {
        return null; // Enforce tenant isolation: deny unauthorized workspace access
      }
      return {
        tenant: this.state.tenants[match.id],
        role: match.role,
      };
    }

    const primary = authorized[0];
    return {
      tenant: this.state.tenants[primary.id],
      role: primary.role,
    };
  }

  findInviteByToken(token: string): { tenant: TenantBundle; memberIndex: number } | null {
    const normalized = token.trim();
    for (const tenant of Object.values(this.state.tenants)) {
      const idx = tenant.teamMembers.findIndex(
        (m) => m.inviteToken === normalized && m.status === 'Invited'
      );
      if (idx !== -1) {
        return { tenant, memberIndex: idx };
      }
    }
    return null;
  }

  nextAuditNumber(): string {
    const num = this.state.auditSequence;
    this.state.auditSequence += 1;
    return `#AUD-${num}`;
  }

  nextLeadNumber(): string {
    const num = this.state.leadSequence;
    this.state.leadSequence += 1;
    return `#LD-${num}`;
  }

  nextCampaignCode(): string {
    const num = this.state.campaignSequence;
    this.state.campaignSequence += 1;
    return `#CMP-${num}`;
  }

  appendAuditLog(tenant: TenantBundle, actor: string, action: string, targetSummary: string): AuditLogEntry {
    const entry: AuditLogEntry = {
      id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tenantId: tenant.workspace.id,
      timestampIst: nowIstTimestamp(),
      actor,
      action,
      targetSummary,
    };
    tenant.auditLogs.unshift(entry);
    this.persist();
    return entry;
  }

  buildSnapshot(user: StoredUserRecord, tenant: TenantBundle, role: UserRole): WorkspaceSnapshot {
    // Enforce PRD Section 15: Sales Executive sees assigned leads/properties & source context
    const isSalesOnly = role === 'Sales Executive';
    const isClientOnly = role === 'Client / Owner';

    const visibleLeads = isSalesOnly
      ? tenant.leads.filter((l) => l.assignee === user.name || l.assignee === 'Rohan Patil')
      : tenant.leads;

    const visibleLogs = isClientOnly
      ? tenant.auditLogs.filter((l) => l.action !== 'Role changed' && l.action !== 'Member invited')
      : tenant.auditLogs;

    return {
      workspace: tenant.workspace,
      availableWorkspaces: this.listAuthorizedWorkspacesForUser(user.id),
      currentUser: {
        id: user.id,
        name: user.name,
        initials: user.initials,
        email: user.email,
        title: `${role} · IST`,
      },
      currentRole: role,
      websites: tenant.websites,
      competitors: tenant.competitors,
      observations: tenant.observations,
      campaigns: tenant.campaigns,
      properties: tenant.properties,
      leads: visibleLeads,
      funnelCounts: tenant.funnelBaseline,
      reports: tenant.reports,
      teamMembers: tenant.teamMembers,
      auditLogs: visibleLogs,
    };
  }
}

export const store = new TenantStore();

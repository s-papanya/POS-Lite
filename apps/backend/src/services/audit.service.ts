import * as auditLogsRepository from "../repositories/auditLogs.repository";
import type { AuditAction, AuditEntity, AuditFilter } from "../repositories/auditLogs.repository";
import type { AuthUser } from "./auth.service";

export const list = (filter: AuditFilter) => auditLogsRepository.list(filter);

/**
 * Writes one activity-log row. Runs after the change has been saved; a logging failure is
 * reported on the server console but does not undo or fail the user's action.
 */
export async function record(
  actor: AuthUser,
  entry: {
    action: AuditAction;
    entity: AuditEntity;
    entityId: number;
    storeId?: number | null;
    summary: string;
    before?: unknown;
    after?: unknown;
  },
) {
  try {
    await auditLogsRepository.insert({
      userId: actor.id,
      userName: actor.displayName,
      storeId: entry.storeId ?? null,
      before: entry.before ?? null,
      after: entry.after ?? null,
      ...entry,
    });
  } catch (err) {
    console.error("failed to write audit log", err);
  }
}

import { query } from "./db";

export interface LogAuditEventParams {
  actorId?: string;
  actorName?: string;
  action: string;
  entityType: "spot" | "species" | "user" | "review" | "report";
  entityId: string;
  details?: string;
  previousValue?: any;
  newValue?: any;
}

export async function logAuditEvent(params: LogAuditEventParams): Promise<void> {
  const id = `audit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  await query(
    `INSERT INTO audit_logs (id, actor_id, actor_name, action, entity_type, entity_id, details, previous_value, new_value, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())`,
    [
      id,
      params.actorId || null,
      params.actorName || "System",
      params.action,
      params.entityType,
      params.entityId,
      params.details || null,
      params.previousValue ? JSON.stringify(params.previousValue) : null,
      params.newValue ? JSON.stringify(params.newValue) : null,
    ]
  );
}

export async function getRecentAuditLogs(limit = 50) {
  const res = await query(
    `SELECT id, actor_id, actor_name, action, entity_type, entity_id, details, previous_value, new_value, created_at
     FROM audit_logs
     ORDER BY created_at DESC
     LIMIT $1`,
    [limit]
  );
  return res.rows;
}

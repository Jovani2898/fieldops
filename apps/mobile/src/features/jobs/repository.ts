import type { SQLiteDatabase } from 'expo-sqlite';
import { DEMO_WORK_ORDERS, type JobStatus, type SyncState, type WorkOrder } from './types';

type StoredWorkOrder = {
  id: string;
  payload_json: string;
  status: JobStatus;
  sync_state: SyncState;
  local_version: number;
};

export type SyncSummary = {
  acknowledged: number;
  conflicts: number;
  retried: number;
};

export type WorkOrderPhoto = {
  id: string;
  workOrderId: string;
  uri: string;
  createdAt: string;
};

export type ScannedEquipmentTag = {
  workOrderId: string;
  code: string;
  scannedAt: string;
  source: 'camera' | 'demo';
};

function withWriteTransaction(
  database: SQLiteDatabase,
  task: (transaction: SQLiteDatabase) => Promise<void>,
): Promise<void> {
  return process.env.EXPO_OS === 'web'
    ? database.withTransactionAsync(() => task(database))
    : database.withExclusiveTransactionAsync(task);
}

export async function initializeDatabase(database: SQLiteDatabase): Promise<void> {
  await database.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS work_orders (
      id TEXT PRIMARY KEY NOT NULL,
      payload_json TEXT NOT NULL,
      status TEXT NOT NULL,
      sync_state TEXT NOT NULL,
      local_version INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sync_outbox (
      operation_id TEXT PRIMARY KEY NOT NULL,
      work_order_id TEXT NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
      operation_type TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      base_version INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      last_error TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_sync_outbox_created_at ON sync_outbox(created_at);
    CREATE TABLE IF NOT EXISTS demo_server_work_orders (
      id TEXT PRIMARY KEY NOT NULL,
      status TEXT NOT NULL,
      version INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS demo_server_applied_operations (
      operation_id TEXT PRIMARY KEY NOT NULL,
      applied_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS work_order_notes (
      work_order_id TEXT PRIMARY KEY NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
      note TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS work_order_photos (
      id TEXT PRIMARY KEY NOT NULL,
      work_order_id TEXT NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
      uri TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_work_order_photos_created_at ON work_order_photos(work_order_id, created_at);
    CREATE TABLE IF NOT EXISTS work_order_equipment_tags (
      work_order_id TEXT PRIMARY KEY NOT NULL REFERENCES work_orders(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      scanned_at TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'camera'
    );
  `);

  for (const workOrder of DEMO_WORK_ORDERS) {
    await database.runAsync(
      'INSERT OR IGNORE INTO demo_server_work_orders (id, status, version) VALUES (?, ?, ?)',
      workOrder.id,
      workOrder.status,
      workOrder.localVersion,
    );
  }

  const result = await database.getFirstAsync<{ count: number }>('SELECT COUNT(*) AS count FROM work_orders');
  if ((result?.count ?? 0) > 0) return;

  await withWriteTransaction(database, async (transaction) => {
    for (const workOrder of DEMO_WORK_ORDERS) {
      await transaction.runAsync(
        `INSERT INTO work_orders (id, payload_json, status, sync_state, local_version, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        workOrder.id,
        JSON.stringify(workOrder),
        workOrder.status,
        workOrder.syncState,
        workOrder.localVersion,
        new Date().toISOString(),
      );
    }
  });
}

export async function listWorkOrderPhotos(database: SQLiteDatabase, workOrderId: string): Promise<WorkOrderPhoto[]> {
  const rows = await database.getAllAsync<{ id: string; work_order_id: string; uri: string; created_at: string }>(
    'SELECT id, work_order_id, uri, created_at FROM work_order_photos WHERE work_order_id = ? ORDER BY created_at DESC',
    workOrderId,
  );
  return rows.map((row) => ({ id: row.id, workOrderId: row.work_order_id, uri: row.uri, createdAt: row.created_at }));
}

/** Stores a local file reference for one job. This table is not part of the remote sync outbox. */
export async function saveWorkOrderPhoto(database: SQLiteDatabase, photo: WorkOrderPhoto): Promise<void> {
  await database.runAsync(
    'INSERT INTO work_order_photos (id, work_order_id, uri, created_at) VALUES (?, ?, ?, ?)',
    photo.id,
    photo.workOrderId,
    photo.uri,
    photo.createdAt,
  );
}

export async function getScannedEquipmentTag(database: SQLiteDatabase, workOrderId: string): Promise<ScannedEquipmentTag | undefined> {
  const row = await database.getFirstAsync<{ work_order_id: string; code: string; scanned_at: string; source: 'camera' | 'demo' }>(
    'SELECT work_order_id, code, scanned_at, source FROM work_order_equipment_tags WHERE work_order_id = ?',
    workOrderId,
  );
  return row ? { workOrderId: row.work_order_id, code: row.code, scannedAt: row.scanned_at, source: row.source } : undefined;
}

/** Saves a QR value to its job on this device; scanning does not resolve or contact a remote asset service. */
export async function saveScannedEquipmentTag(database: SQLiteDatabase, tag: ScannedEquipmentTag): Promise<void> {
  await database.runAsync(
    `INSERT INTO work_order_equipment_tags (work_order_id, code, scanned_at, source) VALUES (?, ?, ?, ?)
     ON CONFLICT(work_order_id) DO UPDATE SET code = excluded.code, scanned_at = excluded.scanned_at, source = excluded.source`,
    tag.workOrderId,
    tag.code,
    tag.scannedAt,
    tag.source,
  );
}

export async function getWorkOrderNote(database: SQLiteDatabase, workOrderId: string): Promise<string> {
  const row = await database.getFirstAsync<{ note: string }>(
    'SELECT note FROM work_order_notes WHERE work_order_id = ?', workOrderId,
  );
  return row?.note ?? '';
}

/** Saves technician notes on this device. Remote note sync is intentionally not implied. */
export async function saveWorkOrderNote(database: SQLiteDatabase, workOrderId: string, note: string): Promise<void> {
  await database.runAsync(
    `INSERT INTO work_order_notes (work_order_id, note, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(work_order_id) DO UPDATE SET note = excluded.note, updated_at = excluded.updated_at`,
    workOrderId,
    note.trim(),
    new Date().toISOString(),
  );
}

function fromStoredRow(row: StoredWorkOrder): WorkOrder {
  const payload = JSON.parse(row.payload_json) as WorkOrder;
  return {
    ...payload,
    status: row.status,
    syncState: row.sync_state,
    localVersion: row.local_version,
  };
}

export async function listWorkOrders(database: SQLiteDatabase): Promise<WorkOrder[]> {
  const rows = await database.getAllAsync<StoredWorkOrder>(
    'SELECT id, payload_json, status, sync_state, local_version FROM work_orders',
  );
  return rows.map(fromStoredRow).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
}

export async function findWorkOrder(database: SQLiteDatabase, id: string): Promise<WorkOrder | undefined> {
  const row = await database.getFirstAsync<StoredWorkOrder>(
    'SELECT id, payload_json, status, sync_state, local_version FROM work_orders WHERE id = ?',
    id,
  );
  return row ? fromStoredRow(row) : undefined;
}

export async function countPendingOperations(database: SQLiteDatabase): Promise<number> {
  const result = await database.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) AS count FROM sync_outbox',
  );
  return result?.count ?? 0;
}

export async function countConflictedWorkOrders(database: SQLiteDatabase): Promise<number> {
  const result = await database.getFirstAsync<{ count: number }>(
    "SELECT COUNT(*) AS count FROM work_orders WHERE sync_state = 'conflict'",
  );
  return result?.count ?? 0;
}

/** Replays the durable outbox against a local mock server; this is a demo adapter, not networking. */
export async function replayDemoOutbox(database: SQLiteDatabase): Promise<SyncSummary> {
  const operations = await database.getAllAsync<{
    operation_id: string;
    work_order_id: string;
    payload_json: string;
    base_version: number;
  }>(
    'SELECT operation_id, work_order_id, payload_json, base_version FROM sync_outbox ORDER BY created_at, rowid',
  );
  const summary: SyncSummary = { acknowledged: 0, conflicts: 0, retried: 0 };
  const blockedWorkOrders = new Set<string>();

  for (const operation of operations) {
    if (blockedWorkOrders.has(operation.work_order_id)) continue;
    const result: { status: 'acknowledged' | 'conflict' } = { status: 'conflict' };
    await withWriteTransaction(database, async (transaction) => {
      const alreadyApplied = await transaction.getFirstAsync<{ operation_id: string }>(
        'SELECT operation_id FROM demo_server_applied_operations WHERE operation_id = ?',
        operation.operation_id,
      );
      if (alreadyApplied) {
        await transaction.runAsync('DELETE FROM sync_outbox WHERE operation_id = ?', operation.operation_id);
        result.status = 'acknowledged';
      } else {
        const serverOrder = await transaction.getFirstAsync<{ status: JobStatus; version: number }>(
          'SELECT status, version FROM demo_server_work_orders WHERE id = ?',
          operation.work_order_id,
        );
        if (!serverOrder) {
          await transaction.runAsync(
            "UPDATE sync_outbox SET attempts = attempts + 1, last_error = 'Server work order was not found.' WHERE operation_id = ?",
            operation.operation_id,
          );
          await transaction.runAsync(
            "UPDATE work_orders SET sync_state = 'failed' WHERE id = ?",
            operation.work_order_id,
          );
          return;
        }
        if (serverOrder.version !== operation.base_version) {
          await transaction.runAsync(
            "UPDATE sync_outbox SET attempts = attempts + 1, last_error = 'Version conflict: server changed since this update was created.' WHERE operation_id = ?",
            operation.operation_id,
          );
          await transaction.runAsync(
            "UPDATE work_orders SET sync_state = 'conflict' WHERE id = ?",
            operation.work_order_id,
          );
          result.status = 'conflict';
          return;
        }

        const { status } = JSON.parse(operation.payload_json) as { status: JobStatus };
        await transaction.runAsync(
          'UPDATE demo_server_work_orders SET status = ?, version = version + 1 WHERE id = ?',
          status,
          operation.work_order_id,
        );
        await transaction.runAsync(
          'INSERT INTO demo_server_applied_operations (operation_id, applied_at) VALUES (?, ?)',
          operation.operation_id,
          new Date().toISOString(),
        );
        await transaction.runAsync('DELETE FROM sync_outbox WHERE operation_id = ?', operation.operation_id);
        result.status = 'acknowledged';
      }

      const pending = await transaction.getFirstAsync<{ count: number }>(
        'SELECT COUNT(*) AS count FROM sync_outbox WHERE work_order_id = ?',
        operation.work_order_id,
      );
      if ((pending?.count ?? 0) === 0) {
        await transaction.runAsync(
          "UPDATE work_orders SET sync_state = 'synced' WHERE id = ? AND sync_state != 'conflict'",
          operation.work_order_id,
        );
      }
    });

    if (result.status === 'acknowledged') summary.acknowledged += 1;
    else {
      const current = await database.getFirstAsync<{ sync_state: string }>(
        'SELECT sync_state FROM work_orders WHERE id = ?', operation.work_order_id,
      );
      if (current?.sync_state === 'conflict') summary.conflicts += 1;
      else summary.retried += 1;
      blockedWorkOrders.add(operation.work_order_id);
    }
  }
  return summary;
}

/** Creates a repeatable concurrent edit on the mock server to demonstrate conflict handling. */
export async function simulateDemoServerEdit(database: SQLiteDatabase, id: string): Promise<void> {
  const result = await database.runAsync(
    'UPDATE demo_server_work_orders SET version = version + 1 WHERE id = ?', id,
  );
  if (result.changes === 0) throw new Error('The demo server work order was not found.');
}

export async function resolveConflictKeepLocal(database: SQLiteDatabase, id: string): Promise<void> {
  await withWriteTransaction(database, async (transaction) => {
    const serverOrder = await transaction.getFirstAsync<{ version: number }>(
      'SELECT version FROM demo_server_work_orders WHERE id = ?', id,
    );
    if (!serverOrder) throw new Error('The demo server work order was not found.');
    const operations = await transaction.getAllAsync<{ operation_id: string }>(
      'SELECT operation_id FROM sync_outbox WHERE work_order_id = ? ORDER BY created_at, rowid', id,
    );
    const row = await transaction.getFirstAsync<StoredWorkOrder>(
      'SELECT id, payload_json, status, sync_state, local_version FROM work_orders WHERE id = ?', id,
    );
    if (!row) throw new Error('The local work order could not be found.');
    let nextBaseVersion = serverOrder.version;
    for (const operation of operations) {
      await transaction.runAsync(
        "UPDATE sync_outbox SET base_version = ?, last_error = NULL WHERE operation_id = ?",
        nextBaseVersion,
        operation.operation_id,
      );
      nextBaseVersion += 1;
    }
    const rebased = { ...fromStoredRow(row), localVersion: nextBaseVersion, syncState: 'pending' as const };
    await transaction.runAsync(
      "UPDATE work_orders SET payload_json = ?, local_version = ?, sync_state = 'pending' WHERE id = ?",
      JSON.stringify(rebased), nextBaseVersion, id,
    );
  });
}

export async function resolveConflictUseServer(database: SQLiteDatabase, id: string): Promise<WorkOrder> {
  let resolved: WorkOrder | undefined;
  await withWriteTransaction(database, async (transaction) => {
    const serverOrder = await transaction.getFirstAsync<{ status: JobStatus; version: number }>(
      'SELECT status, version FROM demo_server_work_orders WHERE id = ?', id,
    );
    const row = await transaction.getFirstAsync<StoredWorkOrder>(
      'SELECT id, payload_json, status, sync_state, local_version FROM work_orders WHERE id = ?', id,
    );
    if (!serverOrder || !row) throw new Error('The conflicted work order could not be found.');
    const current = fromStoredRow(row);
    resolved = {
      ...current,
      status: serverOrder.status,
      syncState: 'synced',
      localVersion: serverOrder.version,
    };
    await transaction.runAsync('DELETE FROM sync_outbox WHERE work_order_id = ?', id);
    await transaction.runAsync(
      "UPDATE work_orders SET payload_json = ?, status = ?, sync_state = 'synced', local_version = ?, updated_at = ? WHERE id = ?",
      JSON.stringify(resolved), serverOrder.status, serverOrder.version, new Date().toISOString(), id,
    );
  });
  if (!resolved) throw new Error('Could not resolve the server version.');
  return resolved;
}

export async function transitionWorkOrder(
  database: SQLiteDatabase,
  id: string,
  nextStatus: JobStatus,
): Promise<WorkOrder> {
  const allowedTransitions: Record<JobStatus, JobStatus[]> = {
    scheduled: ['in_progress'],
    in_progress: ['blocked', 'completed'],
    blocked: ['in_progress'],
    completed: [],
  };
  let updated: WorkOrder | undefined;

  await withWriteTransaction(database, async (transaction) => {
    const row = await transaction.getFirstAsync<StoredWorkOrder>(
      'SELECT id, payload_json, status, sync_state, local_version FROM work_orders WHERE id = ?',
      id,
    );
    if (!row) throw new Error(`Work order ${id} was not found.`);

    const current = fromStoredRow(row);
    if (!allowedTransitions[current.status].includes(nextStatus)) {
      throw new Error(`Cannot change a ${current.status} job to ${nextStatus}.`);
    }

    const nextVersion = current.localVersion + 1;
    const nextRecord: WorkOrder = {
      ...current,
      status: nextStatus,
      syncState: 'pending',
      localVersion: nextVersion,
    };
    updated = nextRecord;
    const now = new Date().toISOString();
    const operationId = `op_${id}_${nextVersion}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    await transaction.runAsync(
      `UPDATE work_orders
       SET payload_json = ?, status = ?, sync_state = 'pending', local_version = ?, updated_at = ?
       WHERE id = ?`,
      JSON.stringify(nextRecord),
      nextStatus,
      nextVersion,
      now,
      id,
    );
    await transaction.runAsync(
      `INSERT INTO sync_outbox (operation_id, work_order_id, operation_type, payload_json, base_version, created_at)
       VALUES (?, ?, 'WORK_ORDER_STATUS_CHANGED', ?, ?, ?)`,
      operationId,
      id,
      JSON.stringify({ status: nextStatus }),
      current.localVersion,
      now,
    );
  });

  if (!updated) throw new Error('The job update did not complete.');
  return updated;
}

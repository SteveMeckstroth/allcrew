/** Connectivity probe. The alias lets the Worker confirm D1 returned the row. */
export const D1_PING_SQL = 'SELECT 1 AS ok';

export async function pingDatabase(db: D1Database): Promise<void> {
  const row = await db.prepare(D1_PING_SQL).first<{ ok: number }>();
  if (row == null || Number(row.ok) !== 1) {
    throw new Error('D1 connectivity check failed');
  }
}

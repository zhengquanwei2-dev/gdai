import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

function identity(pid) {
  try {
    process.kill(pid, 0);
    if (process.platform === 'linux') {
      const stat = readFileSync('/proc/' + pid + '/stat', 'utf8');
      return stat.slice(stat.lastIndexOf(')') + 2).split(' ')[19];
    }
    return 'alive';
  } catch (error) {
    if (error.code === 'ESRCH' || error.code === 'ENOENT') return null;
    throw error;
  }
}

// Acquire before importing any business module: imports include recovery and
// migrations and must never run concurrently with another active executor.
export function acquireWorkerOwnership(directory, version) {
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const database = new DatabaseSync(join(directory, 'worker-owner.sqlite'));
  const nonce = randomUUID();
  database.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS owner(id INTEGER PRIMARY KEY CHECK(id=1),pid INTEGER,birth TEXT,nonce TEXT,version TEXT)');
  try {
    database.exec('BEGIN IMMEDIATE');
    const current = database.prepare('SELECT * FROM owner WHERE id=1').get();
    if (current && identity(current.pid) === current.birth) throw Error('已有任务执行 owner，拒绝同时启动第二个执行进程');
    database.prepare('INSERT OR REPLACE INTO owner VALUES(1,?,?,?,?)').run(process.pid, identity(process.pid), nonce, String(version));
    database.exec('COMMIT');
  } catch (error) {
    if (database.isTransaction) database.exec('ROLLBACK');
    database.close();
    throw error;
  }
  let released = false;
  return {
    release() {
      if (released) return;
      database.prepare('DELETE FROM owner WHERE id=1 AND nonce=?').run(nonce);
      released = true;
      database.close();
    },
  };
}

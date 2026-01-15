import { deriveThreadTitle } from '@/lib/chat/thread-title';
import { getDb, withTransaction } from './index';

export type Thread = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
};

const listStmt = () => getDb().query(`
  SELECT id, title, created_at as createdAt, updated_at as updatedAt
  FROM threads
  ORDER BY updated_at DESC
`);

export function getThreads(): Thread[] {
  return listStmt().all() as Thread[];
}

export function getThread(id: string): Thread | null {
  const row = getDb()
    .query('SELECT id, title, created_at as createdAt, updated_at as updatedAt FROM threads WHERE id = ?')
    .get(id) as Thread | undefined;

  return row ?? null;
}

export function createThread(title: string): Thread {
  const now = Date.now();
  const thread: Thread = {
    id: crypto.randomUUID(),
    title: deriveThreadTitle(title),
    createdAt: now,
    updatedAt: now
  };

  withTransaction(() => {
    getDb()
      .query('INSERT INTO threads (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)')
      .run(thread.id, thread.title, thread.createdAt, thread.updatedAt);
  });

  return thread;
}

export function touchThread(id: string) {
  getDb().query('UPDATE threads SET updated_at = ? WHERE id = ?').run(Date.now(), id);
}

export function deleteThread(id: string) {
  withTransaction(() => {
    getDb().query('DELETE FROM threads WHERE id = ?').run(id);
  });
}

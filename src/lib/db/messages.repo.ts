import { DEFAULT_THREAD_TITLE, deriveThreadTitle } from '@/lib/chat/thread-title';
import { getDb, withTransaction } from './index';
import type { UIMessage } from 'ai';

export type StoredMessage = {
  id: string;
  threadId: string;
  message: UIMessage;
  createdAt: number;
  idx: number;
};

function getFirstUserText(messages: UIMessage[]): string {
  for (const message of messages) {
    if (message.role !== 'user' || !Array.isArray(message.parts)) {
      continue;
    }

    const text = message.parts
      .filter((part) => part?.type === 'text')
      .map((part) => part.text)
      .join(' ')
      .trim();

    if (text) {
      return text;
    }
  }

  return '';
}

export function getMessagesForThread(threadId: string): UIMessage[] {
  const rows = getDb()
    .query('SELECT message_json FROM messages WHERE thread_id = ? ORDER BY idx ASC')
    .all(threadId) as { message_json: string }[];

  return rows.map((row) => JSON.parse(row.message_json) as UIMessage);
}

export function replaceMessagesForThread(threadId: string, messages: UIMessage[]) {
  const now = Date.now();
  const normalizedMessages = messages.map((message) =>
    message.id ? message : { ...message, id: crypto.randomUUID() }
  );
  const messageIds = Array.from(new Set(normalizedMessages.map((message) => message.id)));

  withTransaction(() => {
    getDb()
      .query('INSERT OR IGNORE INTO threads (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)')
      .run(threadId, DEFAULT_THREAD_TITLE, now, now);

    if (messageIds.length) {
      const placeholders = messageIds.map(() => '?').join(', ');
      getDb()
        .query(`DELETE FROM messages WHERE thread_id = ? AND id NOT IN (${placeholders})`)
        .run(threadId, ...messageIds);
    } else {
      getDb().query('DELETE FROM messages WHERE thread_id = ?').run(threadId);
    }

    const upsert = getDb().query(
      `INSERT INTO messages (id, thread_id, message_json, created_at, idx)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         thread_id = excluded.thread_id,
         message_json = excluded.message_json,
         idx = excluded.idx`
    );

    normalizedMessages.forEach((message, idx) => {
      upsert.run(message.id, threadId, JSON.stringify(message), Date.now(), idx);
    });

    const derivedTitle = deriveThreadTitle(getFirstUserText(normalizedMessages));
    if (derivedTitle !== DEFAULT_THREAD_TITLE) {
      getDb()
        .query('UPDATE threads SET title = ? WHERE id = ? AND title = ?')
        .run(derivedTitle, threadId, DEFAULT_THREAD_TITLE);
    }

    getDb().query('UPDATE threads SET updated_at = ? WHERE id = ?').run(Date.now(), threadId);
  });
}

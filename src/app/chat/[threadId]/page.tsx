import ChatClient from '@/components/chat/ChatClient';
import { getThreads } from '@/lib/db/threads.repo';
import { getMessagesForThread } from '@/lib/db/messages.repo';

export const dynamic = 'force-dynamic';

export default async function ThreadPage({
  params
}: {
  params: { threadId: string } | Promise<{ threadId: string }>;
}) {
  const { threadId } = await Promise.resolve(params);
  const threads = getThreads();
  const messages = getMessagesForThread(threadId);

  return (
    <ChatClient
      threadId={threadId}
      initialThreads={threads}
      initialMessages={messages}
    />
  );
}

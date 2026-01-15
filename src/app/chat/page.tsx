import ChatClient from '@/components/chat/ChatClient';
import { getThreads } from '@/lib/db/threads.repo';

export const dynamic = 'force-dynamic';

export default async function ChatIndexPage() {
  const threads = getThreads();
  return <ChatClient initialThreads={threads} initialMessages={[]} />;
}
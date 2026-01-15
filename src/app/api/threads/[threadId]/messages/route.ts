import { NextResponse } from 'next/server';
import { getMessagesForThread } from '@/lib/db/messages.repo';

export async function GET(
  _request: Request,
  { params }: { params: { threadId: string } | Promise<{ threadId: string }> }
) {
  const { threadId } = await Promise.resolve(params);
  const messages = getMessagesForThread(threadId);
  return NextResponse.json({ messages });
}

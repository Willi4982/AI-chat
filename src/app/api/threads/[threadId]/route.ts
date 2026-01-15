import { NextResponse } from 'next/server';
import { deleteThread, getThread } from '@/lib/db/threads.repo';

export async function GET(
  _request: Request,
  { params }: { params: { threadId: string } | Promise<{ threadId: string }> }
) {
  const { threadId } = await Promise.resolve(params);
  const thread = getThread(threadId);
  if (!thread) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  return NextResponse.json({ thread });
}

export async function DELETE(
  _request: Request,
  { params }: { params: { threadId: string } | Promise<{ threadId: string }> }
) {
  const { threadId } = await Promise.resolve(params);
  deleteThread(threadId);
  return NextResponse.json({ ok: true });
}

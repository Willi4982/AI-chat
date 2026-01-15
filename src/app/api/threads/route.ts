import { NextResponse } from 'next/server';
import { createThread, getThreads } from '@/lib/db/threads.repo';

export async function GET() {
  return NextResponse.json({ threads: getThreads() });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const title = typeof body?.title === 'string' ? body.title : '';
  const thread = createThread(title);
  return NextResponse.json({ thread });
}

import { openai } from '@ai-sdk/openai';
import { convertToModelMessages, streamText, validateUIMessages } from 'ai';
import { NextResponse } from 'next/server';
import { getChatTools } from '@/lib/chat/tools';
import { buildSystemPrompt } from '@/lib/chat/system-prompt';
import { getSheetNames } from '@/lib/xlsx';
import { getMessagesForThread, replaceMessagesForThread } from '@/lib/db/messages.repo';

function mergeMessages(stored: any[], incoming: any[]) {
  if (incoming.length) {
    return incoming;
  }
  return stored;
}

function getLastUserText(messages: any[]): string {
  const lastMessage = messages[messages.length - 1];
  if (lastMessage?.role !== 'user' || !Array.isArray(lastMessage.parts)) {
    return '';
  }
  return lastMessage.parts
    .filter((part: any) => part?.type === 'text')
    .map((part: any) => part.text)
    .join(' ');
}

function getToolChoiceFromText(text: string) {
  if (process.env.E2E_FORCE_TOOLCHOICE !== '1') {
    return undefined;
  }
  const match = text.match(/\b(?:use|call)\s+(createsheet|deletesheet|updatecell)\b/i);
  if (!match) {
    return undefined;
  }
  const requested = match[1].toLowerCase();
  if (requested === 'createsheet') {
    return { type: 'tool', toolName: 'createSheet' } as const;
  }
  if (requested === 'deletesheet') {
    return { type: 'tool', toolName: 'deleteSheet' } as const;
  }
  if (requested === 'updatecell') {
    return { type: 'tool', toolName: 'updateCell' } as const;
  }
  return undefined;
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const threadId = typeof body?.threadId === 'string' ? body.threadId : undefined;

  if (!threadId) {
    return NextResponse.json({ error: 'threadId is required' }, { status: 400 });
  }

  const storedMessages = getMessagesForThread(threadId);
  const incomingMessages = Array.isArray(body?.messages) ? body.messages : [];
  const tools = getChatTools();
  const sheetNames = await getSheetNames().catch(() => []);
  const systemPrompt = buildSystemPrompt(sheetNames);

  const mergedMessages = mergeMessages(storedMessages, incomingMessages);
  const validated = await validateUIMessages({ messages: mergedMessages, tools: tools as any });
  const lastUserText = getLastUserText(validated);
  const toolChoice = getToolChoiceFromText(lastUserText);

  // Persist incoming messages early so a client reload doesn't lose user input.
  replaceMessagesForThread(threadId, validated);

  const modelMessages = await convertToModelMessages(validated);
  const result = streamText({
    model: openai('gpt-4o-mini'),
    system: systemPrompt,
    messages: modelMessages,
    tools,
    toolChoice
  });

  return result.toUIMessageStreamResponse({
    originalMessages: validated,
    onFinish: async ({ messages }) => {
      replaceMessagesForThread(threadId, messages);
    }
  });
}

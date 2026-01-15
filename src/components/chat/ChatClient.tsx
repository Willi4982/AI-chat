'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useChat } from '@ai-sdk/react';
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithApprovalResponses,
  lastAssistantMessageIsCompleteWithToolCalls,
  type UIMessage
} from 'ai';
import MessageList from './MessageList';
import TableModal from '@/components/table/TableModal';
import type { Thread } from '@/lib/db/threads.repo';
import type { RangeValues } from '@/lib/xlsx/types';
import { decodeRange } from '@/lib/xlsx/a1';

const DEFAULT_RANGE = 'A1:D8';

type ChatClientProps = {
  threadId?: string;
  initialThreads: Thread[];
  initialMessages: UIMessage[];
};

function cacheKey(sheet: string, range: string) {
  return `${sheet}!${range}`;
}

function createEmptyTable(sheet: string, range: string): RangeValues {
  const decoded = decodeRange(range);
  const rows = decoded.end.row - decoded.start.row + 1;
  const cols = decoded.end.col - decoded.start.col + 1;
  const values = Array.from({ length: rows }, () => Array.from({ length: cols }, () => ''));
  return { sheet, range, values };
}

export default function ChatClient({ threadId, initialThreads, initialMessages }: ChatClientProps) {
  const router = useRouter();
  const [threads, setThreads] = useState(initialThreads);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(threadId ?? null);
  const threadIdRef = useRef<string | null>(threadId ?? null);
  const [activeTable, setActiveTable] = useState<RangeValues | null>(null);
  const [highlightRange, setHighlightRange] = useState<string | null>(null);
  const [tableCache, setTableCache] = useState<Record<string, RangeValues>>({});

  const [input, setInput] = useState('');
  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: '/api/chat',
        body: () => ({ threadId: threadIdRef.current ?? undefined })
      }),
    []
  );

  const chatId = threadId ?? 'draft';

  const {
    messages,
    sendMessage,
    addToolOutput,
    addToolApprovalResponse,
    status,
    setMessages
  } = useChat({
    id: chatId,
    messages: initialMessages,
    transport,
    sendAutomaticallyWhen: (options) =>
      lastAssistantMessageIsCompleteWithToolCalls(options) ||
      lastAssistantMessageIsCompleteWithApprovalResponses(options)
  });
  const isLoading = status !== 'ready';

  useEffect(() => {
    if (!threadId) {
      return;
    }
    if (initialMessages.length || messages.length) {
      return;
    }
    let active = true;
    const loadMessages = async () => {
      const response = await fetch(`/api/threads/${threadId}/messages`);
      if (!response.ok) {
        return;
      }
      const data = await response.json();
      if (!active || !Array.isArray(data?.messages)) {
        return;
      }
      setMessages((current) => (current.length ? current : data.messages));
    };
    loadMessages();
    return () => {
      active = false;
    };
  }, [initialMessages.length, messages.length, setMessages, threadId]);

  useEffect(() => {
    if (!threadId) {
      return;
    }
    threadIdRef.current = threadId;
    setActiveThreadId(threadId);
  }, [threadId]);

  const updateActiveThread = (id: string | null) => {
    threadIdRef.current = id;
    setActiveThreadId(id);
  };

  const toolRangeResults = useMemo(() => {
    const results: RangeValues[] = [];
    for (const message of messages as any[]) {
      for (const part of message.parts ?? []) {
        if (
          part?.type === 'tool-getRange' &&
          part.state === 'output-available' &&
          part.output
        ) {
          results.push(part.output as RangeValues);
        }
      }
    }
    return results;
  }, [messages]);

  useEffect(() => {
    if (!toolRangeResults.length) {
      return;
    }
    setTableCache((prev) => {
      const next = { ...prev };
      for (const result of toolRangeResults) {
        next[cacheKey(result.sheet, result.range)] = result;
      }
      return next;
    });
  }, [toolRangeResults]);

  const handleNewChat = () => {
    if (threadId) {
      router.push('/chat');
      return;
    }
    if (typeof window !== 'undefined' && window.location.pathname !== '/chat') {
      window.history.replaceState(null, '', '/chat');
    }
    updateActiveThread(null);
    setMessages([]);
    setInput('');
  };

  const handleDeleteThread = async (id: string, event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    if (!window.confirm('Delete this chat?')) {
      return;
    }
    const response = await fetch(`/api/threads/${id}`, { method: 'DELETE' });
    if (!response.ok) {
      window.alert('Failed to delete the chat.');
      return;
    }
    setThreads((prev) => prev.filter((thread) => thread.id !== id));
    if (id === (threadId ?? activeThreadId)) {
      updateActiveThread(null);
      setMessages([]);
      setInput('');
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', '/chat');
      }
      if (threadId) {
        router.push('/chat');
      }
    }
  };

  const ensureThread = async (title?: string) => {
    if (threadIdRef.current) {
      return threadIdRef.current;
    }
    const response = await fetch('/api/threads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title })
    });
    const data = await response.json().catch(() => ({}));
    if (data?.thread) {
      setThreads((prev) => [data.thread, ...prev]);
      updateActiveThread(data.thread.id);
      return data.thread.id as string;
    }
    return null;
  };

  const openTableRequest = (sheet: string, range?: string) => {
    const resolvedRange = range ?? DEFAULT_RANGE;
    const cached = tableCache[cacheKey(sheet, resolvedRange)];
    setActiveTable(cached ?? createEmptyTable(sheet, resolvedRange));
    setHighlightRange(range ?? null);
  };

  const highlightRequest = (sheet: string, range: string) => {
    const cached = tableCache[cacheKey(sheet, range)];
    setActiveTable(cached ?? createEmptyTable(sheet, range));
    setHighlightRange(range);
  };

  const handleInsertMention = (mention: string) => {
    setInput((prev) => `${prev}${prev.trim().length ? ' ' : ''}${mention}`);
  };

  const sendCurrentInput = async () => {
    const text = input.trim();
    if (!text) {
      return;
    }
    setInput('');
    const resolvedThreadId = await ensureThread(text);
    if (!resolvedThreadId) {
      setInput(text);
      return;
    }
    await sendMessage({ text });
    if (!threadId && typeof window !== 'undefined') {
      window.history.replaceState(null, '', `/chat/${resolvedThreadId}`);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await sendCurrentInput();
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(event.target.value);
  };

  return (
    <>
      <aside>
        <button type="button" onClick={handleNewChat} data-testid="new-chat">
          New chat
        </button>
        <div className="thread-list" data-testid="thread-list">
          {threads.map((thread) => (
            <div
              key={thread.id}
              className={`thread-item ${thread.id === (threadId ?? activeThreadId) ? 'active' : ''}`}
              onClick={() => router.push(`/chat/${thread.id}`)}
              data-testid="thread-item"
            >
              <span>{thread.title}</span>
              <button
                type="button"
                className="thread-delete"
                onClick={(event) => handleDeleteThread(thread.id, event)}
                data-testid="delete-thread"
              >
                Delete
              </button>
            </div>
          ))}
        </div>
      </aside>

      <section className="chat-shell">
        <MessageList
          messages={messages}
          onToolOutput={addToolOutput}
          onToolApproval={addToolApprovalResponse}
          onOpenTablePreview={(data) => {
            setActiveTable(data);
            setHighlightRange(null);
          }}
          onOpenTableRequest={openTableRequest}
          onHighlightRequest={highlightRequest}
        />
        <form className="chat-input" onSubmit={handleSubmit} data-testid="chat-form">
          <textarea
            name="message"
            placeholder="Ask about the spreadsheet..."
            value={input}
            onChange={handleInputChange}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.shiftKey) {
                return;
              }
              if ((event.nativeEvent as KeyboardEvent).isComposing) {
                return;
              }
              event.preventDefault();
              void sendCurrentInput();
            }}
            data-testid="chat-input"
          />
          <button type="submit" disabled={isLoading} data-testid="chat-send">
            Send
          </button>
        </form>
      </section>

      {activeTable ? (
        <TableModal
          sheet={activeTable.sheet}
          range={activeTable.range}
          values={activeTable.values}
          highlightRange={highlightRange ?? undefined}
          onClose={() => setActiveTable(null)}
          onInsertMention={handleInsertMention}
        />
      ) : null}
    </>
  );
}

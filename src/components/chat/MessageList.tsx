'use client';

import ToolParts from './ToolParts';
import type { UIMessage } from 'ai';

type MessageListProps = {
  messages: UIMessage[];
  onToolOutput: (payload: { tool: string; toolCallId: string; output: unknown }) => void;
  onToolApproval: (payload: { id: string; approved: boolean }) => void;
  onOpenTablePreview: (data: any) => void;
  onOpenTableRequest: (sheet: string, range?: string) => void;
  onHighlightRequest: (sheet: string, range: string) => void;
};

export default function MessageList({
  messages,
  onToolOutput,
  onToolApproval,
  onOpenTablePreview,
  onOpenTableRequest,
  onHighlightRequest
}: MessageListProps) {
  return (
    <div className="messages" data-testid="message">
      {messages.map((message) => (
        <div key={message.id} className={`message ${message.role}`} data-testid="message-item">
          <div className="meta">{message.role}</div>
          {message.parts?.length ? (
            message.parts.map((part, index) => (
              <ToolParts
                key={`${message.id}-${index}`}
                part={part}
                onToolOutput={onToolOutput}
                onToolApproval={onToolApproval}
                onOpenTablePreview={onOpenTablePreview}
                onOpenTableRequest={onOpenTableRequest}
                onHighlightRequest={onHighlightRequest}
              />
            ))
          ) : (
            <p>{(message as any).content}</p>
          )}
        </div>
      ))}
    </div>
  );
}

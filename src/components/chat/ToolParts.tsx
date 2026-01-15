'use client';

import TablePreview from '@/components/table/TablePreview';
import type { RangeValues } from '@/lib/xlsx/types';

type ToolPartsProps = {
  part: any;
  onToolOutput: (payload: { tool: string; toolCallId: string; output: unknown }) => void;
  onToolApproval: (payload: { id: string; approved: boolean }) => void;
  onOpenTablePreview: (data: RangeValues) => void;
  onOpenTableRequest: (sheet: string, range?: string) => void;
  onHighlightRequest: (sheet: string, range: string) => void;
};

function getToolName(part: any) {
  if (part.type === 'dynamic-tool') {
    return part.toolName;
  }
  if (typeof part.type === 'string' && part.type.startsWith('tool-')) {
    return part.type.slice(5);
  }
  return part.toolName ?? part.name ?? part.tool?.name;
}

function getToolCallId(part: any) {
  return part.toolCallId ?? part.id ?? part.toolCall?.id;
}

function getToolArgs(part: any) {
  return part.input ?? part.args ?? part.tool?.args ?? part.parameters;
}

function formatToolDetails(toolName: string, args: Record<string, unknown>) {
  const toStringValue = (value: unknown) => {
    if (value == null) {
      return '';
    }
    if (typeof value === 'string') {
      return value;
    }
    if (typeof value === 'number' || typeof value === 'boolean') {
      return String(value);
    }
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  };

  const parts: string[] = [];
  if (toolName === 'updateCell') {
    const sheet = toStringValue((args as any).sheet);
    const cell = toStringValue((args as any).cell);
    const value = toStringValue((args as any).value);
    if (sheet) parts.push(`sheet "${sheet}"`);
    if (cell) parts.push(`cell "${cell}"`);
    if (value) parts.push(`value "${value}"`);
  }
  if (toolName === 'createSheet' || toolName === 'deleteSheet') {
    const sheet = toStringValue((args as any).sheet);
    if (sheet) parts.push(`sheet "${sheet}"`);
  }

  return parts.length ? parts.join(', ') : '';
}

export default function ToolParts({
  part,
  onToolOutput,
  onToolApproval,
  onOpenTablePreview,
  onOpenTableRequest,
  onHighlightRequest
}: ToolPartsProps) {
  if (part.type === 'text') {
    return <p>{part.text}</p>;
  }

  if (typeof part.type === 'string' && (part.type.startsWith('tool-') || part.type === 'dynamic-tool')) {
    const toolName = getToolName(part);
    const args = getToolArgs(part) ?? {};
    const toolCallId = getToolCallId(part) ?? '';
    const detailText = formatToolDetails(toolName, args);
    const detailSuffix = detailText ? ` (${detailText})` : '';

    if (part.state === 'approval-requested' && part.approval?.id) {
      return (
        <div className="tool-card" data-testid="approval-card">
          <div>Approval required for {toolName}{detailSuffix}</div>
          <div>
            <button
              type="button"
              onClick={() => onToolApproval({ id: part.approval.id, approved: true })}
              data-testid="approve"
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => onToolApproval({ id: part.approval.id, approved: false })}
              data-testid="deny"
            >
              No
            </button>
          </div>
        </div>
      );
    }

    if (part.state === 'approval-responded' && part.approval) {
      return (
        <div className="tool-card">
          <div>
            Approval {part.approval.approved ? 'approved' : 'denied'} for {toolName}{detailSuffix}
          </div>
        </div>
      );
    }

    if (toolName === 'openTable' && part.state === 'input-available') {
      return (
        <div className="tool-card">
          <div>Tool: openTable ({args.sheet}{args.range ? ` ${args.range}` : ''})</div>
          <button
            type="button"
            onClick={() => {
              onOpenTableRequest(args.sheet, args.range);
              onToolOutput({ tool: 'openTable', toolCallId, output: { opened: true } });
            }}
          >
            Open table
          </button>
        </div>
      );
    }

    if (toolName === 'highlightCells' && part.state === 'input-available') {
      return (
        <div className="tool-card">
          <div>Tool: highlightCells ({args.sheet} {args.range})</div>
          <button
            type="button"
            onClick={() => {
              onHighlightRequest(args.sheet, args.range);
              onToolOutput({
                tool: 'highlightCells',
                toolCallId,
                output: { highlighted: true, range: args.range }
              });
            }}
          >
            Highlight
          </button>
        </div>
      );
    }

    if (toolName === 'getRange' && part.state === 'output-available' && part.output) {
      const result = part.output as RangeValues;
      return (
        <div className="tool-card">
          <div>Range {result.sheet}!{result.range}</div>
          <TablePreview
            sheet={result.sheet}
            range={result.range}
            values={result.values}
            onOpen={() => onOpenTablePreview(result)}
          />
        </div>
      );
    }

    if (part.state === 'output-available') {
      return (
        <div className="tool-card">
          <div>Tool result: {toolName}</div>
          <pre>{JSON.stringify(part.output, null, 2)}</pre>
        </div>
      );
    }

    if (part.state === 'output-denied') {
      return (
        <div className="tool-card">
          <div>Tool denied: {toolName}{detailSuffix}</div>
        </div>
      );
    }

    if (part.state === 'output-error') {
      return (
        <div className="tool-card">
          <div>Tool error: {toolName}</div>
          <pre>{part.errorText}</pre>
        </div>
      );
    }

    return (
      <div className="tool-card">
        <div>Tool call: {toolName}</div>
      </div>
    );
  }

  return null;
}

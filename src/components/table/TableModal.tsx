'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { decodeRange, encodeCell, encodeRange, normalizeRange } from '@/lib/xlsx/a1';

type TableModalProps = {
  sheet: string;
  range: string;
  values: string[][];
  highlightRange?: string;
  onClose: () => void;
  onInsertMention: (mention: string) => void;
};

type Selection = {
  start: { row: number; col: number };
  end: { row: number; col: number };
};

export default function TableModal({
  sheet,
  range,
  values,
  highlightRange,
  onClose,
  onInsertMention
}: TableModalProps) {
  const [selection, setSelection] = useState<Selection | null>(null);
  const selectionRef = useRef<Selection | null>(null);
  const isSelectingRef = useRef(false);
  const tableRef = useRef<HTMLTableElement | null>(null);
  const baseRange = useMemo(() => decodeRange(range), [range]);
  const highlight = useMemo(() => (highlightRange ? decodeRange(highlightRange) : null), [
    highlightRange
  ]);

  const rowCount = values.length;
  const colCount = values[0]?.length ?? 0;

  useEffect(() => {
    const handleMouseUp = () => {
      isSelectingRef.current = false;
    };
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
  }, []);

  useEffect(() => {
    const table = tableRef.current;
    if (!table) {
      return;
    }
    const cells = Array.from(
      table.querySelectorAll<HTMLTableCellElement>('td[data-row][data-col]')
    );
    const handleEnter = (event: Event) => {
      if (!isSelectingRef.current) {
        return;
      }
      const target = event.currentTarget as HTMLTableCellElement;
      const row = Number(target.dataset.row);
      const col = Number(target.dataset.col);
      const current = selectionRef.current;
      if (!current || Number.isNaN(row) || Number.isNaN(col)) {
        return;
      }
      const nextSelection = { ...current, end: { row, col } };
      selectionRef.current = nextSelection;
      setSelection(nextSelection);
    };
    cells.forEach((cell) => cell.addEventListener('mouseenter', handleEnter));
    return () => {
      cells.forEach((cell) => cell.removeEventListener('mouseenter', handleEnter));
    };
  }, [rowCount, colCount]);
  const selectedRange = useMemo(() => {
    if (!selection) {
      return range;
    }
    const normalized = normalizeRange({
      start: {
        row: baseRange.start.row + selection.start.row,
        col: baseRange.start.col + selection.start.col
      },
      end: {
        row: baseRange.start.row + selection.end.row,
        col: baseRange.start.col + selection.end.col
      }
    });
    return encodeRange(normalized);
  }, [selection, baseRange, range]);

  const mention = `@${sheet}!${selectedRange}`;

  const handleInsert = () => {
    onInsertMention(mention);
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(mention);
  };

  const isHighlighted = (rowIndex: number, colIndex: number) => {
    const absoluteRow = baseRange.start.row + rowIndex;
    const absoluteCol = baseRange.start.col + colIndex;
    if (!highlight) {
      return false;
    }
    return (
      absoluteRow >= highlight.start.row &&
      absoluteRow <= highlight.end.row &&
      absoluteCol >= highlight.start.col &&
      absoluteCol <= highlight.end.col
    );
  };

  const isSelected = (rowIndex: number, colIndex: number) => {
    if (!selection) {
      return false;
    }
    const normalized = normalizeRange(selection);
    return (
      rowIndex >= normalized.start.row &&
      rowIndex <= normalized.end.row &&
      colIndex >= normalized.start.col &&
      colIndex <= normalized.end.col
    );
  };

  return (
    <div className="table-modal" data-testid="table-modal">
      <div className="panel">
        <div>
          <strong>{sheet}</strong> {range}
        </div>
        <div className="table-grid">
          <table ref={tableRef}>
            <thead>
              <tr>
                <th />
                {Array.from({ length: colCount }, (_, colIndex) => {
                  const col = baseRange.start.col + colIndex;
                  return <th key={`col-${col}`}>{encodeCell({ row: 0, col }).replace(/\d+/g, '')}</th>;
                })}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: rowCount }, (_, rowIndex) => {
                const absoluteRow = baseRange.start.row + rowIndex + 1;
                return (
                  <tr key={`row-${rowIndex}`}>
                    <th>{absoluteRow}</th>
                    {Array.from({ length: colCount }, (_, colIndex) => {
                      const cellKey = `cell-${rowIndex}-${colIndex}`;
                      const selected = isSelected(rowIndex, colIndex);
                      const highlighted = isHighlighted(rowIndex, colIndex);
                      return (
                        <td
                          key={cellKey}
                          className={selected || highlighted ? 'selected' : ''}
                          onMouseDown={() => {
                            isSelectingRef.current = true;
                            const nextSelection = {
                              start: { row: rowIndex, col: colIndex },
                              end: { row: rowIndex, col: colIndex }
                            };
                            selectionRef.current = nextSelection;
                            setSelection(nextSelection);
                          }}
                          data-row={rowIndex}
                          data-col={colIndex}
                          data-testid="table-cell"
                        >
                          {values[rowIndex]?.[colIndex] ?? ''}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="modal-actions">
          <button type="button" onClick={handleCopy}>
            Copy
          </button>
          <button type="button" onClick={handleInsert} data-testid="insert-mention">
            Insert mention
          </button>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

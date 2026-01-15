export type CellAddress = { row: number; col: number };
export type CellRange = { start: CellAddress; end: CellAddress };

const A_CODE = 'A'.charCodeAt(0);

export function encodeColumn(col: number): string {
  let n = col + 1;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(A_CODE + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

export function decodeColumn(col: string): number {
  let n = 0;
  const upper = col.toUpperCase();
  for (let i = 0; i < upper.length; i += 1) {
    n = n * 26 + (upper.charCodeAt(i) - A_CODE + 1);
  }
  return n - 1;
}

export function decodeCell(cell: string): CellAddress {
  const match = /^([A-Z]+)(\d+)$/.exec(cell.toUpperCase());
  if (!match) {
    throw new Error(`Invalid cell address: ${cell}`);
  }
  const [, colRaw, rowRaw] = match;
  return {
    col: decodeColumn(colRaw),
    row: Number(rowRaw) - 1
  };
}

export function encodeCell(cell: CellAddress): string {
  return `${encodeColumn(cell.col)}${cell.row + 1}`;
}

export function normalizeRange(range: CellRange): CellRange {
  return {
    start: {
      row: Math.min(range.start.row, range.end.row),
      col: Math.min(range.start.col, range.end.col)
    },
    end: {
      row: Math.max(range.start.row, range.end.row),
      col: Math.max(range.start.col, range.end.col)
    }
  };
}

export function decodeRange(range: string): CellRange {
  const parts = range.split(':');
  if (parts.length === 1) {
    const cell = decodeCell(parts[0]);
    return { start: cell, end: cell };
  }
  if (parts.length === 2) {
    return normalizeRange({ start: decodeCell(parts[0]), end: decodeCell(parts[1]) });
  }
  throw new Error(`Invalid range: ${range}`);
}

export function encodeRange(range: CellRange): string {
  const normalized = normalizeRange(range);
  if (
    normalized.start.row === normalized.end.row &&
    normalized.start.col === normalized.end.col
  ) {
    return encodeCell(normalized.start);
  }
  return `${encodeCell(normalized.start)}:${encodeCell(normalized.end)}`;
}

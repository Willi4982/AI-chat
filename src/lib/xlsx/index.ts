import * as XLSX from 'xlsx';
import { resolve } from 'node:path';
import { decodeCell, encodeRange } from './a1';
import { withXlsxLock } from './mutex';
import type {
  CreateSheetInput,
  CreateSheetResult,
  DeleteSheetInput,
  DeleteSheetResult,
  ExplainFormulaResult,
  RangeValues,
  UpdateCellInput,
  UpdateCellResult
} from './types';

const XLSX_PATH = resolve(process.cwd(), process.env.XLSX_PATH ?? 'data/example.xlsx');

async function readWorkbook() {
  const buffer = await Bun.file(XLSX_PATH).arrayBuffer();
  return XLSX.read(buffer, { type: 'array', cellFormula: true, cellNF: true, cellText: true });
}

function resolveSheetName(workbook: XLSX.WorkBook, sheet: string): string | null {
  if (workbook.Sheets[sheet]) {
    return sheet;
  }
  const lower = sheet.toLowerCase();
  const match = workbook.SheetNames.find((name) => name.toLowerCase() === lower);
  return match ?? null;
}

export async function createSheet(input: CreateSheetInput): Promise<CreateSheetResult> {
  const requestedName = input.sheet.trim();
  if (!requestedName) {
    throw new Error('Sheet name is required.');
  }

  return withXlsxLock(async () => {
    const workbook = await readWorkbook();
    const resolvedName = resolveSheetName(workbook, requestedName);
    if (resolvedName) {
      return { ok: true, sheet: resolvedName, created: false };
    }

    const worksheet = XLSX.utils.aoa_to_sheet([]);
    XLSX.utils.book_append_sheet(workbook, worksheet, requestedName);

    const output = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
    await Bun.write(XLSX_PATH, output);

    return { ok: true, sheet: requestedName, created: true };
  });
}

export async function deleteSheet(input: DeleteSheetInput): Promise<DeleteSheetResult> {
  const requestedName = input.sheet.trim();
  if (!requestedName) {
    throw new Error('Sheet name is required.');
  }

  return withXlsxLock(async () => {
    const workbook = await readWorkbook();
    const resolvedName = resolveSheetName(workbook, requestedName);
    if (!resolvedName) {
      const available = workbook.SheetNames.join(', ');
      throw new Error(`Sheet not found: ${input.sheet}. Available sheets: ${available || 'none'}`);
    }

    if (workbook.SheetNames.length <= 1) {
      throw new Error('Cannot delete the last sheet.');
    }

    const sheetIndex = workbook.SheetNames.findIndex((name) => name === resolvedName);
    if (sheetIndex >= 0) {
      workbook.SheetNames.splice(sheetIndex, 1);
    }
    delete workbook.Sheets[resolvedName];

    const output = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
    await Bun.write(XLSX_PATH, output);

    return { ok: true, sheet: resolvedName, deleted: true };
  });
}

export async function getRangeData(sheet: string, range: string): Promise<RangeValues> {
  const workbook = await readWorkbook();
  const resolvedName = resolveSheetName(workbook, sheet);
  if (!resolvedName) {
    const available = workbook.SheetNames.join(', ');
    throw new Error(`Sheet not found: ${sheet}. Available sheets: ${available || 'none'}`);
  }
  const worksheet = workbook.Sheets[resolvedName];

  const decoded = XLSX.utils.decode_range(range);
  const values: string[][] = [];
  const formulas: (string | null)[][] = [];

  for (let row = decoded.s.r; row <= decoded.e.r; row += 1) {
    const rowValues: string[] = [];
    const rowFormulas: (string | null)[] = [];
    for (let col = decoded.s.c; col <= decoded.e.c; col += 1) {
      const addr = XLSX.utils.encode_cell({ r: row, c: col });
      const cell = worksheet[addr] as XLSX.CellObject | undefined;
      rowValues.push(cell?.v != null ? String(cell.v) : '');
      rowFormulas.push(cell?.f != null ? String(cell.f) : null);
    }
    values.push(rowValues);
    formulas.push(rowFormulas);
  }

  return {
    sheet: resolvedName,
    range: encodeRange({
      start: { row: decoded.s.r, col: decoded.s.c },
      end: { row: decoded.e.r, col: decoded.e.c }
    }),
    values,
    formulas
  };
}

export async function updateCell(input: UpdateCellInput): Promise<UpdateCellResult> {
  return withXlsxLock(async () => {
    const workbook = await readWorkbook();
    const resolvedName = resolveSheetName(workbook, input.sheet);
    if (!resolvedName) {
      const available = workbook.SheetNames.join(', ');
      throw new Error(`Sheet not found: ${input.sheet}. Available sheets: ${available || 'none'}`);
    }
    const worksheet = workbook.Sheets[resolvedName];

    const decoded = decodeCell(input.cell);
    const addr = XLSX.utils.encode_cell({ r: decoded.row, c: decoded.col });
    worksheet[addr] = { t: 's', v: input.value } as XLSX.CellObject;

    const currentRef = worksheet['!ref'] as string | undefined;
    const range = currentRef
      ? XLSX.utils.decode_range(currentRef)
      : { s: { r: decoded.row, c: decoded.col }, e: { r: decoded.row, c: decoded.col } };

    range.s.r = Math.min(range.s.r, decoded.row);
    range.s.c = Math.min(range.s.c, decoded.col);
    range.e.r = Math.max(range.e.r, decoded.row);
    range.e.c = Math.max(range.e.c, decoded.col);
    worksheet['!ref'] = XLSX.utils.encode_range(range);

    const output = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
    await Bun.write(XLSX_PATH, output);

    return { ok: true, sheet: resolvedName, cell: input.cell, value: input.value };
  });
}

export async function explainFormula(sheet: string, cell: string): Promise<ExplainFormulaResult> {
  const workbook = await readWorkbook();
  const resolvedName = resolveSheetName(workbook, sheet);
  if (!resolvedName) {
    const available = workbook.SheetNames.join(', ');
    throw new Error(`Sheet not found: ${sheet}. Available sheets: ${available || 'none'}`);
  }
  const worksheet = workbook.Sheets[resolvedName];

  const decoded = decodeCell(cell);
  const addr = XLSX.utils.encode_cell({ r: decoded.row, c: decoded.col });
  const cellObj = worksheet[addr] as XLSX.CellObject | undefined;
  const formula = cellObj?.f != null ? String(cellObj.f) : null;

  const referencedRanges = formula ? extractRanges(formula) : [];
  const explanation = formula
    ? `Formula ${formula} references ${referencedRanges.length ? referencedRanges.join(', ') : 'no ranges'}.`
    : 'No formula in this cell.';

  return { sheet: resolvedName, cell, formula, explanation, referencedRanges };
}

function extractRanges(formula: string): string[] {
  const matches = formula.match(/\b[A-Z]+\d+(?::[A-Z]+\d+)?\b/g);
  return matches ? Array.from(new Set(matches)) : [];
}

export function getWorkbookPath() {
  return XLSX_PATH;
}

export async function getSheetNames() {
  const workbook = await readWorkbook();
  return workbook.SheetNames;
}

export async function getRangeDataFromMention(mention: string) {
  const match = /@([^!]+)!([A-Z]+\d+(?::[A-Z]+\d+)?)/.exec(mention);
  if (!match) {
    throw new Error(`Invalid mention: ${mention}`);
  }
  const [, sheet, range] = match;
  return getRangeData(sheet, range);
}

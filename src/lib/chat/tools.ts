import { tool } from '@ai-sdk/provider-utils';
import { z } from 'zod';
import { createSheet, deleteSheet, explainFormula, getRangeData, updateCell } from '@/lib/xlsx';
import type { CreateSheetInput, DeleteSheetInput, UpdateCellInput } from '@/lib/xlsx/types';

export const toolSchemas = {
  openTable: z.object({
    sheet: z.string(),
    range: z.string().optional()
  }),
  openTableOutput: z.object({
    opened: z.boolean()
  }),
  highlightCells: z.object({
    sheet: z.string(),
    range: z.string()
  }),
  highlightOutput: z.object({
    highlighted: z.boolean(),
    range: z.string()
  }),
  getRange: z.object({
    sheet: z.string(),
    range: z.string()
  }),
  createSheet: z.object({
    sheet: z.string()
  }),
  createSheetOutput: z.object({
    ok: z.literal(true),
    sheet: z.string(),
    created: z.boolean()
  }),
  deleteSheet: z.object({
    sheet: z.string()
  }),
  deleteSheetOutput: z.object({
    ok: z.literal(true),
    sheet: z.string(),
    deleted: z.boolean()
  }),
  updateCell: z.object({
    sheet: z.string(),
    cell: z.string(),
    value: z.string()
  }),
  explainFormula: z.object({
    sheet: z.string(),
    cell: z.string()
  })
};

export function getChatTools() {
  type GetRangeInput = z.infer<typeof toolSchemas.getRange>;
  type ExplainFormulaInput = z.infer<typeof toolSchemas.explainFormula>;
  type CreateSheetInputSchema = z.infer<typeof toolSchemas.createSheet>;
  type DeleteSheetInputSchema = z.infer<typeof toolSchemas.deleteSheet>;

  return {
    openTable: tool({
      description: 'Open a spreadsheet table in the UI for a sheet and optional range.',
      inputSchema: toolSchemas.openTable,
      outputSchema: toolSchemas.openTableOutput
    }),
    highlightCells: tool({
      description: 'Highlight a cell range inside the open table modal.',
      inputSchema: toolSchemas.highlightCells,
      outputSchema: toolSchemas.highlightOutput
    }),
    getRange: tool({
      description: 'Read a range of cells from the workbook and return values/formulas.',
      inputSchema: toolSchemas.getRange,
      execute: async ({ sheet, range }: GetRangeInput) => getRangeData(sheet, range)
    }),
    createSheet: tool({
      description: 'Create a new sheet in the workbook. Requires approval.',
      inputSchema: toolSchemas.createSheet,
      outputSchema: toolSchemas.createSheetOutput,
      needsApproval: true,
      execute: async (input: CreateSheetInputSchema) => createSheet(input as CreateSheetInput)
    }),
    deleteSheet: tool({
      description: 'Delete a sheet from the workbook. Requires approval.',
      inputSchema: toolSchemas.deleteSheet,
      outputSchema: toolSchemas.deleteSheetOutput,
      needsApproval: true,
      execute: async (input: DeleteSheetInputSchema) => deleteSheet(input as DeleteSheetInput)
    }),
    updateCell: tool({
      description: 'Update a single cell value in the workbook. Requires approval.',
      inputSchema: toolSchemas.updateCell,
      needsApproval: true,
      execute: async (input: UpdateCellInput) => updateCell(input)
    }),
    explainFormula: tool({
      description: 'Explain the formula in a cell and the ranges it references.',
      inputSchema: toolSchemas.explainFormula,
      execute: async ({ sheet, cell }: ExplainFormulaInput) => explainFormula(sheet, cell)
    })
  };
}

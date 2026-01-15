export type RangeValues = {
  sheet: string;
  range: string;
  values: string[][];
  formulas?: (string | null)[][];
};

export type CreateSheetInput = {
  sheet: string;
};

export type CreateSheetResult = {
  ok: true;
  sheet: string;
  created: boolean;
};

export type DeleteSheetInput = {
  sheet: string;
};

export type DeleteSheetResult = {
  ok: true;
  sheet: string;
  deleted: boolean;
};

export type UpdateCellInput = {
  sheet: string;
  cell: string;
  value: string;
};

export type UpdateCellResult = {
  ok: true;
  sheet: string;
  cell: string;
  value: string;
};

export type ExplainFormulaResult = {
  sheet: string;
  cell: string;
  formula: string | null;
  explanation: string;
  referencedRanges: string[];
};

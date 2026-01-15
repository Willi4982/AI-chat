'use client';

import type { RangeValues } from '@/lib/xlsx/types';

type TablePreviewProps = RangeValues & {
  onOpen: () => void;
};

export default function TablePreview({ sheet, range, values, onOpen }: TablePreviewProps) {
  return (
    <div className="table-preview" onClick={onOpen} role="button" data-testid="table-preview">
      <table>
        <thead>
          <tr>
            <th colSpan={values[0]?.length ?? 1}>{sheet}!{range}</th>
          </tr>
        </thead>
        <tbody>
          {values.map((row, rowIndex) => (
            <tr key={`row-${rowIndex}`}>
              {row.map((cell, colIndex) => (
                <td key={`cell-${rowIndex}-${colIndex}`}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

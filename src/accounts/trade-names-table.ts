// Trade-names table reader (spec: account-join, Requirement 12). Pure; writes nothing.
import { splitCsvCells, splitCsvLines } from './csv.js';

export interface TradeNameLine {
  pageName: string;
  registerLegalName: string;
  whereRead: string;
}

const HEADER = 'page_name,register_legal_name,where_read';

export function parseTradeNamesTable(csvText: string): TradeNameLine[] {
  const lines = splitCsvLines(csvText);
  if ((lines[0] ?? '') !== HEADER) {
    throw new Error(`trade-names table line 1: the first line must be ${HEADER}`);
  }
  const out: TradeNameLine[] = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i] as string;
    if (line.trim() === '') continue;
    const cells = splitCsvCells(line);
    if (cells.length !== 3) {
      throw new Error(`trade-names table line ${i + 1}: expected 3 cells, found ${cells.length}`);
    }
    out.push({ pageName: cells[0] as string, registerLegalName: cells[1] as string, whereRead: cells[2] as string });
  }
  return out;
}

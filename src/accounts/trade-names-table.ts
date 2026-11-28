export interface TradeNameLine {
  pageName: string;
  registerLegalName: string;
  whereRead: string;
}

const HEADER = ['page_name', 'register_legal_name', 'where_read'];

interface Record {
  line: number; // line of the file where the record starts; the header is line 1
  cells: string[];
}

// Splits CSV text into records. Double-quoted cells may hold commas, line breaks
// and doubled quotes. A final empty line (trailing line break) is not a record.
function splitRecords(text: string): Record[] {
  const records: Record[] = [];
  let cells: string[] = [];
  let cell = '';
  let inQuotes = false;
  let line = 1;
  let startLine = 1;
  let sawContent = false;

  const endRecord = (): void => {
    cells.push(cell);
    records.push({ line: startLine, cells });
    cells = [];
    cell = '';
    sawContent = false;
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        if (ch === '\n') line++;
        cell += ch;
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      sawContent = true;
    } else if (ch === ',') {
      cells.push(cell);
      cell = '';
      sawContent = true;
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      endRecord();
      line++;
      startLine = line;
    } else {
      cell += ch;
      sawContent = true;
    }
  }
  if (sawContent || cell !== '' || cells.length > 0) endRecord();
  return records;
}

export function parseTradeNamesTable(csvText: string): TradeNameLine[] {
  const text = csvText.charCodeAt(0) === 0xfeff ? csvText.slice(1) : csvText;
  const records = splitRecords(text);

  const header = records[0];
  if (
    header === undefined ||
    header.cells.length !== HEADER.length ||
    header.cells.some((c, i) => c !== HEADER[i])
  ) {
    throw new Error(
      `trade-names table: line 1 is not the header "${HEADER.join(',')}"`,
    );
  }

  return records.slice(1).map((rec) => {
    if (rec.cells.length !== HEADER.length) {
      throw new Error(
        `trade-names table: line ${rec.line} has ${rec.cells.length} cells, expected ${HEADER.length}`,
      );
    }
    const [pageName, registerLegalName, whereRead] = rec.cells as [string, string, string];
    return { pageName, registerLegalName, whereRead };
  });
}

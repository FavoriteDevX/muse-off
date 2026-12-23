type Cell = string | number | boolean | null | undefined;

export function toCsv(rows: Cell[][]): string {
  const quote = (cell: Cell) => {
    if (typeof cell === 'number') return String(cell);
    const text = String(cell ?? '');
    // A leading = + - @ would run as a formula in spreadsheet apps.
    const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  return rows.map((row) => row.map(quote).join(',')).join('\r\n') + '\r\n';
}

/** RFC 4180 reader: quoted cells, doubled quotes, CRLF. Null when quoting is broken. */
export function readCsv(source: string): string[][] | null {
  const text = source.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  let closed = false;
  const endCell = () => {
    row.push(cell);
    cell = '';
    closed = false;
  };
  const endRow = () => {
    endCell();
    if (row.length > 1 || row[0]?.trim()) rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') cell += text[++i];
      else {
        quoted = false;
        closed = true;
      }
    } else if (char === ',') endCell();
    else if (char === '\n') endRow();
    else if (char === '\r' && text[i + 1] === '\n') continue;
    else if (char === '"' && cell === '' && !closed) quoted = true;
    else if (char === '"' || closed) return null;
    else cell += char;
  }
  if (quoted) return null;
  endRow();
  return rows;
}

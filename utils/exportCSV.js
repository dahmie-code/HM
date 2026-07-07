exportCSV.js:
export function escapeCell(value) {
  const str = value == null ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// Build a CSV text string from an array of row objects.
//   rows    : array of plain objects (the live tabular data)
//   columns : optional ordered column spec; each entry is either a string key
//             or { key, header }. When omitted, keys are inferred from rows[0].
export function buildCSV(rows, columns) {
  if (!Array.isArray(rows) || rows.length === 0) return '';

  const cols = (columns && columns.length
    ? columns
    : Object.keys(rows[0]).map((key) => ({ key, header: key }))
  ).map((c) => (typeof c === 'string' ? { key: c, header: c } : c));

  const headerLine = cols.map((c) => escapeCell(c.header ?? c.key)).join(',');
  const bodyLines = rows.map((row) =>
    cols.map((c) => escapeCell(row[c.key])).join(',')
  );

  return [headerLine, ...bodyLines].join('\r\n');
}

// Trigger a browser download of arbitrary text as a file via an object URL.
export function downloadText(text, filename = 'export.csv', mime = 'text/csv') {
  // Prepend a UTF-8 BOM so Excel renders accented characters correctly.
  const blob = new Blob(['\uFEFF', text], { type: `${mime};charset=utf-8;` });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';

  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  // Release the object URL on the next tick once the download has kicked off.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

// Convenience one-shot: build CSV from rows and immediately download it.
//   rows     : array of row objects
//   filename : output file name
//   columns  : optional ordered column spec (see buildCSV)
export function exportCSV(rows, filename = 'inventory.csv', columns) {
  const csv = buildCSV(rows, columns);
  downloadText(csv, filename);
  return csv;
}

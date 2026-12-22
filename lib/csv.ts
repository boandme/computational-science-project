/** Parse "date,value" lines (comma, semicolon or tab); skips headers and invalid rows. */
export function parseCsv(text: string): { rows: [string, number][]; skipped: number } {
  const rows: [string, number][] = [];
  let skipped = 0;
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    const parts = t.split(/[,;\t]/).map((p) => p.trim().replace(/^"|"$/g, ""));
    const m = parts[0]?.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    const v = Number(parts[1]);
    if (!m || !Number.isFinite(v) || v <= 0) {
      skipped++;
      continue;
    }
    rows.push([`${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`, v]);
  }
  return { rows, skipped };
}


import { auth, sheets, type sheets_v4 } from "@googleapis/sheets";

import { columnLetter, type Cell } from "./format.js";

export type StatusRow = {
  tab: string;
  /** Rows in the last successful backup. */
  rows: number;
  lastSuccess: string;
  lastRun: string;
  result: string;
};

/** What the backup run needs from the spreadsheet. Faked in tests. */
export interface BackupSheet {
  /** Make the tab hold exactly header + rows (overwrites in place, then clears anything left below). */
  replaceTab(tab: string, header: string[], rows: Cell[][]): Promise<void>;
  readStatus(): Promise<StatusRow[]>;
  writeStatus(rows: StatusRow[]): Promise<void>;
}

export const STATUS_TAB = "Backup status";
const STATUS_HEADER = ["Tab", "Rows", "Last successful backup (IST)", "Last run (IST)", "Result"];
const REQUEST_TIMEOUT_MS = 60_000;
const CHUNK_ROWS = 2_000;

const quoteTab = (tab: string) => `'${tab.replace(/'/g, "''")}'`;
type SheetInfo = { sheetId: number; rowCount: number; columnCount: number };

/**
 * Google Sheets implementation, authenticated as the Cloud Function's own
 * service account (share the spreadsheet with it as Editor). Values are
 * written RAW, so text like "=SUM(…)" in a note is never run as a formula.
 */
export class GoogleBackupSheet implements BackupSheet {
  private readonly api: sheets_v4.Sheets;

  constructor(
    private readonly spreadsheetId: string,
    api?: sheets_v4.Sheets,
  ) {
    this.api =
      api ??
      sheets({
        version: "v4",
        auth: new auth.GoogleAuth({ scopes: ["https://www.googleapis.com/auth/spreadsheets"] }),
      });
  }

  private async tabs(): Promise<Map<string, SheetInfo>> {
    const { data } = await this.api.spreadsheets.get(
      { spreadsheetId: this.spreadsheetId, fields: "sheets.properties(sheetId,title,gridProperties)" },
      { timeout: REQUEST_TIMEOUT_MS },
    );
    const map = new Map<string, SheetInfo>();
    for (const s of data.sheets ?? []) {
      const p = s.properties;
      if (!p?.title || p.sheetId === null || p.sheetId === undefined) continue;
      map.set(p.title, {
        sheetId: p.sheetId,
        rowCount: p.gridProperties?.rowCount ?? 0,
        columnCount: p.gridProperties?.columnCount ?? 0,
      });
    }
    return map;
  }

  private async batch(requests: sheets_v4.Schema$Request[]) {
    return this.api.spreadsheets.batchUpdate(
      { spreadsheetId: this.spreadsheetId, requestBody: { requests } },
      { timeout: REQUEST_TIMEOUT_MS },
    );
  }

  /** Create the tab (bold, frozen header) or grow it so `rows` x `cols` fits. */
  private async ensureSize(tab: string, rows: number, cols: number): Promise<SheetInfo> {
    const existing = (await this.tabs()).get(tab);
    if (!existing) {
      const res = await this.batch([
        {
          addSheet: {
            properties: { title: tab, gridProperties: { rowCount: Math.max(rows, 100), columnCount: cols, frozenRowCount: 1 } },
          },
        },
      ]);
      const sheetId = res.data.replies?.[0]?.addSheet?.properties?.sheetId;
      if (sheetId === null || sheetId === undefined) throw new Error(`Could not create tab ${tab}`);
      await this.batch([
        {
          repeatCell: {
            range: { sheetId, startRowIndex: 0, endRowIndex: 1 },
            cell: { userEnteredFormat: { textFormat: { bold: true }, backgroundColor: { red: 0.94, green: 0.91, blue: 0.84 } } },
            fields: "userEnteredFormat(textFormat,backgroundColor)",
          },
        },
      ]);
      return { sheetId, rowCount: Math.max(rows, 100), columnCount: cols };
    }
    if (existing.rowCount < rows || existing.columnCount < cols) {
      await this.batch([
        {
          updateSheetProperties: {
            properties: {
              sheetId: existing.sheetId,
              gridProperties: { rowCount: Math.max(existing.rowCount, rows), columnCount: Math.max(existing.columnCount, cols) },
            },
            fields: "gridProperties(rowCount,columnCount)",
          },
        },
      ]);
    }
    return existing;
  }

  async replaceTab(tab: string, header: string[], rows: Cell[][]): Promise<void> {
    const values: Cell[][] = [header, ...rows];
    const cols = header.length;
    const before = await this.ensureSize(tab, values.length, cols);
    const last = columnLetter(cols);

    for (let start = 0; start < values.length; start += CHUNK_ROWS) {
      const chunk = values.slice(start, start + CHUNK_ROWS);
      const { data } = await this.api.spreadsheets.values.update(
        {
          spreadsheetId: this.spreadsheetId,
          range: `${quoteTab(tab)}!A${start + 1}:${last}${start + chunk.length}`,
          valueInputOption: "RAW",
          requestBody: { values: chunk },
        },
        { timeout: REQUEST_TIMEOUT_MS },
      );
      if (data.updatedRows !== chunk.length) {
        throw new Error(`Sheets update not confirmed for ${tab} (updatedRows=${data.updatedRows ?? "none"}, expected ${chunk.length})`);
      }
    }

    // Remove what an earlier, longer (or wider) backup left behind.
    const ranges: string[] = [];
    if (before.rowCount > values.length) {
      ranges.push(`${quoteTab(tab)}!A${values.length + 1}:${columnLetter(Math.max(before.columnCount, cols))}${before.rowCount}`);
    }
    if (before.columnCount > cols) {
      ranges.push(`${quoteTab(tab)}!${columnLetter(cols + 1)}1:${columnLetter(before.columnCount)}${values.length}`);
    }
    if (ranges.length) {
      await this.api.spreadsheets.values.batchClear(
        { spreadsheetId: this.spreadsheetId, requestBody: { ranges } },
        { timeout: REQUEST_TIMEOUT_MS },
      );
    }
  }

  async readStatus(): Promise<StatusRow[]> {
    if (!(await this.tabs()).has(STATUS_TAB)) return [];
    const { data } = await this.api.spreadsheets.values.get(
      { spreadsheetId: this.spreadsheetId, range: `${quoteTab(STATUS_TAB)}!A2:E50`, valueRenderOption: "UNFORMATTED_VALUE" },
      { timeout: REQUEST_TIMEOUT_MS },
    );
    return (data.values ?? [])
      .filter((r) => r[0])
      .map((r) => ({
        tab: String(r[0]),
        rows: Number(r[1]) || 0,
        lastSuccess: String(r[2] ?? ""),
        lastRun: String(r[3] ?? ""),
        result: String(r[4] ?? ""),
      }));
  }

  async writeStatus(rows: StatusRow[]): Promise<void> {
    await this.replaceTab(
      STATUS_TAB,
      STATUS_HEADER,
      rows.map((r) => [r.tab, r.rows, r.lastSuccess, r.lastRun, r.result]),
    );
  }
}

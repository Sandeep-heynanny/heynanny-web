import { auth, sheets, type sheets_v4 } from "@googleapis/sheets";

import { SHEET_HEADERS, type SheetRow } from "./row.js";

/** The two operations the sync worker needs. Faked in tests. */
export interface PaymentSheet {
  /** A1 range of the row whose column A equals paymentId, or null. */
  findPaymentRow(tab: string, paymentId: string): Promise<string | null>;
  /** Append one row; resolves with the range Google reports as written. Throws unless Google confirms it. */
  appendPaymentRow(tab: string, row: SheetRow): Promise<string>;
}

const REQUEST_TIMEOUT_MS = 20_000;
const LAST_COLUMN = String.fromCharCode("A".charCodeAt(0) + SHEET_HEADERS.length - 1); // "K"

function quoteTab(tab: string) {
  return `'${tab.replace(/'/g, "''")}'`;
}

/**
 * Google Sheets implementation. Authenticates with Application Default
 * Credentials, i.e. the Cloud Function's own service account; no key files.
 * Share the spreadsheet with that service account as Editor.
 */
export class GoogleSheetsPaymentSheet implements PaymentSheet {
  private readonly api: sheets_v4.Sheets;
  private knownTabs: Set<string> | null = null;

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

  /** Create the tab (with a header row) if it doesn't exist yet. */
  private async ensureTab(tab: string) {
    if (!this.knownTabs) {
      const { data } = await this.api.spreadsheets.get(
        { spreadsheetId: this.spreadsheetId, fields: "sheets.properties.title" },
        { timeout: REQUEST_TIMEOUT_MS },
      );
      this.knownTabs = new Set((data.sheets ?? []).map((s) => s.properties?.title ?? ""));
    }
    if (this.knownTabs.has(tab)) return;
    await this.api.spreadsheets.batchUpdate(
      { spreadsheetId: this.spreadsheetId, requestBody: { requests: [{ addSheet: { properties: { title: tab } } }] } },
      { timeout: REQUEST_TIMEOUT_MS },
    );
    this.knownTabs.add(tab);
  }

  private async columnA(tab: string): Promise<string[]> {
    await this.ensureTab(tab);
    const { data } = await this.api.spreadsheets.values.get(
      {
        spreadsheetId: this.spreadsheetId,
        range: `${quoteTab(tab)}!A:A`,
        majorDimension: "COLUMNS",
        valueRenderOption: "UNFORMATTED_VALUE",
      },
      { timeout: REQUEST_TIMEOUT_MS },
    );
    return (data.values?.[0] ?? []).map((v) => String(v ?? "").trim());
  }

  async findPaymentRow(tab: string, paymentId: string): Promise<string | null> {
    try {
      const column = await this.columnA(tab);
      const index = column.indexOf(paymentId);
      return index < 0 ? null : `${quoteTab(tab)}!A${index + 1}:${LAST_COLUMN}${index + 1}`;
    } catch (err) {
      this.knownTabs = null; // the tab list may be stale (tab renamed or deleted)
      throw err;
    }
  }

  async appendPaymentRow(tab: string, row: SheetRow): Promise<string> {
    const column = await this.columnA(tab);
    if (column.length === 0) {
      await this.api.spreadsheets.values.update(
        {
          spreadsheetId: this.spreadsheetId,
          range: `${quoteTab(tab)}!A1:${LAST_COLUMN}1`,
          valueInputOption: "RAW",
          requestBody: { values: [[...SHEET_HEADERS]] },
        },
        { timeout: REQUEST_TIMEOUT_MS },
      );
    }
    const { data } = await this.api.spreadsheets.values.append(
      {
        spreadsheetId: this.spreadsheetId,
        range: `${quoteTab(tab)}!A:${LAST_COLUMN}`,
        // RAW: values are stored as typed, so a customer name like "=..." is never a formula.
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        includeValuesInResponse: false,
        requestBody: { values: [row] },
      },
      { timeout: REQUEST_TIMEOUT_MS },
    );
    const updates = data.updates;
    if (!updates?.updatedRange || updates.updatedRows !== 1) {
      throw new Error(`Sheets append not confirmed (updatedRows=${updates?.updatedRows ?? "none"})`);
    }
    return updates.updatedRange;
  }
}

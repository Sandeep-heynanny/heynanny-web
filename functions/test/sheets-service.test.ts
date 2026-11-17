import { describe, expect, it } from "vitest";

import { SHEET_HEADERS } from "../src/sheets/row.js";
import { GoogleSheetsPaymentSheet } from "../src/sheets/sheets-service.js";

type Call = { method: string; params: Record<string, unknown> };

/** Minimal stand-in for the googleapis Sheets client. */
function fakeApi(opts: { tabs?: string[]; columnA?: unknown[]; appendResponse?: Record<string, unknown> } = {}) {
  const calls: Call[] = [];
  const api = {
    spreadsheets: {
      get: async (params: Record<string, unknown>) => {
        calls.push({ method: "get", params });
        return { data: { sheets: (opts.tabs ?? ["Payments"]).map((title) => ({ properties: { title } })) } };
      },
      batchUpdate: async (params: Record<string, unknown>) => {
        calls.push({ method: "batchUpdate", params });
        return { data: {} };
      },
      values: {
        get: async (params: Record<string, unknown>) => {
          calls.push({ method: "values.get", params });
          return { data: { values: opts.columnA ? [opts.columnA] : undefined } };
        },
        update: async (params: Record<string, unknown>) => {
          calls.push({ method: "values.update", params });
          return { data: {} };
        },
        append: async (params: Record<string, unknown>) => {
          calls.push({ method: "values.append", params });
          return { data: { updates: opts.appendResponse ?? { updatedRange: "'Payments'!A5:K5", updatedRows: 1 } } };
        },
      },
    },
  };
  return { api: api as never, calls };
}

describe("GoogleSheetsPaymentSheet", () => {
  it("appends with RAW + INSERT_ROWS and returns Google's confirmed range", async () => {
    const { api, calls } = fakeApi({ columnA: ["Payment ID", "111"] });
    const sheet = new GoogleSheetsPaymentSheet("sheet-id", api);
    expect(await sheet.appendPaymentRow("Payments", ["222", "HN-x"])).toBe("'Payments'!A5:K5");
    const append = calls.find((c) => c.method === "values.append")!.params;
    expect(append).toMatchObject({
      spreadsheetId: "sheet-id",
      range: "'Payments'!A:K",
      valueInputOption: "RAW",
      insertDataOption: "INSERT_ROWS",
      requestBody: { values: [["222", "HN-x"]] },
    });
    expect(calls.some((c) => c.method === "values.update")).toBe(false);
  });

  it("writes the header row into an empty sheet first", async () => {
    const { api, calls } = fakeApi();
    await new GoogleSheetsPaymentSheet("sheet-id", api).appendPaymentRow("Payments", ["1"]);
    const update = calls.find((c) => c.method === "values.update")!.params;
    expect(update).toMatchObject({ range: "'Payments'!A1:K1", requestBody: { values: [[...SHEET_HEADERS]] } });
  });

  it("creates a missing tab", async () => {
    const { api, calls } = fakeApi({ tabs: ["Sheet1"] });
    await new GoogleSheetsPaymentSheet("sheet-id", api).findPaymentRow("Test Payments", "1");
    expect(calls.find((c) => c.method === "batchUpdate")!.params).toMatchObject({
      requestBody: { requests: [{ addSheet: { properties: { title: "Test Payments" } } }] },
    });
  });

  it("finds an existing payment ID, including numbers stored as numbers", async () => {
    const { api } = fakeApi({ columnA: ["Payment ID", 5114915279766, "999"] });
    const sheet = new GoogleSheetsPaymentSheet("sheet-id", api);
    expect(await sheet.findPaymentRow("Payments", "5114915279766")).toBe("'Payments'!A2:K2");
    expect(await sheet.findPaymentRow("Payments", "123")).toBeNull();
  });

  it("throws when Google doesn't confirm exactly one appended row", async () => {
    const { api } = fakeApi({ columnA: ["Payment ID"], appendResponse: { updatedRows: 0 } });
    await expect(new GoogleSheetsPaymentSheet("sheet-id", api).appendPaymentRow("Payments", ["1"])).rejects.toThrow(
      /not confirmed/,
    );
  });

  it("quotes tab names with apostrophes", async () => {
    const { api, calls } = fakeApi({ tabs: ["Sandeep's Payments"] });
    await new GoogleSheetsPaymentSheet("sheet-id", api).findPaymentRow("Sandeep's Payments", "1");
    expect(calls.find((c) => c.method === "values.get")!.params.range).toBe("'Sandeep''s Payments'!A:A");
  });
});

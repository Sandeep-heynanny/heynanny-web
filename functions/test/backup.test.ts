import { describe, expect, it } from "vitest";

import { GoogleBackupSheet, type BackupSheet, type StatusRow } from "../src/backup/backup-sheet.js";
import { columnLetter, ist, phone, type Cell, type Doc } from "../src/backup/format.js";
import { runBackup, suspiciousDrop } from "../src/backup/run-backup.js";
import { BACKUP_TABLES, ENQUIRIES, NANNIES, SERVICING, toRows } from "../src/backup/tables.js";
import { silentLogger } from "../src/logger.js";

const ts = (iso: string) => ({ toDate: () => new Date(iso) });

class FakeSheet implements BackupSheet {
  tabs = new Map<string, { header: string[]; rows: Cell[][] }>();
  status: StatusRow[] = [];
  failTab: string | null = null;
  async replaceTab(tab: string, header: string[], rows: Cell[][]) {
    if (tab === this.failTab) throw new Error("quota exceeded");
    this.tabs.set(tab, { header, rows });
  }
  async readStatus() {
    return this.status;
  }
  async writeStatus(rows: StatusRow[]) {
    this.status = rows;
  }
}

function deps(data: Record<string, Doc[]>, sheet: FakeSheet, allowShrink = false) {
  return {
    tables: BACKUP_TABLES,
    readCollection: async (name: string) => data[name] ?? [],
    sheet,
    now: () => new Date("2026-11-19T05:16:00Z"),
    logger: silentLogger,
    allowShrink,
  };
}

const many = (n: number, prefix: string): Doc[] => Array.from({ length: n }, (_, i) => ({ id: `${prefix}${i}`, name: `N${i}` }));

describe("format", () => {
  it("shows times in IST and keeps plain dates", () => {
    expect(ist(ts("2026-11-19T05:16:00Z"))).toBe("2026-11-19 10:46");
    expect(ist({ _seconds: Date.parse("2026-01-01T00:00:00Z") / 1000 })).toBe("2026-01-01 05:30");
    expect(ist("2026-11-25")).toBe("2026-11-25");
    expect(ist(null)).toBe("");
  });
  it("formats phones and column letters", () => {
    expect(phone("9876543210")).toBe("+91 98765 43210");
    expect(phone("+919876543210")).toBe("+91 98765 43210");
    expect(phone(null)).toBe("");
    expect(columnLetter(1)).toBe("A");
    expect(columnLetter(26)).toBe("Z");
    expect(columnLetter(27)).toBe("AA");
    expect(columnLetter(53)).toBe("BA");
  });
});

describe("tables", () => {
  it("maps an enquiry, newest first", () => {
    const rows = toRows(ENQUIRIES, [
      { id: "old111", createdAt: ts("2026-11-01T00:00:00Z"), status: "new", phone: "9000000001" },
      {
        id: "abcdef99",
        createdAt: ts("2026-11-18T10:00:00Z"),
        status: "not_interested",
        name: "Asha",
        phone: "9876543210",
        careType: "Baby Care",
        ops: { closeReason: { category: "lost", reason: "Low budget" }, notes: "=HYPERLINK(\"x\")" },
      },
    ]);
    const h = ENQUIRIES.columns.map(([x]) => x);
    const r = rows[0]!;
    expect(r[h.indexOf("Enquiry ref")]).toBe("ENQ-ABCDEF");
    expect(r[h.indexOf("Status")]).toBe("Not interested");
    expect(r[h.indexOf("Phone")]).toBe("+91 98765 43210");
    expect(r[h.indexOf("Close reason")]).toBe("Closed lost · Low budget");
    expect(r[h.indexOf("Internal notes")]).toBe("=HYPERLINK(\"x\")"); // written RAW, never run
    expect(rows[1]![h.indexOf("Record ID")]).toBe("old111");
  });

  it("maps a servicing case with form, placement and refund", () => {
    const [r] = toRows(SERVICING, [
      {
        id: "case1",
        stage: "cancelled",
        customer: { name: "Ravi", phone: "+919811111111", email: null },
        totalPaid: 9999,
        intake: { careType: "Day Nanny", languages: ["Kannada", "Hindi"], nannyAge: ["30-40"], joiningDate: "2026-12-01" },
        proposals: [
          { nannyId: "n1", nanny: { name: "Bulbul" }, shortlisted: true, interviewAt: ts("2026-11-20T05:30:00Z"), interviewStatus: "done", outcome: "approved" },
          { nannyId: "n2", nanny: { name: "Meena" }, shortlisted: false },
        ],
        placement: { nanny: { name: "Bulbul", phone: "9822222222" }, startDate: "2026-12-01" },
        interviewRequests: { n2: { nannyName: "Meena", at: ts("2026-11-21T06:30:00Z"), status: "checking" } },
        cancellation: { reason: "Price / budget", refund: { status: "pending", amount: 5000 } },
      },
    ]);
    const h = SERVICING.columns.map(([x]) => x);
    expect(r![h.indexOf("Stage")]).toBe("Cancelled");
    expect(r![h.indexOf("Languages wanted")]).toBe("Kannada, Hindi");
    expect(r![h.indexOf("Profiles shared")]).toBe("Bulbul, Meena");
    expect(r![h.indexOf("Shortlisted")]).toBe("Bulbul");
    expect(r![h.indexOf("Interviews")]).toBe("Bulbul · 2026-11-20 11:00 · done · approved");
    expect(r![h.indexOf("Interview requests (app)")]).toBe("Meena · 2026-11-21 12:00 · Checking with nanny");
    expect(r![h.indexOf("Placed nanny phone")]).toBe("+91 98222 22222");
    expect(r![h.indexOf("Refund status")]).toBe("Refund due");
    expect(r![h.indexOf("Refund amount (₹)")]).toBe(5000);
    expect(r![h.indexOf("Total paid (₹)")]).toBe(9999);
  });

  it("marks cases without a Servicing form as Form pending", () => {
    const [r] = toRows(SERVICING, [{ id: "c", stage: "new", customer: { phone: "9000000000" } }]);
    expect(r![SERVICING.columns.findIndex(([h]) => h === "Stage")]).toBe("Form pending");
  });

  it("maps nannies alphabetically, documents as Yes/No only", () => {
    const rows = toRows(NANNIES, [
      { id: "b", name: "zara", status: "placed", workType: "live_in", documents: { aadhaar: { path: "nannies/b/docs/a.pdf" } } },
      { id: "a", name: "Anita", age: 32, languages: ["Hindi"], geo: { lat: 12.9, lng: 77.6 }, verified: true },
    ]);
    const h = NANNIES.columns.map(([x]) => x);
    expect(rows.map((r) => r[0])).toEqual(["Anita", "zara"]);
    expect(rows[0]![h.indexOf("Map pin")]).toBe("12.9, 77.6");
    expect(rows[0]![h.indexOf("Verified by HeyNanny")]).toBe("Yes");
    expect(rows[1]![h.indexOf("Aadhaar uploaded")]).toBe("Yes");
    expect(rows[1]![h.indexOf("BGV report uploaded")]).toBe("No");
    expect(rows[1]![h.indexOf("Work type")]).toBe("Live-in");
    expect(rows[1]!.join(" ")).not.toContain("nannies/b/docs");
  });
});

describe("runBackup", () => {
  it("writes every tab and the status tab", async () => {
    const sheet = new FakeSheet();
    const res = await runBackup(deps({ leads: many(3, "l"), servicing: many(2, "s"), nannies: many(4, "n") }, sheet));
    expect(res).toEqual({
      Enquiries: { status: "ok", rows: 3 },
      Servicing: { status: "ok", rows: 2 },
      Nannies: { status: "ok", rows: 4 },
    });
    expect(sheet.tabs.get("Nannies")!.rows).toHaveLength(4);
    expect(sheet.tabs.get("Enquiries")!.header[0]).toBe("Enquiry ref");
    expect(sheet.status.map((s) => [s.tab, s.rows, s.result, s.lastSuccess])).toEqual([
      ["Enquiries", 3, "OK", "2026-11-19 10:46"],
      ["Servicing", 2, "OK", "2026-11-19 10:46"],
      ["Nannies", 4, "OK", "2026-11-19 10:46"],
    ]);
  });

  it("leaves a tab alone when the count drops sharply, unless allowed", async () => {
    const sheet = new FakeSheet();
    sheet.status = [{ tab: "Nannies", rows: 200, lastSuccess: "2026-11-19 10:30", lastRun: "2026-11-19 10:30", result: "OK" }];
    const res = await runBackup(deps({ nannies: many(3, "n") }, sheet));
    expect(res.Nannies!.status).toBe("skipped");
    expect(sheet.tabs.has("Nannies")).toBe(false);
    const st = sheet.status.find((s) => s.tab === "Nannies")!;
    expect(st).toMatchObject({ rows: 200, lastSuccess: "2026-11-19 10:30", lastRun: "2026-11-19 10:46" });
    expect(st.result).toMatch(/^SKIPPED: only 3 records found, last backup had 200/);

    const res2 = await runBackup(deps({ nannies: many(3, "n") }, sheet, true));
    expect(res2.Nannies!.status).toBe("ok");
  });

  it("keeps going when one tab fails", async () => {
    const sheet = new FakeSheet();
    sheet.failTab = "Servicing";
    const res = await runBackup(deps({ leads: many(1, "l"), servicing: many(1, "s"), nannies: many(1, "n") }, sheet));
    expect(res.Servicing!.status).toBe("failed");
    expect(res.Nannies!.status).toBe("ok");
    expect(sheet.status.find((s) => s.tab === "Servicing")!.result).toBe("FAILED: quota exceeded");
  });

  it("only treats big drops as suspicious", () => {
    expect(suspiciousDrop(5, 0)).toBe(false);
    expect(suspiciousDrop(100, 60)).toBe(false);
    expect(suspiciousDrop(100, 49)).toBe(true);
  });
});

describe("GoogleBackupSheet", () => {
  function fakeApi(tabs: Record<string, { rowCount: number; columnCount: number }>) {
    const calls: { method: string; params: any }[] = [];
    const api = {
      spreadsheets: {
        get: async (params: any) => {
          calls.push({ method: "get", params });
          return {
            data: {
              sheets: Object.entries(tabs).map(([title, g], i) => ({ properties: { title, sheetId: i + 1, gridProperties: g } })),
            },
          };
        },
        batchUpdate: async (params: any) => {
          calls.push({ method: "batchUpdate", params });
          return { data: { replies: [{ addSheet: { properties: { sheetId: 99 } } }] } };
        },
        values: {
          update: async (params: any) => {
            calls.push({ method: "update", params });
            return { data: { updatedRows: params.requestBody.values.length } };
          },
          batchClear: async (params: any) => {
            calls.push({ method: "batchClear", params });
            return { data: {} };
          },
          get: async () => ({ data: { values: [] } }),
        },
      },
    };
    return { api: api as never, calls };
  }

  it("overwrites in place and clears leftover rows and columns", async () => {
    const { api, calls } = fakeApi({ Nannies: { rowCount: 1000, columnCount: 30 } });
    await new GoogleBackupSheet("id", api).replaceTab("Nannies", ["A", "B"], [["x", 1], ["y", 2]]);
    const update = calls.find((c) => c.method === "update")!.params;
    expect(update).toMatchObject({ range: "'Nannies'!A1:B3", valueInputOption: "RAW" });
    expect(calls.find((c) => c.method === "batchClear")!.params.requestBody.ranges).toEqual([
      "'Nannies'!A4:AD1000",
      "'Nannies'!C1:AD3",
    ]);
    expect(calls.some((c) => c.method === "batchUpdate")).toBe(false);
  });

  it("creates a missing tab and grows a small one", async () => {
    const { api, calls } = fakeApi({ Small: { rowCount: 2, columnCount: 1 } });
    const sheet = new GoogleBackupSheet("id", api);
    await sheet.replaceTab("New tab", ["A"], [["x"]]);
    expect(calls.filter((c) => c.method === "batchUpdate")[0]!.params.requestBody.requests[0].addSheet.properties.title).toBe("New tab");
    calls.length = 0;
    await sheet.replaceTab("Small", ["A", "B"], [["x", "y"], ["z", "w"], ["q", "r"]]);
    const grow = calls.find((c) => c.method === "batchUpdate")!.params.requestBody.requests[0].updateSheetProperties;
    expect(grow.properties.gridProperties).toEqual({ rowCount: 4, columnCount: 2 });
  });

  it("writes big tabs in chunks", async () => {
    const { api, calls } = fakeApi({ T: { rowCount: 10, columnCount: 1 } });
    await new GoogleBackupSheet("id", api).replaceTab("T", ["A"], Array.from({ length: 4500 }, (_, i) => [i]));
    expect(calls.filter((c) => c.method === "update").map((c) => c.params.range)).toEqual([
      "'T'!A1:A2000",
      "'T'!A2001:A4000",
      "'T'!A4001:A4501",
    ]);
  });
});

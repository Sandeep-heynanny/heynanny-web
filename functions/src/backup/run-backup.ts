/**
 * Copies enquiries, servicing cases and nannies from Firestore into the
 * backup spreadsheet, so the team still has everything if Firebase or the
 * dashboard is down. Each tab is rebuilt from scratch on every run.
 */
import { errorMessage, type Logger } from "../logger.js";
import type { BackupSheet, StatusRow } from "./backup-sheet.js";
import { ist, type Doc } from "./format.js";
import { toRows, type Table } from "./tables.js";

export type BackupDeps = {
  tables: Table[];
  readCollection: (name: string) => Promise<Doc[]>;
  sheet: BackupSheet;
  now: () => Date;
  logger: Logger;
  /** Skip the "far fewer records than last time" check (for one run after a big clean-up). */
  allowShrink: boolean;
};

/** Below this many rows last time, any count is accepted. */
const SHRINK_MIN_PREVIOUS = 10;

/** True when the new count looks like a failed read rather than real deletions. */
export function suspiciousDrop(previous: number, count: number) {
  return previous >= SHRINK_MIN_PREVIOUS && count < previous * 0.5;
}

export type BackupResult = Record<string, { status: "ok" | "skipped" | "failed"; rows: number }>;

export async function runBackup(deps: BackupDeps): Promise<BackupResult> {
  const { sheet, logger } = deps;
  const runAt = ist(deps.now());
  const previous = new Map<string, StatusRow>();
  try {
    for (const r of await sheet.readStatus()) previous.set(r.tab, r);
  } catch (err) {
    logger.warn("backup: could not read the status tab", { error: errorMessage(err) });
  }

  const result: BackupResult = {};
  const status: StatusRow[] = [];

  for (const table of deps.tables) {
    const prev = previous.get(table.tab);
    const keep = (outcome: string): StatusRow => ({
      tab: table.tab,
      rows: prev?.rows ?? 0,
      lastSuccess: prev?.lastSuccess ?? "",
      lastRun: runAt,
      result: outcome,
    });
    let found = 0;
    try {
      const docs = await deps.readCollection(table.collection);
      found = docs.length;
      if (prev && !deps.allowShrink && suspiciousDrop(prev.rows, found)) {
        logger.error("backup: record count dropped sharply, sheet left as it was", {
          tab: table.tab,
          previous: prev.rows,
          found,
        });
        result[table.tab] = { status: "skipped", rows: found };
        status.push(
          keep(`SKIPPED: only ${found} records found, last backup had ${prev.rows}. If that's expected, deploy once with BACKUP_ALLOW_SHRINK=true`),
        );
        continue;
      }
      await sheet.replaceTab(
        table.tab,
        table.columns.map(([h]) => h),
        toRows(table, docs),
      );
      result[table.tab] = { status: "ok", rows: found };
      status.push({ tab: table.tab, rows: found, lastSuccess: runAt, lastRun: runAt, result: "OK" });
    } catch (err) {
      logger.error("backup: tab failed", { tab: table.tab, error: errorMessage(err) });
      result[table.tab] = { status: "failed", rows: found };
      status.push(keep(`FAILED: ${errorMessage(err).slice(0, 300)}`));
    }
  }

  try {
    await sheet.writeStatus(status);
  } catch (err) {
    logger.error("backup: could not write the status tab", { error: errorMessage(err) });
  }
  return result;
}

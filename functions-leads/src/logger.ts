/** Minimal logger so the core code can run without firebase-functions in tests. */
export type Logger = {
  info: (message: string, fields?: Record<string, unknown>) => void;
  warn: (message: string, fields?: Record<string, unknown>) => void;
  error: (message: string, fields?: Record<string, unknown>) => void;
};

export const silentLogger: Logger = { info: () => {}, warn: () => {}, error: () => {} };

/** Error text without stack traces or request bodies, safe to log and store. */
export function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return typeof err === "string" ? err : "unknown error";
}

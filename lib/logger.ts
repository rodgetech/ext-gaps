/**
 * Simple debug logger for ext-gaps
 *
 * Set DEBUG_EXT_GAPS=true to enable verbose logging.
 * In production (NODE_ENV=production), only errors are logged.
 */

const DEBUG = process.env.DEBUG_EXT_GAPS === "true";
const IS_PRODUCTION = process.env.NODE_ENV === "production";

type LogLevel = "debug" | "info" | "warn" | "error";

function shouldLog(level: LogLevel): boolean {
  if (level === "error") return true;
  if (IS_PRODUCTION) return false;
  if (level === "debug") return DEBUG;
  return true; // info and warn in dev
}

function formatMessage(prefix: string, message: string): string {
  return `[${prefix}] ${message}`;
}

export const log = {
  /** Debug-level logs (only when DEBUG_EXT_GAPS=true) */
  debug(prefix: string, message: string, ...args: unknown[]): void {
    if (shouldLog("debug")) {
      console.log(formatMessage(prefix, message), ...args);
    }
  },

  /** Info-level logs (dev only) */
  info(prefix: string, message: string, ...args: unknown[]): void {
    if (shouldLog("info")) {
      console.log(formatMessage(prefix, message), ...args);
    }
  },

  /** Warning-level logs (dev only) */
  warn(prefix: string, message: string, ...args: unknown[]): void {
    if (shouldLog("warn")) {
      console.warn(formatMessage(prefix, message), ...args);
    }
  },

  /** Error-level logs (always) */
  error(prefix: string, message: string, ...args: unknown[]): void {
    if (shouldLog("error")) {
      console.error(formatMessage(prefix, message), ...args);
    }
  },
};


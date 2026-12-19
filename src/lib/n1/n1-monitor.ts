export type N1MonitorStatus =
  | "connected"
  | "disconnected"
  | "authentication_failure"
  | "api_unavailable"
  | "sync_failure"
  | "credentials_missing";

export type N1MonitorInput = {
  isActive: boolean;
  keySource: "database" | "environment" | "none";
  lastTestOk?: boolean | null;
  lastTestMessage?: string | null;
  lastError?: string | null;
  lastErrorAt?: string | null;
  lastSuccessAt?: string | null;
  servicesSyncedAt?: string | null;
  lastSyncStatus?: string | null;
};

export type N1MonitorState = {
  status: N1MonitorStatus;
  label: string;
  tone: "good" | "warn" | "bad" | "muted";
  detail: string;
};

/**
 * Turn stored N1 Panel signals into one clear operational status. Never guesses
 * a connection: missing credentials, a failed test, a failed sync and an API
 * error are reported separately.
 */
export function classifyN1Status(input: N1MonitorInput): N1MonitorStatus {
  if (!input.isActive) return "disconnected";
  if (input.keySource === "none") return "credentials_missing";
  if (input.lastTestOk === false) {
    const message = String(input.lastTestMessage ?? input.lastError ?? "").toLowerCase();
    if (
      /401|403|unauthori[sz]ed|forbidden|invalid.{0,20}key|api key|authentication|wrong key/.test(
        message,
      )
    ) {
      return "authentication_failure";
    }
    if (
      /timeout|timed out|no response|could not reach|network|fetch failed|econn|enotfound|http 5\d\d|502|503|504|unavailable/.test(
        message,
      )
    ) {
      return "api_unavailable";
    }
    return "disconnected";
  }
  if (String(input.lastSyncStatus ?? "").toLowerCase() === "failed") return "sync_failure";
  const lastErrorAt = input.lastErrorAt ? new Date(input.lastErrorAt).getTime() : 0;
  const lastSuccessAt = input.lastSuccessAt
    ? new Date(input.lastSuccessAt).getTime()
    : input.servicesSyncedAt
      ? new Date(input.servicesSyncedAt).getTime()
      : 0;
  if (input.lastError && lastErrorAt > lastSuccessAt) return "api_unavailable";
  if (input.lastTestOk === true || input.lastSuccessAt || input.servicesSyncedAt)
    return "connected";
  return "disconnected";
}

export function describeN1Status(status: N1MonitorStatus): N1MonitorState {
  switch (status) {
    case "connected":
      return {
        status,
        label: "Connected",
        tone: "good",
        detail: "N1 Panel is answering and the saved key is working.",
      };
    case "authentication_failure":
      return {
        status,
        label: "Authentication failed",
        tone: "bad",
        detail: "N1 Panel rejected the saved API key. Replace it in the field below.",
      };
    case "api_unavailable":
      return {
        status,
        label: "API unavailable",
        tone: "bad",
        detail: "N1 Panel did not answer correctly. Check the error and try again later.",
      };
    case "sync_failure":
      return {
        status,
        label: "Synchronization failed",
        tone: "warn",
        detail:
          "The connection works, but the last catalogue import failed. Review the message and retry.",
      };
    case "credentials_missing":
      return {
        status,
        label: "Credentials missing",
        tone: "bad",
        detail: "No N1 Panel API key is saved on the server.",
      };
    default:
      return {
        status: "disconnected",
        label: "Disconnected",
        tone: "muted",
        detail: "N1 Panel is switched off or has not been tested yet.",
      };
  }
}

/** True when the last successful data is older than the threshold. */
export function isStale(
  iso: string | null | undefined,
  nowMs: number = Date.now(),
  maxAgeMs: number = 24 * 60 * 60 * 1000,
): boolean {
  if (!iso) return true;
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return true;
  return nowMs - then > maxAgeMs;
}

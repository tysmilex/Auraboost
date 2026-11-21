import { createServerFn } from "@tanstack/react-start";

export type AccountDiagnosis = {
  likely_issue: string;
  confidence: "high" | "medium" | "low";
  explanation: string;
  steps: string[];
  if_unresolved: string;
};

export type DiagnoseResult =
  | { ok: true; diagnosis: AccountDiagnosis }
  | { ok: false; message: string };

const MIN_CHARS = 15;
const MAX_CHARS = 2000;

const INSTRUCTIONS = [
  "You are the account-access assistant for Engageflow, an SMM (social media marketing) reseller panel.",
  "Customers describe a problem they have accessing their account. Identify the single most likely cause and give recovery steps.",
  "Known facts about Engageflow you may rely on:",
  "- Sign-in uses an email address and password. Google sign-in is also available.",
  "- New sign-ups must verify their email with a six-digit code sent by email before they can enter the app.",
  "- Password recovery sends a reset link to the account's email address.",
  "- Passwords must be at least 8 characters.",
  "- Accounts can be suspended or banned by the team; suspended users cannot sign in.",
  "- Wallet funding happens through Paystack; that is separate from sign-in.",
  "- Support tickets are opened from inside the app at the Tickets page; the support team replies there.",
  "Rules:",
  "- Never ask the customer to share their password, one-time code, or full card details.",
  "- Never claim you have performed any action on the account or that you can see their data.",
  "- Give practical, specific steps the customer can try themselves, ordered from most to least likely to help.",
  "- Keep language simple and friendly; no technical jargon.",
  "- If the description is too vague to diagnose, pick the most likely cause anyway and say what extra detail would help.",
  'Respond with strict JSON only, no markdown fences, matching exactly: {"likely_issue": string, "confidence": "high" | "medium" | "low", "explanation": string, "steps": string[], "if_unresolved": string}',
  "- likely_issue: one short sentence naming the most probable cause. explanation: 1-3 sentences on why this is likely and what is happening. steps: 3 to 6 short actionable steps. if_unresolved: what to do next, including opening a support ticket.",
].join("\n");

/** The helper is OFF unless you set ANTHROPIC_API_KEY on the server. */
export const getAccessHelpEnabled = createServerFn({ method: "GET" }).handler(async () => {
  return { enabled: Boolean(process.env.ANTHROPIC_API_KEY) };
});

// ---- Cost protection: this endpoint needs no login, so it must be limited ----
const WINDOW_MS = 10 * 60 * 1000;
const PER_VISITOR_LIMIT = 5;          // requests per visitor per 10 minutes
const hits = new Map<string, number[]>();
let dayKey = "";
let dayCount = 0;

function allowRequest(visitor: string): { ok: true } | { ok: false; message: string } {
  const now = Date.now();
  const today = new Date(now).toISOString().slice(0, 10);
  if (today !== dayKey) { dayKey = today; dayCount = 0; }
  const dailyLimit = Number(process.env.AI_DAILY_LIMIT ?? 300);
  if (dayCount >= dailyLimit) {
    return { ok: false, message: "The assistant has reached its daily limit. Please try again tomorrow." };
  }
  const recent = (hits.get(visitor) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= PER_VISITOR_LIMIT) {
    return { ok: false, message: "You have asked several times already. Please wait a few minutes and try again." };
  }
  recent.push(now);
  hits.set(visitor, recent);
  dayCount += 1;
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (v.every((t) => now - t >= WINDOW_MS)) hits.delete(k);
  }
  return { ok: true };
}

function extractOutputText(response: { content?: Array<{ type?: string; text?: string }> }): string {
  return (response.content ?? [])
    .filter((part) => part.type === "text")
    .map((part) => part.text ?? "")
    .join("")
    .trim();
}

function parseJsonBlock(raw: string): unknown {
  const withoutFences = raw.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
  const start = withoutFences.indexOf("{");
  const end = withoutFences.lastIndexOf("}");
  if (start === -1 || end <= start) return undefined;
  try {
    return JSON.parse(withoutFences.slice(start, end + 1));
  } catch {
    return undefined;
  }
}

function toDiagnosis(parsed: unknown): AccountDiagnosis | null {
  if (typeof parsed !== "object" || parsed === null) return null;
  const value = parsed as Record<string, unknown>;
  const likely_issue = typeof value["likely_issue"] === "string" ? value["likely_issue"].trim() : "";
  const explanation = typeof value["explanation"] === "string" ? value["explanation"].trim() : "";
  const steps = Array.isArray(value["steps"])
    ? value["steps"].filter((step): step is string => typeof step === "string" && step.trim().length > 0).map((step) => step.trim()).slice(0, 6)
    : [];
  const if_unresolved = typeof value["if_unresolved"] === "string" ? value["if_unresolved"].trim() : "";
  const confidence = value["confidence"] === "high" || value["confidence"] === "medium" || value["confidence"] === "low"
    ? value["confidence"]
    : "medium";
  if (!likely_issue || !explanation || steps.length === 0) return null;
  return {
    likely_issue: likely_issue.slice(0, 300),
    confidence,
    explanation: explanation.slice(0, 900),
    steps,
    if_unresolved: (if_unresolved || "Open a support ticket from your account and include what you have already tried.").slice(0, 500),
  };
}

export const diagnoseAccountIssue = createServerFn({ method: "POST" })
  .inputValidator((input: { problem?: unknown }) => {
    if (typeof input !== "object" || input === null || typeof (input as { problem?: unknown }).problem !== "string") {
      throw new Error("Describe the problem you are having.");
    }
    return { problem: (input as { problem: string }).problem };
  })
  .handler(async ({ data }): Promise<DiagnoseResult> => {
    const problem = data.problem.trim();
    if (problem.length < MIN_CHARS) {
      return { ok: false, message: "Describe the problem in a little more detail so it can be diagnosed." };
    }
    if (problem.length > MAX_CHARS) {
      return { ok: false, message: "Please keep the description under 2,000 characters." };
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return { ok: false, message: "The assistant is not available right now. Please contact support." };
    }

    const { getRequestIP } = await import("@tanstack/react-start/server");
    const visitor = getRequestIP({ xForwardedFor: true }) ?? "unknown";
    const gate = allowRequest(visitor);
    if (!gate.ok) return { ok: false, message: gate.message };

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 25_000);
      let res: Response;
      try {
        res = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          signal: controller.signal,
          headers: {
            "content-type": "application/json",
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
          },
          body: JSON.stringify({
            model: process.env.AI_MODEL ?? "claude-haiku-5-5",
            max_tokens: 1000,
            system: INSTRUCTIONS,
            messages: [
              { role: "user", content: `Customer's description of their account access problem:\n"""${problem}"""` },
            ],
          }),
        });
      } finally {
        clearTimeout(timer);
      }
      if (!res.ok) {
        console.error("[access-doctor] AI service error", { httpStatus: res.status });
        throw new Error(`AI service returned ${res.status}`);
      }
      const json = (await res.json()) as { content?: Array<{ type?: string; text?: string }> };
      const diagnosis = toDiagnosis(parseJsonBlock(extractOutputText(json)));
      if (!diagnosis) {
        return { ok: false, message: "The assistant could not format its answer. Please try again." };
      }
      return { ok: true, diagnosis };
    } catch (error) {
      console.error("[access-doctor] unexpected error", error instanceof Error ? error.message : error);
      return {
        ok: false,
        message: "The assistant is unavailable right now. Please try again in a moment, or open a support ticket.",
      };
    }
  });

import { timingSafeEqual } from "node:crypto";

export function agentIngestTokenConfigured(): boolean {
  return Boolean(process.env.AGENT_INGEST_TOKEN?.trim());
}

/** Bearer AGENT_INGEST_TOKEN for OpenClaw / external agents. */
export function authorizeAgentRequest(req: Request): boolean {
  const expected = process.env.AGENT_INGEST_TOKEN?.trim();
  if (!expected) return false;
  const header = req.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  const got = (match?.[1] ?? req.headers.get("x-agent-token") ?? "").trim();
  if (!got || got.length !== expected.length) return false;
  try {
    return timingSafeEqual(Buffer.from(got), Buffer.from(expected));
  } catch {
    return false;
  }
}

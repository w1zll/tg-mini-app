import { verifyInitData } from "@/lib/tma-server";

type AuditRequest = {
  initData?: unknown;
  action?: unknown;
  payload?: unknown;
};

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as AuditRequest;
  const verification = verifyInitData(body.initData);

  if (!verification.ok) {
    return Response.json(verification, { status: 400 });
  }

  return Response.json({
    ok: true,
    trustedUser: verification.user,
    action: typeof body.action === "string" ? body.action : "unknown",
    payload: body.payload ?? null,
    receivedAt: new Date().toISOString(),
    note: "Validated with BOT_TOKEN on the server; no database write is performed.",
  });
}

import { verifyInitData } from "@/lib/tma-server";

type VerifyRequest = {
  initData?: unknown;
};

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as VerifyRequest;
  const result = verifyInitData(body.initData);

  return Response.json(result, {
    status: result.ok ? 200 : 400,
  });
}

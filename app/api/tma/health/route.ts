import { getTmaHealth } from "@/lib/tma-server";

export function GET() {
  return Response.json(getTmaHealth());
}

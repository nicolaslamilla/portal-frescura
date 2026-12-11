import { getDays } from "@/lib/simulator";

export async function GET() {
  return Response.json(getDays());
}

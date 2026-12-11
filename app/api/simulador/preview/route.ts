import type { NextRequest } from "next/server";
import { getPreview } from "@/lib/simulatorPreview";
import { parseMoment } from "@/lib/simulator";

export async function GET(request: NextRequest) {
  const moment = parseMoment(request.nextUrl.searchParams.get("moment"));
  if (!moment) {
    return Response.json(
      { error: "Indique un momento válido con el formato AAAA-MM-DD HH:MM." },
      { status: 400 },
    );
  }
  return Response.json(getPreview(moment));
}

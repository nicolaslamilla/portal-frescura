import { createHash, timingSafeEqual } from "node:crypto";
import { parseMoment, snapshotAt } from "@/lib/simulator";
import { bogotaNow, buildPayload } from "@/lib/simulatorPayload";

const WEBHOOK_TIMEOUT_MS = 60_000;
const WRONG_PIN_DELAY_MS = 1_000;

export const maxDuration = 75;

function error(message: string, status: number, extra?: Record<string, unknown>) {
  return Response.json({ error: message, ...extra }, { status });
}

// Hash both sides first so the comparison takes the same time whatever the lengths.
function pinMatches(given: string, expected: string): boolean {
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return error("La solicitud no tiene un formato válido.", 400);
  }
  const { moment: rawMoment, pin, dryRun } = (body ?? {}) as {
    moment?: unknown;
    pin?: unknown;
    dryRun?: unknown;
  };

  const moment = parseMoment(rawMoment);
  if (!moment) {
    return error("Indique un momento válido con el formato AAAA-MM-DD HH:MM.", 400);
  }

  const expectedPin = process.env.SIMULADOR_PIN;
  const webhookUrl = process.env.MAKE_INVENTORY_WEBHOOK_URL;
  if (!expectedPin || !webhookUrl) {
    return error("Envío no configurado.", 503);
  }

  if (typeof pin !== "string" || !pinMatches(pin, expectedPin)) {
    await new Promise((resolve) => setTimeout(resolve, WRONG_PIN_DELAY_MS));
    return error("El PIN no es correcto.", 401);
  }

  const inventory = snapshotAt(moment);
  if (inventory.length === 0) {
    return error("No hay lotes activos en ese momento. Elija otra fecha u hora.", 422);
  }
  const payload = buildPayload(inventory, bogotaNow());

  if (dryRun === true) {
    return Response.json(payload);
  }

  const result = {
    moment,
    total: inventory.length,
    operaciones: payload.operaciones.count,
    comercial: payload.comercial.count,
  };

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
      cache: "no-store",
    });
    // Drain the body so the connection is released; its content is not exposed.
    await res.text().catch(() => "");
    if (!res.ok) {
      return error(
        `Make rechazó el envío (estado ${res.status}). Revise que el Escenario A esté activo.`,
        502,
        { makeStatus: res.status },
      );
    }
    return Response.json({ ...result, makeStatus: res.status });
  } catch (err) {
    const timedOut = err instanceof DOMException && err.name === "TimeoutError";
    return error(
      timedOut
        ? "Make no respondió en 60 segundos. Revise en Make si el escenario se ejecutó antes de reintentar."
        : "No fue posible conectar con Make. Intente de nuevo en unos minutos.",
      timedOut ? 504 : 502,
    );
  }
}

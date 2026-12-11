import "server-only";

const ROLES = ["Operaciones", "Comercial"] as const;
const MAX_QUESTION_LENGTH = 500;
const WEBHOOK_TIMEOUT_MS = 120_000;

export const maxDuration = 130;

function error(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return error("La solicitud no tiene un formato válido.", 400);
  }

  const { question, role } = (body ?? {}) as { question?: unknown; role?: unknown };

  if (typeof role !== "string" || !(ROLES as readonly string[]).includes(role)) {
    return error("El rol debe ser Operaciones o Comercial.", 400);
  }
  if (typeof question !== "string" || question.trim().length === 0) {
    return error("Escriba una pregunta antes de enviar.", 400);
  }
  const trimmed = question.trim();
  if (trimmed.length > MAX_QUESTION_LENGTH) {
    return error(`La pregunta supera los ${MAX_QUESTION_LENGTH} caracteres.`, 400);
  }

  const webhookUrl = process.env.MAKE_COPILOT_WEBHOOK_URL;
  if (!webhookUrl) {
    return error("El copiloto no está configurado en el servidor.", 500);
  }

  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: trimmed, role }),
      signal: AbortSignal.timeout(WEBHOOK_TIMEOUT_MS),
      cache: "no-store",
    });
    const answer = (await res.text()).trim();

    if (!res.ok) {
      return error(
        "El copiloto no pudo responder en este momento. Intente de nuevo en unos minutos.",
        502,
      );
    }
    if (!answer || answer === "Accepted") {
      return error("El copiloto no devolvió una respuesta. Intente de nuevo.", 502);
    }
    return Response.json({ answer });
  } catch (err) {
    const timedOut = err instanceof DOMException && err.name === "TimeoutError";
    return error(
      timedOut
        ? "El copiloto tardó más de 2 minutos en responder. Intente con una pregunta más concreta."
        : "No fue posible conectar con el copiloto. Revise la conexión e intente de nuevo.",
      timedOut ? 504 : 502,
    );
  }
}

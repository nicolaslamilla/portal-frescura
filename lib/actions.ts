export const ACTIONS = ["Cuarentena", "Inspeccion", "Descuento", "Vigilancia", "Normal"] as const;
export type Action = (typeof ACTIONS)[number];

export const ACTION_META: Record<Action, { label: string; color: string; meaning: string }> = {
  Cuarentena: { label: "Cuarentena", color: "#dc3c3d", meaning: "Bloquear y descartar" },
  Inspeccion: { label: "Inspección", color: "#f18a59", meaning: "Revisión manual antes de vender" },
  Descuento: { label: "Descuento", color: "#fbb315", meaning: "Vender con descuento" },
  Vigilancia: { label: "Vigilancia", color: "#257de0", meaning: "Despachar primero, sin descuento" },
  Normal: { label: "Normal", color: "#0aac23", meaning: "Venta a precio normal" },
};

export function toAction(raw: string): Action | null {
  const v = raw.trim().normalize("NFD").replace(/[̀-ͯ]/g, "");
  return (ACTIONS as readonly string[]).includes(v) ? (v as Action) : null;
}

export const MEAT_LABELS: Record<string, string> = {
  Beef: "Res",
  Pork: "Cerdo",
  Chicken: "Pollo",
  Lamb: "Cordero",
};

export const FACILITY_LABELS: Record<string, string> = {
  Warehouse: "Bodega",
  Transit: "Transporte",
  Retail: "Tienda",
};

export const PACKAGING_LABELS: Record<string, string> = {
  Aerobic: "Aeróbico",
  MAP: "MAP",
  Vacuum: "Vacío",
};

export function pct(p: number): string {
  return `${(p * 100).toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`;
}

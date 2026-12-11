import Link from "next/link";
import { LotGrid } from "@/components/LotGrid";
import { DataNotice } from "@/components/Section";
import { getInventory, latestSnapshot } from "@/lib/sheets";

const STEPS = [
  {
    title: "Llegan los datos",
    nodes: ["Sensores (script de Python)", "Escenario A de Make"],
    body: "Los sensores envían el inventario. El Escenario A de Make actualiza la planilla y envía alertas por correo a cada área.",
    why: "Las alertas llegan apenas cambia el estado de un lote, sin depender de que alguien abra el portal.",
  },
  {
    title: "La planilla es el punto común",
    nodes: ["Google Sheets"],
    body: "Google Sheets guarda el inventario, el registro de alertas y el registro de consultas al copiloto.",
    why: "Una sola fuente de verdad: todos ven la misma versión.",
  },
  {
    title: "El portal muestra",
    nodes: ["Portal web"],
    body: "Las vistas de Operaciones y Comercial leen la planilla y la actualizan cada minuto.",
    why: "Leer la planilla no consume créditos de Make.",
  },
  {
    title: "El copiloto responde",
    nodes: ["Escenario B de Make", "Claude"],
    body: "La pregunta va al Escenario B, que lee la misma planilla y consulta a Claude.",
    why: "Las respuestas usan el mismo inventario que muestra el portal.",
  },
];

const ROLES = [
  {
    href: "/operaciones",
    name: "Operaciones",
    scope: "Bodegas, transporte y seguridad",
    detail: "Lotes para retirar, inspeccionar o despachar primero, y el historial de alertas.",
  },
  {
    href: "/comercial",
    name: "Comercial",
    scope: "Tiendas, precios y rescate de lotes",
    detail: "Lotes para ofertar con descuento, lotes de rotación prioritaria y stock a precio normal.",
  },
];

export default async function Home() {
  const inventory = await getInventory();
  const snapshot = latestSnapshot(inventory.rows);

  return (
    <main>
      <div className="shell pt-6 text-sm muted condensed">
        Frigoríficos y Logística Cárnica del Sur S.A.S.
      </div>

      <section className="shell pt-10 pb-12 grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-end">
        <div>
          <h1 className="display">Control de Frescura</h1>
          <p className="mt-6 text-lg measure">
            Un modelo de aprendizaje automático clasifica cada lote de carne según su riesgo de
            deterioro y le asigna una acción. Este portal muestra esas acciones a cada área y
            permite consultarlas con un copiloto de IA.
          </p>
          <p className="mt-6">
            <span className="muted">Último inventario recibido: </span>
            <strong className="num">{snapshot?.label ?? "Sin datos"}</strong>
          </p>
        </div>
        <div className="panel p-5">
          <h2 className="h3">Estado de los {inventory.rows.length} lotes en la cadena</h2>
          <p className="text-sm muted mt-1 mb-4">Cada cuadro es un lote, agrupado por acción.</p>
          {inventory.ok ? <LotGrid lots={inventory.rows} /> : <DataNotice what="el inventario" />}
        </div>
      </section>

      <section className="shell" aria-labelledby="roles">
        <h2 id="roles" className="h2">
          Elija su área
        </h2>
        <p className="muted mt-1 measure">
          Esta es una selección de vista, no un inicio de sesión. Cada área ve los lotes que le
          corresponde atender.
        </p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {ROLES.map((r) => (
            <Link key={r.href} href={r.href} className="role-card">
              <span className="block font-extrabold text-3xl" style={{ fontVariationSettings: '"wdth" 118' }}>
                {r.name}
              </span>
              <span className="block mt-1 font-semibold text-coolant">{r.scope}</span>
              <span className="block mt-3 muted measure">{r.detail}</span>
              <span className="inline-block mt-5 font-semibold underline underline-offset-4">
                Abrir vista de {r.name}
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="shell mt-16" aria-labelledby="como">
        <h2 id="como" className="h2">
          Cómo funciona
        </h2>
        <p className="muted mt-1 measure">
          Cuatro piezas conectadas por una misma planilla, de los sensores al copiloto.
        </p>
        <ol className="flow mt-6 rounded-md overflow-visible border border-rule">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flow-step">
              {i < STEPS.length - 1 ? (
                <svg className="flow-arrow" viewBox="0 0 20 20" aria-hidden>
                  <circle cx="10" cy="10" r="9" fill="var(--chill)" stroke="currentColor" strokeWidth="2" />
                  <path d="M8 6l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2" />
                </svg>
              ) : null}
              <span className="num font-extrabold text-coolant text-2xl" style={{ fontVariationSettings: '"wdth" 120' }}>
                {i + 1}
              </span>
              <h3 className="h3 mt-1">{s.title}</h3>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {s.nodes.map((n) => (
                  <span key={n} className="flow-node">
                    {n}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-[0.95rem]">{s.body}</p>
              <p className="mt-3 text-sm">
                <strong>Por qué: </strong>
                <span className="muted">{s.why}</span>
              </p>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}

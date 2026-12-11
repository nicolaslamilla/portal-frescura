import type { Metadata } from "next";
import { CopilotChat } from "@/components/CopilotChat";
import { Kpis } from "@/components/Kpis";
import { LotTable } from "@/components/LotTable";
import { RecentQueries } from "@/components/RecentQueries";
import { RoleHeader } from "@/components/RoleHeader";
import { DataNotice, Section } from "@/components/Section";
import { ACTION_META, MEAT_LABELS, type Action } from "@/lib/actions";
import { getCopilotLog, getInventory, latestSnapshot, newestFirst } from "@/lib/sheets";

export const metadata: Metadata = { title: "Comercial | Control de Frescura" };

const MEAT_ORDER = ["Beef", "Pork", "Chicken", "Lamb"];

export default async function ComercialPage() {
  const [inventory, copilotLog] = await Promise.all([getInventory(), getCopilotLog()]);
  const lots = inventory.rows;
  const byAction = (a: Action) => lots.filter((l) => l.action === a);

  const discount = byAction("Descuento").sort((a, b) => b.probAcceptable - a.probAcceptable);
  const watch = byAction("Vigilancia").sort((a, b) => b.probAcceptable - a.probAcceptable);
  const normal = byAction("Normal");

  const meats = [
    ...MEAT_ORDER,
    ...[...new Set(normal.map((l) => l.meatType))].filter((m) => !MEAT_ORDER.includes(m)),
  ];
  const normalByMeat = meats
    .map((m) => ({ meat: m, n: normal.filter((l) => l.meatType === m).length }))
    .filter((x) => x.n > 0);
  const maxMeat = Math.max(1, ...normalByMeat.map((x) => x.n));

  const queries = newestFirst(
    copilotLog.rows.filter((q) => q.role === "Comercial"),
    (q) => q.date,
  ).slice(0, 5);

  return (
    <>
      <RoleHeader
        role="Comercial"
        focus="Tiendas, precios y rescate de lotes"
        lastSnapshot={latestSnapshot(lots)?.label ?? null}
      />
      <main className="shell">
        {inventory.ok ? (
          <>
            <div className="mt-8">
              <Kpis
                items={[
                  {
                    label: "En Descuento",
                    value: discount.length,
                    color: ACTION_META.Descuento.color,
                    note: ACTION_META.Descuento.meaning,
                  },
                  {
                    label: "En Vigilancia",
                    value: watch.length,
                    color: ACTION_META.Vigilancia.color,
                    note: ACTION_META.Vigilancia.meaning,
                  },
                  {
                    label: "Disponibles a precio normal",
                    value: normal.length,
                    color: ACTION_META.Normal.color,
                    note: "Lotes en estado Normal",
                  },
                ]}
              />
            </div>

            <Section
              id="descuento"
              title="Lotes para ofertar con descuento"
              description="Ordenados por probabilidad de seguir aceptables: los primeros conservan mejor calidad para la oferta."
            >
              <LotTable
                lots={discount}
                prob={{ label: "P(Aceptable)", get: (l) => l.probAcceptable }}
                caption="Lotes en Descuento"
                empty="No hay lotes en Descuento."
              />
            </Section>

            <Section
              id="vigilancia"
              title="Lotes de rotación prioritaria"
              description="Se venden a precio normal, pero deben despacharse primero."
            >
              <LotTable
                lots={watch}
                prob={{ label: "P(Aceptable)", get: (l) => l.probAcceptable }}
                caption="Lotes en Vigilancia"
                empty="No hay lotes en Vigilancia."
              />
            </Section>

            <Section id="stock" title="Stock a precio normal por tipo de carne">
              <ul className="panel p-5 grid gap-3">
                {normalByMeat.map((x) => (
                  <li key={x.meat} className="grid grid-cols-[6rem_1fr_2.5rem] items-center gap-3">
                    <span className="font-semibold">{MEAT_LABELS[x.meat] ?? x.meat}</span>
                    <span className="h-3 rounded-sm bg-[var(--coolant-soft)] overflow-hidden" aria-hidden>
                      <span
                        className="block h-full rounded-sm"
                        style={{ width: `${(x.n / maxMeat) * 100}%`, background: ACTION_META.Normal.color }}
                      />
                    </span>
                    <span className="num text-right font-semibold">
                      {x.n}
                      <span className="sr-only"> lotes</span>
                    </span>
                  </li>
                ))}
              </ul>
            </Section>
          </>
        ) : (
          <div className="mt-8">
            <DataNotice what="el inventario" />
          </div>
        )}

        <div className="grid gap-x-10 lg:grid-cols-2">
          <Section
            id="copiloto"
            title="Copiloto"
            description="Las respuestas tardan entre 6 y 15 segundos."
          >
            <CopilotChat
              role="Comercial"
              suggestions={[
                "¿Qué lotes conviene ofertar primero?",
                "¿Qué tiendas tienen lotes en Descuento?",
                "¿Cuánto stock de res hay a precio normal?",
              ]}
            />
          </Section>
          <Section id="consultas" title="Últimas consultas">
            {copilotLog.ok ? (
              <RecentQueries entries={queries} />
            ) : (
              <DataNotice what="el registro del copiloto" />
            )}
          </Section>
        </div>
      </main>
    </>
  );
}

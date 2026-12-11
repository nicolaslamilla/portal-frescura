import type { Metadata } from "next";
import { AlertHistory } from "@/components/AlertHistory";
import { CopilotChat } from "@/components/CopilotChat";
import { FacilityBreakdown } from "@/components/FacilityBreakdown";
import { Kpis } from "@/components/Kpis";
import { LotTable } from "@/components/LotTable";
import { RecentQueries } from "@/components/RecentQueries";
import { RoleHeader } from "@/components/RoleHeader";
import { DataNotice, Section } from "@/components/Section";
import { ACTION_META, type Action } from "@/lib/actions";
import {
  getActionLog,
  getCopilotLog,
  getInventory,
  latestSnapshot,
  newestFirst,
} from "@/lib/sheets";

export const metadata: Metadata = { title: "Operaciones | Control de Frescura" };

const OPERATIONAL_ACTIONS: Action[] = ["Cuarentena", "Inspeccion", "Vigilancia"];

export default async function OperacionesPage() {
  const [inventory, actionLog, copilotLog] = await Promise.all([
    getInventory(),
    getActionLog(),
    getCopilotLog(),
  ]);
  const lots = inventory.rows;
  const count = (a: Action) => lots.filter((l) => l.action === a).length;

  const toAct = lots
    .filter((l) => OPERATIONAL_ACTIONS.includes(l.action))
    .sort((a, b) => a.priority - b.priority || b.probSpoiled - a.probSpoiled);

  const alerts = newestFirst(actionLog.rows, (e) => e.sentAt).slice(0, 10);
  const queries = newestFirst(
    copilotLog.rows.filter((q) => q.role === "Operaciones"),
    (q) => q.date,
  ).slice(0, 5);

  return (
    <>
      <RoleHeader
        role="Operaciones"
        focus="Bodegas, transporte y seguridad"
        lastSnapshot={latestSnapshot(lots)?.label ?? null}
      />
      <main className="shell">
        {inventory.ok ? (
          <>
            <div className="mt-8">
              <Kpis
                items={[
                  { label: "Lotes activos", value: lots.length, note: "En toda la cadena" },
                  {
                    label: "Cuarentena",
                    value: count("Cuarentena"),
                    color: ACTION_META.Cuarentena.color,
                    note: ACTION_META.Cuarentena.meaning,
                  },
                  {
                    label: "Inspección",
                    value: count("Inspeccion"),
                    color: ACTION_META.Inspeccion.color,
                    note: ACTION_META.Inspeccion.meaning,
                  },
                  {
                    label: "Vigilancia",
                    value: count("Vigilancia"),
                    color: ACTION_META.Vigilancia.color,
                    note: ACTION_META.Vigilancia.meaning,
                  },
                ]}
              />
            </div>

            <Section
              id="lotes"
              title="Lotes que requieren acción"
              description="Ordenados por prioridad y, dentro de cada prioridad, por probabilidad de deterioro."
            >
              <LotTable
                lots={toAct}
                prob={{ label: "P(Deteriorado)", get: (l) => l.probSpoiled }}
                caption="Lotes en Cuarentena, Inspección o Vigilancia"
                empty="No hay lotes que requieran acción operativa."
              />
            </Section>

            <Section id="sedes" title="Acciones por tipo de sede">
              <FacilityBreakdown lots={toAct} actions={OPERATIONAL_ACTIONS} />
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
              role="Operaciones"
              suggestions={[
                "¿Qué lotes debo retirar hoy?",
                "¿Qué lotes de Inspección revisar primero?",
                "¿Qué sede tiene más lotes en Cuarentena?",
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

        <Section
          id="alertas"
          title="Historial de alertas"
          description="Últimas 10 alertas enviadas por correo desde el Escenario A."
        >
          {actionLog.ok ? (
            <AlertHistory entries={alerts} />
          ) : (
            <DataNotice what="el registro de alertas" />
          )}
        </Section>
      </main>
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { SimulatorConsole } from "@/components/SimulatorConsole";
import { getDataRange, getDays } from "@/lib/simulator";
import { getPreview } from "@/lib/simulatorPreview";

export const metadata: Metadata = {
  title: "Simulador | Control de Frescura",
  robots: { index: false, follow: false },
};

export default function SimuladorPage() {
  const days = getDays();
  const range = getDataRange();
  // Open on the moment the report uses (30/12/2025 06:00); fall back to the last day if it is missing.
  const reportDay = days.find((day) => day.date === "2025-12-30");
  const initialDate = reportDay?.date ?? days[days.length - 1]?.date ?? range.last.slice(0, 10);
  const initialPreview = getPreview(`${initialDate} 06:00`);

  return (
    <>
      <header className="border-b border-rule bg-panel">
        <div className="shell py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <Link href="/" className="font-semibold no-underline condensed">
            Control de Frescura
          </Link>
          <Link href="/">Volver al inicio</Link>
        </div>
        <div className="shell pb-8 pt-6">
          <h1 className="display">Simulador</h1>
          <p className="muted mt-3 measure">
            Elija un momento del historial de sensores, revise el inventario que había en ese
            instante y envíelo a Make como si fuera el inventario actual.
          </p>
        </div>
      </header>
      <main className="shell mt-8">
        <SimulatorConsole
          days={days}
          minDate={range.first.slice(0, 10)}
          maxDate={range.last.slice(0, 10)}
          initialPreview={initialPreview}
        />
      </main>
    </>
  );
}

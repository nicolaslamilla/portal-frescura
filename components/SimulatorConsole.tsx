"use client";

import { useMemo, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { ActionTag } from "@/components/ActionTag";
import { Kpis } from "@/components/Kpis";
import {
  ACTION_META,
  ACTIONS,
  FACILITY_LABELS,
  MEAT_LABELS,
  PACKAGING_LABELS,
  pct,
} from "@/lib/actions";
import type { DaySummary } from "@/lib/simulator";
import type { Preview } from "@/lib/simulatorPreview";

const HOURS = ["00:00", "06:00", "12:00", "18:00"];
const DEFAULT_HOUR = "06:00";

type SendResult = {
  moment: string;
  total: number;
  operaciones: number;
  comercial: number;
  makeStatus: number;
};

const monthFmt = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "UTC" });
const weekdayFmt = new Intl.DateTimeFormat("es-CO", { weekday: "short", timeZone: "UTC" });

function toUtc(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

/** "2025-12-31 06:00" -> "31/12/2025 06:00" */
function formatMoment(moment: string): string {
  const [date, time] = moment.split(" ");
  const [y, m, d] = date.split("-");
  return `${d}/${m}/${y}${time ? ` ${time}` : ""}`;
}

function groupByMonth(days: DaySummary[]) {
  const groups: { key: string; label: string; days: DaySummary[] }[] = [];
  for (const day of days) {
    const key = day.date.slice(0, 7);
    let group = groups[groups.length - 1];
    if (!group || group.key !== key) {
      const label = monthFmt.format(toUtc(day.date));
      group = { key, label: label.charAt(0).toUpperCase() + label.slice(1), days: [] };
      groups.push(group);
    }
    group.days.push(day);
  }
  return groups;
}

function MixBar({ counts, total }: { counts: DaySummary["counts"]; total: number }) {
  return (
    <span className="mix-bar" aria-hidden>
      {ACTIONS.map((a) =>
        counts[a] > 0 ? (
          <span
            key={a}
            style={{ flexGrow: counts[a], background: ACTION_META[a].color } as CSSProperties}
            title={`${ACTION_META[a].label}: ${counts[a]} de ${total}`}
          />
        ) : null,
      )}
    </span>
  );
}

export function SimulatorConsole({
  days,
  minDate,
  maxDate,
  initialPreview,
}: {
  days: DaySummary[];
  minDate: string;
  maxDate: string;
  initialPreview: Preview;
}) {
  const [date, setDate] = useState(initialPreview.moment.slice(0, 10));
  const [hour, setHour] = useState(initialPreview.moment.slice(11) || DEFAULT_HOUR);
  const [preview, setPreview] = useState<Preview>(initialPreview);
  const [loading, setLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [pin, setPin] = useState("");
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<SendResult | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);

  const requestId = useRef(0);
  const groups = useMemo(() => groupByMonth(days), [days]);

  async function loadPreview(moment: string) {
    const id = ++requestId.current;
    setLoading(true);
    setPreviewError(null);
    setSendResult(null);
    setSendError(null);
    try {
      const res = await fetch(`/api/simulador/preview?moment=${encodeURIComponent(moment)}`);
      const data = await res.json();
      if (id !== requestId.current) return;
      if (!res.ok) {
        setPreviewError(data.error ?? "No se pudo calcular el inventario.");
        return;
      }
      setPreview(data as Preview);
    } catch {
      if (id === requestId.current) {
        setPreviewError("No fue posible conectar con el servidor. Intente de nuevo.");
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }

  function pickDay(day: string) {
    setDate(day);
    setHour(DEFAULT_HOUR);
    void loadPreview(`${day} ${DEFAULT_HOUR}`);
  }

  function onPreviewSubmit(e: FormEvent) {
    e.preventDefault();
    if (!date) {
      setPreviewError("Elija una fecha.");
      return;
    }
    void loadPreview(`${date} ${hour}`);
  }

  async function onSend(e: FormEvent) {
    e.preventDefault();
    const label = formatMoment(preview.moment);
    const ok = window.confirm(
      `Se enviará el inventario del ${label} a Make: se actualizará la planilla y se enviarán correos a Operaciones y Comercial. ¿Continuar?`,
    );
    if (!ok) return;

    setSending(true);
    setSendResult(null);
    setSendError(null);
    try {
      const res = await fetch("/api/simulador/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moment: preview.moment, pin }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSendError(data.error ?? `El envío falló (estado ${res.status}).`);
        return;
      }
      setSendResult(data as SendResult);
      setPin("");
    } catch {
      setSendError("No fue posible conectar con el servidor. Intente de nuevo.");
    } finally {
      setSending(false);
    }
  }

  const selectedDay = preview.moment.endsWith(` ${DEFAULT_HOUR}`) ? preview.moment.slice(0, 10) : null;

  return (
    <div className="grid gap-8 lg:grid-cols-[19rem_1fr] lg:items-start">
      <nav aria-labelledby="dias" className="panel overflow-hidden lg:sticky lg:top-4">
        <div className="px-4 pt-4 pb-3 border-b border-rule">
          <h2 id="dias" className="h3">
            Días del historial
          </h2>
          <p className="text-sm muted mt-0.5">{days.length} días, inventario a las 06:00</p>
        </div>
        <div className="day-list">
          <div className="day-row day-head" aria-hidden>
            <span>Fecha</span>
            <span className="r">Lotes</span>
            <span className="r">Cuar.</span>
            <span className="r">Insp.</span>
            <span className="r">Desc.</span>
          </div>
          {groups.map((g) => (
            <div key={g.key}>
              <h3 className="day-month">{g.label}</h3>
              <ul>
                {g.days.map((d) => {
                  const active = d.date === selectedDay;
                  return (
                    <li key={d.date}>
                      <button
                        type="button"
                        className="day-row day-btn"
                        aria-pressed={active}
                        aria-label={`${formatMoment(d.date)}: ${d.total} lotes, ${d.counts.Cuarentena} en cuarentena, ${d.counts.Inspeccion} en inspección, ${d.counts.Descuento} con descuento`}
                        onClick={() => pickDay(d.date)}
                      >
                        <span className="day-date">
                          <span className="muted condensed">{weekdayFmt.format(toUtc(d.date)).replace(".", "")}</span>{" "}
                          <span className="font-semibold">{d.date.slice(8)}</span>
                        </span>
                        <span className="r font-semibold">{d.total}</span>
                        <span className="r">{d.counts.Cuarentena}</span>
                        <span className="r">{d.counts.Inspeccion}</span>
                        <span className="r">{d.counts.Descuento}</span>
                        <MixBar counts={d.counts} total={d.total} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      <div className="min-w-0">
        <form onSubmit={onPreviewSubmit} className="panel p-4 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm">
            <span className="muted">Fecha</span>
            <input
              type="date"
              required
              min={minDate}
              max={maxDate}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="field num"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="muted">Hora</span>
            <select value={hour} onChange={(e) => setHour(e.target.value)} className="field num">
              {HOURS.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn-primary" disabled={loading}>
            Ver inventario
          </button>
          {loading ? (
            <span className="text-sm muted pulse" role="status">
              Calculando…
            </span>
          ) : null}
        </form>

        {previewError ? (
          <p className="bubble-error mt-4 text-sm" role="alert">
            {previewError}
          </p>
        ) : null}

        <section aria-labelledby="inventario" className={`mt-8 ${loading ? "opacity-60" : ""}`}>
          <h2 id="inventario" className="h2">
            Inventario al <span className="num">{formatMoment(preview.moment)}</span>
          </h2>
          <p className="muted mt-1 text-sm">
            Última lectura de cada lote activo en ese momento.
          </p>
          <div className="mt-4">
            <Kpis
              items={[
                { label: "Lotes activos", value: preview.total, note: "En toda la cadena" },
                ...ACTIONS.map((a) => ({
                  label: ACTION_META[a].label,
                  value: preview.counts[a],
                  color: ACTION_META[a].color,
                })),
              ]}
            />
          </div>

          <h3 className="h3 mt-8">
            {preview.lots.length < preview.total
              ? `Los ${preview.lots.length} lotes más urgentes de ${preview.total}`
              : "Lotes por urgencia"}
          </h3>
          <p className="text-sm muted mt-0.5 mb-3">
            Ordenados por prioridad de la acción y, dentro de cada una, por probabilidad de
            deterioro.
          </p>
          {preview.lots.length === 0 ? (
            <p className="panel px-4 py-3 text-sm">
              No había lotes activos en ese momento. Elija otro día del historial.
            </p>
          ) : (
            <div className="panel table-scroll max-h-[34rem] overflow-y-auto">
              <table className="table">
                <caption className="sr-only">Lotes del inventario simulado</caption>
                <thead className="sticky top-0 bg-panel">
                  <tr>
                    <th scope="col">Lote</th>
                    <th scope="col">Sede</th>
                    <th scope="col">Carne</th>
                    <th scope="col">Empaque</th>
                    <th scope="col" className="r">
                      Horas en cadena
                    </th>
                    <th scope="col" className="r">
                      P(Deteriorado)
                    </th>
                    <th scope="col">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.lots.map((l) => {
                    const facilityType = l.Facility_ID.split("_")[0];
                    return (
                      <tr key={l.Item_ID}>
                        <td className="font-semibold">{l.Item_ID}</td>
                        <td>
                          {l.Facility_ID.replace("_", " ")}
                          <span className="muted text-xs block">
                            {FACILITY_LABELS[facilityType] ?? facilityType}
                          </span>
                        </td>
                        <td>{MEAT_LABELS[l.Meat_Type] ?? l.Meat_Type}</td>
                        <td>{PACKAGING_LABELS[l.Packaging] ?? l.Packaging}</td>
                        <td className="r">{l.Hours_In_Chain}</td>
                        <td className="r font-semibold">{pct(l.Prob_Spoiled)}</td>
                        <td>
                          <ActionTag action={l.Action} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section aria-labelledby="enviar" className="send-panel mt-10">
          <h2 id="enviar" className="h2">
            Enviar a Make
          </h2>
          <p className="mt-2 measure">
            Envía el inventario del <strong className="num">{formatMoment(preview.moment)}</strong>{" "}
            al Escenario A: se actualiza la planilla y se envían correos a Operaciones y Comercial.
          </p>
          <p className="text-sm muted mt-2 measure">
            El Escenario A debe estar activo en Make. El portal muestra el nuevo inventario en 1 a
            2 minutos.
          </p>
          <form onSubmit={onSend} className="mt-4 flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-sm">
              <span className="muted">PIN de envío</span>
              <input
                type="password"
                autoComplete="off"
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="field w-44"
              />
            </label>
            <button
              type="submit"
              className="btn-primary"
              disabled={sending || loading || !pin || preview.total === 0}
            >
              {sending ? "Enviando…" : "Enviar a Make"}
            </button>
          </form>
          <div aria-live="polite">
            {sendResult ? (
              <p className="send-ok mt-4 text-sm" role="status">
                <strong>Inventario enviado.</strong> Make recibió {sendResult.total} lotes del{" "}
                {formatMoment(sendResult.moment)} (estado {sendResult.makeStatus}). Correos:{" "}
                {sendResult.operaciones} lotes para Operaciones y {sendResult.comercial} para
                Comercial.
              </p>
            ) : null}
            {sendError ? (
              <p className="bubble-error mt-4 text-sm" role="alert">
                {sendError}
              </p>
            ) : null}
          </div>
        </section>
      </div>
    </div>
  );
}

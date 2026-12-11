export type Kpi = { label: string; value: number; color?: string; note?: string };

export function Kpis({ items }: { items: Kpi[] }) {
  return (
    <dl
      className="grid gap-px bg-rule border border-rule rounded-md overflow-hidden"
      style={{ gridTemplateColumns: `repeat(auto-fit, minmax(11rem, 1fr))` }}
    >
      {items.map((k) => (
        <div
          key={k.label}
          className="bg-panel px-5 py-4"
          style={{ boxShadow: k.color ? `inset 0 4px 0 ${k.color}` : undefined }}
        >
          <dt className="text-sm muted">{k.label}</dt>
          <dd className="num font-bold text-4xl mt-1" style={{ fontVariationSettings: '"wdth" 110' }}>
            {k.value}
          </dd>
          {k.note ? <dd className="text-sm muted mt-1">{k.note}</dd> : null}
        </div>
      ))}
    </dl>
  );
}

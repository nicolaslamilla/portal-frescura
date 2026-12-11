import Link from "next/link";

export function RoleHeader({
  role,
  focus,
  lastSnapshot,
}: {
  role: string;
  focus: string;
  lastSnapshot: string | null;
}) {
  return (
    <header className="border-b border-rule bg-panel">
      <div className="shell py-3 flex flex-wrap items-center justify-between gap-2 text-sm">
        <Link href="/" className="font-semibold no-underline condensed">
          Control de Frescura
        </Link>
        <Link href="/">Cambiar de rol</Link>
      </div>
      <div className="shell pb-8 pt-6 flex flex-wrap items-end justify-between gap-6">
        <div>
          <h1 className="display">{role}</h1>
          <p className="muted mt-3">{focus}</p>
        </div>
        <p className="text-sm text-right">
          <span className="muted block">Último inventario recibido</span>
          <span className="h3 num">{lastSnapshot ?? "Sin datos"}</span>
        </p>
      </div>
    </header>
  );
}

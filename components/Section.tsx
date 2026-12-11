import type { ReactNode } from "react";

export function Section({
  title,
  description,
  children,
  id,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  id?: string;
}) {
  return (
    <section className="mt-12" aria-labelledby={id}>
      <h2 id={id} className="h2">
        {title}
      </h2>
      {description ? <p className="muted mt-1 measure">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function DataNotice({ what }: { what: string }) {
  return (
    <p className="panel px-4 py-3 text-sm">
      No se pudo leer {what} desde la planilla. Recargue la página en un minuto.
    </p>
  );
}

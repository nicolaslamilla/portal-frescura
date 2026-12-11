import type { CSSProperties } from "react";
import { ACTION_META, type Action } from "@/lib/actions";

export function ActionTag({ action }: { action: Action }) {
  const meta = ACTION_META[action];
  return (
    <span className="tag" style={{ "--c": meta.color } as CSSProperties}>
      {meta.label}
    </span>
  );
}

import "server-only";
import type { Action } from "./actions";
import { countActions, snapshotAt, type ActionCounts } from "./simulator";

export const PREVIEW_LIMIT = 40;

export type PreviewLot = {
  Item_ID: number;
  Facility_ID: string;
  Meat_Type: string;
  Packaging: string;
  Hours_In_Chain: number;
  Prob_Spoiled: number;
  Action: Action;
};

export type Preview = {
  moment: string;
  total: number;
  counts: ActionCounts;
  lots: PreviewLot[];
};

export function getPreview(moment: string): Preview {
  const rows = snapshotAt(moment);
  return {
    moment,
    total: rows.length,
    counts: countActions(rows),
    lots: rows.slice(0, PREVIEW_LIMIT).map((r) => ({
      Item_ID: r.Item_ID,
      Facility_ID: r.Facility_ID,
      Meat_Type: r.Meat_Type,
      Packaging: r.Packaging,
      Hours_In_Chain: r.Hours_In_Chain,
      Prob_Spoiled: r.Prob_Spoiled,
      Action: r.Action,
    })),
  };
}

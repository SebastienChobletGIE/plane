/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// GIE: saisie de charge réalisée d'un work item (en jours).
export type TIssueEffortEntry = {
  id: string;
  issue: string;
  project: string;
  date: string; // AAAA-MM-JJ
  effort: number;
  description: string;
  created_by: string | null; // auteur
  created_at: string;
  updated_by: string | null;
  updated_at: string;
};

export type TIssueEffortEntryFormData = Pick<TIssueEffortEntry, "date" | "effort" | "description">;

/** Charges recalculées du work item et de ses ancêtres, renvoyées après chaque modification. */
export type TIssueEffortTotals = { id: string; actual_effort: number | null; actual_effort_total: number | null };

export type TProjectEffortExcludedStatesResponse = {
  effort_excluded_state_ids: string[];
  actual_effort_total: number | null;
};

export type TIssueEffortEntryResponse = { entry?: TIssueEffortEntry; efforts: TIssueEffortTotals[] };

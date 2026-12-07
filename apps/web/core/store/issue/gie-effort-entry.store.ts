/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// GIE: saisies de charge réalisée par work item.
// Après chaque ajout, modification ou suppression, les charges recalculées par l'API (work item et ancêtres)
// sont reportées dans le store des work items, et le total du projet est ajusté.
import { orderBy, set } from "lodash-es";
import { action, makeObservable, observable, runInAction } from "mobx";
import type { TIssueEffortEntry, TIssueEffortEntryFormData, TIssueEffortTotals } from "@plane/types";
import { IssueEffortEntryService } from "@/services/issue/gie-effort-entry.service";
import type { CoreRootStore } from "@/store/root.store";

export interface IIssueEffortEntryStore {
  entriesByIssueId: Record<string, TIssueEffortEntry[]>;
  /** work item dont la section des saisies doit être affichée (clic sur la charge réalisée depuis une vue) */
  focusIssueId: string | null;
  getEntries: (issueId: string) => TIssueEffortEntry[] | undefined;
  fetchEntries: (slug: string, projectId: string, issueId: string) => Promise<TIssueEffortEntry[]>;
  createEntry: (slug: string, projectId: string, issueId: string, data: TIssueEffortEntryFormData) => Promise<void>;
  updateEntry: (
    slug: string,
    projectId: string,
    issueId: string,
    entryId: string,
    data: Partial<TIssueEffortEntryFormData>
  ) => Promise<void>;
  deleteEntry: (slug: string, projectId: string, issueId: string, entryId: string) => Promise<void>;
  setFocusIssueId: (issueId: string | null) => void;
}

// plus récentes en premier : date de travail, puis date de saisie
const sortEntries = (entries: TIssueEffortEntry[]) => orderBy(entries, ["date", "created_at"], ["desc", "desc"]);

export class IssueEffortEntryStore implements IIssueEffortEntryStore {
  entriesByIssueId: Record<string, TIssueEffortEntry[]> = {};
  focusIssueId: string | null = null;
  private service = new IssueEffortEntryService();

  constructor(private root: CoreRootStore) {
    makeObservable(this, {
      entriesByIssueId: observable,
      focusIssueId: observable.ref,
      fetchEntries: action,
      createEntry: action,
      updateEntry: action,
      deleteEntry: action,
      setFocusIssueId: action,
    });
  }

  getEntries = (issueId: string) => this.entriesByIssueId[issueId];

  setFocusIssueId = (issueId: string | null) => {
    this.focusIssueId = issueId;
  };

  private applyTotals(projectId: string, efforts: TIssueEffortTotals[], projectDelta: number) {
    runInAction(() => {
      efforts.forEach(({ id, actual_effort, actual_effort_total }) =>
        this.root.issue.issues.updateIssue(id, { actual_effort, actual_effort_total })
      );
      const project = this.root.projectRoot.project.projectMap[projectId];
      if (project && projectDelta !== 0) {
        const total = Math.round(((Number(project.actual_effort_total) || 0) + projectDelta) * 1000) / 1000;
        set(this.root.projectRoot.project.projectMap, [projectId, "actual_effort_total"], total);
      }
    });
  }

  fetchEntries = async (slug: string, projectId: string, issueId: string) => {
    const entries = await this.service.list(slug, projectId, issueId);
    runInAction(() => set(this.entriesByIssueId, [issueId], sortEntries(entries ?? [])));
    return entries;
  };

  createEntry = async (slug: string, projectId: string, issueId: string, data: TIssueEffortEntryFormData) => {
    const response = await this.service.create(slug, projectId, issueId, data);
    runInAction(() => {
      if (response.entry)
        set(this.entriesByIssueId, [issueId], sortEntries([...(this.entriesByIssueId[issueId] ?? []), response.entry]));
    });
    this.applyTotals(projectId, response.efforts, Number(response.entry?.effort ?? 0));
  };

  updateEntry = async (
    slug: string,
    projectId: string,
    issueId: string,
    entryId: string,
    data: Partial<TIssueEffortEntryFormData>
  ) => {
    const previous = this.entriesByIssueId[issueId]?.find((e) => e.id === entryId);
    const response = await this.service.update(slug, projectId, issueId, entryId, data);
    runInAction(() => {
      const entry = response.entry;
      if (!entry) return;
      const others = (this.entriesByIssueId[issueId] ?? []).filter((e) => e.id !== entryId);
      set(this.entriesByIssueId, [issueId], sortEntries([...others, entry]));
    });
    this.applyTotals(projectId, response.efforts, Number(response.entry?.effort ?? 0) - Number(previous?.effort ?? 0));
  };

  deleteEntry = async (slug: string, projectId: string, issueId: string, entryId: string) => {
    const previous = this.entriesByIssueId[issueId]?.find((e) => e.id === entryId);
    const response = await this.service.remove(slug, projectId, issueId, entryId);
    runInAction(() =>
      set(
        this.entriesByIssueId,
        [issueId],
        (this.entriesByIssueId[issueId] ?? []).filter((e) => e.id !== entryId)
      )
    );
    this.applyTotals(projectId, response.efforts, -Number(previous?.effort ?? 0));
  };
}

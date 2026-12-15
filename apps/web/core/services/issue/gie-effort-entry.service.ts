/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// GIE: appels API des saisies de charge réalisée d'un work item.
import { API_BASE_URL } from "@plane/constants";
import type {
  TIssueEffortEntry,
  TIssueEffortEntryFormData,
  TIssueEffortEntryResponse,
  TProjectEffortExcludedStatesResponse,
} from "@plane/types";
import { APIService } from "@/services/api.service";

export class IssueEffortEntryService extends APIService {
  constructor() {
    super(API_BASE_URL);
  }

  private async run<T>(request: Promise<{ data: T }>): Promise<T> {
    try {
      const response = await request;
      return response?.data;
    } catch (error: any) {
      throw error?.response?.data;
    }
  }

  private url = (slug: string, projectId: string, issueId: string) =>
    `/api/workspaces/${slug}/projects/${projectId}/issues/${issueId}/effort-entries/`;

  list = (slug: string, projectId: string, issueId: string) =>
    this.run<TIssueEffortEntry[]>(this.get(this.url(slug, projectId, issueId)));

  create = (slug: string, projectId: string, issueId: string, data: TIssueEffortEntryFormData) =>
    this.run<TIssueEffortEntryResponse>(this.post(this.url(slug, projectId, issueId), data));

  update = (slug: string, projectId: string, issueId: string, id: string, data: Partial<TIssueEffortEntryFormData>) =>
    this.run<TIssueEffortEntryResponse>(this.patch(`${this.url(slug, projectId, issueId)}${id}/`, data));

  remove = (slug: string, projectId: string, issueId: string, id: string) =>
    this.run<TIssueEffortEntryResponse>(this.delete(`${this.url(slug, projectId, issueId)}${id}/`));

  // états du projet exclus du calcul des totaux (administrateurs du projet)
  updateExcludedStates = (slug: string, projectId: string, stateIds: string[]) =>
    this.run<TProjectEffortExcludedStatesResponse>(
      this.put(`/api/workspaces/${slug}/projects/${projectId}/effort-excluded-states/`, {
        effort_excluded_state_ids: stateIds,
      })
    );
}

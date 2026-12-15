/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// GIE: choix des états dont les work items ne comptent pas dans les totaux de charge réalisée.
// Tous les états comptent par défaut ; seules les exclusions sont enregistrées, un nouvel état compte donc d'office.
import { useState } from "react";
import { observer } from "mobx-react";
import useSWR from "swr";
import { EIconSize, PROJECT_STATUS_GROUPS } from "@plane/constants";
import { useTranslation } from "@plane/i18n";
import { StateGroupIcon } from "@plane/propel/icons";
import { TOAST_TYPE, setToast } from "@plane/propel/toast";
import { Checkbox, Loader } from "@plane/ui";
import { useIssueEffortEntries } from "@/hooks/store/use-issue-effort-entries";
import { useProject } from "@/hooks/store/use-project";
import { useProjectState } from "@/hooks/store/use-project-state";

type Props = {
  workspaceSlug: string;
  projectId: string;
};

export const ProjectEffortExcludedStates = observer(function ProjectEffortExcludedStates(props: Props) {
  const { workspaceSlug, projectId } = props;
  const { t } = useTranslation();
  // store hooks
  const { getProjectById } = useProject();
  const { fetchProjectStates, getProjectStates } = useProjectState();
  const { updateExcludedStates } = useIssueEffortEntries();
  // states
  const [isSaving, setIsSaving] = useState(false);
  // derived values
  const project = getProjectById(projectId);
  const states = getProjectStates(projectId);
  const excluded = project?.effort_excluded_state_ids ?? [];

  useSWR(`GIE_EFFORT_PROJECT_STATES_${projectId}`, () => fetchProjectStates(workspaceSlug, projectId));

  if (!project?.is_effort_enabled) return null;

  const handleToggle = async (stateId: string) => {
    const next = excluded.includes(stateId) ? excluded.filter((id) => id !== stateId) : [...excluded, stateId];
    setIsSaving(true);
    try {
      await updateExcludedStates(workspaceSlug, projectId, next);
      setToast({
        type: TOAST_TYPE.SUCCESS,
        title: t("success"),
        message: t("project_settings.efforts.excluded_states.saved"),
      });
    } catch {
      setToast({ type: TOAST_TYPE.ERROR, title: t("error"), message: t("gie_effort.errors.generic") });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex w-full flex-col gap-4 rounded-lg border border-subtle bg-layer-2 px-4 py-3">
      <div className="flex flex-col gap-1.5">
        <h4 className="text-body-sm-medium text-primary">{t("project_settings.efforts.excluded_states.title")}</h4>
        <p className="text-caption-md-regular text-tertiary">
          {t("project_settings.efforts.excluded_states.description")}
        </p>
      </div>
      {!states ? (
        <Loader className="space-y-2">
          <Loader.Item height="28px" />
          <Loader.Item height="28px" />
        </Loader>
      ) : (
        <div className="flex flex-col gap-3">
          {PROJECT_STATUS_GROUPS.map((group) => {
            const groupStates = states.filter((state) => state.group === group.key);
            if (groupStates.length === 0) return null;
            return (
              <div key={group.key} className="flex flex-col gap-1">
                <div className="flex items-center gap-2 text-caption-md-medium text-secondary">
                  <StateGroupIcon stateGroup={group.key} size={EIconSize.LG} />
                  {t(group.i18n_label)}
                </div>
                {groupStates.map((state) => {
                  const isExcluded = excluded.includes(state.id);
                  return (
                    <label
                      key={state.id}
                      className="flex cursor-pointer items-center justify-between gap-4 rounded-sm py-1.5 pr-1 pl-6 hover:bg-layer-transparent-hover"
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <StateGroupIcon stateGroup={state.group} color={state.color} size={EIconSize.MD} />
                        <span className="truncate text-body-xs-regular text-primary">{state.name}</span>
                        {isExcluded && (
                          <span className="flex-shrink-0 text-caption-sm-regular text-placeholder italic">
                            {t("project_settings.efforts.excluded_states.excluded")}
                          </span>
                        )}
                      </span>
                      <span className="flex flex-shrink-0 items-center gap-2 text-caption-md-regular text-tertiary">
                        {t("project_settings.efforts.excluded_states.exclude")}
                        <Checkbox
                          checked={isExcluded}
                          disabled={isSaving}
                          onChange={() => void handleToggle(state.id)}
                        />
                      </span>
                    </label>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

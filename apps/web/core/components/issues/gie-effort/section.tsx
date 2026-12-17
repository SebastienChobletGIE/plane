/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// GIE: section « Charges réalisées » du détail d'un work item, sur le modèle de la section des liens.
// - consultation : tout membre du projet ; ajout : administrateurs et membres ;
// - modification / suppression : auteur de la saisie ou administrateur du projet.
import { useEffect, useRef, useState } from "react";
import { observer } from "mobx-react";
import useSWR from "swr";
import { Plus } from "lucide-react";
import { EUserPermissions } from "@plane/constants";
import { useTranslation } from "@plane/i18n";
import { EditIcon, TrashIcon } from "@plane/propel/icons";
import { TOAST_TYPE, setToast } from "@plane/propel/toast";
import { Tooltip } from "@plane/propel/tooltip";
import type { TIssueEffortEntry } from "@plane/types";
import { Avatar, Collapsible, CollapsibleButton, CustomMenu, Loader } from "@plane/ui";
import { getFileURL, renderFormattedDate } from "@plane/utils";
import { formatEffort } from "@/components/dropdowns/effort";
import { useIssueDetail } from "@/hooks/store/use-issue-detail";
import { useIssueEffortEntries } from "@/hooks/store/use-issue-effort-entries";
import { useMember } from "@/hooks/store/use-member";
import { useProject } from "@/hooks/store/use-project";
import { useUser, useUserPermissions } from "@/hooks/store/user";
import { useActualEffortLabel } from "./actual-effort-button";
import { IssueEffortDeleteModal } from "./delete-modal";
import { IssueEffortEntryModal } from "./entry-modal";
import { IssueEffortExcludedNotice } from "./excluded-notice";

type Props = {
  workspaceSlug: string;
  projectId: string;
  issueId: string;
};

export const IssueEffortEntriesCollapsible = observer(function IssueEffortEntriesCollapsible(props: Props) {
  const { workspaceSlug, projectId, issueId } = props;
  const { t, currentLocale } = useTranslation();
  // store hooks
  const { getProjectById } = useProject();
  const {
    issue: { getIssueById },
  } = useIssueDetail();
  const store = useIssueEffortEntries();
  const { getUserDetails } = useMember();
  const { data: currentUser } = useUser();
  const { getProjectRoleByWorkspaceSlugAndProjectId } = useUserPermissions();
  // states
  const [isOpen, setIsOpen] = useState(true);
  const [modalEntry, setModalEntry] = useState<TIssueEffortEntry | null | undefined>(undefined); // undefined = fermée
  const [deleteEntry, setDeleteEntry] = useState<TIssueEffortEntry | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const sectionRef = useRef<HTMLDivElement | null>(null);
  // derived values
  const issue = getIssueById(issueId);
  const isEnabled = !!getProjectById(projectId)?.is_effort_enabled;
  const role = getProjectRoleByWorkspaceSlugAndProjectId(workspaceSlug, projectId);
  const isAdmin = role === EUserPermissions.ADMIN;
  const canCreate = role === EUserPermissions.ADMIN || role === EUserPermissions.MEMBER;
  const canChange = (entry: TIssueEffortEntry) => isAdmin || (canCreate && entry.created_by === currentUser?.id);
  const entries = store.getEntries(issueId);
  const totalLabel = useActualEffortLabel({
    actual_effort: issue?.actual_effort,
    actual_effort_total: issue?.actual_effort_total,
    sub_issues_count: issue?.sub_issues_count ?? 0,
  });
  const unit = t("common.effort_unit");
  // état exclu du calcul par le projet : saisies conservées et possibles, mais hors des totaux
  const isExcluded = store.isIssueExcluded(projectId, issueId);

  useSWR(isEnabled ? `GIE_EFFORT_ENTRIES_${issueId}` : null, () =>
    store.fetchEntries(workspaceSlug, projectId, issueId)
  );

  // clic sur la charge réalisée : ouvrir la section et la faire défiler à l'écran
  useEffect(() => {
    if (store.focusIssueId !== issueId) return;
    setIsOpen(true);
    const timer = setTimeout(() => {
      sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      store.setFocusIssueId(null);
    }, 300);
    return () => clearTimeout(timer);
  }, [store.focusIssueId, issueId, store]);

  if (!isEnabled) return null;

  const handleDelete = async () => {
    if (!deleteEntry) return;
    setIsDeleting(true);
    try {
      await store.deleteEntry(workspaceSlug, projectId, issueId, deleteEntry.id);
    } catch {
      setToast({ type: TOAST_TYPE.ERROR, title: t("error"), message: t("gie_effort.errors.generic") });
    } finally {
      setIsDeleting(false);
      setDeleteEntry(null);
    }
  };

  return (
    <div ref={sectionRef}>
      <IssueEffortEntryModal
        isOpen={modalEntry !== undefined}
        entry={modalEntry ?? null}
        onClose={() => setModalEntry(undefined)}
        isExcluded={isExcluded}
        onSubmit={async (data) => {
          if (modalEntry) await store.updateEntry(workspaceSlug, projectId, issueId, modalEntry.id, data);
          else await store.createEntry(workspaceSlug, projectId, issueId, data);
        }}
      />
      <IssueEffortDeleteModal
        isOpen={!!deleteEntry}
        onClose={() => setDeleteEntry(null)}
        onSubmit={handleDelete}
        isSubmitting={isDeleting}
        title={t("gie_effort.delete_title")}
        content={
          <>
            {t("gie_effort.delete_confirm", {
              effort: `${formatEffort(deleteEntry?.effort, currentLocale)} ${unit}`,
              date: renderFormattedDate(deleteEntry?.date) ?? "",
            })}
          </>
        }
      />
      <Collapsible
        isOpen={isOpen}
        onToggle={() => setIsOpen(!isOpen)}
        buttonClassName="w-full"
        title={
          <CollapsibleButton
            isOpen={isOpen}
            title={t("gie_effort.section_title")}
            indicatorElement={
              totalLabel ? <span className="text-14 !leading-3 text-tertiary">{totalLabel}</span> : undefined
            }
            actionItemElement={
              canCreate && (
                <Tooltip tooltipContent={t("gie_effort.add")}>
                  <button
                    type="button"
                    aria-label={t("gie_effort.add")}
                    className="grid size-6 place-items-center rounded-sm text-tertiary hover:bg-layer-1 hover:text-secondary"
                    onClick={(e) => {
                      e.stopPropagation();
                      setModalEntry(null);
                    }}
                  >
                    <Plus className="size-4" />
                  </button>
                </Tooltip>
              )
            }
          />
        }
      >
        <div className="flex flex-col gap-1 py-2">
          {isExcluded && <IssueEffortExcludedNotice className="mx-2.5 mb-1" />}
          {!entries ? (
            <Loader className="space-y-2">
              <Loader.Item height="32px" />
            </Loader>
          ) : entries.length === 0 ? (
            <p className="px-2.5 py-2 text-body-xs-regular text-placeholder italic">{t("gie_effort.empty")}</p>
          ) : (
            entries.map((entry) => {
              const author = entry.created_by ? getUserDetails(entry.created_by) : undefined;
              return (
                <div
                  key={entry.id}
                  className="group flex items-start gap-3 rounded-sm px-2.5 py-2 hover:bg-layer-transparent-hover"
                >
                  <span className="w-24 flex-shrink-0 text-body-xs-regular text-secondary">
                    {renderFormattedDate(entry.date)}
                  </span>
                  <span className="w-16 flex-shrink-0 text-body-xs-medium text-primary">
                    {formatEffort(entry.effort, currentLocale)} {unit}
                  </span>
                  <span className="min-w-0 flex-grow text-body-xs-regular break-words whitespace-pre-wrap text-secondary">
                    {entry.description}
                  </span>
                  {author && (
                    <Tooltip tooltipContent={author.display_name}>
                      <span className="flex-shrink-0">
                        <Avatar src={getFileURL(author.avatar_url)} name={author.display_name} size="sm" />
                      </span>
                    </Tooltip>
                  )}
                  <CustomMenu
                    ellipsis
                    buttonClassName="text-placeholder group-hover:text-secondary"
                    placement="bottom-end"
                    closeOnSelect
                    disabled={!canChange(entry)}
                  >
                    <CustomMenu.MenuItem className="flex items-center gap-2" onClick={() => setModalEntry(entry)}>
                      <EditIcon className="h-3 w-3 stroke-[1.5] text-secondary" />
                      {t("common.actions.edit")}
                    </CustomMenu.MenuItem>
                    <CustomMenu.MenuItem className="flex items-center gap-2" onClick={() => setDeleteEntry(entry)}>
                      <TrashIcon className="h-3 w-3" />
                      {t("common.actions.delete")}
                    </CustomMenu.MenuItem>
                  </CustomMenu>
                </div>
              );
            })
          )}
        </div>
      </Collapsible>
    </div>
  );
});

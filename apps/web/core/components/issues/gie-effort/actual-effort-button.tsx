/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// GIE: charge réalisée en lecture seule = somme des saisies du work item,
// suivie du total avec ses sous-tâches s'il en a, ex. « 2,5 J (total 6 J) ».
// Un clic affiche la liste des saisies : ouverture du panneau latéral depuis une vue,
// ou défilement jusqu'à la section depuis le détail du work item.
import { observer } from "mobx-react";
import { useParams } from "next/navigation";
import { useTranslation } from "@plane/i18n";
import { Tooltip } from "@plane/propel/tooltip";
import type { TIssue } from "@plane/types";
import { cn } from "@plane/utils";
import { EffortIcon, formatEffort, parseEffort } from "@/components/dropdowns/effort";
import { useIssueEffortEntries } from "@/hooks/store/use-issue-effort-entries";
import useIssuePeekOverviewRedirection from "@/hooks/use-issue-peek-overview-redirection";
import { usePlatformOS } from "@/hooks/use-platform-os";

/** Texte affiché, ou null si aucune charge. */
export const useActualEffortLabel = (
  issue: Pick<TIssue, "actual_effort" | "actual_effort_total" | "sub_issues_count">
) => {
  const { t, currentLocale } = useTranslation();
  const unit = t("common.effort_unit");
  const own = parseEffort(issue.actual_effort);
  const total = parseEffort(issue.actual_effort_total);
  const hasSubIssues = (issue.sub_issues_count ?? 0) > 0;
  if (own === null && (!hasSubIssues || total === null)) return null;
  const ownLabel = `${formatEffort(own ?? 0, currentLocale)} ${unit}`;
  if (!hasSubIssues) return ownLabel;
  return `${ownLabel} (${t("gie_effort.total", { value: `${formatEffort(total ?? 0, currentLocale)} ${unit}` })})`;
};

type Props = {
  issue: TIssue;
  /** « view » : liste, kanban, tableur (ouvre le panneau latéral) ; « detail » : panneau du work item */
  context: "view" | "detail";
  className?: string;
  showIcon?: boolean;
  placeholder?: string;
};

export const ActualEffortButton = observer(function ActualEffortButton(props: Props) {
  const { issue, context, className, showIcon = false, placeholder } = props;
  const { workspaceSlug } = useParams();
  const { t } = useTranslation();
  const { isMobile } = usePlatformOS();
  const { setFocusIssueId } = useIssueEffortEntries();
  const { handleRedirection } = useIssuePeekOverviewRedirection();
  const label = useActualEffortLabel(issue);

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setFocusIssueId(issue.id);
    if (context === "view") handleRedirection(workspaceSlug?.toString(), issue, isMobile);
  };

  return (
    <Tooltip
      tooltipHeading={t("common.actual_effort")}
      tooltipContent={t("gie_effort.click_to_view")}
      isMobile={isMobile}
    >
      <button
        type="button"
        onClick={handleClick}
        className={cn("flex max-w-full cursor-pointer items-center gap-1 truncate text-left", className)}
      >
        {showIcon && <EffortIcon field="actual_effort" />}
        {label ? <span className="truncate">{label}</span> : <span className="text-placeholder">{placeholder}</span>}
      </button>
    </Tooltip>
  );
});

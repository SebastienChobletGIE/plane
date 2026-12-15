/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// GIE: avertissement affiché quand l'état du work item est exclu du calcul des totaux de charge réalisée.
import { Info } from "lucide-react";
import { useTranslation } from "@plane/i18n";
import { cn } from "@plane/utils";

export function IssueEffortExcludedNotice({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <div
      className={cn(
        "flex items-start gap-2 rounded-md border border-subtle bg-layer-1 px-3 py-2 text-caption-md-regular text-secondary",
        className
      )}
    >
      <Info className="mt-0.5 size-3.5 flex-shrink-0 text-tertiary" />
      <span>{t("gie_effort.excluded_notice")}</span>
    </div>
  );
}

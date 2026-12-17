/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// GIE: fenêtre d'ajout / de modification d'une saisie de charge réalisée (date, charge en jours, descriptif facultatif).
import { useEffect, useState } from "react";
import { observer } from "mobx-react";
import { useTranslation } from "@plane/i18n";
import { Button } from "@plane/propel/button";
import type { TIssueEffortEntry, TIssueEffortEntryFormData } from "@plane/types";
import { Input, ModalCore, TextArea } from "@plane/ui";
import { renderFormattedPayloadDate } from "@plane/utils";
import { IssueEffortExcludedNotice } from "./excluded-notice";

type Props = {
  isOpen: boolean;
  entry: TIssueEffortEntry | null; // null = nouvelle saisie
  onClose: () => void;
  onSubmit: (data: TIssueEffortEntryFormData) => Promise<void>;
  /** l'état du work item est exclu du calcul des totaux : la saisie reste possible, on prévient */
  isExcluded?: boolean;
};

/** Convertit « 0,25 » ou « 0.25 » en nombre ; null si invalide ou négatif. */
const parseEffortInput = (raw: string): number | null => {
  const value = raw.trim().replace(",", ".");
  if (value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed >= 10000000) return null;
  return Math.round(parsed * 1000) / 1000;
};

export const IssueEffortEntryModal = observer(function IssueEffortEntryModal(props: Props) {
  const { isOpen, entry, onClose, onSubmit, isExcluded = false } = props;
  const { t, currentLocale } = useTranslation();
  const [date, setDate] = useState("");
  const [effort, setEffort] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<{ date?: string; effort?: string; form?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setDate(entry?.date ?? renderFormattedPayloadDate(new Date()) ?? "");
    setEffort(entry ? Number(entry.effort).toLocaleString(currentLocale, { maximumFractionDigits: 3 }) : "");
    setDescription(entry?.description ?? "");
    setErrors({});
  }, [isOpen, entry, currentLocale]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedEffort = parseEffortInput(effort);
    const nextErrors: typeof errors = {};
    if (!date) nextErrors.date = t("gie_effort.errors.date_required");
    if (parsedEffort === null) nextErrors.effort = t("gie_effort.errors.effort_invalid");
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || parsedEffort === null) return;
    setIsSubmitting(true);
    try {
      await onSubmit({ date, effort: parsedEffort, description: description.trim() });
      onClose();
    } catch (error: any) {
      setErrors({ form: error?.error ? t("gie_effort.errors.not_allowed") : t("gie_effort.errors.generic") });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalCore isOpen={isOpen} handleClose={onClose}>
      {/* data-prevent-outside-click : la fenêtre est hors du panneau latéral (portail) ; sans cet attribut,
          le premier clic dans la fenêtre ferme le panneau latéral, et la fenêtre avec lui. */}
      <form onSubmit={handleSubmit} data-prevent-outside-click>
        <div className="space-y-5 p-5">
          <h3 className="text-h4-medium text-secondary">{entry ? t("gie_effort.edit") : t("gie_effort.add")}</h3>
          {isExcluded && <IssueEffortExcludedNotice />}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="gie-effort-date" className="mb-2 block text-secondary">
                {t("gie_effort.date")}
              </label>
              <Input
                id="gie-effort-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                hasError={!!errors.date}
                className="w-full"
              />
              {errors.date && <span className="text-caption-sm-regular text-danger-primary">{errors.date}</span>}
            </div>
            <div>
              <label htmlFor="gie-effort-value" className="mb-2 block text-secondary">
                {t("gie_effort.effort", { unit: t("common.effort_unit") })}
              </label>
              <Input
                id="gie-effort-value"
                type="text"
                inputMode="decimal"
                value={effort}
                onChange={(e) => setEffort(e.target.value)}
                hasError={!!errors.effort}
                placeholder="0,25"
                className="w-full"
              />
              {errors.effort && <span className="text-caption-sm-regular text-danger-primary">{errors.effort}</span>}
            </div>
          </div>
          <div>
            <label htmlFor="gie-effort-description" className="mb-2 block text-secondary">
              {t("gie_effort.description")}
              <span className="block text-caption-xs-regular">{t("common.optional")}</span>
            </label>
            <TextArea
              id="gie-effort-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t("gie_effort.description_placeholder")}
              className="min-h-20 w-full resize-none"
            />
          </div>
          {errors.form && <p className="text-caption-sm-regular text-danger-primary">{errors.form}</p>}
        </div>
        <div className="flex items-center justify-end gap-2 border-t-[0.5px] border-subtle px-5 py-4">
          <Button variant="secondary" size="lg" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant="primary" size="lg" type="submit" loading={isSubmitting}>
            {entry ? t("common.update") : t("common.add")}
          </Button>
        </div>
      </form>
    </ModalCore>
  );
});

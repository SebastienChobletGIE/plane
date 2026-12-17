/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// GIE: confirmation de suppression d'une saisie de charge. Même rendu que AlertModalCore, mais le contenu porte
// data-prevent-outside-click : sinon le clic sur « Supprimer » ferme le panneau latéral avant la suppression.
import { AlertTriangle } from "lucide-react";
import { useTranslation } from "@plane/i18n";
import { Button } from "@plane/propel/button";
import { EModalPosition, EModalWidth, ModalCore } from "@plane/ui";

type Props = {
  isOpen: boolean;
  isSubmitting: boolean;
  title: string;
  content: React.ReactNode;
  onClose: () => void;
  onSubmit: () => void;
};

export function IssueEffortDeleteModal(props: Props) {
  const { isOpen, isSubmitting, title, content, onClose, onSubmit } = props;
  const { t } = useTranslation();

  return (
    <ModalCore isOpen={isOpen} handleClose={onClose} position={EModalPosition.CENTER} width={EModalWidth.XL}>
      <div data-prevent-outside-click>
        <div className="flex flex-col items-center gap-4 p-5 sm:flex-row sm:items-start">
          <span className="grid size-12 flex-shrink-0 place-items-center rounded-full bg-danger-subtle text-danger-primary sm:size-10">
            <AlertTriangle className="size-5" aria-hidden="true" />
          </span>
          <div className="text-center sm:text-left">
            <h3 className="text-16 font-medium">{title}</h3>
            <p className="mt-1 text-13 text-secondary">{content}</p>
          </div>
        </div>
        <div className="flex flex-col-reverse gap-2 border-t-[0.5px] border-subtle px-5 py-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button variant="error-fill" onClick={onSubmit} loading={isSubmitting}>
            {isSubmitting ? t("common.deleting") : t("common.delete")}
          </Button>
        </div>
      </div>
    </ModalCore>
  );
}

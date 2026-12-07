/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

// GIE: accès au store des saisies de charge réalisée (une instance par store racine).
import { useContext } from "react";
import { StoreContext } from "@/lib/store-context";
import type { IIssueEffortEntryStore } from "@/store/issue/gie-effort-entry.store";
import { IssueEffortEntryStore } from "@/store/issue/gie-effort-entry.store";
import type { CoreRootStore } from "@/store/root.store";

const stores = new WeakMap<CoreRootStore, IIssueEffortEntryStore>();

export const useIssueEffortEntries = (): IIssueEffortEntryStore => {
  const context = useContext(StoreContext);
  if (context === undefined) throw new Error("useIssueEffortEntries must be used within StoreProvider");
  let store = stores.get(context);
  if (!store) {
    store = new IssueEffortEntryStore(context);
    stores.set(context, store);
  }
  return store;
};

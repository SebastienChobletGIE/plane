# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

# GIE: recalcul des charges réalisées d'un work item à partir de ses saisies.
#   - Issue.actual_effort       : somme des saisies du work item lui-même
#   - Issue.actual_effort_total : somme des saisies du work item et de toute l'arborescence de ses sous-tâches
# Les work items annulés, archivés ou brouillons sont comptés ; les work items supprimés ne le sont pas.

# Django imports
from django.db import connection

_OWN_SQL = """
UPDATE issues AS t
SET actual_effort = (
    SELECT SUM(e.effort) FROM gie_issue_effort_entries e
    WHERE e.issue_id = t.id AND e.deleted_at IS NULL
)
WHERE t.id = ANY(%s::uuid[])
"""

# work items demandés + tous leurs ancêtres (UNION protège contre une boucle parent/enfant)
_ANCESTORS_SQL = """
WITH RECURSIVE anc(id) AS (
    SELECT id FROM issues WHERE id = ANY(%s::uuid[])
    UNION
    SELECT i.parent_id FROM issues i JOIN anc ON i.id = anc.id WHERE i.parent_id IS NOT NULL
)
SELECT id FROM anc
"""

_TOTAL_SQL = """
UPDATE issues AS t
SET actual_effort_total = (
    WITH RECURSIVE sub(id) AS (
        SELECT t.id
        UNION
        SELECT c.id FROM issues c JOIN sub ON c.parent_id = sub.id WHERE c.deleted_at IS NULL
    )
    SELECT SUM(e.effort) FROM gie_issue_effort_entries e
    JOIN sub ON e.issue_id = sub.id
    WHERE e.deleted_at IS NULL
)
WHERE t.id = ANY(%s::uuid[])
"""


def refresh_issue_efforts(issue_ids):
    """Recalcule la charge réalisée des work items donnés et le total de leurs ancêtres."""
    ids = [str(i) for i in issue_ids if i]
    if not ids:
        return
    with connection.cursor() as cursor:
        cursor.execute(_OWN_SQL, [ids])
        cursor.execute(_ANCESTORS_SQL, [ids])
        all_ids = [str(row[0]) for row in cursor.fetchall()]
        cursor.execute(_TOTAL_SQL, [all_ids])


def refresh_all_issue_efforts():
    """Recalcule tout (filet de sécurité, ex. après une opération en masse)."""
    with connection.cursor() as cursor:
        cursor.execute("SELECT id FROM issues")
        ids = [str(row[0]) for row in cursor.fetchall()]
    if ids:
        with connection.cursor() as cursor:
            cursor.execute(_OWN_SQL, [ids])
            cursor.execute(_TOTAL_SQL, [ids])

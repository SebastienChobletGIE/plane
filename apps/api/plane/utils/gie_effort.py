# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

# GIE: recalcul des charges réalisées d'un work item à partir de ses saisies.
#   - Issue.actual_effort       : somme des saisies du work item lui-même
#   - Issue.actual_effort_total : somme des saisies du work item et de toute l'arborescence de ses sous-tâches
# Les work items archivés ou brouillons sont comptés ; les work items supprimés ne le sont pas.
# Les work items dont l'état figure dans Project.effort_excluded_state_ids ne comptent pas dans les totaux
# (actual_effort_total et total du projet), chacun jugé sur son propre état : un work item exclu n'exclut pas
# ses sous-tâches. Leur charge propre (actual_effort) reste calculée et affichée.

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

# work item compté dans les totaux : son état n'est pas exclu par son projet (état vide = compté)
COUNTED_SQL = "NOT COALESCE(i.state_id = ANY(p.effort_excluded_state_ids), false)"

_TOTAL_SQL = f"""
UPDATE issues AS t
SET actual_effort_total = (
    WITH RECURSIVE sub(id) AS (
        SELECT t.id
        UNION
        SELECT c.id FROM issues c JOIN sub ON c.parent_id = sub.id WHERE c.deleted_at IS NULL
    )
    SELECT SUM(e.effort) FROM gie_issue_effort_entries e
    JOIN sub ON e.issue_id = sub.id
    JOIN issues i ON i.id = sub.id
    JOIN projects p ON p.id = i.project_id
    WHERE e.deleted_at IS NULL AND {COUNTED_SQL}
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


def refresh_issue_effort_totals(issue_ids):
    """Recalcule les totaux des work items donnés et de leurs ancêtres (ex. après un changement d'état)."""
    ids = [str(i) for i in issue_ids if i]
    if not ids:
        return
    with connection.cursor() as cursor:
        cursor.execute(_ANCESTORS_SQL, [ids])
        all_ids = [str(row[0]) for row in cursor.fetchall()]
        cursor.execute(_TOTAL_SQL, [all_ids])


def refresh_project_effort_totals(project_id):
    """Recalcule les totaux de tous les work items d'un projet (ex. après un changement des états exclus)."""
    with connection.cursor() as cursor:
        cursor.execute("SELECT id FROM issues WHERE project_id = %s", [str(project_id)])
        ids = [str(row[0]) for row in cursor.fetchall()]
        if ids:
            cursor.execute(_TOTAL_SQL, [ids])


def refresh_all_issue_efforts():
    """Recalcule tout (filet de sécurité, ex. après une opération en masse)."""
    with connection.cursor() as cursor:
        cursor.execute("SELECT id FROM issues")
        ids = [str(row[0]) for row in cursor.fetchall()]
    if ids:
        with connection.cursor() as cursor:
            cursor.execute(_OWN_SQL, [ids])
            cursor.execute(_TOTAL_SQL, [ids])

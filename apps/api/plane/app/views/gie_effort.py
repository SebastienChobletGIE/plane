# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

# GIE: saisies de charge réalisée d'un work item.
# - consultation : tout membre du projet (invités compris) ;
# - ajout : administrateurs et membres du projet ;
# - modification / suppression : l'auteur de la saisie ou un administrateur du projet ;
# - chaque ajout, modification ou suppression est inscrit dans l'activité du work item ;
# - la saisie n'est possible que si les charges sont activées sur le projet (Project.is_effort_enabled) ;
# - les administrateurs du projet choisissent les états exclus du calcul des totaux
#   (ProjectEffortExcludedStatesEndpoint).

# Python imports
from decimal import Decimal
from uuid import UUID

# Django imports
from django.db import transaction
from django.utils import timezone

# Third party imports
from rest_framework import serializers, status
from rest_framework.response import Response

# Module imports
from plane.app.permissions import ROLE, allow_permission
from plane.app.serializers.base import BaseSerializer
from plane.app.views.base import BaseAPIView
from plane.app.views.gie_project import annotate_project_progress
from plane.db.models import Issue, IssueActivity, IssueEffortEntry, Project, ProjectMember, State
from plane.utils.gie_effort import refresh_issue_efforts, refresh_project_effort_totals

ACTIVITY_FIELD = "actual_effort_entry"


class IssueEffortEntrySerializer(BaseSerializer):
    effort = serializers.DecimalField(max_digits=10, decimal_places=3, min_value=Decimal("0"), coerce_to_string=False)

    class Meta:
        model = IssueEffortEntry
        fields = [
            "id",
            "issue",
            "project",
            "date",
            "effort",
            "description",
            "created_by",
            "created_at",
            "updated_by",
            "updated_at",
        ]
        read_only_fields = ["issue", "project", "created_by", "created_at", "updated_by", "updated_at"]


def _activity_value(entry):
    """Valeur inscrite dans l'activité : « charge|date », ex. « 0.5|2026-12-07 »."""
    effort = format(Decimal(str(entry.effort)).normalize(), "f")
    return f"{effort}|{entry.date.isoformat()}"


def _log_activity(entry, verb, actor, old_value=None, new_value=None):
    IssueActivity.objects.create(
        issue_id=entry.issue_id,
        project_id=entry.project_id,
        workspace_id=entry.workspace_id,
        actor=actor,
        verb=verb,
        field=ACTIVITY_FIELD,
        old_value=old_value,
        new_value=new_value,
        comment=f"{verb} an actual effort entry",
        epoch=int(timezone.now().timestamp()),
    )


def _efforts_payload(issue):
    """Charges du work item et de ses ancêtres après recalcul, pour mettre l'interface à jour sans rechargement."""
    ids, current = [], issue
    seen = set()
    while current is not None and current.id not in seen:
        seen.add(current.id)
        ids.append(current.id)
        if not current.parent_id:
            break
        current = Issue.all_objects.filter(pk=current.parent_id).only("id", "parent_id").first()
    return list(Issue.all_objects.filter(pk__in=ids).values("id", "actual_effort", "actual_effort_total"))


def _get_issue(slug, project_id, issue_id):
    return Issue.objects.filter(workspace__slug=slug, project_id=project_id, pk=issue_id).first()


def _effort_disabled_response():
    return Response({"error": "Effort tracking is disabled for this project"}, status=status.HTTP_400_BAD_REQUEST)


class IssueEffortEntryEndpoint(BaseAPIView):
    @allow_permission([ROLE.ADMIN, ROLE.MEMBER, ROLE.GUEST])
    def get(self, request, slug, project_id, issue_id):
        issue = _get_issue(slug, project_id, issue_id)
        if issue is None:
            return Response({"error": "Work item not found"}, status=status.HTTP_404_NOT_FOUND)
        entries = IssueEffortEntry.objects.filter(issue=issue)
        return Response(IssueEffortEntrySerializer(entries, many=True).data, status=status.HTTP_200_OK)

    @allow_permission([ROLE.ADMIN, ROLE.MEMBER])
    def post(self, request, slug, project_id, issue_id):
        issue = _get_issue(slug, project_id, issue_id)
        if issue is None:
            return Response({"error": "Work item not found"}, status=status.HTTP_404_NOT_FOUND)
        if not Project.objects.filter(pk=project_id, is_effort_enabled=True).exists():
            return _effort_disabled_response()
        serializer = IssueEffortEntrySerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            entry = serializer.save(issue=issue, project_id=project_id)
            _log_activity(entry, "created", request.user, new_value=_activity_value(entry))
            refresh_issue_efforts([issue.id])
        return Response(
            {"entry": IssueEffortEntrySerializer(entry).data, "efforts": _efforts_payload(issue)},
            status=status.HTTP_201_CREATED,
        )


class IssueEffortEntryDetailEndpoint(BaseAPIView):
    def _get_entry_for_write(self, request, slug, project_id, issue_id, pk):
        """Renvoie (saisie, réponse d'erreur)."""
        entry = IssueEffortEntry.objects.filter(
            workspace__slug=slug, project_id=project_id, issue_id=issue_id, pk=pk
        ).first()
        if entry is None:
            return None, Response({"error": "Entry not found"}, status=status.HTTP_404_NOT_FOUND)
        if not Project.objects.filter(pk=project_id, is_effort_enabled=True).exists():
            return None, _effort_disabled_response()
        is_project_admin = ProjectMember.objects.filter(
            project_id=project_id, member=request.user, is_active=True, role=ROLE.ADMIN.value
        ).exists()
        if entry.created_by_id != request.user.id and not is_project_admin:
            return None, Response(
                {"error": "Only the author or a project admin can change this entry"},
                status=status.HTTP_403_FORBIDDEN,
            )
        return entry, None

    @allow_permission([ROLE.ADMIN, ROLE.MEMBER])
    def patch(self, request, slug, project_id, issue_id, pk):
        entry, error = self._get_entry_for_write(request, slug, project_id, issue_id, pk)
        if error:
            return error
        old_value = _activity_value(entry)
        serializer = IssueEffortEntrySerializer(entry, data=request.data, partial=True)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            entry = serializer.save()
            _log_activity(entry, "updated", request.user, old_value=old_value, new_value=_activity_value(entry))
            refresh_issue_efforts([entry.issue_id])
        return Response(
            {"entry": IssueEffortEntrySerializer(entry).data, "efforts": _efforts_payload(entry.issue)},
            status=status.HTTP_200_OK,
        )

    @allow_permission([ROLE.ADMIN, ROLE.MEMBER])
    def delete(self, request, slug, project_id, issue_id, pk):
        entry, error = self._get_entry_for_write(request, slug, project_id, issue_id, pk)
        if error:
            return error
        with transaction.atomic():
            _log_activity(entry, "deleted", request.user, old_value=_activity_value(entry))
            issue = entry.issue
            entry.delete()
            refresh_issue_efforts([issue.id])
        return Response({"efforts": _efforts_payload(issue)}, status=status.HTTP_200_OK)


class ProjectEffortExcludedStatesEndpoint(BaseAPIView):
    """États du projet dont les work items ne comptent pas dans les totaux de charge réalisée."""

    @allow_permission([ROLE.ADMIN])
    def put(self, request, slug, project_id):
        project = Project.objects.filter(workspace__slug=slug, pk=project_id).first()
        if project is None:
            return Response({"error": "Project not found"}, status=status.HTTP_404_NOT_FOUND)
        if not project.is_effort_enabled:
            return _effort_disabled_response()
        requested = request.data.get("effort_excluded_state_ids")
        if not isinstance(requested, list):
            return Response({"error": "effort_excluded_state_ids must be a list"}, status=status.HTTP_400_BAD_REQUEST)
        try:
            requested = list(dict.fromkeys(str(UUID(str(state_id))) for state_id in requested))
        except ValueError:
            return Response({"error": "Invalid state id"}, status=status.HTTP_400_BAD_REQUEST)
        known = {
            str(state_id)
            for state_id in State.objects.filter(project_id=project_id, pk__in=requested).values_list("id", flat=True)
        }
        if len(known) != len(requested):
            return Response({"error": "Unknown state for this project"}, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            project.effort_excluded_state_ids = requested
            project.save(update_fields=["effort_excluded_state_ids", "updated_at"])
            refresh_project_effort_totals(project.id)
        total = annotate_project_progress(Project.objects.filter(pk=project.id)).values_list(
            "actual_effort_total", flat=True
        )[0]
        return Response(
            {"effort_excluded_state_ids": requested, "actual_effort_total": total},
            status=status.HTTP_200_OK,
        )

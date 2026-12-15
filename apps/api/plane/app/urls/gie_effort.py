# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

# GIE: routes des saisies de charge réalisée.
from django.urls import path

from plane.app.views.gie_effort import (
    IssueEffortEntryDetailEndpoint,
    IssueEffortEntryEndpoint,
    ProjectEffortExcludedStatesEndpoint,
)

urlpatterns = [
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/issues/<uuid:issue_id>/effort-entries/",
        IssueEffortEntryEndpoint.as_view(),
        name="gie-issue-effort-entries",
    ),
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/issues/<uuid:issue_id>/effort-entries/<uuid:pk>/",
        IssueEffortEntryDetailEndpoint.as_view(),
        name="gie-issue-effort-entry",
    ),
    path(
        "workspaces/<str:slug>/projects/<uuid:project_id>/effort-excluded-states/",
        ProjectEffortExcludedStatesEndpoint.as_view(),
        name="gie-project-effort-excluded-states",
    ),
]

# Copyright (c) 2023-present Plane Software, Inc. and contributors
# SPDX-License-Identifier: AGPL-3.0-only
# See the LICENSE file for details.

# GIE: saisies de charge réalisée d'un work item (suivi du temps passé, en jours).
# L'auteur d'une saisie est created_by ; la somme est reportée dans Issue.actual_effort / actual_effort_total.

# Django imports
from django.core.validators import MinValueValidator
from django.db import models

# Module imports
from .project import ProjectBaseModel


class IssueEffortEntry(ProjectBaseModel):
    issue = models.ForeignKey("db.Issue", on_delete=models.CASCADE, related_name="gie_effort_entries")
    date = models.DateField()
    effort = models.DecimalField(max_digits=10, decimal_places=3, validators=[MinValueValidator(0)])
    description = models.TextField(blank=True, default="")

    class Meta:
        verbose_name = "Issue Effort Entry"
        verbose_name_plural = "Issue Effort Entries"
        db_table = "gie_issue_effort_entries"
        ordering = ("-date", "-created_at")

    def __str__(self):
        return f"{self.issue_id} {self.date} {self.effort}"

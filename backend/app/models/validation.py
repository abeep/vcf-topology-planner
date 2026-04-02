from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, CreatedAtMixin, UUIDPrimaryKeyMixin


class ValidationRun(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "validation_runs"

    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id", ondelete="CASCADE"), nullable=False)
    site_id: Mapped[str] = mapped_column(ForeignKey("sites.id", ondelete="CASCADE"), nullable=False)
    tenant_id: Mapped[str] = mapped_column(ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    topology_plan_id: Mapped[str] = mapped_column(ForeignKey("topology_plans.id", ondelete="CASCADE"), nullable=False)
    dr_plan_id: Mapped[str | None] = mapped_column(ForeignKey("dr_plans.id", ondelete="CASCADE"))
    upgrade_plan_id: Mapped[str | None] = mapped_column(ForeignKey("upgrade_plans.id", ondelete="CASCADE"))
    validation_scope: Mapped[str] = mapped_column(String, nullable=False)
    status: Mapped[str] = mapped_column(String, nullable=False)
    summary: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    issues = relationship("ValidationIssue", back_populates="validation_run", cascade="all, delete-orphan")


class ValidationIssue(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "validation_issues"

    validation_run_id: Mapped[str] = mapped_column(ForeignKey("validation_runs.id", ondelete="CASCADE"), nullable=False)
    severity: Mapped[str] = mapped_column(String, nullable=False)
    code: Mapped[str] = mapped_column(String, nullable=False)
    node_external_id: Mapped[str | None] = mapped_column(String)
    edge_external_id: Mapped[str | None] = mapped_column(String)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    remediation: Mapped[str | None] = mapped_column(Text)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)

    validation_run = relationship("ValidationRun", back_populates="issues")

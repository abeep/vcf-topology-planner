from __future__ import annotations

from sqlalchemy import ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class DRPlan(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "dr_plans"

    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id", ondelete="CASCADE"), nullable=False)
    site_id: Mapped[str] = mapped_column(ForeignKey("sites.id", ondelete="CASCADE"), nullable=False)
    tenant_id: Mapped[str] = mapped_column(ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    topology_plan_id: Mapped[str] = mapped_column(ForeignKey("topology_plans.id", ondelete="CASCADE"), nullable=False)
    template_definition_id: Mapped[str | None] = mapped_column(ForeignKey("template_definitions.id", ondelete="SET NULL"))
    name: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    status: Mapped[str] = mapped_column(String, nullable=False, default="draft")
    source_site_id: Mapped[str | None] = mapped_column(ForeignKey("sites.id", ondelete="SET NULL"))
    target_site_id: Mapped[str | None] = mapped_column(ForeignKey("sites.id", ondelete="SET NULL"))
    rpo_target_minutes: Mapped[int | None] = mapped_column(Integer)
    rto_target_minutes: Mapped[int | None] = mapped_column(Integer)
    failback_mode: Mapped[str | None] = mapped_column(String)
    notes: Mapped[str | None] = mapped_column(Text)
    tags: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    created_by: Mapped[str | None] = mapped_column(String)

    groups = relationship("DRPlanGroup", back_populates="dr_plan", cascade="all, delete-orphan")
    steps = relationship("DRPlanStep", back_populates="dr_plan", cascade="all, delete-orphan")


class DRPlanGroup(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "dr_plan_groups"
    __table_args__ = (
        UniqueConstraint("dr_plan_id", "external_id", name="uq_dr_plan_groups_external_id"),
        UniqueConstraint("dr_plan_id", "sequence_order", name="uq_dr_plan_groups_sequence"),
    )

    dr_plan_id: Mapped[str] = mapped_column(ForeignKey("dr_plans.id", ondelete="CASCADE"), nullable=False)
    external_id: Mapped[str] = mapped_column(String, nullable=False)
    name: Mapped[str] = mapped_column(String, nullable=False)
    sequence_order: Mapped[int] = mapped_column(Integer, nullable=False)
    group_type: Mapped[str] = mapped_column(String, nullable=False)
    protected_node_ids: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)

    dr_plan = relationship("DRPlan", back_populates="groups")


class DRPlanStep(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "dr_plan_steps"
    __table_args__ = (
        UniqueConstraint("dr_plan_id", "external_id", name="uq_dr_plan_steps_external_id"),
        UniqueConstraint("dr_plan_id", "sequence_order", name="uq_dr_plan_steps_sequence"),
    )

    dr_plan_id: Mapped[str] = mapped_column(ForeignKey("dr_plans.id", ondelete="CASCADE"), nullable=False)
    dr_plan_group_id: Mapped[str | None] = mapped_column(ForeignKey("dr_plan_groups.id", ondelete="SET NULL"))
    external_id: Mapped[str] = mapped_column(String, nullable=False)
    stage_name: Mapped[str] = mapped_column(String, nullable=False)
    sequence_order: Mapped[int] = mapped_column(Integer, nullable=False)
    step_type: Mapped[str] = mapped_column(String, nullable=False)
    action: Mapped[str] = mapped_column(Text, nullable=False)
    target_node_ids: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    manual_approval_required: Mapped[bool] = mapped_column(nullable=False, default=False)
    estimated_duration_minutes: Mapped[int | None] = mapped_column(Integer)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)

    dr_plan = relationship("DRPlan", back_populates="steps")

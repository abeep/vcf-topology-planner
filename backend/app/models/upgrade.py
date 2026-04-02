from __future__ import annotations

from sqlalchemy import ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, CreatedAtMixin, TimestampMixin, UUIDPrimaryKeyMixin


class UpgradePlan(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "upgrade_plans"

    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id", ondelete="CASCADE"), nullable=False)
    site_id: Mapped[str] = mapped_column(ForeignKey("sites.id", ondelete="CASCADE"), nullable=False)
    tenant_id: Mapped[str] = mapped_column(ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    topology_plan_id: Mapped[str] = mapped_column(ForeignKey("topology_plans.id", ondelete="CASCADE"), nullable=False)
    template_definition_id: Mapped[str | None] = mapped_column(ForeignKey("template_definitions.id", ondelete="SET NULL"))
    name: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    status: Mapped[str] = mapped_column(String, nullable=False, default="draft")
    source_vcf_version: Mapped[str] = mapped_column(String, nullable=False)
    target_vcf_version: Mapped[str] = mapped_column(String, nullable=False)
    maintenance_window: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    notes: Mapped[str | None] = mapped_column(Text)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    created_by: Mapped[str | None] = mapped_column(String)

    components = relationship("UpgradePlanComponent", back_populates="upgrade_plan", cascade="all, delete-orphan")
    steps = relationship("UpgradePlanStep", back_populates="upgrade_plan", cascade="all, delete-orphan")


class UpgradePlanComponent(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "upgrade_plan_components"
    __table_args__ = (
        UniqueConstraint("upgrade_plan_id", "sequence_order", "component_name", name="uq_upgrade_component_sequence_name"),
    )

    upgrade_plan_id: Mapped[str] = mapped_column(ForeignKey("upgrade_plans.id", ondelete="CASCADE"), nullable=False)
    topology_node_external_id: Mapped[str | None] = mapped_column(String)
    component_type: Mapped[str] = mapped_column(String, nullable=False)
    component_name: Mapped[str] = mapped_column(String, nullable=False)
    current_version: Mapped[str] = mapped_column(String, nullable=False)
    target_version: Mapped[str] = mapped_column(String, nullable=False)
    upgrade_group: Mapped[str | None] = mapped_column(String)
    sequence_order: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[str] = mapped_column(String, nullable=False, default="planned")
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)

    upgrade_plan = relationship("UpgradePlan", back_populates="components")


class UpgradePlanStep(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "upgrade_plan_steps"
    __table_args__ = (
        UniqueConstraint("upgrade_plan_id", "external_id", name="uq_upgrade_step_external_id"),
        UniqueConstraint("upgrade_plan_id", "sequence_order", name="uq_upgrade_step_sequence"),
    )

    upgrade_plan_id: Mapped[str] = mapped_column(ForeignKey("upgrade_plans.id", ondelete="CASCADE"), nullable=False)
    component_id: Mapped[str | None] = mapped_column(ForeignKey("upgrade_plan_components.id", ondelete="SET NULL"))
    external_id: Mapped[str] = mapped_column(String, nullable=False)
    step_name: Mapped[str] = mapped_column(String, nullable=False)
    step_type: Mapped[str] = mapped_column(String, nullable=False)
    sequence_order: Mapped[int] = mapped_column(Integer, nullable=False)
    instructions: Mapped[str] = mapped_column(Text, nullable=False)
    target_node_ids: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    prerequisite_step_ids: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    manual_approval_required: Mapped[bool] = mapped_column(nullable=False, default=False)
    estimated_duration_minutes: Mapped[int | None] = mapped_column(Integer)
    rollback_instructions: Mapped[str | None] = mapped_column(Text)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)

    upgrade_plan = relationship("UpgradePlan", back_populates="steps")


class UpgradeSimulationScenario(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "upgrade_simulation_scenarios"

    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id", ondelete="CASCADE"), nullable=False)
    site_id: Mapped[str] = mapped_column(ForeignKey("sites.id", ondelete="CASCADE"), nullable=False)
    tenant_id: Mapped[str] = mapped_column(ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    upgrade_plan_id: Mapped[str] = mapped_column(ForeignKey("upgrade_plans.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String, nullable=False)
    scenario_type: Mapped[str] = mapped_column(String, nullable=False)
    rule_categories: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    parameters: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    created_by: Mapped[str | None] = mapped_column(String)

    runs = relationship("UpgradeSimulationRun", back_populates="scenario", cascade="all, delete-orphan")


class UpgradeSimulationRun(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "upgrade_simulation_runs"

    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id", ondelete="CASCADE"), nullable=False)
    site_id: Mapped[str] = mapped_column(ForeignKey("sites.id", ondelete="CASCADE"), nullable=False)
    tenant_id: Mapped[str] = mapped_column(ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    upgrade_plan_id: Mapped[str] = mapped_column(ForeignKey("upgrade_plans.id", ondelete="CASCADE"), nullable=False)
    scenario_id: Mapped[str] = mapped_column(ForeignKey("upgrade_simulation_scenarios.id", ondelete="CASCADE"), nullable=False)
    status: Mapped[str] = mapped_column(String, nullable=False)
    engine_version: Mapped[str] = mapped_column(String, nullable=False, default="mvp-upgrade-sim-v1")
    summary: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    recommended_actions: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)

    scenario = relationship("UpgradeSimulationScenario", back_populates="runs")
    step_results = relationship("UpgradeSimulationStepResult", back_populates="upgrade_simulation_run", cascade="all, delete-orphan")
    blockers = relationship("UpgradeSimulationBlocker", back_populates="upgrade_simulation_run", cascade="all, delete-orphan")
    impacts = relationship("UpgradeSimulationImpact", back_populates="upgrade_simulation_run", cascade="all, delete-orphan")


class UpgradeSimulationStepResult(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "upgrade_simulation_step_results"
    __table_args__ = (
        UniqueConstraint("upgrade_simulation_run_id", "upgrade_plan_step_id", name="uq_upgrade_sim_step_result_step"),
        UniqueConstraint("upgrade_simulation_run_id", "sequence_order", name="uq_upgrade_sim_step_result_sequence"),
    )

    upgrade_simulation_run_id: Mapped[str] = mapped_column(
        ForeignKey("upgrade_simulation_runs.id", ondelete="CASCADE"), nullable=False
    )
    upgrade_plan_step_id: Mapped[str] = mapped_column(ForeignKey("upgrade_plan_steps.id", ondelete="CASCADE"), nullable=False)
    sequence_order: Mapped[int] = mapped_column(Integer, nullable=False)
    predicted_status: Mapped[str] = mapped_column(String, nullable=False)
    precheck_status: Mapped[str | None] = mapped_column(String)
    estimated_duration_minutes: Mapped[int | None] = mapped_column(Integer)
    started_offset_minutes: Mapped[int | None] = mapped_column(Integer)
    ended_offset_minutes: Mapped[int | None] = mapped_column(Integer)
    blocking_reason: Mapped[str | None] = mapped_column(Text)
    rollback_required: Mapped[bool] = mapped_column(nullable=False, default=False)
    recommended_action: Mapped[str | None] = mapped_column(Text)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)

    upgrade_simulation_run = relationship("UpgradeSimulationRun", back_populates="step_results")


class UpgradeSimulationBlocker(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "upgrade_simulation_blockers"

    upgrade_simulation_run_id: Mapped[str] = mapped_column(
        ForeignKey("upgrade_simulation_runs.id", ondelete="CASCADE"), nullable=False
    )
    code: Mapped[str] = mapped_column(String, nullable=False)
    severity: Mapped[str] = mapped_column(String, nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    blocking_node_ids: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    remediation: Mapped[str | None] = mapped_column(Text)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)

    upgrade_simulation_run = relationship("UpgradeSimulationRun", back_populates="blockers")


class UpgradeSimulationImpact(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "upgrade_simulation_impacts"

    upgrade_simulation_run_id: Mapped[str] = mapped_column(
        ForeignKey("upgrade_simulation_runs.id", ondelete="CASCADE"), nullable=False
    )
    upgrade_plan_step_id: Mapped[str | None] = mapped_column(ForeignKey("upgrade_plan_steps.id", ondelete="CASCADE"))
    node_external_id: Mapped[str] = mapped_column(String, nullable=False)
    impact_type: Mapped[str] = mapped_column(String, nullable=False)
    severity: Mapped[str] = mapped_column(String, nullable=False)
    details: Mapped[str | None] = mapped_column(Text)
    estimated_duration_minutes: Mapped[int | None] = mapped_column(Integer)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)

    upgrade_simulation_run = relationship("UpgradeSimulationRun", back_populates="impacts")

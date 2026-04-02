from __future__ import annotations

from sqlalchemy import ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, CreatedAtMixin, UUIDPrimaryKeyMixin


class SimulationScenario(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "simulation_scenarios"

    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id", ondelete="CASCADE"), nullable=False)
    site_id: Mapped[str] = mapped_column(ForeignKey("sites.id", ondelete="CASCADE"), nullable=False)
    tenant_id: Mapped[str] = mapped_column(ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    topology_plan_id: Mapped[str] = mapped_column(ForeignKey("topology_plans.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String, nullable=False)
    scenario_type: Mapped[str] = mapped_column(String, nullable=False)
    target_node_ids: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    rule_categories: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    parameters: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    created_by: Mapped[str | None] = mapped_column(String)

    runs = relationship("SimulationRun", back_populates="scenario", cascade="all, delete-orphan")


class SimulationRun(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "simulation_runs"

    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id", ondelete="CASCADE"), nullable=False)
    site_id: Mapped[str] = mapped_column(ForeignKey("sites.id", ondelete="CASCADE"), nullable=False)
    tenant_id: Mapped[str] = mapped_column(ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    topology_plan_id: Mapped[str] = mapped_column(ForeignKey("topology_plans.id", ondelete="CASCADE"), nullable=False)
    scenario_id: Mapped[str] = mapped_column(ForeignKey("simulation_scenarios.id", ondelete="CASCADE"), nullable=False)
    dr_plan_id: Mapped[str | None] = mapped_column(ForeignKey("dr_plans.id", ondelete="SET NULL"))
    status: Mapped[str] = mapped_column(String, nullable=False)
    engine_version: Mapped[str] = mapped_column(String, nullable=False, default="mvp-rule-engine-v1")
    summary: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    recommended_actions: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)

    scenario = relationship("SimulationScenario", back_populates="runs")
    object_results = relationship("SimulationObjectResult", back_populates="simulation_run", cascade="all, delete-orphan")
    blockers = relationship("SimulationBlocker", back_populates="simulation_run", cascade="all, delete-orphan")
    impacts = relationship("SimulationImpact", back_populates="simulation_run", cascade="all, delete-orphan")
    timeline_steps = relationship("SimulationTimelineStep", back_populates="simulation_run", cascade="all, delete-orphan")


class SimulationObjectResult(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "simulation_object_results"
    __table_args__ = (UniqueConstraint("simulation_run_id", "node_external_id", name="uq_sim_obj_result_node"),)

    simulation_run_id: Mapped[str] = mapped_column(ForeignKey("simulation_runs.id", ondelete="CASCADE"), nullable=False)
    node_external_id: Mapped[str] = mapped_column(String, nullable=False)
    result_state: Mapped[str] = mapped_column(String, nullable=False)
    reason_codes: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    blocker_node_ids: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    estimated_recovery_time_minutes: Mapped[int | None] = mapped_column(Integer)
    estimated_downtime_minutes: Mapped[int | None] = mapped_column(Integer)
    recommended_action: Mapped[str | None] = mapped_column(Text)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)

    simulation_run = relationship("SimulationRun", back_populates="object_results")


class SimulationBlocker(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "simulation_blockers"

    simulation_run_id: Mapped[str] = mapped_column(ForeignKey("simulation_runs.id", ondelete="CASCADE"), nullable=False)
    code: Mapped[str] = mapped_column(String, nullable=False)
    severity: Mapped[str] = mapped_column(String, nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    blocking_node_ids: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    remediation: Mapped[str | None] = mapped_column(Text)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)

    simulation_run = relationship("SimulationRun", back_populates="blockers")


class SimulationImpact(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "simulation_impacts"

    simulation_run_id: Mapped[str] = mapped_column(ForeignKey("simulation_runs.id", ondelete="CASCADE"), nullable=False)
    node_external_id: Mapped[str] = mapped_column(String, nullable=False)
    impact_type: Mapped[str] = mapped_column(String, nullable=False)
    severity: Mapped[str] = mapped_column(String, nullable=False)
    details: Mapped[str] = mapped_column(Text, nullable=False)
    estimated_duration_minutes: Mapped[int | None] = mapped_column(Integer)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)

    simulation_run = relationship("SimulationRun", back_populates="impacts")


class SimulationTimelineStep(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    __tablename__ = "simulation_timeline_steps"
    __table_args__ = (UniqueConstraint("simulation_run_id", "sequence_order", name="uq_sim_timeline_sequence"),)

    simulation_run_id: Mapped[str] = mapped_column(ForeignKey("simulation_runs.id", ondelete="CASCADE"), nullable=False)
    sequence_order: Mapped[int] = mapped_column(Integer, nullable=False)
    stage_name: Mapped[str] = mapped_column(String, nullable=False)
    action: Mapped[str] = mapped_column(Text, nullable=False)
    node_external_ids: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    status: Mapped[str] = mapped_column(String, nullable=False)
    duration_minutes: Mapped[int | None] = mapped_column(Integer)
    rule_categories: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)

    simulation_run = relationship("SimulationRun", back_populates="timeline_steps")

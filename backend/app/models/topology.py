from __future__ import annotations

from sqlalchemy import ForeignKey, Integer, Numeric, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin


class TopologyPlan(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "topology_plans"

    customer_id: Mapped[str] = mapped_column(ForeignKey("customers.id", ondelete="CASCADE"), nullable=False)
    site_id: Mapped[str] = mapped_column(ForeignKey("sites.id", ondelete="CASCADE"), nullable=False)
    tenant_id: Mapped[str] = mapped_column(ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False)
    name: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[str | None] = mapped_column(Text)
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    status: Mapped[str] = mapped_column(String, nullable=False, default="draft")
    source_type: Mapped[str] = mapped_column(String, nullable=False)
    template_definition_id: Mapped[str | None] = mapped_column(ForeignKey("template_definitions.id", ondelete="SET NULL"))
    template_instance_id: Mapped[str | None] = mapped_column(ForeignKey("template_instances.id", ondelete="SET NULL"))
    created_by: Mapped[str | None] = mapped_column(String)
    tags: Mapped[list] = mapped_column(JSONB, nullable=False, default=list)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)

    nodes = relationship("TopologyNode", back_populates="topology_plan", cascade="all, delete-orphan")
    edges = relationship("TopologyEdge", back_populates="topology_plan", cascade="all, delete-orphan")


class TopologyNode(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "topology_nodes"
    __table_args__ = (UniqueConstraint("topology_plan_id", "external_id", name="uq_topology_nodes_plan_external_id"),)

    topology_plan_id: Mapped[str] = mapped_column(ForeignKey("topology_plans.id", ondelete="CASCADE"), nullable=False)
    external_id: Mapped[str] = mapped_column(String, nullable=False)
    type: Mapped[str] = mapped_column(String, nullable=False)
    name: Mapped[str] = mapped_column(String, nullable=False)
    site_ref: Mapped[str | None] = mapped_column(ForeignKey("sites.id", ondelete="SET NULL"))
    tenant_ref: Mapped[str | None] = mapped_column(ForeignKey("tenants.id", ondelete="SET NULL"))
    parent_external_id: Mapped[str | None] = mapped_column(String)
    properties: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)
    position_x: Mapped[float | None] = mapped_column(Numeric(12, 2))
    position_y: Mapped[float | None] = mapped_column(Numeric(12, 2))

    topology_plan = relationship("TopologyPlan", back_populates="nodes")


class TopologyEdge(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "topology_edges"
    __table_args__ = (
        UniqueConstraint("topology_plan_id", "external_id", name="uq_topology_edges_plan_external_id"),
        UniqueConstraint(
            "topology_plan_id",
            "type",
            "source_external_id",
            "target_external_id",
            name="uq_topology_edges_plan_type_source_target",
        ),
    )

    topology_plan_id: Mapped[str] = mapped_column(ForeignKey("topology_plans.id", ondelete="CASCADE"), nullable=False)
    external_id: Mapped[str] = mapped_column(String, nullable=False)
    type: Mapped[str] = mapped_column(String, nullable=False)
    source_external_id: Mapped[str] = mapped_column(String, nullable=False)
    target_external_id: Mapped[str] = mapped_column(String, nullable=False)
    properties: Mapped[dict] = mapped_column(JSONB, nullable=False, default=dict)
    metadata_json: Mapped[dict] = mapped_column("metadata", JSONB, nullable=False, default=dict)

    topology_plan = relationship("TopologyPlan", back_populates="edges")

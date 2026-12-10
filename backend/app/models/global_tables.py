"""Global (non-tenant) tables: written only by collectors, read-only for the app."""

import uuid
from datetime import datetime

from sqlalchemy import Boolean, Date, Float, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base


class Vulnerability(Base):
    __tablename__ = "vulnerabilities"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    cve_id: Mapped[str] = mapped_column(String(20), unique=True, nullable=False, index=True)
    description: Mapped[str | None] = mapped_column(Text)
    cvss_base_score: Mapped[float | None] = mapped_column(Float)
    published_at: Mapped[datetime | None] = mapped_column()
    modified_at: Mapped[datetime | None] = mapped_column()
    source_url: Mapped[str] = mapped_column(Text, nullable=False)
    retrieved_at: Mapped[datetime] = mapped_column(nullable=False)

    kev_entry: Mapped["KevEntry | None"] = relationship(
        back_populates="vulnerability", uselist=False
    )
    epss_score: Mapped["EpssScore | None"] = relationship(
        back_populates="vulnerability", uselist=False
    )


class KevEntry(Base):
    __tablename__ = "kev_entries"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    cve_id: Mapped[str] = mapped_column(
        String(20), ForeignKey("vulnerabilities.cve_id"), unique=True, nullable=False
    )
    date_added: Mapped[datetime | None] = mapped_column(Date)
    vendor_project: Mapped[str | None] = mapped_column(String(255))
    product: Mapped[str | None] = mapped_column(String(255))
    vulnerability_name: Mapped[str | None] = mapped_column(Text)
    known_ransomware_campaign_use: Mapped[str | None] = mapped_column(String(10))
    source_url: Mapped[str] = mapped_column(Text, nullable=False)
    retrieved_at: Mapped[datetime] = mapped_column(nullable=False)

    vulnerability: Mapped["Vulnerability"] = relationship(back_populates="kev_entry")


class EpssScore(Base):
    __tablename__ = "epss_scores"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    cve_id: Mapped[str] = mapped_column(
        String(20), ForeignKey("vulnerabilities.cve_id"), unique=True, nullable=False
    )
    score: Mapped[float | None] = mapped_column(Float)
    percentile: Mapped[float | None] = mapped_column(Float)
    model_version: Mapped[str | None] = mapped_column(String(50))
    retrieved_at: Mapped[datetime] = mapped_column(nullable=False)

    vulnerability: Mapped["Vulnerability"] = relationship(back_populates="epss_score")


class AttackTechnique(Base):
    __tablename__ = "attack_techniques"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    technique_id: Mapped[str] = mapped_column(String(20), unique=True, nullable=False, index=True)
    name: Mapped[str | None] = mapped_column(String(255))
    description: Mapped[str | None] = mapped_column(Text)
    tactics: Mapped[list | None] = mapped_column(JSONB)
    source_url: Mapped[str] = mapped_column(Text, nullable=False)
    retrieved_at: Mapped[datetime] = mapped_column(nullable=False)


class PublicIoc(Base):
    __tablename__ = "public_iocs"
    __table_args__ = (UniqueConstraint("ioc_type", "normalized_value"),)

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    ioc_type: Mapped[str] = mapped_column(String(20), nullable=False)
    normalized_value: Mapped[str] = mapped_column(Text, nullable=False)
    first_seen: Mapped[datetime | None] = mapped_column()
    last_seen: Mapped[datetime | None] = mapped_column()

    sightings: Mapped[list["IocSighting"]] = relationship(back_populates="ioc")


class IocSighting(Base):
    __tablename__ = "ioc_sightings"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    ioc_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("public_iocs.id"), nullable=False
    )
    source: Mapped[str | None] = mapped_column(String(100))
    source_url: Mapped[str] = mapped_column(Text, nullable=False)
    retrieved_at: Mapped[datetime] = mapped_column(nullable=False)
    confidence: Mapped[float | None] = mapped_column(Float)

    ioc: Mapped["PublicIoc"] = relationship(back_populates="sightings")


class PhishingUrl(Base):
    __tablename__ = "phishing_urls"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    url: Mapped[str | None] = mapped_column(Text)
    normalized_url: Mapped[str | None] = mapped_column(Text, index=True)
    source: Mapped[str | None] = mapped_column(String(100))
    source_url: Mapped[str] = mapped_column(Text, nullable=False)
    retrieved_at: Mapped[datetime] = mapped_column(nullable=False)


class RansomwarePost(Base):
    __tablename__ = "ransomware_posts"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    group_name: Mapped[str | None] = mapped_column(String(255))
    victim_name: Mapped[str | None] = mapped_column(String(255))
    victim_sector: Mapped[str | None] = mapped_column(String(255))
    published_at: Mapped[datetime | None] = mapped_column()
    source_url: Mapped[str] = mapped_column(Text, nullable=False)
    retrieved_at: Mapped[datetime] = mapped_column(nullable=False)


class LookalikeDomain(Base):
    __tablename__ = "lookalike_domains"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    original_domain: Mapped[str | None] = mapped_column(String(255))
    lookalike_domain: Mapped[str | None] = mapped_column(String(255))
    permutation_type: Mapped[str | None] = mapped_column(String(50))
    dns_verified: Mapped[bool | None] = mapped_column(Boolean)
    source_url: Mapped[str] = mapped_column(Text, nullable=False)
    retrieved_at: Mapped[datetime] = mapped_column(nullable=False)

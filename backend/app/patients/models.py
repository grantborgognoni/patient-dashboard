import uuid
from datetime import date, datetime
from enum import StrEnum
from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    Computed,
    Date,
    DateTime,
    Index,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base

if TYPE_CHECKING:
    from app.notes.models import Note


class PatientStatus(StrEnum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    CRITICAL = "critical"


class BloodType(StrEnum):
    A_POS = "A+"
    A_NEG = "A-"
    B_POS = "B+"
    B_NEG = "B-"
    AB_POS = "AB+"
    AB_NEG = "AB-"
    O_POS = "O+"
    O_NEG = "O-"


def calculate_age(date_of_birth: date, today: date | None = None) -> int:
    today = today or date.today()
    had_birthday = (today.month, today.day) >= (date_of_birth.month, date_of_birth.day)
    # A birth date can be one day ahead of the server's UTC date. That is age 0, not -1.
    return max(0, today.year - date_of_birth.year - (0 if had_birthday else 1))


def _sql_values(enum: type[StrEnum]) -> str:
    return ", ".join(f"'{member.value}'" for member in enum)


class Patient(Base):
    __tablename__ = "patients"

    # A random UUID, not a serial integer: a patient URL must not reveal how many
    # patients exist or let a caller walk the table by counting.
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    )
    # The medical record number is what staff read aloud and search by. The
    # database assigns it from a sequence, so two concurrent creates can't collide.
    # The migration creates the sequence.
    mrn: Mapped[str] = mapped_column(
        String(16),
        server_default=text("'MRN-' || nextval('patient_mrn_seq')"),
        unique=True,
    )

    first_name: Mapped[str] = mapped_column(String(100))
    last_name: Mapped[str] = mapped_column(String(100))
    date_of_birth: Mapped[date] = mapped_column(Date)

    email: Mapped[str | None] = mapped_column(String(254))
    phone: Mapped[str | None] = mapped_column(String(32))
    address_line1: Mapped[str | None] = mapped_column(String(200))
    address_line2: Mapped[str | None] = mapped_column(String(200))
    city: Mapped[str | None] = mapped_column(String(100))
    state: Mapped[str | None] = mapped_column(String(100))
    postal_code: Mapped[str | None] = mapped_column(String(20))

    # Enumerations are text plus a CHECK constraint, not a native Postgres enum.
    # Adding a value is then an ordinary migration, with no ALTER TYPE.
    blood_type: Mapped[BloodType | None] = mapped_column(String(3))
    status: Mapped[PatientStatus] = mapped_column(
        String(16), server_default=PatientStatus.ACTIVE.value
    )

    allergies: Mapped[list[str]] = mapped_column(ARRAY(Text), server_default=text("'{}'"))
    conditions: Mapped[list[str]] = mapped_column(ARRAY(Text), server_default=text("'{}'"))

    last_visit: Mapped[date | None] = mapped_column(Date)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    # Postgres maintains this column. Search is then one predicate on one
    # trigram-indexed column, in place of an OR across several columns.
    search_text: Mapped[str] = mapped_column(
        Text,
        Computed(
            "lower(first_name || ' ' || last_name || ' ' || mrn || ' ' || coalesce(email, ''))",
            persisted=True,
        ),
    )

    notes: Mapped[list[Note]] = relationship(
        back_populates="patient", cascade="all, delete-orphan", passive_deletes=True
    )

    __table_args__ = (
        CheckConstraint(f"status IN ({_sql_values(PatientStatus)})", name="status_valid"),
        CheckConstraint(
            f"blood_type IS NULL OR blood_type IN ({_sql_values(BloodType)})",
            name="blood_type_valid",
        ),
        CheckConstraint(
            "last_visit IS NULL OR last_visit >= date_of_birth", name="last_visit_after_birth"
        ),
        Index("ix_patients_last_name_first_name", "last_name", "first_name"),
        Index(
            "ix_patients_search_text_trgm",
            "search_text",
            postgresql_using="gin",
            postgresql_ops={"search_text": "gin_trgm_ops"},
        ),
    )

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}"

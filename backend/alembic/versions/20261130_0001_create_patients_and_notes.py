"""Create patients and notes.

Revision ID: 0001
Revises:
Create Date: 2026-11-30
"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

BLOOD_TYPES = "'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'"
STATUSES = "'active', 'inactive', 'critical'"


def upgrade() -> None:
    # Trigram matching lets a substring search ("%smi%") use an index.
    op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")
    op.execute("CREATE SEQUENCE patient_mrn_seq START WITH 100001")

    # Check constraint names below are wrapped in op.f(), which marks a name as
    # final. Without it, the metadata's naming convention adds the prefix twice.
    op.create_table(
        "patients",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column(
            "mrn",
            sa.String(16),
            server_default=sa.text("'MRN-' || nextval('patient_mrn_seq')"),
            nullable=False,
        ),
        sa.Column("first_name", sa.String(100), nullable=False),
        sa.Column("last_name", sa.String(100), nullable=False),
        sa.Column("date_of_birth", sa.Date(), nullable=False),
        sa.Column("email", sa.String(254), nullable=True),
        sa.Column("phone", sa.String(32), nullable=True),
        sa.Column("address_line1", sa.String(200), nullable=True),
        sa.Column("address_line2", sa.String(200), nullable=True),
        sa.Column("city", sa.String(100), nullable=True),
        sa.Column("state", sa.String(100), nullable=True),
        sa.Column("postal_code", sa.String(20), nullable=True),
        sa.Column("blood_type", sa.String(3), nullable=True),
        sa.Column("status", sa.String(16), server_default="active", nullable=False),
        sa.Column(
            "allergies", postgresql.ARRAY(sa.Text()), server_default=sa.text("'{}'"), nullable=False
        ),
        sa.Column(
            "conditions",
            postgresql.ARRAY(sa.Text()),
            server_default=sa.text("'{}'"),
            nullable=False,
        ),
        sa.Column("last_visit", sa.Date(), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "search_text",
            sa.Text(),
            sa.Computed(
                "lower(first_name || ' ' || last_name || ' ' || mrn || ' ' || coalesce(email, ''))",
                persisted=True,
            ),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name="pk_patients"),
        sa.UniqueConstraint("mrn", name="uq_patients_mrn"),
        sa.CheckConstraint(f"status IN ({STATUSES})", name=op.f("ck_patients_status_valid")),
        sa.CheckConstraint(
            f"blood_type IS NULL OR blood_type IN ({BLOOD_TYPES})",
            name=op.f("ck_patients_blood_type_valid"),
        ),
        sa.CheckConstraint(
            "last_visit IS NULL OR last_visit >= date_of_birth",
            name=op.f("ck_patients_last_visit_after_birth"),
        ),
    )
    op.execute("ALTER SEQUENCE patient_mrn_seq OWNED BY patients.mrn")
    op.create_index("ix_patients_last_name_first_name", "patients", ["last_name", "first_name"])
    op.create_index(
        "ix_patients_search_text_trgm",
        "patients",
        ["search_text"],
        postgresql_using="gin",
        postgresql_ops={"search_text": "gin_trgm_ops"},
    )

    op.create_table(
        "notes",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("patient_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("timestamp", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id", name="pk_notes"),
        sa.ForeignKeyConstraint(
            ["patient_id"],
            ["patients.id"],
            name="fk_notes_patient_id_patients",
            ondelete="CASCADE",
        ),
        sa.CheckConstraint("length(btrim(content)) > 0", name=op.f("ck_notes_content_not_blank")),
    )
    op.create_index(
        "ix_notes_patient_id_timestamp", "notes", ["patient_id", sa.text('"timestamp" DESC')]
    )


def downgrade() -> None:
    op.drop_table("notes")
    op.drop_table("patients")
    op.execute("DROP SEQUENCE IF EXISTS patient_mrn_seq")
    # The pg_trgm extension stays: other objects in the database may use it.

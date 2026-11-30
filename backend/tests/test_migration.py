from sqlalchemy import create_engine, text

from tests.conftest import TEST_DATABASE_URL


def test_constraints_have_the_names_the_models_declare() -> None:
    """The migration once created `ck_patients_ck_patients_status_valid`: the
    naming convention prefixed a name that already had its prefix. The models
    and the database must agree, or a later migration can't find the constraint.
    """
    engine = create_engine(TEST_DATABASE_URL)
    with engine.connect() as connection:
        names = set(
            connection.scalars(
                text(
                    "SELECT conname FROM pg_constraint "
                    "WHERE conrelid IN ('patients'::regclass, 'notes'::regclass)"
                )
            )
        )
    engine.dispose()

    assert names == {
        "pk_patients",
        "uq_patients_mrn",
        "ck_patients_status_valid",
        "ck_patients_blood_type_valid",
        "ck_patients_last_visit_after_birth",
        "pk_notes",
        "fk_notes_patient_id_patients",
        "ck_notes_content_not_blank",
    }

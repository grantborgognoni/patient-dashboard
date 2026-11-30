"""Import every model so `Base.metadata` is complete for Alembic and the tests."""

from app.core.db import Base
from app.notes.models import Note
from app.patients.models import Patient

__all__ = ["Base", "Note", "Patient"]

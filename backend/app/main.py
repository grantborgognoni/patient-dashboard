from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI
from fastapi.routing import APIRoute
from pydantic import BaseModel
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.core.config import get_settings
from app.core.db import SessionDep, engine
from app.core.errors import UnavailableError, register_error_handlers
from app.core.logging import configure_logging
from app.core.middleware import RequestLoggingMiddleware
from app.notes.router import router as notes_router
from app.patients.router import router as patients_router
from app.summary.router import router as summary_router


class HealthStatus(BaseModel):
    status: str


health_router = APIRouter(tags=["health"])


@health_router.get("/health")
async def health() -> HealthStatus:
    """Liveness: the process is up. It does not touch the database, so a database
    outage does not make an orchestrator restart a healthy process."""
    return HealthStatus(status="ok")


@health_router.get("/health/ready")
async def ready(session: SessionDep) -> HealthStatus:
    """Readiness: the process can reach the database and can take traffic."""
    try:
        await session.execute(text("SELECT 1"))
    except (SQLAlchemyError, OSError) as exc:
        raise UnavailableError("The database can't be reached.") from exc
    return HealthStatus(status="ok")


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    yield
    await engine.dispose()


def _operation_id(route: APIRoute) -> str:
    # Use the function name ("list_patients") so generated client code reads well.
    return route.name


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging(settings.log_level)

    app = FastAPI(
        title="Patient Dashboard API",
        version="0.1.0",
        lifespan=lifespan,
        generate_unique_id_function=_operation_id,
        # `/patients/` is a 404, not a redirect to `/patients`. A redirect names
        # this server's own host and port, which a proxy in front of it hides.
        redirect_slashes=False,
    )

    app.add_middleware(RequestLoggingMiddleware)

    register_error_handlers(app)

    app.include_router(health_router)
    app.include_router(patients_router)
    app.include_router(notes_router)
    app.include_router(summary_router)
    return app


app = create_app()

from collections.abc import AsyncIterator

from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine

from app.core.db import get_session
from app.main import app


def test_health_returns_ok(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_readiness_checks_the_database(client: TestClient) -> None:
    response = client.get("/health/ready")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_readiness_is_503_when_the_database_is_unreachable(client: TestClient) -> None:
    # Nothing listens on port 1.
    dead = create_async_engine("postgresql+psycopg://postgres:postgres@127.0.0.1:1/none")

    async def dead_session() -> AsyncIterator[AsyncSession]:
        async with AsyncSession(dead) as session:
            yield session

    app.dependency_overrides[get_session] = dead_session

    response = client.get("/health/ready")

    assert response.status_code == 503
    assert response.json()["code"] == "UNAVAILABLE"
    # Liveness does not depend on the database.
    assert client.get("/health").status_code == 200

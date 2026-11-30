#!/bin/sh
# Container entry point: bring the schema up to date, seed an empty database,
# then start the API. Extra arguments go to uvicorn (the dev setup adds --reload).
set -e

alembic upgrade head
python -m app.seed
exec uvicorn app.main:app --host 0.0.0.0 --port 8000 "$@"

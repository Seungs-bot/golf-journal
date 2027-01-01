from logging.config import fileConfig

from sqlalchemy import create_engine, pool

from alembic import context
from golf_journal.models import Base
from golf_journal.settings import Settings

if context.config.config_file_name:
    fileConfig(context.config.config_file_name, disable_existing_loggers=False)

# Tests pass their own database. Otherwise use the one in `.env`.
database_url = context.config.attributes.get("database_url") or Settings().database_url

with create_engine(database_url, poolclass=pool.NullPool).connect() as connection:
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()

import psycopg

from alembic import command
from alembic.config import Config


def test_migrations_match_the_models_and_lock_the_browser_out_of_every_table(
    database_url: str, migrations: Config
) -> None:
    command.check(migrations)

    with psycopg.connect(database_url) as connection:
        # Tables added by later migrations must be locked without anyone remembering to.
        connection.execute("create table added_later (id serial primary key)")
        tables = {
            name
            for (name,) in connection.execute(
                "select tablename from pg_tables where schemaname = 'public'"
            )
        }
        assert {"users", "alembic_version", "added_later"} <= tables

        open_to_browser = connection.execute(
            """
            select role, relname, privilege
            from pg_class
            cross join unnest(array['anon', 'authenticated']) role
            cross join unnest(array['select', 'insert', 'update', 'delete', 'truncate']) privilege
            where relnamespace = 'public'::regnamespace and relkind in ('r', 'p', 'v', 'm')
              and has_table_privilege(role, oid, privilege)
            """
        ).fetchall()
        assert open_to_browser == []
        connection.rollback()

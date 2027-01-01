"""Lock the browser out of every table (ADR 0001)

Supabase gives the two roles its browser API uses, `anon` and `authenticated`, full access
to each new table. This takes that access away, including for tables added later.
"""

from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # The roles exist only on Supabase, so an ordinary Postgres database has nothing to lock.
    op.execute("""
        do $$
        declare browser_role text;
        begin
            for browser_role in
                select rolname from pg_roles where rolname in ('anon', 'authenticated')
            loop
                execute format('revoke all on all tables in schema public from %I', browser_role);
                execute format('revoke all on all sequences in schema public from %I', browser_role);
                execute format('alter default privileges in schema public
                                revoke all on tables from %I', browser_role);
                execute format('alter default privileges in schema public
                                revoke all on sequences from %I', browser_role);
            end loop;
        end $$
    """)


def downgrade() -> None:
    """Deliberately does not reopen the tables."""

# All data goes through FastAPI

Supabase lets the browser read and write Postgres directly, but we use it only for Postgres and Google login. React calls FastAPI for all data, so permissions, handicaps and statistics live in one place. The cost is writing endpoints that Supabase would otherwise provide.

## Consequences

Supabase's direct data access must be switched off or blocked for every table, otherwise the browser could bypass FastAPI's permission checks.

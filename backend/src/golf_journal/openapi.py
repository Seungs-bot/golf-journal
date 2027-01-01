"""Prints the API's schema. The frontend generates its types from this."""

import json

from golf_journal.app import create_app
from golf_journal.settings import Settings

if __name__ == "__main__":
    # The schema does not depend on the settings, so none need to exist.
    app = create_app(
        Settings(
            database_url="postgresql://unused",
            supabase_url="http://unused",
            frontend_origin="http://unused",
        )
    )
    print(json.dumps(app.openapi()))

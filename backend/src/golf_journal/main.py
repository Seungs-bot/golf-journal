"""What the web server runs: the app with its real settings."""

from golf_journal.app import create_app
from golf_journal.settings import Settings

app = create_app(Settings())

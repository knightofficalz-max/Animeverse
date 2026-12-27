"""Vercel Serverless Python entrypoint."""
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

from backend.server import AnimeverseHandler  # noqa: E402


class handler(AnimeverseHandler):
    """Vercel requires a top-level class named `handler`."""
    pass

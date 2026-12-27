"""Zero-dependency .env loader for Animeverse."""
import os
from pathlib import Path


def load_env(env_path: Path | None = None) -> dict[str, str]:
    """Load key=value pairs from .env into os.environ without overriding existing vars."""
    if env_path is None:
        env_path = Path(__file__).resolve().parent.parent / ".env"

    loaded: dict[str, str] = {}
    if not env_path.exists():
        return loaded

    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        loaded[key] = val
        if key not in os.environ or not os.environ[key]:
            os.environ[key] = val
    return loaded

"""Lightweight JSON-backed traffic analytics and Admin AI config store (Vercel /tmp safe)."""
import hashlib
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = Path("/tmp/animeverse_data") if os.environ.get("VERCEL") else (BASE_DIR / "data")
ANALYTICS_PATH = DATA_DIR / "analytics.json"
CONFIG_PATH = DATA_DIR / "admin_config.json"
SUBMISSIONS_PATH = DATA_DIR / "submissions.json"


def save_submission(kind: str, payload: dict[str, Any]) -> None:
    _ensure_dir()
    items: list[dict[str, Any]] = []
    if SUBMISSIONS_PATH.exists():
        try:
            items = json.loads(SUBMISSIONS_PATH.read_text(encoding="utf-8"))
        except Exception:
            items = []
    items.append({
        "kind": kind,
        "created_at": datetime.now(timezone.utc).isoformat(),
        **{k: str(v)[:1000] for k, v in payload.items()},
    })
    SUBMISSIONS_PATH.write_text(json.dumps(items[-200:], ensure_ascii=False, indent=2), encoding="utf-8")


def _ensure_dir() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)


def load_admin_config() -> dict[str, Any]:
    _ensure_dir()
    defaults = {
        "ai_provider": os.environ.get("AI_PROVIDER", "xkiro"),
        "ai_endpoint": os.environ.get("XKIRO_API_URL") or os.environ.get("GITHUB_AI_ENDPOINT", ""),
        "ai_api_key": os.environ.get("XKIRO_API_KEY") or os.environ.get("GITHUB_TOKEN", ""),
        "ai_model": os.environ.get("XKIRO_MODEL") or os.environ.get("GITHUB_AI_MODEL", "gpt-4o-mini"),
        "daily_blog_count": int(os.environ.get("DAILY_BLOG_COUNT", "5")),
        "cpm_usd": float(os.environ.get("DEFAULT_CPM_USD", "2.50")),
        "telegram_bot_token": os.environ.get("TELEGRAM_BOT_TOKEN", ""),
        "telegram_chat_id": os.environ.get("TELEGRAM_CHAT_ID", ""),
    }
    if CONFIG_PATH.exists():
        try:
            saved = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
            defaults.update({k: v for k, v in saved.items() if v not in (None, "")})
        except Exception:
            pass
    return defaults


def save_admin_config(updates: dict[str, Any]) -> dict[str, Any]:
    cfg = load_admin_config()
    for key in ("ai_provider", "ai_endpoint", "ai_model", "telegram_chat_id"):
        if key in updates and isinstance(updates[key], str):
            cfg[key] = updates[key].strip()
    for secret_key in ("ai_api_key", "telegram_bot_token"):
        if secret_key in updates and isinstance(updates[secret_key], str):
            val = updates[secret_key].strip()
            if val and not val.startswith("****"):
                cfg[secret_key] = val
    if "daily_blog_count" in updates:
        cfg["daily_blog_count"] = max(1, min(int(updates["daily_blog_count"]), 20))
    if "cpm_usd" in updates:
        cfg["cpm_usd"] = max(0.0, float(updates["cpm_usd"]))
    _ensure_dir()
    CONFIG_PATH.write_text(json.dumps(cfg, indent=2), encoding="utf-8")
    return cfg


def masked_admin_config() -> dict[str, Any]:
    cfg = load_admin_config()
    key = cfg.get("ai_api_key", "")
    tg = cfg.get("telegram_bot_token", "")
    return {
        **cfg,
        "ai_api_key": f"****{key[-4:]}" if len(key) > 4 else ("****" if key else ""),
        "telegram_bot_token": f"****{tg[-4:]}" if len(tg) > 4 else ("****" if tg else ""),
        "has_api_key": bool(key),
        "has_telegram": bool(tg and cfg.get("telegram_chat_id")),
    }


def _load_analytics() -> dict[str, Any]:
    _ensure_dir()
    if ANALYTICS_PATH.exists():
        try:
            return json.loads(ANALYTICS_PATH.read_text(encoding="utf-8"))
        except Exception:
            pass
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    return {
        "total_views": 1,
        "visitors": [],
        "daily": {today: {"views": 1, "visitors": 1}},
        "pages": {"/": 1},
    }


def record_pageview(path: str, client_ip: str, user_agent: str) -> None:
    data = _load_analytics()
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    visitor_hash = hashlib.sha256(f"{client_ip}:{user_agent}:{today}".encode("utf-8")).hexdigest()[:16]

    data["total_views"] = int(data.get("total_views", 0)) + 1
    visitors = set(data.get("visitors", []))
    is_new_today = visitor_hash not in visitors
    visitors.add(visitor_hash)
    data["visitors"] = list(visitors)[-2000:]

    daily = data.setdefault("daily", {})
    day_entry = daily.setdefault(today, {"views": 0, "visitors": 0})
    day_entry["views"] += 1
    if is_new_today:
        day_entry["visitors"] += 1

    pages = data.setdefault("pages", {})
    clean_path = (path or "/")[:120]
    pages[clean_path] = int(pages.get(clean_path, 0)) + 1

    _ensure_dir()
    ANALYTICS_PATH.write_text(json.dumps(data), encoding="utf-8")


def get_stats_summary(blog_count: int) -> dict[str, Any]:
    data = _load_analytics()
    cfg = load_admin_config()
    total_views = int(data.get("total_views", 0))
    unique_visitors = len(data.get("visitors", []))
    cpm = float(cfg.get("cpm_usd", 2.50))
    est_revenue = round((total_views / 1000.0) * cpm, 4)

    daily_raw = data.get("daily", {})
    daily_series = [
        {"date": d, "views": v.get("views", 0), "visitors": v.get("visitors", 0)}
        for d, v in sorted(daily_raw.items())[-7:]
    ]
    top_pages = [
        {"path": p, "views": c}
        for p, c in sorted(data.get("pages", {}).items(), key=lambda x: x[1], reverse=True)[:8]
    ]
    return {
        "blog_count": blog_count,
        "daily_blog_target": cfg.get("daily_blog_count", 5),
        "total_views": total_views,
        "unique_visitors": unique_visitors,
        "cpm_usd": cpm,
        "estimated_revenue_usd": est_revenue,
        "daily_series": daily_series,
        "top_pages": top_pages,
        "ai_provider": cfg.get("ai_provider", "xkiro"),
        "ai_configured": bool(cfg.get("ai_api_key") and cfg.get("ai_endpoint")),
    }

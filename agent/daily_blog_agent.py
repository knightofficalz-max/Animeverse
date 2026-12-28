"""GitHub AI Agent: generates 5 daily human-like anime news blogs from live AniList/Jikan data."""
import json
import os
import re
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

from backend.env_loader import load_env  # noqa: E402

load_env()

from agent.html_blog_builder import load_blog_index, update_blog_index, write_blog_html  # noqa: E402
from agent.og_generator import generate_og_svg  # noqa: E402
from backend import anime_services  # noqa: E402

HUMANIZER_SYSTEM_PROMPT = """You are an experienced anime journalist writing for Animeverse (animeverse.knightltd.cyou).
Write a natural, engaging, human-sounding news article (350-500 words) about the anime provided.

STRICT STYLE RULES (Humanizer):
- Never use AI clichés: 'In today's fast-paced world', 'serves as a testament', 'delve into', 'tapestry', 'landscape', 'it is worth noting', 'ultimately', 'game-changer'.
- Never use 'it's not X, it's Y' contrasts or forced 3-item lists ('no X, no Y, no Z').
- Avoid excessive em dashes. Use short, direct sentences mixed with natural rhythm.
- Open with the actual news or what makes the show stand out—no throat-clearing.
- Stick strictly to the facts provided (title, studio, episodes, genres, synopsis, release status). Do not invent cast names or fake dates.
- Include 2 short subheadings (## ...).
- Return valid JSON only with keys: "title", "excerpt", "content", "category", "tags" (array of 3-4 short tags)."""


def _slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s[:64] or "anime-news"


def _call_github_model(anime: dict) -> dict | None:
    from backend.analytics import load_admin_config
    cfg = load_admin_config()
    token = (cfg.get("ai_api_key") or os.environ.get("GITHUB_TOKEN", "")).strip()
    endpoint = (cfg.get("ai_endpoint") or os.environ.get("GITHUB_AI_ENDPOINT", "https://models.inference.ai.azure.com/chat/completions")).strip().rstrip("/")
    if endpoint and not endpoint.endswith("/chat/completions"):
        endpoint = f"{endpoint}/chat/completions" if endpoint.endswith("/v1") else f"{endpoint}/v1/chat/completions"
    model = (cfg.get("ai_model") or os.environ.get("GITHUB_AI_MODEL", "gpt-4o-mini")).strip()
    if not token or not endpoint:
        return None

    user_msg = (
        f"Write a fresh anime news & preview post based on this live data:\n"
        f"Title: {anime.get('title')}\n"
        f"Studio: {anime.get('studio', 'TBA')}\n"
        f"Episodes: {anime.get('episodes', 'TBA')}\n"
        f"Score: {anime.get('score', 'TBA')}\n"
        f"Genres: {', '.join(anime.get('genres', []))}\n"
        f"Synopsis: {anime.get('synopsis', '')}\n"
    )
    payload = json.dumps({
        "model": model,
        "messages": [
            {"role": "system", "content": HUMANIZER_SYSTEM_PROMPT},
            {"role": "user", "content": user_msg},
        ],
        "temperature": 0.7,
        "response_format": {"type": "json_object"},
    }).encode("utf-8")

    req = urllib.request.Request(
        endpoint,
        data=payload,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        raw = data["choices"][0]["message"]["content"]
        return json.loads(raw)
    except Exception:
        return None


def _fallback_article(anime: dict) -> dict:
    title_raw = anime.get("title") or "Upcoming Anime Spotlight"
    studio = anime.get("studio") or "the production team"
    genres = ", ".join(anime.get("genres") or ["Anime"])
    synopsis = (anime.get("synopsis") or "Details are still unfolding ahead of broadcast.").strip()
    title = f"{title_raw}: What We Know Ahead of Release"
    excerpt = f"Latest update on {title_raw} from {studio}, covering premise, genres ({genres}), and episode expectations."
    content = (
        f"{title_raw} is drawing steady attention on seasonal watchlists as fans track updates from {studio}. "
        f"Tagged under {genres}, the project stands out for a premise that wastes little time getting started.\n\n"
        f"## Story and premise\n\n"
        f"{synopsis}\n\n"
        f"## What to watch for\n\n"
        f"With {anime.get('episodes') or 'an unconfirmed number of'} episodes listed and a community score of {anime.get('score') or 'TBA'}, "
        f"the early buzz centers on how {studio} handles pacing in the opening episodes. Keep it bookmarked in Animeverse's Seasonal and Schedule tabs for live airing updates."
    )
    return {
        "title": title,
        "excerpt": excerpt[:180],
        "content": content,
        "category": "Upcoming News",
        "tags": (anime.get("genres") or ["Anime", "Upcoming"])[:3] + ["News"],
    }


def run_daily_agent(count: int = 5) -> list[dict]:
    existing = load_blog_index()
    existing_slugs = {b["slug"] for b in existing}
    existing_count = len(existing)
    candidates = anime_services.get_seasonal_upcoming("upcoming", limit=12)
    if len(candidates) < count:
        candidates.extend(anime_services.get_trending_anime(limit=10))

    created = []
    new_entries = []
    date_tag = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    for anime in candidates:
        if len(created) >= count:
            break
        ai_data = _call_github_model(anime) or _fallback_article(anime)
        title = ai_data.get("title") or f"{anime.get('title')} Update"
        slug = f"{date_tag}-{_slugify(title)}"
        if slug in existing_slugs:
            continue
        img_path = generate_og_svg(slug, title, ai_data.get("category", "Upcoming News"), index=existing_count + len(created) + 1)
        blog = {
            "slug": slug,
            "title": title,
            "excerpt": ai_data.get("excerpt", title),
            "content": ai_data.get("content", ""),
            "category": ai_data.get("category", "Upcoming News"),
            "tags": ai_data.get("tags", ["Anime", "News"]),
            "cover_image": img_path,
            "og_image": img_path,
            "author": "Animeverse AI Agent (GitHub)",
            "source_name": anime.get("source", "AniList / Jikan").upper(),
            "source_url": "https://animeverse.knightltd.cyou",
            "read_time": 3,
            "published_at": datetime.now(timezone.utc).isoformat(),
        }
        url = write_blog_html(blog)
        new_entries.append(blog)
        existing_slugs.add(slug)
        created.append({"slug": slug, "url": url, "title": title, "category": blog["category"]})

    if new_entries:
        update_blog_index(new_entries)
        _notify_telegram(created)
    return created


def _notify_telegram(created: list[dict]) -> None:
    """Send new blog URLs to configured Telegram channel/bot."""
    from backend.analytics import load_admin_config
    cfg = load_admin_config()
    bot_token = (cfg.get("telegram_bot_token") or os.environ.get("TELEGRAM_BOT_TOKEN", "")).strip()
    chat_id = (cfg.get("telegram_chat_id") or os.environ.get("TELEGRAM_CHAT_ID", "")).strip()
    if not bot_token or not chat_id or not created:
        return

    app_url = os.environ.get("APP_URL", "https://animeverse.knightltd.cyou").rstrip("/")
    lines = ["📰 *Animeverse — New AI Blogs Published*\n"]
    for item in created:
        full_url = f"{app_url}{item['url']}"
        lines.append(f"• *{item['title']}* ({item['category']})\n{full_url}")

    payload = json.dumps({
        "chat_id": chat_id,
        "text": "\n".join(lines),
        "parse_mode": "Markdown",
        "disable_web_page_preview": False,
    }).encode("utf-8")

    req = urllib.request.Request(
        f"https://api.telegram.org/bot{bot_token}/sendMessage",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        urllib.request.urlopen(req, timeout=10).close()
    except Exception:
        pass


if __name__ == "__main__":
    posts = run_daily_agent(count=5)
    print(f"Daily agent created {len(posts)} posts:")
    for p in posts:
        print(f" - {p['slug']}: {p['title']}")

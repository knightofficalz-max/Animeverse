"""Animeverse full-stack HTTP server (pure Python stdlib, zero external dependencies)."""
import hashlib
import hmac
import html
import json
import mimetypes
import os
import sys
import time
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

from backend.env_loader import load_env  # noqa: E402

load_env()

from backend import anime_services  # noqa: E402
from backend import analytics  # noqa: E402
from backend import wallpaper_search  # noqa: E402
from agent.html_blog_builder import load_blog_index  # noqa: E402

PUBLIC_DIR = BASE_DIR / "public"

mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("font/woff2", ".woff2")


def _q_int(val: str, default: int, min_v: int = 0, max_v: int = 200) -> int:
    try:
        n = int(val)
    except (TypeError, ValueError):
        return default
    return max(min_v, min(n, max_v))


def _admin_secret() -> bytes:
    pw = os.environ.get("ADMIN_PASSWORD", "knight2026")
    salt = os.environ.get("ADMIN_TOKEN_SALT", "animeverse-hmac-v1")
    return hashlib.sha256(f"{pw}:{salt}".encode("utf-8")).digest()


def _make_admin_token() -> str:
    ts = str(int(time.time()))
    sig = hmac.new(_admin_secret(), ts.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{ts}.{sig}"


def _verify_admin_token(token: str) -> bool:
    if not token or "." not in token:
        return False
    ts_s, sig = token.split(".", 1)
    try:
        ts = int(ts_s)
    except ValueError:
        return False
    # Valid for 7 days
    if abs(int(time.time()) - ts) > 7 * 86400:
        return False
    expected = hmac.new(_admin_secret(), ts_s.encode("utf-8"), hashlib.sha256).hexdigest()
    return hmac.compare_digest(sig, expected)


class AnimeverseHandler(BaseHTTPRequestHandler):
    server_version = "Animeverse/2.0"

    def log_message(self, fmt: str, *args) -> None:
        sys.stdout.write(f"[{self.address_string()}] {fmt % args}\n")

    def _is_admin_authed(self) -> bool:
        auth = self.headers.get("Authorization", "")
        if auth.lower().startswith("bearer "):
            if _verify_admin_token(auth[7:].strip()):
                return True
        x_tok = self.headers.get("X-Admin-Token", "").strip()
        if x_tok and _verify_admin_token(x_tok):
            return True
        return False

    def _send_json(self, payload: object, status: int = 200, cache: str = "no-cache") -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", cache)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _send_bytes(self, content: bytes, content_type: str, status: int = 200, cache: str = "public, max-age=3600") -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", cache)
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(content)

    def do_HEAD(self) -> None:
        self.do_GET()

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Admin-Token")
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        def q(key: str, default: str = "") -> str:
            return qs.get(key, [default])[0]

        app_url = os.environ.get("APP_URL", "https://animeverse.knightltd.cyou").rstrip("/")

        if path == "/api/health":
            w_count = len(wallpaper_search.load_wallpapers())
            return self._send_json({
                "status": "ok",
                "app": os.environ.get("APP_NAME", "Animeverse"),
                "url": app_url,
                "blog_storage": "static-html (public/blogs/post/)",
                "blog_count": len(load_blog_index()),
                "wallpaper_count": w_count,
                "ai_agent_configured": bool(os.environ.get("GITHUB_TOKEN", "").strip()),
            })

        if path == "/api/bootstrap":
            data = anime_services.get_bootstrap_data()
            blogs = load_blog_index()[:60]
            data["blogs"] = blogs
            data["wallpapers_preview"] = wallpaper_search.search_wallpapers(limit=12)["items"]
            data["wallpaper_count"] = len(wallpaper_search.load_wallpapers())
            return self._send_json(data, cache="public, s-maxage=300, stale-while-revalidate=600")

        if path == "/api/wallpapers":
            return self._send_json(
                wallpaper_search.search_wallpapers(
                    q=q("q", ""),
                    category=q("category", "all"),
                    aspect=q("aspect", "all"),
                    res=q("res", "all"),
                    sort=q("sort", "relevance"),
                    limit=_q_int(q("limit", "36"), 36, 1, 120),
                    offset=_q_int(q("offset", "0"), 0, 0, 5000),
                ),
                cache="public, s-maxage=300, stale-while-revalidate=600",
            )

        if path == "/api/wallpapers/facets":
            return self._send_json(wallpaper_search.get_facets(), cache="public, s-maxage=600, stale-while-revalidate=1200")

        if path == "/api/wallpapers/detail":
            detail = wallpaper_search.get_wallpaper_detail(q("slug", "").strip())
            if not detail:
                return self._send_json({"error": "Wallpaper not found"}, 404)
            return self._send_json(detail, cache="public, s-maxage=600")

        if path == "/api/anime/detail":
            return self._send_json(
                anime_services.get_anime_detail(q("id", ""), q("source", "anilist")),
                cache="public, s-maxage=600, stale-while-revalidate=1200",
            )

        if path == "/api/watch":
            return self._send_json({"items": anime_services.get_watch_hub()}, cache="public, s-maxage=300, stale-while-revalidate=600")

        if path == "/api/anime/random":
            return self._send_json(anime_services.get_random_anime())

        if path == "/api/manga/chapters":
            return self._send_json({"items": anime_services.get_manga_chapters(q("id", ""))}, cache="public, s-maxage=600")

        if path == "/api/manga/pages":
            return self._send_json({"pages": anime_services.get_manga_pages(q("chapter_id", ""))}, cache="public, s-maxage=300")

        if path == "/api/anime/trending":
            return self._send_json({"items": anime_services.get_trending_anime(_q_int(q("limit", "12"), 12, 1, 50))}, cache="public, s-maxage=300, stale-while-revalidate=600")

        if path == "/api/anime/seasonal":
            return self._send_json({"items": anime_services.get_seasonal_upcoming(q("mode", "upcoming"), _q_int(q("limit", "12"), 12, 1, 50))}, cache="public, s-maxage=300, stale-while-revalidate=600")

        if path == "/api/anime/schedule":
            return self._send_json({"day": q("day", "monday"), "items": anime_services.get_schedule(q("day", "monday"))}, cache="public, s-maxage=300, stale-while-revalidate=600")

        if path == "/api/anime/search":
            query_str = q("q", "").strip()
            kind = q("kind", "anime").strip().lower()
            if not query_str:
                return self._send_json({"query": "", "items": [], "wallpapers": []})
            wall_hits = wallpaper_search.search_wallpapers(q=query_str, limit=12)["items"]
            if kind == "wallpaper":
                return self._send_json({"query": query_str, "kind": "wallpaper", "items": wall_hits, "wallpapers": wall_hits}, cache="public, s-maxage=180")
            res = anime_services.search_all(query_str, kind)
            res["wallpapers"] = wall_hits[:8]
            return self._send_json(res, cache="public, s-maxage=180, stale-while-revalidate=300")

        if path == "/api/ghibli":
            return self._send_json({"items": anime_services.get_ghibli_films()}, cache="public, s-maxage=1800, stale-while-revalidate=3600")

        if path == "/api/quote":
            return self._send_json(anime_services.get_quote())

        if path == "/api/gallery":
            return self._send_json({"items": anime_services.get_gallery(q("source", "all"), q("tag", "anime"))}, cache="public, s-maxage=180, stale-while-revalidate=300")

        if path == "/api/music":
            return self._send_json({"items": anime_services.get_anime_themes(q("q", ""))}, cache="public, s-maxage=300, stale-while-revalidate=600")

        if path == "/api/admin/stats":
            if not self._is_admin_authed():
                return self._send_json({"error": "Unauthorized"}, 401)
            return self._send_json(analytics.get_stats_summary(len(load_blog_index())))

        if path == "/api/admin/config":
            if not self._is_admin_authed():
                return self._send_json({"error": "Unauthorized"}, 401)
            return self._send_json(analytics.masked_admin_config())

        if path == "/api/blogs":
            limit = _q_int(q("limit", "60"), 60, 1, 200)
            offset = _q_int(q("offset", "0"), 0, 0, 5000)
            cat = q("category", "").strip().lower()
            search_q = q("q", "").strip().lower()
            all_blogs = load_blog_index()
            if cat and cat != "all":
                all_blogs = [b for b in all_blogs if b.get("category", "").lower() == cat]
            if search_q:
                all_blogs = [
                    b for b in all_blogs
                    if search_q in b.get("title", "").lower()
                    or search_q in b.get("excerpt", "").lower()
                    or any(search_q in str(t).lower() for t in b.get("tags", []))
                ]
            return self._send_json({"total": len(all_blogs), "items": all_blogs[offset:offset + limit]})

        if path == "/robots.txt":
            txt = (
                "User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/admin/\n\n"
                "User-agent: OAI-SearchBot\nAllow: /\n"
                "User-agent: PerplexityBot\nAllow: /\n"
                "User-agent: Claude-SearchBot\nAllow: /\n\n"
                f"Sitemap: {app_url}/sitemap.xml\n"
                f"# LLMs: {app_url}/llms.txt\n"
            )
            return self._send_bytes(txt.encode("utf-8"), "text/plain; charset=utf-8")

        if path == "/llms.txt":
            blogs = load_blog_index()
            facets = wallpaper_search.get_facets()
            lines = [
                "# Animeverse",
                "",
                f"> Animeverse ({app_url}) is an all-in-one anime wallpaper vault ({facets['total']}+ searchable 4K & HD wallpapers), seasonal anime tracker, manga reader, soundtrack hub, scene AI search, and anime editorial platform by Knight LTD (https://knightltd.cyou/).",
                "",
                "## Core Sections",
                f"- [Discover & Trending]({app_url}/): Trending anime, top airing, upcoming releases, anime movies, and Studio Ghibli archive.",
                f"- [HD & 4K Anime Wallpapers ({facets['total']}+)]({app_url}/wallpapers): Searchable character & series wallpaper vault — Tanjiro, Demon Slayer, Totoro, Studio Ghibli, Evangelion, Bocchi the Rock, Spy x Family, One Piece, Rimuru, Megumin, Komi, Kanna, Pokemon, Christmas Anime, Sakura, Cyberpunk, Linux & Minimal.",
                f"- [Live Wallpaper API Gallery]({app_url}/gallery): Extra SFW wallpapers from Wallhaven, Konachan, Danbooru, Zerochan, Nekos.best, and Waifu.im.",
                f"- [Watch Official Anime]({app_url}/watch): Official streaming episodes, YouTube PVs, Crunchyroll, Netflix, and Muse Asia links.",
                f"- [Weekly Airing Schedule]({app_url}/schedule): Daily simulcast airing timetable.",
                f"- [Multi-API Search]({app_url}/search): Search local HD wallpapers, anime, manga (with MangaDex chapter reader), and characters.",
                f"- [AnimeThemes Music]({app_url}/music): Anime opening and ending themes and PVs.",
                f"- [Scene AI Search]({app_url}/scene-search): Identify anime episodes and timestamps from screenshots via trace.moe.",
                f"- [Anime News & Editorial]({app_url}/blogs): Wallpaper guides, editorial reviews, and daily AI-curated anime news.",
                "",
                "## Popular Wallpaper Collections",
            ]
            for c in facets["categories"]:
                if c["id"] != "all":
                    lines.append(f"- [{c['label']} ({c['count']} wallpapers)]({app_url}/wallpapers/{c['id']}): {c['desc']}")
            lines += ["", "## Latest Anime News & Guides"]
            for b in blogs[:60]:
                lines.append(f"- [{b['title']}]({app_url}/blogs/post/{b['slug']}.html): {b['excerpt']}")
            lines += [
                "",
                "## Support, Legal & Sitemaps",
                f"- [XML Sitemap]({app_url}/sitemap.xml)",
                f"- [HTML Sitemap]({app_url}/sitemap)",
                f"- [Privacy Policy]({app_url}/privacy-policy)",
                f"- [Terms & Conditions]({app_url}/terms)",
                f"- [Feedback]({app_url}/feedback)",
                f"- [Contact Us]({app_url}/contact)",
                "- [Telegram](https://t.me/knight_ltd)",
                "- [YouTube](https://youtube.com/@kinghtltd?si=y_uxbTuy21KtHN3O)",
                "",
                "## Knight LTD Ecosystem",
                "- [Knight LTD](https://knightltd.cyou/): Free PDF, image, audio & developer tools (314+ everyday tools, 143+ devtools).",
                "- [Animeverse Guide on Knight LTD](https://knightltd.cyou/blog/posts/animeverse-seasonal-anime-discovery-guide.html): How to discover seasonal anime without spoilers.",
                "- [KairoHub](https://kairohub.knightltd.cyou/): Curated shopping finds and buying guides in India.",
                "- [KairoSEO](https://kairoseo.knightltd.cyou/): Live URL & source SEO + AI/GEO auditor.",
                "- [PromptEdge](https://promptedge.knightltd.cyou/): AI Prompt Studio and curated prompt library.",
                "- [TempMail](https://tempmail.knightltd.cyou/): Disposable @kairohex.cv inbox & API.",
                "- [KairoTyper](https://kairotyper.knightltd.cyou/): Classic book typing practice.",
                "- [KairoPlay](https://kairoplay.knightltd.cyou/): Browser games with friends.",
                "- [KairoVaani](https://kairovaani.knightltd.cyou/): Text-to-speech tools.",
                "",
            ]
            return self._send_bytes("\n".join(lines).encode("utf-8"), "text/plain; charset=utf-8", cache="public, max-age=3600")

        if path == "/sitemap.xml":
            blogs = load_blog_index()
            wallpapers = wallpaper_search.load_wallpapers()
            facets = wallpaper_search.get_facets()
            static_routes = [
                ("/", "daily", "1.0"),
                ("/wallpapers", "daily", "0.95"),
                ("/gallery", "daily", "0.85"),
                ("/watch", "daily", "0.85"),
                ("/schedule", "daily", "0.8"),
                ("/search", "weekly", "0.75"),
                ("/music", "weekly", "0.75"),
                ("/scene-search", "weekly", "0.75"),
                ("/blogs", "daily", "0.9"),
                ("/sitemap", "weekly", "0.5"),
                ("/privacy-policy", "monthly", "0.3"),
                ("/terms", "monthly", "0.3"),
                ("/feedback", "monthly", "0.3"),
                ("/contact", "monthly", "0.3"),
            ]
            urls = []
            for r_path, freq, prio in static_routes:
                urls.append(f"<url><loc>{app_url}{r_path}</loc><changefreq>{freq}</changefreq><priority>{prio}</priority></url>")
            # Category landing pages
            for c in facets["categories"]:
                if c["id"] != "all":
                    urls.append(f"<url><loc>{app_url}/wallpapers/{html.escape(c['id'])}</loc><changefreq>weekly</changefreq><priority>0.85</priority></url>")
            # Character keyword landing pages
            for kw in ("tanjiro", "demon-slayer", "totoro", "evangelion", "bocchi", "spy-x-family", "one-piece", "rimuru", "megumin", "komi", "kanna", "pokemon", "christmas", "sakura", "cyberpunk", "monochrome", "linux"):
                urls.append(f"<url><loc>{app_url}/wallpapers/{kw}</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>")
            # Blog posts
            for b in blogs:
                loc = html.escape(f"{app_url}/blogs/post/{b['slug']}.html")
                lastmod = html.escape((b.get("published_at") or "")[:10])
                lastmod_tag = f"<lastmod>{lastmod}</lastmod>" if lastmod else ""
                urls.append(f"<url><loc>{loc}</loc>{lastmod_tag}<changefreq>weekly</changefreq><priority>0.8</priority></url>")
            # All wallpaper pages with Google Image Sitemap extension (SEO filenames ending in -knightltd.webp)
            for w in wallpapers:
                loc = html.escape(f"{app_url}/wallpapers?w={w['slug']}")
                raw_img = w.get("url", "")
                img_loc = html.escape(raw_img if raw_img.startswith("http") else f"{app_url}{raw_img}")
                img_title = html.escape(w.get("title", "Anime Wallpaper"))
                img_cap = html.escape(w.get("alt") or f"{w.get('title', 'Anime Wallpaper')} — Animeverse by KnightLTD")
                urls.append(
                    f"<url><loc>{loc}</loc><changefreq>monthly</changefreq><priority>0.65</priority>"
                    f"<image:image><image:loc>{img_loc}</image:loc><image:title>{img_title}</image:title><image:caption>{img_cap}</image:caption></image:image></url>"
                )
            xml = (
                '<?xml version="1.0" encoding="UTF-8"?>\n'
                '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
                'xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'
                + "\n".join(urls)
                + "\n</urlset>"
            )
            return self._send_bytes(xml.encode("utf-8"), "application/xml; charset=utf-8")

        # Static file serving (with path traversal protection)
        rel = path.lstrip("/") or "index.html"
        target = (PUBLIC_DIR / rel).resolve()
        if str(target).startswith(str(PUBLIC_DIR.resolve())) and target.is_file():
            ctype, _ = mimetypes.guess_type(str(target))
            return self._send_bytes(target.read_bytes(), ctype or "application/octet-stream")

        # SPA fallback with route-specific SEO injection
        return self._serve_spa_with_seo(path)

    def do_POST(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        raw = self.rfile.read(min(length, 1024 * 1024)) if length > 0 else b"{}"
        try:
            body = json.loads(raw.decode("utf-8"))
            if not isinstance(body, dict):
                body = {}
        except Exception:
            body = {}

        if parsed.path == "/api/track":
            ip = self.headers.get("X-Forwarded-For", self.client_address[0]).split(",")[0].strip()
            ua = self.headers.get("User-Agent", "")
            analytics.record_pageview(str(body.get("path", "/")), ip, ua)
            return self._send_json({"ok": True})

        if parsed.path == "/api/admin/login":
            expected = os.environ.get("ADMIN_PASSWORD", "knight2026")
            if hmac.compare_digest(str(body.get("password", "")), expected):
                return self._send_json({"ok": True, "token": _make_admin_token()})
            return self._send_json({"ok": False, "error": "Invalid password"}, 401)

        if parsed.path == "/api/admin/config":
            if not self._is_admin_authed():
                return self._send_json({"error": "Unauthorized"}, 401)
            analytics.save_admin_config(body)
            return self._send_json({"ok": True, "config": analytics.masked_admin_config()})

        if parsed.path == "/api/feedback":
            if not (body.get("message") or "").strip():
                return self._send_json({"error": "Feedback message is required"}, 400)
            analytics.save_submission("feedback", {
                "rating": body.get("rating", "5"),
                "category": body.get("category", "General"),
                "message": body.get("message", ""),
            })
            return self._send_json({"ok": True, "message": "Thank you for your feedback!"})

        if parsed.path == "/api/contact":
            if not (body.get("email") or "").strip() or not (body.get("message") or "").strip():
                return self._send_json({"error": "Email and message are required"}, 400)
            analytics.save_submission("contact", {
                "name": body.get("name", "Visitor"),
                "email": body.get("email", ""),
                "subject": body.get("subject", "Inquiry"),
                "message": body.get("message", ""),
            })
            return self._send_json({"ok": True, "message": "Message received! We will reply soon."})

        if parsed.path == "/api/scene-search":
            image_url = (body.get("image_url") or "").strip()
            if not image_url:
                return self._send_json({"error": "Please provide an image_url"}, 400)
            return self._send_json(anime_services.trace_scene(image_url))

        if parsed.path == "/api/agent/run":
            if not self._is_admin_authed():
                return self._send_json({"error": "Unauthorized"}, 401)
            try:
                from agent.daily_blog_agent import run_daily_agent
                count = _q_int(str(body.get("count", 5)), 5, 1, 5)
                created = run_daily_agent(count=count)
                return self._send_json({"status": "completed", "created_count": len(created), "created": created})
            except OSError as exc:
                return self._send_json({"error": f"Filesystem is read-only on this deployment ({exc}). Run the GitHub Actions workflow to publish static HTML blogs."}, 500)

        return self._send_json({"error": "Not found"}, 404)

    def _serve_spa_with_seo(self, route_path: str) -> None:
        index_path = PUBLIC_DIR / "index.html"
        if not index_path.exists():
            return self._send_bytes(b"<h1>Animeverse</h1>", "text/html; charset=utf-8", 200)
        page = index_path.read_text(encoding="utf-8")
        app_url = os.environ.get("APP_URL", "https://animeverse.knightltd.cyou").rstrip("/")
        clean = route_path.rstrip("/") or "/"
        w_count = len(wallpaper_search.load_wallpapers()) or 600

        seo_map = {
            "/wallpapers": (
                f"{w_count}+ HD & 4K Anime Wallpapers — Search by Character | Animeverse",
                f"Browse and download {w_count}+ free HD & 4K anime wallpapers. Search Tanjiro, Demon Slayer, Totoro, Evangelion, Bocchi, One Piece, Spy x Family, Christmas anime, Sakura & Linux setups.",
            ),
            "/watch": (
                "Watch Official Anime & Episodes — Animeverse",
                "Stream official anime episodes, YouTube releases, and trailers from Crunchyroll, Netflix, and Muse Asia on Animeverse.",
            ),
            "/schedule": (
                "Weekly Anime Airing Schedule — Animeverse",
                "Track daily simulcast airing times and episodes across the week.",
            ),
            "/search": (
                "Search Anime, Wallpapers, Manga & Characters — Animeverse",
                "Instant multi-API search across 600+ HD anime wallpapers, AniList, Jikan, MangaDex, Kitsu, and Shikimori.",
            ),
            "/gallery": (
                "Anime Wallpaper Gallery & Live Art APIs — Animeverse",
                "Browse our 600+ local HD anime wallpaper vault plus live SFW anime art from Wallhaven, Konachan, Danbooru, Zerochan & more.",
            ),
            "/music": (
                "AnimeThemes Openings & Endings — Animeverse",
                "Watch and discover anime opening and ending theme videos and PVs.",
            ),
            "/scene-search": (
                "Scene AI Search (trace.moe) — Animeverse",
                "Find the exact anime, episode, and timestamp from any screenshot URL.",
            ),
            "/blogs": (
                "Anime News, Wallpaper Guides & Reviews — Animeverse",
                "Read 60+ anime wallpaper guides, studio spotlights, reviews, and daily AI-curated upcoming anime news.",
            ),
            "/privacy-policy": ("Privacy Policy — Animeverse", "Privacy policy for Animeverse by Knight LTD."),
            "/terms": ("Terms & Conditions — Animeverse", "Terms of use and content attribution for Animeverse."),
            "/sitemap": ("Sitemap — Animeverse", "Browse all sections, wallpaper collections, tools, and static SEO blog articles on Animeverse."),
            "/feedback": ("Share Feedback — Animeverse", "Send feedback and feature requests to Animeverse."),
            "/contact": ("Contact Us — Animeverse", "Contact Animeverse and Knight LTD support."),
        }

        title, desc = "", ""
        canonical = f"{app_url}{clean}"
        og_img = f"{app_url}/assets/og-cover.jpg"

        if clean in seo_map:
            title, desc = seo_map[clean]
        elif clean.startswith("/wallpapers/"):
            slug = clean[len("/wallpapers/"):].strip("/")
            pretty = slug.replace("-", " ").title()
            cat_meta = wallpaper_search.CATEGORY_META.get(slug)
            if cat_meta:
                title = f"{cat_meta['label']} Wallpapers (HD & 4K) — Animeverse"
                desc = f"{cat_meta['desc']} Download free desktop and mobile wallpapers on Animeverse by Knight LTD."
            else:
                hits = wallpaper_search.search_wallpapers(q=slug.replace("-", " "), limit=1)
                if hits["items"] and hits["items"][0].get("url"):
                    u = hits["items"][0]["url"]
                    og_img = u if u.startswith("http") else f"{app_url}{u}"
                title = f"{pretty} Wallpapers (HD & 4K) — Free Download | Animeverse"
                desc = f"Search and download {hits['total']} free {pretty} HD & 4K anime wallpapers for desktop and mobile on Animeverse by Knight LTD."

        if title:
            import re
            t_esc = html.escape(title)
            d_esc = html.escape(desc)
            c_esc = html.escape(canonical)
            i_esc = html.escape(og_img)
            page = re.sub(r"<title>.*?</title>", f"<title>{t_esc}</title>", page, count=1, flags=re.S)
            page = re.sub(r'<meta name="description" content="[^"]*"\s*/>', f'<meta name="description" content="{d_esc}" />', page, count=1)
            page = re.sub(r'<link rel="canonical" href="[^"]*"\s*/>', f'<link rel="canonical" href="{c_esc}" />', page, count=1)
            page = re.sub(r'<meta property="og:url" content="[^"]*"\s*/>', f'<meta property="og:url" content="{c_esc}" />', page, count=1)
            page = re.sub(r'<meta property="og:title" content="[^"]*"\s*/>', f'<meta property="og:title" content="{t_esc}" />', page, count=1)
            page = re.sub(r'<meta property="og:description" content="[^"]*"\s*/>', f'<meta property="og:description" content="{d_esc}" />', page, count=1)
            page = re.sub(r'<meta property="og:image" content="[^"]*"\s*/>', f'<meta property="og:image" content="{i_esc}" />', page, count=1)
            page = re.sub(r'<meta name="twitter:title" content="[^"]*"\s*/>', f'<meta name="twitter:title" content="{t_esc}" />', page, count=1)
            page = re.sub(r'<meta name="twitter:description" content="[^"]*"\s*/>', f'<meta name="twitter:description" content="{d_esc}" />', page, count=1)
            page = re.sub(r'<meta name="twitter:image" content="[^"]*"\s*/>', f'<meta name="twitter:image" content="{i_esc}" />', page, count=1)

        return self._send_bytes(page.encode("utf-8"), "text/html; charset=utf-8", 200, cache="public, max-age=60, stale-while-revalidate=300")


def main() -> None:
    port = int(os.environ.get("PORT", "8080"))
    server = ThreadingHTTPServer(("0.0.0.0", port), AnimeverseHandler)
    print(
        f"Animeverse server running on http://0.0.0.0:{port} "
        f"(blogs: {len(load_blog_index())}, wallpapers: {len(wallpaper_search.load_wallpapers())})"
    )
    server.serve_forever()


if __name__ == "__main__":
    main()

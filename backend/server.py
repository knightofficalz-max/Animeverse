"""Animeverse full-stack HTTP server (pure Python stdlib, zero external dependencies)."""
import html
import json
import mimetypes
import os
import sys
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR))

from backend.env_loader import load_env  # noqa: E402

load_env()

from backend import anime_services  # noqa: E402
from backend import analytics  # noqa: E402
from agent.html_blog_builder import load_blog_index  # noqa: E402

PUBLIC_DIR = BASE_DIR / "public"

mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("font/woff2", ".woff2")


class AnimeverseHandler(BaseHTTPRequestHandler):
    server_version = "Animeverse/1.0"

    def log_message(self, fmt: str, *args) -> None:
        # Concise request logging
        sys.stdout.write(f"[{self.address_string()}] {fmt % args}\n")

    def _send_json(self, payload: object, status: int = 200, cache: str = "no-cache") -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", cache)
        self.end_headers()
        self.wfile.write(body)

    def _send_bytes(self, content: bytes, content_type: str, status: int = 200, cache: str = "public, max-age=3600") -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", cache)
        self.end_headers()
        self.wfile.write(content)

    def do_HEAD(self) -> None:
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.end_headers()

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        def q(key: str, default: str = "") -> str:
            return qs.get(key, [default])[0]

        if path == "/api/health":
            return self._send_json({
                "status": "ok",
                "app": os.environ.get("APP_NAME", "Animeverse"),
                "url": os.environ.get("APP_URL", "https://animeverse.knightltd.cyou"),
                "blog_storage": "static-html (public/blogs/post/)",
                "blog_count": len(load_blog_index()),
                "ai_agent_configured": bool(os.environ.get("GITHUB_TOKEN", "").strip()),
            })

        if path == "/api/bootstrap":
            data = anime_services.get_bootstrap_data()
            data["blogs"] = load_blog_index()[:60]
            return self._send_json(data, cache="public, s-maxage=300, stale-while-revalidate=600")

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
            return self._send_json({"items": anime_services.get_trending_anime(int(q("limit", "12")))}, cache="public, s-maxage=300, stale-while-revalidate=600")

        if path == "/api/anime/seasonal":
            return self._send_json({"items": anime_services.get_seasonal_upcoming(q("mode", "upcoming"), int(q("limit", "12")))}, cache="public, s-maxage=300, stale-while-revalidate=600")

        if path == "/api/anime/schedule":
            return self._send_json({"day": q("day", "monday"), "items": anime_services.get_schedule(q("day", "monday"))}, cache="public, s-maxage=300, stale-while-revalidate=600")

        if path == "/api/anime/search":
            query_str = q("q", "").strip()
            if not query_str:
                return self._send_json({"query": "", "items": []})
            return self._send_json(anime_services.search_all(query_str, q("kind", "anime")), cache="public, s-maxage=180, stale-while-revalidate=300")

        if path == "/api/ghibli":
            return self._send_json({"items": anime_services.get_ghibli_films()}, cache="public, s-maxage=1800, stale-while-revalidate=3600")

        if path == "/api/quote":
            return self._send_json(anime_services.get_quote())

        if path == "/api/gallery":
            return self._send_json({"items": anime_services.get_gallery(q("source", "all"), q("tag", "anime"))}, cache="public, s-maxage=180, stale-while-revalidate=300")

        if path == "/api/music":
            return self._send_json({"items": anime_services.get_anime_themes(q("q", ""))}, cache="public, s-maxage=300, stale-while-revalidate=600")

        if path == "/api/admin/stats":
            return self._send_json(analytics.get_stats_summary(len(load_blog_index())))

        if path == "/api/admin/config":
            return self._send_json(analytics.masked_admin_config())

        if path == "/api/blogs":
            limit = min(int(q("limit", "60")), 200)
            offset = max(int(q("offset", "0")), 0)
            cat = q("category", "").strip().lower()
            search_q = q("q", "").strip().lower()
            all_blogs = load_blog_index()
            if cat and cat != "all":
                all_blogs = [b for b in all_blogs if b.get("category", "").lower() == cat]
            if search_q:
                all_blogs = [b for b in all_blogs if search_q in b.get("title", "").lower() or search_q in b.get("excerpt", "").lower()]
            return self._send_json({"total": len(all_blogs), "items": all_blogs[offset:offset + limit]})

        if path == "/robots.txt":
            app_url = os.environ.get("APP_URL", "https://animeverse.knightltd.cyou").rstrip("/")
            txt = f"User-agent: *\nAllow: /\nSitemap: {app_url}/sitemap.xml\n# LLMs: {app_url}/llms.txt\n"
            return self._send_bytes(txt.encode("utf-8"), "text/plain; charset=utf-8")

        if path == "/llms.txt":
            app_url = os.environ.get("APP_URL", "https://animeverse.knightltd.cyou").rstrip("/")
            blogs = load_blog_index()
            lines = [
                "# Animeverse",
                "",
                f"> Animeverse ({app_url}) is an all-in-one anime, manga, soundtrack, wallpaper, scene-search, and anime news platform by Knight LTD (https://knightltd.cyou/).",
                "",
                "## Core Sections",
                f"- [Discover & Trending]({app_url}/): Trending anime, top airing, upcoming releases, anime movies, and Studio Ghibli archive.",
                f"- [Watch Official Anime]({app_url}/watch): Official streaming episodes, YouTube PVs, Crunchyroll, Netflix, and Muse Asia links.",
                f"- [Weekly Airing Schedule]({app_url}/schedule): Daily simulcast airing timetable.",
                f"- [Multi-API Search]({app_url}/search): Search anime, manga (with MangaDex chapter reader), and characters.",
                f"- [SFW Wallpapers & Art]({app_url}/gallery): Curated SFW wallpapers from Wallhaven, Konachan, Danbooru, Zerochan, Nekos.best, and Waifu.im.",
                f"- [AnimeThemes Music]({app_url}/music): Anime opening and ending themes and PVs.",
                f"- [Scene AI Search]({app_url}/scene-search): Identify anime episodes and timestamps from screenshots via trace.moe.",
                f"- [Anime News & Editorial]({app_url}/blogs): Daily AI-curated and editorial anime articles.",
                "",
                "## Latest Anime News & Guides",
            ]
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
                "- [Knight LTD](https://knightltd.cyou/): Free PDF, audio & developer tools.",
                "- [KairoHub](https://kairohub.knightltd.cyou/): Curated shopping finds and buying guides in India.",
                "- [KairoSEO](https://kairoseo.knightltd.cyou/): Live URL & source SEO + AI/GEO auditor.",
                "- [TempMail](https://tempmail.knightltd.cyou/): Disposable @kairohex.cv inbox & API.",
                "- [KairoTyper](https://kairotyper.knightltd.cyou/): Classic book typing practice.",
                "- [KairoPlay](https://kairoplay.knightltd.cyou/): Browser games with friends.",
                "- [KairoVaani](https://kairovaani.knightltd.cyou/): Text-to-speech tools.",
                "",
            ]
            return self._send_bytes("\n".join(lines).encode("utf-8"), "text/plain; charset=utf-8", cache="public, max-age=3600")

        if path == "/sitemap.xml":
            app_url = os.environ.get("APP_URL", "https://animeverse.knightltd.cyou").rstrip("/")
            blogs = load_blog_index()
            urls = [f"<url><loc>{app_url}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>"]
            for b in blogs:
                loc = html.escape(f"{app_url}/blogs/post/{b['slug']}.html")
                lastmod = html.escape((b.get("published_at") or "")[:10])
                urls.append(f"<url><loc>{loc}</loc><lastmod>{lastmod}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>")
            xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(urls) + "\n</urlset>"
            return self._send_bytes(xml.encode("utf-8"), "application/xml; charset=utf-8")

        # Static file serving
        rel = path.lstrip("/") or "index.html"
        target = (PUBLIC_DIR / rel).resolve()
        if str(target).startswith(str(PUBLIC_DIR.resolve())) and target.is_file():
            ctype, _ = mimetypes.guess_type(str(target))
            return self._send_bytes(target.read_bytes(), ctype or "application/octet-stream")

        # SPA fallback with route-specific SEO injection
        return self._serve_spa_with_seo(path)

    def do_POST(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            body = json.loads(raw.decode("utf-8"))
        except Exception:
            body = {}

        if parsed.path == "/api/track":
            ip = self.headers.get("X-Forwarded-For", self.client_address[0]).split(",")[0].strip()
            ua = self.headers.get("User-Agent", "")
            analytics.record_pageview(body.get("path", "/"), ip, ua)
            return self._send_json({"ok": True})

        if parsed.path == "/api/admin/login":
            expected = os.environ.get("ADMIN_PASSWORD", "knight2026")
            if body.get("password") == expected:
                return self._send_json({"ok": True})
            return self._send_json({"ok": False}, 401)

        if parsed.path == "/api/admin/config":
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
            from agent.daily_blog_agent import run_daily_agent
            count = int(body.get("count", 5))
            created = run_daily_agent(count=min(max(count, 1), 5))
            return self._send_json({"status": "completed", "created_count": len(created), "created": created})

        return self._send_json({"error": "Not found"}, 404)

    def _serve_spa_with_seo(self, route_path: str) -> None:
        index_path = PUBLIC_DIR / "index.html"
        if not index_path.exists():
            return self._send_bytes(b"<h1>Animeverse</h1>", "text/html; charset=utf-8", 200)
        page = index_path.read_text(encoding="utf-8")
        app_url = os.environ.get("APP_URL", "https://animeverse.knightltd.cyou").rstrip("/")
        seo_map = {
            "/watch": ("Watch Official Anime & Episodes — Animeverse", "Stream official anime episodes, YouTube releases, and trailers on Animeverse."),
            "/schedule": ("Weekly Anime Airing Schedule — Animeverse", "Track daily simulcast airing times and episodes across the week."),
            "/search": ("Multi-API Anime, Manga & Character Search — Animeverse", "Search anime, manga, and characters across AniList, Jikan, MangaDex, Kitsu, and Shikimori."),
            "/gallery": ("SFW Anime Wallpapers & Art Hub — Animeverse", "Browse monochrome, cyberpunk, scenery, and character wallpapers from 8 SFW anime APIs."),
            "/music": ("AnimeThemes Openings & Endings — Animeverse", "Watch and discover anime opening and ending theme videos."),
            "/scene-search": ("Scene AI Search (trace.moe) — Animeverse", "Find the exact anime, episode, and timestamp from any screenshot URL."),
            "/blogs": ("Anime News, Reviews & Guides — Animeverse", "Read 50+ human-toned anime guides and daily AI-curated upcoming anime news."),
            "/privacy-policy": ("Privacy Policy — Animeverse", "Privacy policy for Animeverse by Knight LTD."),
            "/terms": ("Terms & Conditions — Animeverse", "Terms of use and content attribution for Animeverse."),
            "/sitemap": ("Sitemap — Animeverse", "Browse all sections, tools, and static SEO blog articles on Animeverse."),
            "/feedback": ("Share Feedback — Animeverse", "Send feedback and feature requests to Animeverse."),
            "/contact": ("Contact Us — Animeverse", "Contact Animeverse and Knight LTD support."),
        }
        clean = route_path.rstrip("/") or "/"
        if clean in seo_map:
            title, desc = seo_map[clean]
            canonical = f"{app_url}{clean}"
            page = page.replace("<title>Animeverse — All-in-One Anime, Manga, Music & AI News Hub</title>", f"<title>{html.escape(title)}</title>")
            page = page.replace('content="Discover seasonal and trending anime, manga, weekly schedules, soundtracks, scene search, and daily AI-curated anime news on Animeverse."', f'content="{html.escape(desc)}"')
            page = page.replace(f'<link rel="canonical" href="{app_url}/" />', f'<link rel="canonical" href="{html.escape(canonical)}" />')
        return self._send_bytes(page.encode("utf-8"), "text/html; charset=utf-8", 200, cache="public, max-age=60, stale-while-revalidate=300")


def main() -> None:
    port = int(os.environ.get("PORT", "8080"))
    server = ThreadingHTTPServer(("0.0.0.0", port), AnimeverseHandler)
    print(f"Animeverse server running on http://0.0.0.0:{port} (static HTML blogs: {len(load_blog_index())})")
    server.serve_forever()


if __name__ == "__main__":
    main()

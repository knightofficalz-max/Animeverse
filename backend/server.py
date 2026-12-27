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
from backend.db import Database  # noqa: E402

PUBLIC_DIR = BASE_DIR / "public"
DB = Database()

mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("image/svg+xml", ".svg")
mimetypes.add_type("font/woff2", ".woff2")


class AnimeverseHandler(BaseHTTPRequestHandler):
    server_version = "Animeverse/1.0"

    def log_message(self, fmt: str, *args) -> None:
        # Concise request logging
        sys.stdout.write(f"[{self.address_string()}] {fmt % args}\n")

    def _send_json(self, payload: object, status: int = 200) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-cache")
        self.end_headers()
        self.wfile.write(body)

    def _send_bytes(self, content: bytes, content_type: str, status: int = 200, cache: str = "public, max-age=3600") -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(content)))
        self.send_header("Cache-Control", cache)
        self.end_headers()
        self.wfile.write(content)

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
                "db_mode": DB.mode,
                "blog_count": DB.count_blogs(),
                "ai_agent_configured": bool(os.environ.get("GITHUB_TOKEN", "").strip()),
            })

        if path == "/api/anime/trending":
            return self._send_json({"items": anime_services.get_trending_anime(int(q("limit", "12")))})

        if path == "/api/anime/seasonal":
            return self._send_json({"items": anime_services.get_seasonal_upcoming(q("mode", "upcoming"), int(q("limit", "12")))})

        if path == "/api/anime/schedule":
            return self._send_json({"day": q("day", "monday"), "items": anime_services.get_schedule(q("day", "monday"))})

        if path == "/api/anime/search":
            query_str = q("q", "").strip()
            if not query_str:
                return self._send_json({"query": "", "items": []})
            return self._send_json(anime_services.search_all(query_str, q("kind", "anime")))

        if path == "/api/ghibli":
            return self._send_json({"items": anime_services.get_ghibli_films()})

        if path == "/api/quote":
            return self._send_json(anime_services.get_quote())

        if path == "/api/gallery":
            return self._send_json({"items": anime_services.get_gallery(q("source", "nekos_best"), q("tag", "neko"))})

        if path == "/api/music":
            return self._send_json({"items": anime_services.get_anime_themes(q("q", ""))})

        if path == "/api/blogs":
            limit = min(int(q("limit", "50")), 100)
            offset = max(int(q("offset", "0")), 0)
            blogs = DB.list_blogs(category=q("category", ""), search=q("q", ""), limit=limit, offset=offset)
            return self._send_json({"total": DB.count_blogs(), "items": blogs})

        if path.startswith("/api/blogs/"):
            slug = urllib.parse.unquote(path[len("/api/blogs/"):]).strip("/")
            blog = DB.get_blog(slug)
            if not blog:
                return self._send_json({"error": "Blog post not found"}, 404)
            return self._send_json(blog)

        if path == "/robots.txt":
            app_url = os.environ.get("APP_URL", "https://animeverse.knightltd.cyou").rstrip("/")
            txt = f"User-agent: *\nAllow: /\nSitemap: {app_url}/sitemap.xml\n"
            return self._send_bytes(txt.encode("utf-8"), "text/plain; charset=utf-8")

        if path == "/sitemap.xml":
            app_url = os.environ.get("APP_URL", "https://animeverse.knightltd.cyou").rstrip("/")
            blogs = DB.list_blogs(limit=200)
            urls = [f"<url><loc>{app_url}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>"]
            for b in blogs:
                loc = html.escape(f"{app_url}/blog/{b['slug']}")
                lastmod = html.escape((b.get("published_at") or "")[:10])
                urls.append(f"<url><loc>{loc}</loc><lastmod>{lastmod}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>")
            xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "\n".join(urls) + "\n</urlset>"
            return self._send_bytes(xml.encode("utf-8"), "application/xml; charset=utf-8")

        if path.startswith("/blog/"):
            slug = urllib.parse.unquote(path[len("/blog/"):]).strip("/")
            return self._serve_spa_with_seo(slug)

        # Static file serving
        rel = path.lstrip("/") or "index.html"
        target = (PUBLIC_DIR / rel).resolve()
        if str(target).startswith(str(PUBLIC_DIR.resolve())) and target.is_file():
            ctype, _ = mimetypes.guess_type(str(target))
            return self._send_bytes(target.read_bytes(), ctype or "application/octet-stream")

        # SPA fallback
        return self._serve_spa_with_seo("")

    def do_POST(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length) if length > 0 else b"{}"
        try:
            body = json.loads(raw.decode("utf-8"))
        except Exception:
            body = {}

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

    def _serve_spa_with_seo(self, slug: str) -> None:
        index_path = PUBLIC_DIR / "index.html"
        if not index_path.exists():
            return self._send_bytes(b"<h1>Animeverse</h1>", "text/html; charset=utf-8", 200)
        page = index_path.read_text(encoding="utf-8")
        if slug:
            blog = DB.get_blog(slug)
            if blog:
                app_url = os.environ.get("APP_URL", "https://animeverse.knightltd.cyou").rstrip("/")
                title = html.escape(f"{blog['title']} — Animeverse")
                desc = html.escape(blog["excerpt"])
                og_img = html.escape(f"{app_url}{blog['og_image']}")
                canonical = html.escape(f"{app_url}/blog/{blog['slug']}")
                ld = json.dumps({
                    "@context": "https://schema.org",
                    "@type": "BlogPosting",
                    "headline": blog["title"],
                    "description": blog["excerpt"],
                    "image": f"{app_url}{blog['og_image']}",
                    "author": {"@type": "Person", "name": blog["author"]},
                    "publisher": {"@type": "Organization", "name": "Animeverse by Knight LTD", "url": app_url},
                    "datePublished": blog["published_at"],
                    "mainEntityOfPage": f"{app_url}/blog/{blog['slug']}",
                })
                page = page.replace("<title>Animeverse — All-in-One Anime, Manga, Music & AI News Hub</title>", f"<title>{title}</title>")
                page = page.replace('content="Discover seasonal and trending anime, manga, weekly schedules, soundtracks, scene search, and daily AI-curated anime news on Animeverse."', f'content="{desc}"')
                page = page.replace('</head>', f'<link rel="canonical" href="{canonical}">\n<meta property="og:title" content="{title}">\n<meta property="og:description" content="{desc}">\n<meta property="og:image" content="{og_img}">\n<script type="application/ld+json">{ld}</script>\n</head>')
        return self._send_bytes(page.encode("utf-8"), "text/html; charset=utf-8", 200, cache="no-cache")


def main() -> None:
    port = int(os.environ.get("PORT", "8080"))
    server = ThreadingHTTPServer(("0.0.0.0", port), AnimeverseHandler)
    print(f"Animeverse server running on http://0.0.0.0:{port} (DB: {DB.mode})")
    server.serve_forever()


if __name__ == "__main__":
    main()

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
            txt = f"User-agent: *\nAllow: /\nSitemap: {app_url}/sitemap.xml\n"
            return self._send_bytes(txt.encode("utf-8"), "text/plain; charset=utf-8")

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

    def _serve_spa_with_seo(self, slug: str) -> None:
        index_path = PUBLIC_DIR / "index.html"
        if not index_path.exists():
            return self._send_bytes(b"<h1>Animeverse</h1>", "text/html; charset=utf-8", 200)
        page = index_path.read_text(encoding="utf-8")
        return self._send_bytes(page.encode("utf-8"), "text/html; charset=utf-8", 200, cache="no-cache")


def main() -> None:
    port = int(os.environ.get("PORT", "8080"))
    server = ThreadingHTTPServer(("0.0.0.0", port), AnimeverseHandler)
    print(f"Animeverse server running on http://0.0.0.0:{port} (static HTML blogs: {len(load_blog_index())})")
    server.serve_forever()


if __name__ == "__main__":
    main()

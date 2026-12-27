"""Database layer supporting Neon PostgreSQL HTTP API with automatic SQLite fallback."""
import json
import os
import shutil
import sqlite3
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
REPO_SQLITE_PATH = DATA_DIR / "animeverse.db"
if os.environ.get("VERCEL"):
    SQLITE_PATH = Path("/tmp/animeverse.db")
    if not SQLITE_PATH.exists() and REPO_SQLITE_PATH.exists():
        shutil.copy2(REPO_SQLITE_PATH, SQLITE_PATH)
else:
    SQLITE_PATH = REPO_SQLITE_PATH


class Database:
    """Unified DB adapter for Neon HTTP SQL API and local SQLite."""

    def __init__(self) -> None:
        self.neon_endpoint = os.environ.get("NEON_SQL_ENDPOINT", "").strip()
        self.database_url = os.environ.get("DATABASE_URL", "").strip()
        self.use_neon = bool(self.neon_endpoint and self.database_url)
        SQLITE_PATH.parent.mkdir(parents=True, exist_ok=True)
        self._init_schema()

    @property
    def mode(self) -> str:
        return "neon-postgres" if self.use_neon else "sqlite-local"

    def _neon_query(self, sql: str, params: list[Any] | None = None) -> list[dict[str, Any]]:
        payload = json.dumps({"query": sql, "params": params or []}).encode("utf-8")
        req = urllib.request.Request(
            self.neon_endpoint,
            data=payload,
            headers={
                "Content-Type": "application/json",
                "Neon-Connection-String": self.database_url,
            },
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        return data.get("rows", [])

    def _sqlite_conn(self) -> sqlite3.Connection:
        conn = sqlite3.connect(SQLITE_PATH, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def execute(self, sql: str, params: list[Any] | None = None) -> list[dict[str, Any]]:
        if self.use_neon:
            try:
                return self._neon_query(sql, params)
            except Exception:
                # Graceful fallback to SQLite if Neon is unreachable
                pass

        # Convert Postgres $1, $2 placeholders to SQLite ? placeholders
        sqlite_sql = sql
        if params:
            for i in range(len(params), 0, -1):
                sqlite_sql = sqlite_sql.replace(f"${i}", "?")

        conn = self._sqlite_conn()
        try:
            cur = conn.cursor()
            cur.execute(sqlite_sql, params or [])
            if sqlite_sql.lstrip().upper().startswith("SELECT"):
                rows = [dict(r) for r in cur.fetchall()]
                return rows
            conn.commit()
            return []
        finally:
            conn.close()

    def _init_schema(self) -> None:
        create_blogs = """
        CREATE TABLE IF NOT EXISTS blogs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            slug TEXT UNIQUE NOT NULL,
            title TEXT NOT NULL,
            excerpt TEXT NOT NULL,
            content TEXT NOT NULL,
            category TEXT NOT NULL,
            tags TEXT NOT NULL,
            cover_image TEXT NOT NULL,
            og_image TEXT NOT NULL,
            author TEXT NOT NULL,
            source_name TEXT NOT NULL,
            source_url TEXT NOT NULL,
            read_time INTEGER DEFAULT 4,
            views INTEGER DEFAULT 0,
            published_at TEXT NOT NULL
        );
        """
        if self.use_neon:
            neon_blogs = create_blogs.replace("INTEGER PRIMARY KEY AUTOINCREMENT", "SERIAL PRIMARY KEY")
            try:
                self._neon_query(neon_blogs)
            except Exception:
                pass
        conn = self._sqlite_conn()
        try:
            conn.execute(create_blogs)
            conn.commit()
        finally:
            conn.close()

        # Auto-seed 50 initial blogs if database is empty
        try:
            if self.count_blogs() == 0:
                from agent.seed_50_blogs import TOPICS, build_article
                from datetime import timedelta
                now = datetime.now(timezone.utc)
                for idx, (slug, title, category, source_name, source_url) in enumerate(TOPICS, start=1):
                    img_path = f"/assets/blogs/{slug}.svg"
                    excerpt, content = build_article(title, category, source_name)
                    self.upsert_blog({
                        "slug": slug,
                        "title": title,
                        "excerpt": excerpt,
                        "content": content,
                        "category": category,
                        "tags": [category, "Anime", "2026", source_name],
                        "cover_image": img_path,
                        "og_image": img_path,
                        "author": "Animeverse Editorial",
                        "source_name": source_name,
                        "source_url": source_url,
                        "read_time": 3 + (idx % 4),
                        "views": 120 + (51 - idx) * 17,
                        "published_at": (now - timedelta(hours=idx * 6)).isoformat(),
                    })
        except Exception:
            pass

    def upsert_blog(self, blog: dict[str, Any]) -> None:
        existing = self.execute("SELECT id FROM blogs WHERE slug = $1", [blog["slug"]])
        if existing:
            return
        self.execute(
            """
            INSERT INTO blogs (
                slug, title, excerpt, content, category, tags,
                cover_image, og_image, author, source_name, source_url,
                read_time, views, published_at
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
            """,
            [
                blog["slug"],
                blog["title"],
                blog["excerpt"],
                blog["content"],
                blog["category"],
                json.dumps(blog.get("tags", [])),
                blog["cover_image"],
                blog["og_image"],
                blog.get("author", "Animeverse Editorial"),
                blog.get("source_name", "AniList & Jikan"),
                blog.get("source_url", "https://animeverse.knightltd.cyou"),
                int(blog.get("read_time", 4)),
                int(blog.get("views", 0)),
                blog.get("published_at", datetime.now(timezone.utc).isoformat()),
            ],
        )

    def list_blogs(self, category: str = "", search: str = "", limit: int = 50, offset: int = 0) -> list[dict[str, Any]]:
        clauses = []
        params: list[Any] = []
        idx = 1
        if category and category.lower() != "all":
            clauses.append(f"LOWER(category) = LOWER(${idx})")
            params.append(category)
            idx += 1
        if search:
            clauses.append(f"(LOWER(title) LIKE LOWER(${idx}) OR LOWER(excerpt) LIKE LOWER(${idx+1}))")
            like = f"%{search}%"
            params.extend([like, like])
            idx += 2
        where = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        sql = f"SELECT id, slug, title, excerpt, category, tags, cover_image, og_image, author, source_name, source_url, read_time, views, published_at FROM blogs {where} ORDER BY published_at DESC, id DESC LIMIT ${idx} OFFSET ${idx+1}"
        params.extend([limit, offset])
        rows = self.execute(sql, params)
        for r in rows:
            if isinstance(r.get("tags"), str):
                try:
                    r["tags"] = json.loads(r["tags"])
                except Exception:
                    r["tags"] = []
        return rows

    def get_blog(self, slug: str) -> dict[str, Any] | None:
        rows = self.execute("SELECT * FROM blogs WHERE slug = $1", [slug])
        if not rows:
            return None
        blog = rows[0]
        if isinstance(blog.get("tags"), str):
            try:
                blog["tags"] = json.loads(blog["tags"])
            except Exception:
                blog["tags"] = []
        self.execute("UPDATE blogs SET views = views + 1 WHERE slug = $1", [slug])
        return blog

    def count_blogs(self) -> int:
        rows = self.execute("SELECT COUNT(*) AS cnt FROM blogs")
        return int(rows[0]["cnt"]) if rows else 0

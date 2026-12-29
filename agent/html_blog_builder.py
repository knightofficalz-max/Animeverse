"""Static SEO-optimized HTML blog page generator for public/blogs/post/<slug>.html."""
import html
import json
import os
import re
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent.parent
BLOG_POST_DIR = BASE_DIR / "public" / "blogs" / "post"
BLOG_INDEX_PATH = BASE_DIR / "public" / "blogs" / "index.json"


def _markdown_to_html(md_text: str) -> str:
    blocks = []
    for para in md_text.strip().split("\n\n"):
        p = para.strip()
        if not p:
            continue
        if p.startswith("## "):
            blocks.append(f"<h2>{html.escape(p[3:].strip())}</h2>")
        else:
            blocks.append(f"<p>{html.escape(p)}</p>")
    return "\n      ".join(blocks)


def write_blog_html(blog: dict[str, Any]) -> str:
    """Write a standalone SEO-optimized HTML page at public/blogs/post/<slug>.html."""
    BLOG_POST_DIR.mkdir(parents=True, exist_ok=True)
    slug = blog["slug"]
    app_url = os.environ.get("APP_URL", "https://animeverse.knightltd.cyou").rstrip("/")
    canonical = f"{app_url}/blogs/post/{slug}.html"
    og_image_url = f"{app_url}{blog['og_image']}"

    title_esc = html.escape(blog["title"])
    excerpt_esc = html.escape(blog["excerpt"])
    cat_esc = html.escape(blog["category"])
    author_esc = html.escape(blog.get("author", "Animeverse Editorial"))
    source_esc = html.escape(blog.get("source_name", "AniList & Jikan"))
    source_url_esc = html.escape(blog.get("source_url", app_url))
    pub_date = (blog.get("published_at") or "")[:10]
    tags_html = "".join(
        f'<span class="chip">{html.escape(str(t))}</span>' for t in blog.get("tags", [])
    )
    body_html = _markdown_to_html(blog["content"])

    ld_json = json.dumps({
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        "headline": blog["title"],
        "description": blog["excerpt"],
        "image": og_image_url,
        "author": {"@type": "Person", "name": blog.get("author", "Animeverse Editorial")},
        "publisher": {
            "@type": "Organization",
            "name": "Animeverse by Knight LTD",
            "url": app_url,
            "logo": {"@type": "ImageObject", "url": f"{app_url}/assets/logo.png"},
        },
        "datePublished": blog.get("published_at", ""),
        "mainEntityOfPage": canonical,
    }, ensure_ascii=False)

    page = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{title_esc} — Animeverse</title>
  <meta name="description" content="{excerpt_esc}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href="{canonical}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="Animeverse by Knight LTD" />
  <meta property="og:title" content="{title_esc} — Animeverse" />
  <meta property="og:description" content="{excerpt_esc}" />
  <meta property="og:url" content="{canonical}" />
  <meta property="og:image" content="{og_image_url}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="{title_esc} — Animeverse" />
  <meta name="twitter:description" content="{excerpt_esc}" />
  <meta name="twitter:image" content="{og_image_url}" />
  <link rel="icon" type="image/png" href="/assets/logo.png" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.1/css/all.min.css" />
  <link rel="stylesheet" href="/css/styles.css?v=20" />
  <script type="application/ld+json">{ld_json}</script>
  <style>
    .post-wrap {{ max-width: 860px; margin: 42px auto 64px; padding: 0 24px; position: relative; z-index: 1; }}
    .post-back {{ display: inline-flex; align-items: center; gap: 8px; margin-bottom: 24px; font-size: 0.86rem; color: var(--muted); }}
    .post-back:hover {{ color: var(--ink); }}
    .post-cover {{ width: 100%; border-radius: 18px; border: 1px solid var(--hairline); margin-bottom: 26px; aspect-ratio: 16/9; object-fit: cover; }}
    .post-title {{ font-size: clamp(1.9rem, 4vw, 2.9rem); font-weight: 800; line-height: 1.1; letter-spacing: -0.02em; margin-bottom: 14px; }}
    .post-meta {{ display: flex; flex-wrap: wrap; gap: 14px; font-size: 0.84rem; color: var(--muted); margin-bottom: 24px; padding-bottom: 18px; border-bottom: 1px solid var(--hairline); }}
    .post-body {{ font-size: 1.04rem; line-height: 1.75; color: #dcdcdc; }}
    .post-body h2 {{ font-size: 1.4rem; font-weight: 800; color: #fff; margin: 32px 0 12px; }}
    .post-body p {{ margin-bottom: 18px; }}
    .post-body a {{ color: #fff; text-decoration: underline; }}
    .post-tags {{ display: flex; flex-wrap: wrap; gap: 8px; margin-top: 28px; }}
    .post-cta-box {{ margin-top: 36px; padding: 22px; border: 1px solid var(--hairline-strong); background: var(--surface); display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 14px; }}
  </style>
</head>
<body>
  <div class="orbital-bg">
    <div class="orbital-ring r1"></div>
    <div class="orbital-ring r2"></div>
  </div>
  <header class="navbar">
    <div class="container nav-inner">
      <a href="/" class="brand"><img src="/assets/logo.png" alt="Animeverse" /><span>ANIMEVERSE</span></a>
      <nav class="nav-links">
        <a href="/" class="nav-btn">Home</a>
        <a href="/wallpapers" class="nav-btn">Wallpapers</a>
        <a href="/watch" class="nav-btn">Watch</a>
        <a href="/blogs" class="nav-btn active">All Blogs</a>
        <a href="https://knightltd.cyou/" class="nav-btn" target="_blank" rel="noopener">Knight LTD ↗</a>
      </nav>
    </div>
  </header>

  <main class="post-wrap">
    <a href="/blogs" class="post-back"><i class="fa-solid fa-arrow-left"></i> Back to All Blogs</a>
    <img class="post-cover" src="{html.escape(blog['cover_image'])}" alt="{title_esc}" />
    <div class="hero-badge">{cat_esc}</div>
    <h1 class="post-title">{title_esc}</h1>
    <div class="post-meta">
      <span><i class="fa-regular fa-user"></i> {author_esc}</span>
      <span><i class="fa-regular fa-calendar"></i> {pub_date}</span>
      <span><i class="fa-regular fa-clock"></i> {int(blog.get('read_time', 4))} min read</span>
      <span>Source: <a href="{source_url_esc}" target="_blank" rel="noopener" style="text-decoration:underline">{source_esc}</a></span>
    </div>
    <article class="post-body">
      {body_html}
    </article>
    <div class="post-tags">{tags_html}</div>
    <div class="post-cta-box">
      <div>
        <h3 style="font-size:1.05rem;font-weight:800;margin-bottom:4px">Explore 600+ HD &amp; 4K Anime Wallpapers</h3>
        <p style="color:var(--muted);font-size:0.86rem">Search Tanjiro, Demon Slayer, Studio Ghibli, Evangelion, Bocchi, Christmas anime &amp; more.</p>
      </div>
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <a class="btn-pill primary" href="/wallpapers">Browse Wallpapers</a>
        <a class="btn-pill ghost" href="https://knightltd.cyou/tools/?category=image#category-image" target="_blank" rel="noopener">Resize Images Free ↗</a>
      </div>
    </div>
  </main>

  <footer class="footer">
    <div class="container footer-grid">
      <div>
        <div class="brand" style="margin-bottom:10px"><img src="/assets/logo.png" alt="Animeverse" /><span>ANIMEVERSE</span></div>
        <p style="color:var(--muted);font-size:0.86rem">Monochrome anime, manga, music &amp; AI news hub at animeverse.knightltd.cyou.</p>
      </div>
      <div>
        <h4 style="font-size:0.9rem;margin-bottom:10px">Support</h4>
        <div class="ecosystem-links">
          <a class="eco-pill" href="https://t.me/knight_ltd" target="_blank" rel="noopener">Telegram</a>
          <a class="eco-pill" href="https://youtube.com/@kinghtltd?si=y_uxbTuy21KtHN3O" target="_blank" rel="noopener">YouTube</a>
          <a class="eco-pill" href="https://knightltd.cyou/" target="_blank" rel="noopener">Knight LTD</a>
        </div>
      </div>
      <div>
        <h4 style="font-size:0.9rem;margin-bottom:10px">Ecosystem</h4>
        <div class="ecosystem-links">
          <a class="eco-pill" href="https://kairoseo.knightltd.cyou/" target="_blank" rel="noopener">KairoSEO ↗</a>
          <a class="eco-pill" href="https://tempmail.knightltd.cyou/" target="_blank" rel="noopener">TempMail ↗</a>
          <a class="eco-pill" href="https://kairotyper.knightltd.cyou/" target="_blank" rel="noopener">KairoTyper ↗</a>
          <a class="eco-pill" href="https://kairoplay.knightltd.cyou/" target="_blank" rel="noopener">KairoPlay ↗</a>
        </div>
      </div>
    </div>
  </footer>
</body>
</html>
"""
    out_file = BLOG_POST_DIR / f"{slug}.html"
    out_file.write_text(page, encoding="utf-8")
    return f"/blogs/post/{slug}.html"


def update_blog_index(new_entries: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Merge entries into public/blogs/index.json (no database needed)."""
    BLOG_INDEX_PATH.parent.mkdir(parents=True, exist_ok=True)
    existing: list[dict[str, Any]] = []
    if BLOG_INDEX_PATH.exists():
        try:
            existing = json.loads(BLOG_INDEX_PATH.read_text(encoding="utf-8"))
        except Exception:
            existing = []

    by_slug = {b["slug"]: b for b in existing}
    for entry in new_entries:
        compact = {
            "slug": entry["slug"],
            "url": f"/blogs/post/{entry['slug']}.html",
            "title": entry["title"],
            "excerpt": entry["excerpt"],
            "category": entry["category"],
            "tags": entry.get("tags", []),
            "cover_image": entry["cover_image"],
            "og_image": entry["og_image"],
            "author": entry.get("author", "Animeverse Editorial"),
            "source_name": entry.get("source_name", "AniList"),
            "read_time": entry.get("read_time", 4),
            "views": entry.get("views", 0),
            "published_at": entry.get("published_at", ""),
        }
        by_slug[entry["slug"]] = compact

    merged = sorted(by_slug.values(), key=lambda x: x.get("published_at", ""), reverse=True)
    BLOG_INDEX_PATH.write_text(json.dumps(merged, ensure_ascii=False, indent=2), encoding="utf-8")
    return merged


def load_blog_index() -> list[dict[str, Any]]:
    if not BLOG_INDEX_PATH.exists():
        return []
    try:
        return json.loads(BLOG_INDEX_PATH.read_text(encoding="utf-8"))
    except Exception:
        return []

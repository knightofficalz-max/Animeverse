"""Monochrome Black & White OpenGraph & Blog Cover SVG generator (1200x630)."""
import html
import textwrap
from pathlib import Path

BLOG_IMG_DIR = Path(__file__).resolve().parent.parent / "public" / "assets" / "blogs"


def generate_og_svg(slug: str, title: str, category: str, index: int = 1) -> str:
    """Generate a high-contrast Black & White motion-graphic 1200x630 SVG cover."""
    BLOG_IMG_DIR.mkdir(parents=True, exist_ok=True)
    lines = textwrap.wrap(title, width=28)[:3]
    y_start = 265 if len(lines) == 3 else 295
    tspans = "".join(
        f'<tspan x="90" dy="{0 if i == 0 else 68}">{html.escape(line)}</tspan>'
        for i, line in enumerate(lines)
    )
    num_label = f"{index:02d}"
    cat_label = html.escape(category.upper())

    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#ffffff" stroke-opacity="0.06" stroke-width="1"/>
    </pattern>
    <radialGradient id="glow" cx="82%" cy="22%" r="55%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#050505" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="#050505"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <circle cx="980" cy="140" r="240" fill="none" stroke="#ffffff" stroke-opacity="0.18" stroke-width="1.5"/>
  <circle cx="980" cy="140" r="340" fill="none" stroke="#ffffff" stroke-opacity="0.08" stroke-width="1" stroke-dasharray="6 10"/>
  <path d="M 1030 90 L 1036 114 L 1060 120 L 1036 126 L 1030 150 L 1024 126 L 1000 120 L 1024 114 Z" fill="#ffffff" fill-opacity="0.85"/>
  <rect x="90" y="76" width="160" height="36" rx="18" fill="#ffffff"/>
  <text x="170" y="100" text-anchor="middle" font-family="Goga, Space Grotesk, sans-serif" font-size="14" font-weight="700" fill="#050505" letter-spacing="1.5">{cat_label}</text>
  <text x="1110" y="104" text-anchor="end" font-family="Goga, Space Grotesk, sans-serif" font-size="22" font-weight="700" fill="#ffffff" fill-opacity="0.35">NO. {num_label}</text>
  <text y="{y_start}" font-family="Goga, Space Grotesk, sans-serif" font-size="54" font-weight="800" fill="#ffffff" letter-spacing="-1">
    {tspans}
  </text>
  <line x1="90" y1="518" x2="1110" y2="518" stroke="#ffffff" stroke-opacity="0.16" stroke-width="1"/>
  <rect x="90" y="544" width="32" height="32" fill="#ffffff"/>
  <text x="106" y="566" text-anchor="middle" font-family="Goga, Space Grotesk, sans-serif" font-size="15" font-weight="900" fill="#050505">AV</text>
  <text x="136" y="566" font-family="Goga, Space Grotesk, sans-serif" font-size="18" font-weight="600" fill="#ffffff" fill-opacity="0.85">ANIMEVERSE · KNIGHTLTD.CYOU</text>
  <text x="1110" y="566" text-anchor="end" font-family="Goga, Space Grotesk, sans-serif" font-size="15" fill="#a3a3a3">animeverse.knightltd.cyou</text>
</svg>'''

    out_path = BLOG_IMG_DIR / f"{slug}.svg"
    out_path.write_text(svg, encoding="utf-8")
    return f"/assets/blogs/{slug}.svg"

"""Smart local wallpaper search engine with character aliases, facets, and relevance scoring."""
import json
import re
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent.parent
INDEX_PATH = BASE_DIR / "public" / "wallpapers" / "index.json"

_CACHE: dict[str, Any] = {"mtime": -1.0, "items": [], "by_slug": {}}

# Search synonym/alias map so e.g. "tanjiro", "kny", "kimetsu", "nezuko" all find Demon Slayer art
ALIASES: dict[str, list[str]] = {
    "tanjiro": ["tanjiro", "tanjiro kamado", "demon slayer", "kimetsu", "kny", "kamado"],
    "kamado": ["tanjiro", "demon slayer", "kimetsu"],
    "nezuko": ["demon slayer", "kimetsu", "kny", "tanjiro"],
    "zenitsu": ["demon slayer", "kimetsu", "kny"],
    "inosuke": ["demon slayer", "kimetsu", "kny"],
    "demonslayer": ["demon slayer", "tanjiro", "kimetsu", "kny"],
    "kimetsu": ["demon slayer", "tanjiro", "kny"],
    "kny": ["demon slayer", "tanjiro", "kimetsu"],
    "eva": ["evangelion", "shinji", "mecha", "unit"],
    "evangelion": ["evangelion", "eva", "shinji", "mecha"],
    "shinji": ["shinji", "evangelion", "eva"],
    "ghibli": ["ghibli", "totoro", "miyazaki", "studio ghibli"],
    "miyazaki": ["ghibli", "totoro", "studio ghibli"],
    "totoro": ["totoro", "ghibli", "miyazaki"],
    "bocchi": ["bocchi", "hitori", "guitar", "kessoku"],
    "anya": ["spy x family", "spy family", "forger"],
    "yor": ["spy x family", "spy family", "forger"],
    "spyxfamily": ["spy x family", "spy family", "anya"],
    "luffy": ["one piece", "wano", "zoro"],
    "zoro": ["one piece", "wano", "luffy"],
    "onepiece": ["one piece", "wano"],
    "slime": ["rimuru", "tensura", "slime"],
    "tensura": ["rimuru", "slime"],
    "rimuru": ["rimuru", "slime", "tensura"],
    "dragonmaid": ["kanna", "dragon maid", "kobayashi"],
    "kobayashi": ["kanna", "dragon maid"],
    "konosuba": ["megumin", "konosuba"],
    "kaguya": ["chika", "kaguya"],
    "pokemon": ["pokemon", "charizard", "pixel"],
    "pikachu": ["pokemon", "charizard"],
    "ff7": ["final fantasy", "aerith"],
    "xmas": ["christmas", "winter", "snow", "holiday"],
    "winter": ["christmas", "winter", "snow"],
    "snow": ["christmas", "winter", "snow"],
    "mobile": ["portrait", "mobile", "phone", "vertical", "lockscreen"],
    "phone": ["portrait", "mobile", "phone", "vertical", "lockscreen"],
    "desktop": ["landscape", "desktop", "pc", "widescreen"],
    "pc": ["landscape", "desktop", "pc", "widescreen"],
    "uhd": ["4k", "uhd", "ultra hd"],
    "bw": ["monochrome", "bw", "black and white", "grayscale"],
    "black": ["dark", "amoled", "monochrome", "black"],
    "amoled": ["dark", "amoled", "night"],
    "cherry": ["sakura", "cherry blossom", "japan"],
    "linux": ["linux", "arch", "debian", "nix", "nixos", "ubuntu", "tux", "gruvbox", "nord"],
    "coding": ["linux", "coding", "developer", "algorithms", "quantum"],
}

CATEGORY_META: dict[str, dict[str, str]] = {
    "demon-slayer": {"label": "Demon Slayer & Tanjiro", "desc": "Tanjiro Kamado and Demon Slayer HD/4K anime wallpapers."},
    "anime-characters": {"label": "Anime Characters", "desc": "Bocchi, Evangelion, Spy x Family, One Piece, Rimuru, Komi, Kanna & Megumin wallpapers."},
    "ghibli-aesthetic": {"label": "Studio Ghibli & Totoro", "desc": "Cozy My Neighbor Totoro and Studio Ghibli scenery wallpapers."},
    "christmas-winter": {"label": "Christmas & Winter Anime", "desc": "200+ festive holiday, snow, and winter anime wallpapers for desktop and mobile."},
    "sakura-japan": {"label": "Sakura & Japan", "desc": "Cherry blossom, Kyoto night, and Japanese aesthetic wallpapers."},
    "cyberpunk-scifi": {"label": "Cyberpunk & Sci-Fi", "desc": "Neon vaporwave, futuristic night, and sci-fi anime art."},
    "pixel-retro": {"label": "Pixel Art & Retro", "desc": "Pokemon pixel cities, retro gaming, and nostalgic 8-bit art."},
    "landscapes": {"label": "Scenery & Landscapes", "desc": "Calm anime skies, forests, oceans, sunsets, and cityscapes."},
    "dark-minimal": {"label": "Dark, AMOLED & Minimal", "desc": "Space, night sky, monochrome, and clean minimal backgrounds."},
    "linux-coding": {"label": "Linux & Coding Setups", "desc": "Arch, Debian, NixOS, Gruvbox, Nord, and developer rice wallpapers."},
    "anime-art": {"label": "Curated Anime Art", "desc": "Hand-picked high-resolution anime illustrations and aesthetics."},
}

POPULAR_SEARCHES = [
    "Tanjiro",
    "Demon Slayer",
    "Totoro",
    "Evangelion",
    "Bocchi",
    "Spy x Family",
    "One Piece",
    "Rimuru",
    "Megumin",
    "Komi",
    "Kanna",
    "Pokemon",
    "Christmas",
    "Sakura",
    "Cyberpunk",
    "Monochrome",
    "Dark",
    "Linux",
    "4K",
    "Mobile",
]


def load_wallpapers() -> list[dict[str, Any]]:
    if not INDEX_PATH.exists():
        return []
    try:
        mtime = INDEX_PATH.stat().st_mtime
        if mtime != _CACHE["mtime"]:
            items = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
            if not isinstance(items, list):
                items = []
            _CACHE["items"] = items
            _CACHE["by_slug"] = {w["slug"]: w for w in items if w.get("slug")}
            _CACHE["mtime"] = mtime
        return _CACHE["items"]
    except Exception:
        return []


def _expand_tokens(query: str) -> tuple[list[str], list[str]]:
    raw = re.findall(r"[a-z0-9]+", query.lower())
    expanded: list[str] = []
    seen = set()
    for tok in raw:
        if tok not in seen:
            seen.add(tok)
            expanded.append(tok)
        for alias in ALIASES.get(tok, []):
            if alias not in seen:
                seen.add(alias)
                expanded.append(alias)
    # Also check squashed version (e.g. "demon slayer" -> "demonslayer")
    squashed = "".join(raw)
    if squashed in ALIASES:
        for alias in ALIASES[squashed]:
            if alias not in seen:
                seen.add(alias)
                expanded.append(alias)
    return raw, expanded


def _score_item(item: dict[str, Any], raw_q: str, raw_tokens: list[str], expanded: list[str]) -> int:
    title = (item.get("title") or "").lower()
    char = (item.get("character") or "").lower()
    series = (item.get("series") or "").lower()
    filename = (item.get("filename") or "").lower()
    category = (item.get("category") or "").lower().replace("-", " ")
    tags = [str(t).lower() for t in item.get("tags", [])]
    tag_set = set(tags)
    haystack = " ".join([title, char, series, filename, category, " ".join(tags)])

    def _has_word(text: str, word: str) -> bool:
        if not text or not word:
            return False
        if len(word) <= 3:
            return bool(re.search(rf"\b{re.escape(word)}\b", text))
        return word in text

    score = 0
    if raw_q in char and char:
        score += 180
    if raw_q in series and series:
        score += 130
    if raw_q in title:
        score += 110
    if raw_q in tag_set:
        score += 105
    if raw_q in filename:
        score += 90

    raw_matched = 0
    for tok in raw_tokens:
        if _has_word(char, tok):
            score += 65
            raw_matched += 1
        elif tok in tag_set:
            score += 45
            raw_matched += 1
        elif _has_word(title, tok) or _has_word(series, tok) or _has_word(filename, tok):
            score += 35
            raw_matched += 1
        elif _has_word(haystack, tok):
            score += 18
            raw_matched += 1

    # Bonus if every user word matched
    if raw_tokens and raw_matched == len(raw_tokens):
        score += 60

    # Alias matches (so e.g. "tanjiro" also surfaces DemonSlayer.jpg!)
    if score == 0:
        for al in expanded:
            if _has_word(char, al):
                score += 45
            elif al in tag_set or _has_word(series, al):
                score += 30
            elif _has_word(haystack, al):
                score += 15
    return score


def search_wallpapers(
    q: str = "",
    category: str = "all",
    aspect: str = "all",
    res: str = "all",
    sort: str = "relevance",
    limit: int = 36,
    offset: int = 0,
) -> dict[str, Any]:
    items = load_wallpapers()
    filtered = items

    cat_clean = (category or "all").strip().lower()
    if cat_clean and cat_clean != "all":
        filtered = [w for w in filtered if w.get("category") == cat_clean or w.get("collection") == cat_clean]

    aspect_clean = (aspect or "all").strip().lower()
    if aspect_clean in ("landscape", "portrait", "square"):
        filtered = [w for w in filtered if w.get("aspect") == aspect_clean]

    res_clean = (res or "all").strip().lower()
    if res_clean == "4k":
        filtered = [w for w in filtered if w.get("res_badge") == "4K"]
    elif res_clean == "2k":
        filtered = [w for w in filtered if w.get("res_badge") in ("4K", "2K")]
    elif res_clean == "fhd":
        filtered = [w for w in filtered if w.get("res_badge") in ("4K", "2K", "FHD")]

    query = (q or "").strip().lower()
    if query:
        raw_tokens, expanded = _expand_tokens(query)
        scored = []
        for w in filtered:
            s = _score_item(w, query, raw_tokens, expanded)
            if s > 0:
                scored.append((s, w))
        scored.sort(key=lambda pair: (-pair[0], -(pair[1].get("width", 0) * pair[1].get("height", 0))))
        filtered = [pair[1] for pair in scored]
    elif sort == "resolution":
        filtered = sorted(filtered, key=lambda w: -(w.get("width", 0) * w.get("height", 0)))
    elif sort == "newest":
        filtered = list(reversed(filtered))
    elif sort == "title":
        filtered = sorted(filtered, key=lambda w: (w.get("title") or "").lower())

    total = len(filtered)
    sliced = filtered[offset:offset + limit]
    return {
        "total": total,
        "offset": offset,
        "limit": limit,
        "has_more": (offset + limit) < total,
        "query": q.strip(),
        "items": sliced,
    }


def get_facets() -> dict[str, Any]:
    items = load_wallpapers()
    counts: dict[str, int] = {}
    aspect_counts = {"landscape": 0, "portrait": 0, "square": 0}
    res_counts = {"4K": 0, "2K": 0, "FHD": 0, "HD": 0}
    for w in items:
        c = w.get("category", "anime-art")
        counts[c] = counts.get(c, 0) + 1
        a = w.get("aspect", "landscape")
        if a in aspect_counts:
            aspect_counts[a] += 1
        r = w.get("res_badge", "HD")
        if r in res_counts:
            res_counts[r] += 1

    categories = [
        {"id": "all", "label": "All Wallpapers", "count": len(items), "desc": "Browse our entire curated anime wallpaper library."}
    ]
    for cid, meta in CATEGORY_META.items():
        if counts.get(cid, 0) > 0:
            categories.append({
                "id": cid,
                "label": meta["label"],
                "desc": meta["desc"],
                "count": counts[cid],
            })
    return {
        "total": len(items),
        "categories": categories,
        "aspects": aspect_counts,
        "resolutions": res_counts,
        "popular_searches": POPULAR_SEARCHES,
    }


def get_wallpaper_detail(slug: str) -> dict[str, Any]:
    load_wallpapers()
    item = _CACHE["by_slug"].get(slug)
    if not item:
        return {}
    # Related by same series or category
    related = [
        w for w in _CACHE["items"]
        if w.get("slug") != slug and (
            (item.get("character") and w.get("character") == item.get("character"))
            or w.get("category") == item.get("category")
        )
    ][:8]
    return {"item": item, "related": related}

"""All-in-one Anime API aggregator reading endpoints strictly from environment variables."""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

USER_AGENT = "Animeverse/1.0 (+https://animeverse.knightltd.cyou)"
_CACHE: dict[str, tuple[float, Any]] = {}


def _cached(key: str, ttl: int, loader) -> Any:
    now = time.time()
    if key in _CACHE:
        exp, val = _CACHE[key]
        if now < exp:
            return val
    val = loader()
    _CACHE[key] = (now + ttl, val)
    return val


def _http_json(url: str, method: str = "GET", body: dict | None = None, headers: dict | None = None, timeout: int = 12) -> Any:
    req_headers = {"User-Agent": USER_AGENT, "Accept": "application/json"}
    if headers:
        req_headers.update(headers)
    data = None
    if body is not None:
        data = json.dumps(body).encode("utf-8")
        req_headers["Content-Type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=req_headers, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _anilist_query(query: str, variables: dict | None = None) -> Any:
    url = os.environ.get("ANILIST_API_URL", "").strip()
    if not url:
        return {}
    return _http_json(url, method="POST", body={"query": query, "variables": variables or {}})


def get_trending_anime(limit: int = 12) -> list[dict[str, Any]]:
    def _load():
        q = """
        query ($perPage: Int) {
          Page(page: 1, perPage: $perPage) {
            media(type: ANIME, sort: TRENDING_DESC, isAdult: false) {
              id
              title { romaji english native }
              description(asHtml: false)
              coverImage { extraLarge large }
              bannerImage
              averageScore
              episodes
              seasonYear
              format
              genres
              trailer { id site }
              studios(isMain: true) { nodes { name } }
            }
          }
        }
        """
        try:
            res = _anilist_query(q, {"perPage": limit})
            items = res.get("data", {}).get("Page", {}).get("media", [])
            if items:
                return [
                    {
                        "id": m["id"],
                        "source": "anilist",
                        "title": m["title"].get("english") or m["title"].get("romaji"),
                        "native_title": m["title"].get("native"),
                        "synopsis": (m.get("description") or "").replace("<br>", " ").replace("<i>", "").replace("</i>", "")[:260],
                        "cover": m["coverImage"].get("extraLarge") or m["coverImage"].get("large"),
                        "banner": m.get("bannerImage") or m["coverImage"].get("extraLarge"),
                        "score": round((m.get("averageScore") or 80) / 10, 1),
                        "episodes": m.get("episodes"),
                        "year": m.get("seasonYear"),
                        "format": m.get("format"),
                        "genres": m.get("genres", [])[:4],
                        "studio": (m.get("studios", {}).get("nodes") or [{}])[0].get("name", "Studio"),
                        "trailer": f"https://www.youtube.com/watch?v={m['trailer']['id']}" if m.get("trailer") and m["trailer"].get("site") == "youtube" else None,
                    }
                    for m in items
                ]
        except Exception:
            pass

        jikan = os.environ.get("JIKAN_API_URL", "").strip()
        if jikan:
            try:
                data = _http_json(f"{jikan}/top/anime?limit={limit}&sfw=true").get("data", [])
                return [
                    {
                        "id": a["mal_id"],
                        "source": "jikan",
                        "title": a.get("title_english") or a.get("title"),
                        "native_title": a.get("title_japanese"),
                        "synopsis": (a.get("synopsis") or "")[:260],
                        "cover": a.get("images", {}).get("jpg", {}).get("large_image_url"),
                        "banner": a.get("trailer", {}).get("images", {}).get("maximum_image_url") or a.get("images", {}).get("jpg", {}).get("large_image_url"),
                        "score": a.get("score") or 8.0,
                        "episodes": a.get("episodes"),
                        "year": a.get("year"),
                        "format": a.get("type"),
                        "genres": [g["name"] for g in a.get("genres", [])[:4]],
                        "studio": (a.get("studios") or [{}])[0].get("name", "Studio"),
                        "trailer": a.get("trailer", {}).get("url"),
                    }
                    for a in data
                ]
            except Exception:
                pass
        return []

    return _cached(f"trending:{limit}", 600, _load)


def get_seasonal_upcoming(mode: str = "upcoming", limit: int = 12) -> list[dict[str, Any]]:
    def _load():
        status_val = "NOT_YET_RELEASED" if mode == "upcoming" else "RELEASING"
        q = """
        query ($perPage: Int, $status: MediaStatus) {
          Page(page: 1, perPage: $perPage) {
            media(type: ANIME, status: $status, sort: POPULARITY_DESC, isAdult: false) {
              id
              title { romaji english }
              description(asHtml: false)
              coverImage { extraLarge large }
              averageScore
              episodes
              status
              genres
              studios(isMain: true) { nodes { name } }
            }
          }
        }
        """
        try:
            res = _anilist_query(q, {"perPage": limit, "status": status_val})
            items = res.get("data", {}).get("Page", {}).get("media", [])
            if items:
                return [
                    {
                        "id": m["id"],
                        "source": "anilist",
                        "title": m["title"].get("english") or m["title"].get("romaji"),
                        "synopsis": (m.get("description") or "Upcoming seasonal release.").replace("<br>", " ").replace("<i>", "").replace("</i>", "")[:220],
                        "cover": m["coverImage"].get("extraLarge") or m["coverImage"].get("large"),
                        "score": round((m.get("averageScore") or 0) / 10, 1) if m.get("averageScore") else "TBA",
                        "episodes": m.get("episodes") or "TBA",
                        "status": m.get("status"),
                        "genres": m.get("genres", [])[:3],
                        "studio": (m.get("studios", {}).get("nodes") or [{}])[0].get("name", "Studio"),
                    }
                    for m in items
                ]
        except Exception:
            pass

        jikan = os.environ.get("JIKAN_API_URL", "").strip()
        if not jikan:
            return []
        endpoint = "seasons/upcoming" if mode == "upcoming" else "seasons/now"
        try:
            data = _http_json(f"{jikan}/{endpoint}?limit={limit}&sfw=true").get("data", [])
            return [
                {
                    "id": a["mal_id"],
                    "source": "jikan",
                    "title": a.get("title_english") or a.get("title"),
                    "synopsis": (a.get("synopsis") or "Upcoming seasonal release.")[:220],
                    "cover": a.get("images", {}).get("jpg", {}).get("large_image_url"),
                    "score": a.get("score") or "TBA",
                    "episodes": a.get("episodes") or "TBA",
                    "status": a.get("status"),
                    "genres": [g["name"] for g in a.get("genres", [])[:3]],
                    "studio": (a.get("studios") or [{}])[0].get("name", "Studio"),
                }
                for a in data
            ]
        except Exception:
            return []

    return _cached(f"seasonal:{mode}:{limit}", 600, _load)


def get_schedule(day: str = "monday") -> list[dict[str, Any]]:
    def _load():
        jikan = os.environ.get("JIKAN_API_URL", "").strip()
        items = []
        if jikan:
            try:
                data = _http_json(f"{jikan}/schedules?filter={urllib.parse.quote(day.lower())}&limit=12&sfw=true").get("data", [])
                for a in data:
                    items.append({
                        "id": a["mal_id"],
                        "title": a.get("title_english") or a.get("title"),
                        "time": a.get("broadcast", {}).get("time") or "TBA",
                        "timezone": a.get("broadcast", {}).get("timezone") or "JST",
                        "cover": a.get("images", {}).get("jpg", {}).get("image_url"),
                        "score": a.get("score") or "N/A",
                        "episodes": a.get("episodes") or "?",
                    })
            except Exception:
                pass
        if not items:
            sched = os.environ.get("ANIMESCHEDULE_API_URL", "").strip()
            if sched:
                try:
                    data = _http_json(f"{sched}/timetables/sub?tz=UTC")
                    if isinstance(data, list):
                        for a in data[:12]:
                            items.append({
                                "id": a.get("route"),
                                "title": a.get("title"),
                                "time": a.get("episodeDate", "")[:16],
                                "timezone": "UTC",
                                "cover": "",
                                "score": "Live",
                                "episodes": a.get("episodeNumber", "?"),
                            })
                except Exception:
                    pass
        return items

    return _cached(f"schedule:{day.lower()}", 600, _load)


def search_all(query: str, kind: str = "anime") -> dict[str, Any]:
    q_enc = urllib.parse.quote(query)

    def _load():
        results: dict[str, Any] = {"query": query, "kind": kind, "items": []}
        if kind == "manga":
            mangadex = os.environ.get("MANGADEX_API_URL", "").strip()
            if mangadex:
                try:
                    data = _http_json(f"{mangadex}/manga?title={q_enc}&limit=12&contentRating[]=safe&contentRating[]=suggestive&includes[]=cover_art").get("data", [])
                    for m in data:
                        attrs = m.get("attributes", {})
                        title_map = attrs.get("title", {})
                        title = title_map.get("en") or next(iter(title_map.values()), "Untitled")
                        cover_file = ""
                        for rel in m.get("relationships", []):
                            if rel.get("type") == "cover_art":
                                cover_file = rel.get("attributes", {}).get("fileName", "")
                        cover_url = f"https://uploads.mangadex.org/covers/{m['id']}/{cover_file}.256.jpg" if cover_file else ""
                        results["items"].append({
                            "id": m["id"],
                            "source": "mangadex",
                            "title": title,
                            "synopsis": (attrs.get("description", {}).get("en") or "")[:200],
                            "cover": cover_url,
                            "year": attrs.get("year"),
                            "status": attrs.get("status"),
                        })
                    return results
                except Exception:
                    pass

        if kind == "kitsu":
            kitsu = os.environ.get("KITSU_API_URL", "").strip()
            if kitsu:
                try:
                    data = _http_json(f"{kitsu}/anime?filter[text]={q_enc}&page[limit]=12").get("data", [])
                    for a in data:
                        attrs = a.get("attributes", {})
                        results["items"].append({
                            "id": a["id"],
                            "source": "kitsu",
                            "title": attrs.get("canonicalTitle"),
                            "synopsis": (attrs.get("synopsis") or "")[:200],
                            "cover": attrs.get("posterImage", {}).get("medium"),
                            "score": attrs.get("averageRating"),
                            "episodes": attrs.get("episodeCount"),
                        })
                    return results
                except Exception:
                    pass

        if kind == "shikimori":
            shiki = os.environ.get("SHIKIMORI_API_URL", "").strip()
            if shiki:
                try:
                    data = _http_json(f"{shiki}/animes?search={q_enc}&limit=12")
                    for a in data:
                        results["items"].append({
                            "id": a["id"],
                            "source": "shikimori",
                            "title": a.get("name"),
                            "synopsis": f"Episodes: {a.get('episodes', '?')} · Status: {a.get('status', '')}",
                            "cover": f"https://shikimori.one{a.get('image', {}).get('preview', '')}",
                            "score": a.get("score"),
                        })
                    return results
                except Exception:
                    pass

        # Default Jikan search (supports anime, manga, characters)
        jikan = os.environ.get("JIKAN_API_URL", "").strip()
        if jikan:
            ep = "characters" if kind == "character" else ("manga" if kind == "manga" else "anime")
            try:
                data = _http_json(f"{jikan}/{ep}?q={q_enc}&limit=12&sfw=true").get("data", [])
                for a in data:
                    results["items"].append({
                        "id": a.get("mal_id"),
                        "source": "jikan",
                        "title": a.get("name") or a.get("title_english") or a.get("title"),
                        "synopsis": (a.get("about") or a.get("synopsis") or "")[:220],
                        "cover": a.get("images", {}).get("jpg", {}).get("large_image_url") or a.get("images", {}).get("jpg", {}).get("image_url"),
                        "score": a.get("score") or a.get("favorites"),
                        "episodes": a.get("episodes") or a.get("chapters"),
                    })
            except Exception:
                pass
        return results

    return _cached(f"search:{kind}:{query.lower()}", 300, _load)


def get_ghibli_films() -> list[dict[str, Any]]:
    def _load():
        url = os.environ.get("GHIBLI_API_URL", "").strip()
        if not url:
            return []
        try:
            data = _http_json(f"{url}/films?limit=12")
            return [
                {
                    "id": f["id"],
                    "title": f["title"],
                    "original_title": f.get("original_title"),
                    "director": f.get("director"),
                    "release_date": f.get("release_date"),
                    "score": f.get("rt_score"),
                    "cover": f.get("image"),
                    "banner": f.get("movie_banner"),
                    "synopsis": (f.get("description") or "")[:200],
                }
                for f in data
            ]
        except Exception:
            return []

    return _cached("ghibli", 3600, _load)


def get_quote() -> dict[str, str]:
    url = os.environ.get("ANIMECHAN_API_URL", "").strip()
    if url:
        try:
            res = _http_json(f"{url}/quotes/random", timeout=3)
            d = res.get("data", res)
            return {
                "quote": d.get("content") or d.get("quote") or "Whatever you lose, you'll find it again.",
                "character": d.get("character", {}).get("name") if isinstance(d.get("character"), dict) else (d.get("character") or "Kenshin Himura"),
                "anime": d.get("anime", {}).get("name") if isinstance(d.get("anime"), dict) else (d.get("anime") or "Rurouni Kenshin"),
            }
        except Exception:
            pass
    return {
        "quote": "A lesson without pain is meaningless. For you cannot gain something without sacrificing something else in return.",
        "character": "Edward Elric",
        "anime": "Fullmetal Alchemist: Brotherhood",
    }


def _fetch_single_gallery_source(source: str, tag: str) -> list[dict[str, str]]:
    safe_tag = urllib.parse.quote(tag.lower())
    items: list[dict[str, str]] = []
    try:
        if source == "waifu_pics":
            base = os.environ.get("WAIFU_PICS_API_URL", "").strip()
            if base:
                valid_wp = {"waifu", "neko", "shinobu", "megumin", "bully", "cuddle", "cry", "hug", "awoo", "kiss", "lick", "pat", "smug", "bonk", "yeet", "blush", "smile", "wave", "highfive", "handhold", "nom", "bite", "glomp", "slap", "kill", "kick", "happy", "wink", "poke", "dance", "cringe"}
                wp_tag = safe_tag if safe_tag in valid_wp else "waifu"
                many_url = base.replace("/sfw", "/many/sfw") + f"/{wp_tag}"
                try:
                    res = _http_json(many_url, method="POST", body={}, timeout=6)
                    for u in res.get("files", [])[:12]:
                        items.append({"url": u, "source": "Waifu.pics", "artist": wp_tag})
                except Exception:
                    res = _http_json(f"{base}/{wp_tag}", timeout=5)
                    if res.get("url"):
                        items.append({"url": res["url"], "source": "Waifu.pics", "artist": wp_tag})
        elif source == "waifu_im":
            base = os.environ.get("WAIFU_IM_API_URL", "").strip()
            if base:
                res = _http_json(f"{base}/search?is_nsfw=false&many=true", timeout=6)
                for img in res.get("images", [])[:12]:
                    items.append({"url": img["url"], "source": "Waifu.im", "artist": (img.get("artist") or {}).get("name", "Community")})
        elif source == "nekos_best":
            base = os.environ.get("NEKOS_BEST_API_URL", "").strip()
            if base:
                valid_nb = {"neko", "waifu", "husbando", "kitsune", "hug", "pat", "smile", "wave", "wink", "blush", "dance", "happy", "cuddle", "cry"}
                nb_tag = safe_tag if safe_tag in valid_nb else "neko"
                res = _http_json(f"{base}/{nb_tag}?amount=12", timeout=6)
                for img in res.get("results", []):
                    items.append({"url": img["url"], "source": "Nekos.best", "artist": img.get("artist_name") or img.get("anime_name") or "SFW"})
        elif source == "nekos_life":
            base = os.environ.get("NEKOS_LIFE_API_URL", "").strip()
            if base:
                res = _http_json(f"{base}/img/{safe_tag}", timeout=5)
                if res.get("url"):
                    items.append({"url": res["url"], "source": "Nekos.life", "artist": tag})
        elif source == "danbooru":
            base = os.environ.get("DANBOORU_API_URL", "").strip()
            if base:
                res = _http_json(f"{base}/posts.json?tags=rating:general+{safe_tag}&limit=20", timeout=6)
                for p in res:
                    u = p.get("large_file_url") or p.get("file_url") or ""
                    if u and not u.lower().endswith((".mp4", ".webm", ".zip")):
                        items.append({"url": u, "source": "Danbooru Safe", "artist": p.get("tag_string_artist") or tag})
                        if len(items) >= 12:
                            break
        elif source == "konachan":
            base = os.environ.get("KONACHAN_API_URL", "").strip()
            if base:
                res = _http_json(f"{base}/post.json?tags=rating:safe+{safe_tag}&limit=12", timeout=6)
                for p in res:
                    u = p.get("sample_url") or p.get("file_url") or ""
                    if u:
                        if u.startswith("//"):
                            u = "https:" + u
                        items.append({"url": u, "source": "Konachan Safe", "artist": p.get("author") or "Wallpaper"})
        elif source == "zerochan":
            base = os.environ.get("ZEROCHAN_API_URL", "").strip()
            if base:
                res = _http_json(f"{base}/{urllib.parse.quote(tag)}?json&l=12", timeout=6)
                for p in res.get("items", []):
                    u = p.get("thumbnail") or ""
                    if u:
                        if u.startswith("//"):
                            u = "https:" + u
                        items.append({"url": u, "source": "Zerochan", "artist": p.get("tag") or tag})
        elif source == "wallhaven":
            base = os.environ.get("WALLHAVEN_API_URL", "").strip()
            key = os.environ.get("WALLHAVEN_API_KEY", "").strip()
            if base:
                key_q = f"&apikey={key}" if key else ""
                res = _http_json(f"{base}/search?q={safe_tag}&categories=010&purity=100&sorting=toplist{key_q}", timeout=6)
                for p in res.get("data", [])[:12]:
                    if p.get("path"):
                        items.append({"url": p["path"], "source": "Wallhaven", "artist": p.get("resolution", "HD")})
    except Exception:
        pass
    return items


def get_gallery(source: str = "all", tag: str = "anime") -> list[dict[str, str]]:
    def _load():
        if source != "all":
            return _fetch_single_gallery_source(source, tag)
        from concurrent.futures import ThreadPoolExecutor
        plan = [
            ("wallhaven", tag),
            ("konachan", "scenery" if tag == "anime" else tag),
            ("nekos_best", "neko" if tag == "anime" else "waifu"),
            ("waifu_im", "waifu"),
            ("danbooru", "scenery" if tag == "anime" else tag),
            ("waifu_pics", "waifu"),
        ]
        combined: list[dict[str, str]] = []
        with ThreadPoolExecutor(max_workers=6) as pool:
            for res in pool.map(lambda pair: _fetch_single_gallery_source(pair[0], pair[1]), plan):
                combined.extend(res[:6])
        return combined[:28]

    return _cached(f"gallery:{source}:{tag.lower()}", 300, _load)


def get_anime_themes(query: str = "") -> list[dict[str, Any]]:
    def _load():
        base = os.environ.get("ANIMETHEMES_API_URL", "").strip()
        if base:
            try:
                q_part = f"&filter[name]={urllib.parse.quote(query)}" if query else ""
                res = _http_json(f"{base}/anime?include=animethemes.animethemeentries.videos,animethemes.song&page[size]=10{q_part}", timeout=6)
                out = []
                for a in res.get("anime", []):
                    for t in a.get("animethemes", [])[:2]:
                        song = t.get("song") or {}
                        entries = t.get("animethemeentries") or []
                        videos = entries[0].get("videos") if entries else []
                        video_url = videos[0].get("link") if videos else None
                        out.append({
                            "anime": a.get("name"),
                            "slug": t.get("slug"),
                            "type": t.get("type"),
                            "song": song.get("title") or "Opening / Ending",
                            "video": video_url,
                        })
                if out:
                    return out[:12]
            except Exception:
                pass

        # Reliable fallback via AniList (official YouTube PVs/Themes) + Jikan themes
        q_gql = """
        query ($search: String, $perPage: Int) {
          Page(page: 1, perPage: $perPage) {
            media(type: ANIME, search: $search, sort: TRENDING_DESC, isAdult: false) {
              id
              title { romaji english }
              coverImage { large }
              trailer { id site }
              studios(isMain: true) { nodes { name } }
            }
          }
        }
        """
        try:
            variables = {"perPage": 12}
            if query.strip():
                variables["search"] = query.strip()
            res = _anilist_query(q_gql, variables)
            items = res.get("data", {}).get("Page", {}).get("media", [])
            out = []
            for m in items:
                title = m["title"].get("english") or m["title"].get("romaji")
                tr = m.get("trailer")
                yt_id = tr["id"] if tr and tr.get("site") == "youtube" else None
                studio = (m.get("studios", {}).get("nodes") or [{}])[0].get("name", "Anime OST")
                out.append({
                    "anime": title,
                    "slug": "OP / PV",
                    "type": "Theme & PV",
                    "song": f"{title} — Official Theme / PV ({studio})",
                    "cover": m["coverImage"].get("large"),
                    "youtube_id": yt_id,
                    "youtube_search": f"https://www.youtube.com/results?search_query={urllib.parse.quote(title + ' anime opening')}",
                })
            return out
        except Exception:
            return []

    return _cached(f"themes:{query.lower()}", 600, _load)


def trace_scene(image_url: str) -> dict[str, Any]:
    base = os.environ.get("TRACE_MOE_API_URL", "").strip()
    if not base:
        return {"error": "Scene search service not configured."}
    try:
        res = _http_json(f"{base}/search?anilistInfo&url={urllib.parse.quote(image_url, safe='')}", timeout=15)
        matches = []
        for r in res.get("result", [])[:5]:
            info = r.get("anilist", {})
            title = info.get("title", {}).get("english") or info.get("title", {}).get("romaji") or r.get("filename")
            matches.append({
                "title": title,
                "episode": r.get("episode"),
                "from_sec": round(r.get("from", 0), 1),
                "to_sec": round(r.get("to", 0), 1),
                "similarity": round(r.get("similarity", 0) * 100, 1),
                "video": r.get("video"),
                "image": r.get("image"),
            })
        return {"matches": matches}
    except Exception as exc:
        return {"error": str(exc), "matches": []}


def get_anime_detail(anime_id: str, source: str = "anilist") -> dict[str, Any]:
    def _load():
        if source == "anilist":
            q = """
            query ($id: Int) {
              Media(id: $id, type: ANIME) {
                id
                title { romaji english native }
                description(asHtml: false)
                coverImage { extraLarge large }
                bannerImage
                averageScore
                episodes
                duration
                status
                season
                seasonYear
                format
                genres
                trailer { id site }
                studios(isMain: true) { nodes { name } }
                streamingEpisodes { title thumbnail url site }
                externalLinks { url site }
                characters(perPage: 6, sort: ROLE) {
                  nodes { name { full } image { medium } }
                }
              }
            }
            """
            try:
                res = _anilist_query(q, {"id": int(anime_id)})
                m = res.get("data", {}).get("Media")
                if m:
                    return {
                        "id": m["id"],
                        "source": "anilist",
                        "title": m["title"].get("english") or m["title"].get("romaji"),
                        "native_title": m["title"].get("native"),
                        "synopsis": (m.get("description") or "").replace("<br>", " ").replace("<i>", "").replace("</i>", ""),
                        "cover": m["coverImage"].get("extraLarge") or m["coverImage"].get("large"),
                        "banner": m.get("bannerImage") or m["coverImage"].get("extraLarge"),
                        "score": round((m.get("averageScore") or 80) / 10, 1),
                        "episodes": m.get("episodes"),
                        "duration": m.get("duration"),
                        "status": m.get("status"),
                        "year": m.get("seasonYear"),
                        "format": m.get("format"),
                        "genres": m.get("genres", []),
                        "studio": (m.get("studios", {}).get("nodes") or [{}])[0].get("name", "Studio"),
                        "trailer": f"https://www.youtube.com/watch?v={m['trailer']['id']}" if m.get("trailer") and m["trailer"].get("site") == "youtube" else None,
                        "episodes_list": m.get("streamingEpisodes", [])[:24],
                        "watch_links": [l for l in m.get("externalLinks", []) if l.get("site") in ("Crunchyroll", "Netflix", "YouTube", "Hulu", "Amazon", "Disney Plus", "Bilibili")][:6],
                        "characters": [{"name": c["name"]["full"], "image": c["image"]["medium"]} for c in m.get("characters", {}).get("nodes", [])],
                    }
            except Exception:
                pass
        jikan = os.environ.get("JIKAN_API_URL", "").strip()
        if jikan:
            try:
                a = _http_json(f"{jikan}/anime/{urllib.parse.quote(str(anime_id))}/full", timeout=8).get("data", {})
                if a:
                    return {
                        "id": a.get("mal_id"),
                        "source": "jikan",
                        "title": a.get("title_english") or a.get("title"),
                        "native_title": a.get("title_japanese"),
                        "synopsis": a.get("synopsis") or "",
                        "cover": a.get("images", {}).get("jpg", {}).get("large_image_url"),
                        "banner": a.get("trailer", {}).get("images", {}).get("maximum_image_url"),
                        "score": a.get("score") or "TBA",
                        "episodes": a.get("episodes") or "TBA",
                        "status": a.get("status"),
                        "year": a.get("year"),
                        "format": a.get("type"),
                        "genres": [g["name"] for g in a.get("genres", [])],
                        "studio": (a.get("studios") or [{}])[0].get("name", "Studio"),
                        "trailer": a.get("trailer", {}).get("url"),
                        "characters": [],
                    }
            except Exception:
                pass
        return {}

    return _cached(f"detail:{source}:{anime_id}", 900, _load)


def get_anime_movies(limit: int = 10) -> list[dict[str, Any]]:
    def _load():
        q = """
        query ($perPage: Int) {
          Page(page: 1, perPage: $perPage) {
            media(type: ANIME, format: MOVIE, sort: SCORE_DESC, isAdult: false) {
              id
              title { romaji english }
              description(asHtml: false)
              coverImage { extraLarge large }
              averageScore
              episodes
              seasonYear
              genres
              studios(isMain: true) { nodes { name } }
              trailer { id site }
            }
          }
        }
        """
        try:
            res = _anilist_query(q, {"perPage": limit})
            items = res.get("data", {}).get("Page", {}).get("media", [])
            if items:
                return [
                    {
                        "id": m["id"],
                        "source": "anilist",
                        "title": m["title"].get("english") or m["title"].get("romaji"),
                        "synopsis": (m.get("description") or "").replace("<br>", " ").replace("<i>", "").replace("</i>", "")[:220],
                        "cover": m["coverImage"].get("extraLarge") or m["coverImage"].get("large"),
                        "score": round((m.get("averageScore") or 80) / 10, 1),
                        "episodes": "Movie",
                        "year": m.get("seasonYear"),
                        "genres": m.get("genres", [])[:3],
                        "studio": (m.get("studios", {}).get("nodes") or [{}])[0].get("name", "Studio"),
                        "trailer": f"https://www.youtube.com/watch?v={m['trailer']['id']}" if m.get("trailer") and m["trailer"].get("site") == "youtube" else None,
                    }
                    for m in items
                ]
        except Exception:
            pass
        return []

    return _cached(f"movies:{limit}", 1800, _load)


def get_bootstrap_data() -> dict[str, Any]:
    """Parallel fetch for initial homepage load (1 fast request)."""
    from concurrent.futures import ThreadPoolExecutor

    def _load():
        with ThreadPoolExecutor(max_workers=6) as pool:
            f_tr = pool.submit(get_trending_anime, 10)
            f_air = pool.submit(get_seasonal_upcoming, "now", 10)
            f_up = pool.submit(get_seasonal_upcoming, "upcoming", 10)
            f_mv = pool.submit(get_anime_movies, 10)
            f_gh = pool.submit(get_ghibli_films)
            f_qt = pool.submit(get_quote)
            return {
                "trending": f_tr.result(),
                "airing": f_air.result(),
                "upcoming": f_up.result(),
                "movies": f_mv.result(),
                "ghibli": f_gh.result(),
                "quote": f_qt.result(),
            }

    return _cached("bootstrap_v2", 300, _load)


def get_manga_chapters(manga_id: str) -> list[dict[str, Any]]:
    base = os.environ.get("MANGADEX_API_URL", "").strip()
    if not base or not manga_id:
        return []

    def _load():
        try:
            url = f"{base}/manga/{urllib.parse.quote(manga_id)}/feed?translatedLanguage[]=en&order[chapter]=desc&limit=20&contentRating[]=safe&contentRating[]=suggestive"
            data = _http_json(url, timeout=10).get("data", [])
            return [
                {
                    "id": c["id"],
                    "chapter": c.get("attributes", {}).get("chapter") or "?",
                    "title": c.get("attributes", {}).get("title") or "Chapter",
                    "pages": c.get("attributes", {}).get("pages", 0),
                }
                for c in data
                if c.get("attributes", {}).get("pages", 0) > 0
            ]
        except Exception:
            return []

    return _cached(f"manga_ch:{manga_id}", 600, _load)


def get_manga_pages(chapter_id: str) -> list[str]:
    base = os.environ.get("MANGADEX_API_URL", "").strip()
    if not base or not chapter_id:
        return []
    try:
        res = _http_json(f"{base}/at-home/server/{urllib.parse.quote(chapter_id)}", timeout=10)
        host = res.get("baseUrl", "")
        ch = res.get("chapter", {})
        h = ch.get("hash", "")
        files = ch.get("dataSaver") or ch.get("data") or []
        mode = "data-saver" if ch.get("dataSaver") else "data"
        return [f"{host}/{mode}/{h}/{f}" for f in files[:30]] if host and h else []
    except Exception:
        return []


def get_random_anime() -> dict[str, Any]:
    jikan = os.environ.get("JIKAN_API_URL", "").strip()
    if jikan:
        try:
            a = _http_json(f"{jikan}/random/anime?sfw=true", timeout=8).get("data", {})
            if a:
                return {
                    "id": a.get("mal_id"),
                    "source": "jikan",
                    "title": a.get("title_english") or a.get("title"),
                    "synopsis": (a.get("synopsis") or "No synopsis available.")[:300],
                    "cover": a.get("images", {}).get("jpg", {}).get("large_image_url"),
                    "score": a.get("score") or "TBA",
                    "episodes": a.get("episodes") or "TBA",
                    "genres": [g["name"] for g in a.get("genres", [])[:4]],
                    "studio": (a.get("studios") or [{}])[0].get("name", "Studio"),
                    "trailer": a.get("trailer", {}).get("url"),
                }
        except Exception:
            pass
    trending = get_trending_anime(10)
    import random
    return random.choice(trending) if trending else {}


def get_watch_hub() -> list[dict[str, Any]]:
    """Return trending anime with official streaming episodes, YouTube PVs, and legal platform links."""
    def _load():
        q = """
        query {
          Page(page: 1, perPage: 12) {
            media(type: ANIME, sort: TRENDING_DESC, isAdult: false) {
              id
              title { romaji english }
              coverImage { large }
              bannerImage
              averageScore
              episodes
              trailer { id site }
              streamingEpisodes { title thumbnail url site }
              externalLinks { url site }
            }
          }
        }
        """
        try:
            res = _anilist_query(q)
            items = res.get("data", {}).get("Page", {}).get("media", [])
            out = []
            for m in items:
                title = m["title"].get("english") or m["title"].get("romaji")
                tr = m.get("trailer")
                yt_id = tr["id"] if tr and tr.get("site") == "youtube" else None
                eps = m.get("streamingEpisodes", [])[:12]
                links = [l for l in m.get("externalLinks", []) if l.get("site") in ("Crunchyroll", "Netflix", "YouTube", "Hulu", "Amazon", "Disney Plus")]
                if yt_id or eps or links:
                    out.append({
                        "id": m["id"],
                        "source": "anilist",
                        "title": title,
                        "cover": m["coverImage"].get("large"),
                        "banner": m.get("bannerImage") or m["coverImage"].get("large"),
                        "score": round((m.get("averageScore") or 80) / 10, 1),
                        "episodes": m.get("episodes") or "?",
                        "youtube_id": yt_id,
                        "episodes_list": eps,
                        "watch_links": links[:4],
                    })
            return out
        except Exception:
            return []

    return _cached("watch_hub", 600, _load)

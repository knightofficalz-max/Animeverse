const { useEffect, useState, useRef } = window.React;
const { createRoot } = window.ReactDOM;
const html = window.htm.bind(window.React.createElement);

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const GALLERY_SOURCES = [
  { id: 'all', label: 'All APIs', tag: 'anime' },
  { id: 'wallhaven', label: 'Wallhaven HD', tag: 'anime' },
  { id: 'konachan', label: 'Konachan Safe', tag: 'scenery' },
  { id: 'danbooru', label: 'Danbooru Safe', tag: 'scenery' },
  { id: 'zerochan', label: 'Zerochan', tag: 'Tanjiro' },
  { id: 'nekos_best', label: 'Nekos.best', tag: 'neko' },
  { id: 'waifu_pics', label: 'Waifu.pics', tag: 'waifu' },
  { id: 'waifu_im', label: 'Waifu.im', tag: 'waifu' },
];
const WALLPAPER_CATEGORIES = [
  { label: 'All Wallpapers', source: 'all', tag: 'anime' },
  { label: 'Tanjiro / Demon Slayer', source: 'wallhaven', tag: 'tanjiro' },
  { label: 'Monochrome / B&W', source: 'wallhaven', tag: 'monochrome anime' },
  { label: 'Anime Scenery', source: 'konachan', tag: 'scenery' },
  { label: 'Cyberpunk', source: 'wallhaven', tag: 'cyberpunk anime' },
  { label: 'Studio Ghibli Art', source: 'wallhaven', tag: 'studio ghibli' },
  { label: 'Night Sky', source: 'danbooru', tag: 'night_sky' },
];
const KNIGHT_SITES = [
  { name: 'Knight LTD', url: 'https://knightltd.cyou/' },
  { name: 'KairoSEO', url: 'https://kairoseo.knightltd.cyou/' },
  { name: 'PromptEdge', url: 'https://promptedge.knightltd.cyou/' },
  { name: 'TempMail', url: 'https://tempmail.knightltd.cyou/' },
  { name: 'KairoTyper', url: 'https://kairotyper.knightltd.cyou/' },
  { name: 'KairoHub', url: 'https://kairohub.knightltd.cyou/' },
  { name: 'KairoPlay', url: 'https://kairoplay.knightltd.cyou/' },
  { name: 'KairoVaani', url: 'https://kairovaani.knightltd.cyou/' },
];

const FALLBACK_IMG = '/assets/og-cover.jpg';

async function api(path, opts = {}) {
  try {
    const res = await fetch(path, opts);
    return await res.json();
  } catch {
    return {};
  }
}

function parseRoute(pathname) {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  if (clean === '/wallpapers') return { tab: 'wallpapers', wpSlug: '' };
  if (clean.startsWith('/wallpapers/')) {
    return { tab: 'wallpapers', wpSlug: decodeURIComponent(clean.slice('/wallpapers/'.length)) };
  }
  const map = {
    '/': 'discover',
    '/discover': 'discover',
    '/watch': 'watch',
    '/schedule': 'schedule',
    '/search': 'search',
    '/gallery': 'gallery',
    '/music': 'music',
    '/scene-search': 'scene',
    '/blogs': 'blogs',
    '/watchlist': 'watchlist',
    '/privacy-policy': 'privacy',
    '/terms': 'terms',
    '/sitemap': 'sitemap',
    '/feedback': 'feedback',
    '/contact': 'contact',
  };
  return { tab: map[clean] || 'discover', wpSlug: '' };
}

const TAB_TO_ROUTE = {
  discover: '/',
  wallpapers: '/wallpapers',
  watch: '/watch',
  schedule: '/schedule',
  search: '/search',
  gallery: '/gallery',
  music: '/music',
  scene: '/scene-search',
  blogs: '/blogs',
  watchlist: '/watchlist',
  privacy: '/privacy-policy',
  terms: '/terms',
  sitemap: '/sitemap',
  feedback: '/feedback',
  contact: '/contact',
};

const KNOWN_WP_CATS = new Set([
  'demon-slayer', 'anime-characters', 'ghibli-aesthetic', 'christmas-winter',
  'sakura-japan', 'cyberpunk-scifi', 'pixel-retro', 'landscapes',
  'dark-minimal', 'linux-coding', 'anime-art',
]);

function handleImgError(e) {
  if (e.currentTarget.dataset.fallbackDone) return;
  e.currentTarget.dataset.fallbackDone = '1';
  e.currentTarget.src = FALLBACK_IMG;
}

function App() {
  const initialRoute = parseRoute(window.location.pathname);
  const initialParams = new URLSearchParams(window.location.search);

  const [tab, setTab] = useState(initialRoute.tab);
  const [trending, setTrending] = useState([]);
  const [airing, setAiring] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [movies, setMovies] = useState([]);
  const [ghibli, setGhibli] = useState([]);
  const [genreFilter, setGenreFilter] = useState('All');
  const [quote, setQuote] = useState(null);
  const [slide, setSlide] = useState(0);

  // Local 600+ Wallpaper Vault state
  const [wpPreview, setWpPreview] = useState([]);
  const [wpTotalAll, setWpTotalAll] = useState(0);
  const [wpFacets, setWpFacets] = useState({ categories: [], popular_searches: [], aspects: {}, resolutions: {} });
  const [wpItems, setWpItems] = useState([]);
  const [wpTotal, setWpTotal] = useState(0);
  const [wpHasMore, setWpHasMore] = useState(false);
  const [wpLoading, setWpLoading] = useState(false);
  const [wpQuery, setWpQuery] = useState(() => {
    const pq = initialParams.get('q') || '';
    if (pq && initialRoute.tab === 'wallpapers') return pq;
    if (initialRoute.wpSlug && !KNOWN_WP_CATS.has(initialRoute.wpSlug)) return initialRoute.wpSlug.replace(/-/g, ' ');
    return '';
  });
  const [wpCat, setWpCat] = useState(() => (initialRoute.wpSlug && KNOWN_WP_CATS.has(initialRoute.wpSlug) ? initialRoute.wpSlug : (initialParams.get('category') || 'all')));
  const [wpAspect, setWpAspect] = useState(() => initialParams.get('aspect') || 'all');
  const [wpRes, setWpRes] = useState(() => initialParams.get('res') || 'all');
  const [wpSort, setWpSort] = useState('relevance');
  const [wpOffset, setWpOffset] = useState(0);
  const [copiedId, setCopiedId] = useState('');

  // Multi-API Search state
  const [searchQ, setSearchQ] = useState(() => initialRoute.tab === 'search' ? (initialParams.get('q') || '') : '');
  const [searchKind, setSearchKind] = useState(() => initialParams.get('kind') || 'anime');
  const [searchResults, setSearchResults] = useState([]);
  const [searchWallHits, setSearchWallHits] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchBusy, setSearchBusy] = useState(false);

  const [day, setDay] = useState(() => {
    const d = new Date().toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase();
    return DAYS.includes(d) ? d : 'monday';
  });
  const [schedule, setSchedule] = useState([]);

  // Live API Gallery state
  const [galSource, setGalSource] = useState('all');
  const [galTag, setGalTag] = useState('anime');
  const [galCat, setGalCat] = useState('All Wallpapers');
  const [gallery, setGallery] = useState([]);
  const [galLoading, setGalLoading] = useState(false);

  const [musicQ, setMusicQ] = useState('');
  const [themes, setThemes] = useState([]);
  const [watchItems, setWatchItems] = useState([]);
  const [activeStream, setActiveStream] = useState(null);

  const [sceneUrl, setSceneUrl] = useState('');
  const [sceneMatches, setSceneMatches] = useState([]);
  const [sceneErr, setSceneErr] = useState('');
  const [sceneLoading, setSceneLoading] = useState(false);

  const [blogs, setBlogs] = useState([]);
  const [blogCat, setBlogCat] = useState('All');
  const [blogSearch, setBlogSearch] = useState('');

  const [activeMedia, setActiveMedia] = useState(null);
  const [activeWall, setActiveWall] = useState(null);
  const [activeWallRelated, setActiveWallRelated] = useState([]);
  const [activeTrailer, setActiveTrailer] = useState(null);
  const [mangaChapters, setMangaChapters] = useState([]);
  const [mangaPages, setMangaPages] = useState([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [watchlist, setWatchlist] = useState(() => {
    try { return JSON.parse(localStorage.getItem('av_watchlist') || '[]'); } catch { return []; }
  });

  const wpInputRef = useRef(null);

  const toggleWatchlist = (e, item) => {
    if (e) e.stopPropagation();
    setWatchlist((prev) => {
      const exists = prev.some((w) => String(w.id) === String(item.id) && w.title === item.title);
      const next = exists ? prev.filter((w) => !(String(w.id) === String(item.id) && w.title === item.title)) : [item, ...prev].slice(0, 40);
      try { localStorage.setItem('av_watchlist', JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const isSaved = (item) => watchlist.some((w) => String(w.id) === String(item.id) && w.title === item.title);

  const [fbRating, setFbRating] = useState('5');
  const [fbCat, setFbCat] = useState('UI / Design');
  const [fbMsg, setFbMsg] = useState('');
  const [fbStatus, setFbStatus] = useState('');

  const [ctName, setCtName] = useState('');
  const [ctEmail, setCtEmail] = useState('');
  const [ctSubj, setCtSubj] = useState('');
  const [ctMsg, setCtMsg] = useState('');
  const [ctStatus, setCtStatus] = useState('');

  const navigate = (nextTab, customUrl = '') => {
    setTab(nextTab);
    const targetUrl = customUrl || TAB_TO_ROUTE[nextTab] || '/';
    if (window.location.pathname + window.location.search !== targetUrl) {
      window.history.pushState({}, '', targetUrl);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openWallpaperSearch = (queryStr, cat = 'all') => {
    setWpQuery(queryStr || '');
    setWpCat(cat || 'all');
    setWpOffset(0);
    setActiveWall(null);
    const slug = (queryStr || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const url = queryStr && slug ? `/wallpapers/${slug}` : (cat && cat !== 'all' ? `/wallpapers/${cat}` : '/wallpapers');
    navigate('wallpapers', url);
  };

  const openWallpaperDetail = async (wall) => {
    if (!wall) return;
    setActiveWall(wall);
    setActiveWallRelated([]);
    if (wall.slug) {
      const d = await api(`/api/wallpapers/detail?slug=${encodeURIComponent(wall.slug)}`);
      if (d && d.related) setActiveWallRelated(d.related);
    }
  };

  const copyWallLink = (wall) => {
    const shareUrl = wall.slug
      ? `${window.location.origin}/wallpapers?w=${encodeURIComponent(wall.slug)}`
      : wall.url;
    try {
      navigator.clipboard.writeText(shareUrl);
      setCopiedId(wall.slug || wall.url);
      setTimeout(() => setCopiedId(''), 1800);
    } catch {}
  };

  useEffect(() => {
    const onPop = () => {
      const r = parseRoute(window.location.pathname);
      setTab(r.tab);
      const sp = new URLSearchParams(window.location.search);
      if (r.tab === 'wallpapers') {
        if (r.wpSlug && KNOWN_WP_CATS.has(r.wpSlug)) {
          setWpCat(r.wpSlug); setWpQuery('');
        } else if (r.wpSlug) {
          setWpQuery(r.wpSlug.replace(/-/g, ' ')); setWpCat('all');
        } else {
          setWpQuery(sp.get('q') || ''); setWpCat(sp.get('category') || 'all');
        }
      }
    };
    const onKey = (e) => {
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA')) {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setActiveWall(null);
        setActiveMedia(null);
        setActiveTrailer(null);
        setMenuOpen(false);
      }
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // Initial bootstrap + facets + deep-linked wallpaper/search
  useEffect(() => {
    fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: window.location.pathname }) }).catch(() => {});
    api('/api/bootstrap').then((d) => {
      setTrending(d.trending || []);
      setAiring(d.airing || []);
      setUpcoming(d.upcoming || []);
      setMovies(d.movies || []);
      setGhibli(d.ghibli || []);
      setQuote(d.quote || null);
      setBlogs(d.blogs || []);
      setWpPreview(d.wallpapers_preview || []);
      setWpTotalAll(d.wallpaper_count || 0);
    });
    api('/api/wallpapers/facets').then((f) => {
      if (f && f.categories) {
        setWpFacets(f);
        setWpTotalAll(f.total || 0);
      }
    });
    const deepSlug = initialParams.get('w');
    if (deepSlug) {
      api(`/api/wallpapers/detail?slug=${encodeURIComponent(deepSlug)}`).then((d) => {
        if (d && d.item) {
          setActiveWall(d.item);
          setActiveWallRelated(d.related || []);
        }
      });
    }
    if (initialRoute.tab === 'search' && (initialParams.get('q') || '').trim()) {
      const q0 = initialParams.get('q').trim();
      const k0 = initialParams.get('kind') || 'anime';
      setSearchBusy(true);
      api(`/api/anime/search?q=${encodeURIComponent(q0)}&kind=${encodeURIComponent(k0)}`).then((d) => {
        setSearchResults(d.items || []);
        setSearchWallHits(d.wallpapers || []);
        setSearchBusy(false);
      });
    }
  }, []);

  // Live debounced Command-Palette Search (includes local HD wallpapers!)
  useEffect(() => {
    if (!searchOpen || !searchQ.trim()) {
      if (!searchQ.trim()) setSearchWallHits([]);
      return;
    }
    const t = setTimeout(async () => {
      setSearchBusy(true);
      const d = await api(`/api/anime/search?q=${encodeURIComponent(searchQ)}&kind=${encodeURIComponent(searchKind)}`);
      setSearchResults(d.items || []);
      setSearchWallHits(d.wallpapers || []);
      setSearchBusy(false);
    }, 240);
    return () => clearTimeout(t);
  }, [searchQ, searchKind, searchOpen]);

  // Wallpaper Vault loader (debounced for typing)
  useEffect(() => {
    if (tab !== 'wallpapers') return;
    const t = setTimeout(async () => {
      setWpLoading(true);
      const params = new URLSearchParams({
        q: wpQuery,
        category: wpCat,
        aspect: wpAspect,
        res: wpRes,
        sort: wpSort,
        limit: '36',
        offset: '0',
      });
      const d = await api(`/api/wallpapers?${params.toString()}`);
      setWpItems(d.items || []);
      setWpTotal(d.total || 0);
      setWpHasMore(Boolean(d.has_more));
      setWpOffset(36);
      setWpLoading(false);
    }, wpQuery ? 180 : 0);
    return () => clearTimeout(t);
  }, [tab, wpQuery, wpCat, wpAspect, wpRes, wpSort]);

  const loadMoreWallpapers = async () => {
    setWpLoading(true);
    const params = new URLSearchParams({
      q: wpQuery,
      category: wpCat,
      aspect: wpAspect,
      res: wpRes,
      sort: wpSort,
      limit: '36',
      offset: String(wpOffset),
    });
    const d = await api(`/api/wallpapers?${params.toString()}`);
    setWpItems((prev) => [...prev, ...(d.items || [])]);
    setWpTotal(d.total || 0);
    setWpHasMore(Boolean(d.has_more));
    setWpOffset((prev) => prev + 36);
    setWpLoading(false);
  };

  const openMediaDetail = async (item) => {
    setActiveMedia(item);
    setMangaChapters([]);
    setMangaPages([]);
    if (item && item.source === 'mangadex' && item.id) {
      const ch = await api(`/api/manga/chapters?id=${encodeURIComponent(item.id)}`);
      setMangaChapters(ch.items || []);
    } else if (item && item.id && (item.source === 'anilist' || item.source === 'jikan')) {
      const full = await api(`/api/anime/detail?id=${encodeURIComponent(item.id)}&source=${item.source}`);
      if (full && full.title) setActiveMedia(full);
    }
  };

  const openTrailer = (url) => {
    if (!url) return;
    const m = url.match(/(?:v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
    if (m) setActiveTrailer(`https://www.youtube.com/embed/${m[1]}?autoplay=1`);
    else window.open(url, '_blank');
  };

  const surpriseMe = async () => {
    const r = await api('/api/anime/random');
    if (r && r.title) openMediaDetail(r);
  };

  useEffect(() => {
    if (trending.length < 2) return;
    const id = setInterval(() => setSlide((s) => (s + 1) % Math.min(trending.length, 5)), 6500);
    return () => clearInterval(id);
  }, [trending]);

  useEffect(() => {
    if (window.gsap && tab === 'discover') {
      window.gsap.fromTo('.hero-title', { y: 16, opacity: 0.2 }, { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out' });
      window.gsap.fromTo('.hero-desc', { y: 10, opacity: 0.2 }, { y: 0, opacity: 1, duration: 0.55, delay: 0.08, ease: 'power2.out' });
      window.gsap.fromTo('.hero-actions', { y: 8, opacity: 0.3 }, { y: 0, opacity: 1, duration: 0.5, delay: 0.14, ease: 'power2.out' });
    }
  }, [slide, tab]);

  useEffect(() => {
    if (!window.gsap) return;
    window.gsap.fromTo('.section', { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.06, ease: 'power2.out' });
  }, [tab]);

  useEffect(() => {
    if (tab === 'watch') api('/api/watch').then((d) => {
      const list = d.items || [];
      setWatchItems(list);
      if (!activeStream && list.length > 0) setActiveStream(list[0]);
    });
    if (tab === 'schedule') api(`/api/anime/schedule?day=${encodeURIComponent(day)}`).then((d) => setSchedule(d.items || []));
    if (tab === 'gallery') {
      setGalLoading(true);
      api(`/api/gallery?source=${encodeURIComponent(galSource)}&tag=${encodeURIComponent(galTag)}`).then((d) => {
        setGallery(d.items || []);
        setGalLoading(false);
      });
    }
    if (tab === 'music') api(`/api/music?q=${encodeURIComponent(musicQ)}`).then((d) => setThemes(d.items || []));
  }, [tab, day, galSource, galTag]);

  const runSearch = async (e) => {
    if (e) e.preventDefault();
    if (!searchQ.trim()) return;
    navigate('search', `/search?q=${encodeURIComponent(searchQ.trim())}&kind=${encodeURIComponent(searchKind)}`);
    setSearchBusy(true);
    const d = await api(`/api/anime/search?q=${encodeURIComponent(searchQ)}&kind=${encodeURIComponent(searchKind)}`);
    setSearchResults(d.items || []);
    setSearchWallHits(d.wallpapers || []);
    setSearchBusy(false);
  };

  const submitFeedback = async (e) => {
    e.preventDefault();
    const res = await api('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rating: fbRating, category: fbCat, message: fbMsg }),
    });
    setFbStatus(res.message || res.error || 'Submitted');
    if (res.ok) setFbMsg('');
  };

  const submitContact = async (e) => {
    e.preventDefault();
    const res = await api('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: ctName, email: ctEmail, subject: ctSubj, message: ctMsg }),
    });
    setCtStatus(res.message || res.error || 'Sent');
    if (res.ok) { setCtName(''); setCtEmail(''); setCtSubj(''); setCtMsg(''); }
  };

  const runSceneSearch = async (e) => {
    e.preventDefault();
    if (!sceneUrl.trim()) return;
    setSceneLoading(true);
    setSceneErr('');
    const d = await api('/api/scene-search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image_url: sceneUrl }),
    });
    if (d.error) setSceneErr(d.error);
    setSceneMatches(d.matches || []);
    setSceneLoading(false);
  };

  const openBlog = (slug) => {
    window.location.href = `/blogs/post/${encodeURIComponent(slug)}.html`;
  };

  const matchGenre = (item) => genreFilter === 'All' || (item.genres || []).some((g) => g.toLowerCase() === genreFilter.toLowerCase());
  const airingFiltered = airing.filter(matchGenre);
  const upcomingFiltered = upcoming.filter(matchGenre);
  const moviesFiltered = movies.filter(matchGenre);

  const heroPool = trending.slice(0, 5);
  const currentHero = heroPool[slide % (heroPool.length || 1)];
  const blogCategories = ['All', ...Array.from(new Set(blogs.map((b) => b.category).filter(Boolean)))];
  const filteredBlogs = blogs.filter((b) => {
    const catOk = blogCat === 'All' || b.category === blogCat;
    const ql = blogSearch.trim().toLowerCase();
    const qOk = !ql || (b.title || '').toLowerCase().includes(ql) || (b.excerpt || '').toLowerCase().includes(ql) || (b.tags || []).some((t) => String(t).toLowerCase().includes(ql));
    return catOk && qOk;
  });

  return html`
    <div className="orbital-bg">
      <div className="orbital-ring r1"></div>
      <div className="orbital-ring r2"></div>
    </div>

    <div className="app-shell">
      <header className="navbar">
        <div className="container nav-inner">
          <a href="/" className="brand" onClick=${(e) => { e.preventDefault(); navigate('discover'); }}>
            <img src="/assets/logo.png" alt="Animeverse Logo" />
            <span>ANIMEVERSE</span>
          </a>

          <nav className="nav-links">
            ${[
              ['discover', 'Discover'],
              ['wallpapers', `Wallpapers${wpTotalAll ? ` (${wpTotalAll})` : ''}`],
              ['watch', 'Watch'],
              ['schedule', 'Schedule'],
              ['music', 'Music'],
              ['blogs', `Journal (${blogs.length})`],
            ].map(([id, label]) => html`
              <a key=${id} href=${TAB_TO_ROUTE[id]} className=${`nav-btn ${tab === id || (id === 'wallpapers' && tab === 'gallery') ? 'active' : ''}`} onClick=${(e) => { e.preventDefault(); navigate(id); }}>${label}</a>
            `)}
          </nav>

          <div className="nav-right">
            <button className="nav-search-pill" onClick=${() => setSearchOpen(true)}>
              <i className="fa-solid fa-magnifying-glass"></i>
              <span>Search Tanjiro, anime, manga...</span>
              <span className="kbd-hint">/</span>
            </button>
            <button className="circle-btn mobile-search-btn" onClick=${() => setSearchOpen(true)} aria-label="Search">
              <i className="fa-solid fa-magnifying-glass"></i>
            </button>
            <button className="menu-trigger" onClick=${() => setMenuOpen(true)}>
              <i className="fa-solid fa-bars"></i> Menu
            </button>
          </div>
        </div>
      </header>

      <div className="issue-bar">
        <div className="container issue-bar-inner">
          <span>ANIMEVERSE ARCHIVE — KNIGHTLTD.CYOU</span>
          <span>${wpTotalAll ? `${wpTotalAll}+ HD WALLPAPERS` : 'HD WALLPAPERS'} · ANIME · MANGA · SOUND · JOURNAL</span>
          <div style=${{ display: 'flex', gap: '16px' }}>
            <button className="section-link" onClick=${() => openWallpaperSearch('Tanjiro')}><i className="fa-solid fa-image"></i> Tanjiro Walls</button>
            <button className="section-link" onClick=${surpriseMe}><i className="fa-solid fa-shuffle"></i> Surprise Me</button>
            <button className="section-link" onClick=${() => navigate('watchlist')}>Watchlist (${watchlist.length})</button>
          </div>
        </div>
      </div>

      <main className="container">
        ${tab === 'discover' && html`
          <section className="hero-editorial">
            <div className="hero-feature">
              ${!currentHero && html`<div className="skeleton" style=${{ position: 'absolute', inset: 0 }}></div>`}
              ${currentHero && html`
                <div className="hero-bg-wrap">
                  <img className="hero-bg" src=${currentHero.banner || currentHero.cover} alt=${currentHero.title} onError=${handleImgError} />
                </div>
                <div className="hero-content-layer">
                  <div className="hero-kicker">
                    <span>#0${slide + 1} TRENDING</span>
                    <span>·</span>
                    <span>★ ${currentHero.score || '8.8'}</span>
                    <span>·</span>
                    <span>${currentHero.studio || 'ANIMEVERSE'}</span>
                  </div>
                  <h1 className="hero-title">${currentHero.title}</h1>
                  <p className="hero-desc">${currentHero.synopsis}</p>
                  <div className="hero-actions">
                    <button className="btn-pill primary" onClick=${() => openMediaDetail(currentHero)}>
                      <i className="fa-solid fa-play"></i> Explore Details
                    </button>
                    <button className="btn-pill ghost" onClick=${() => navigate('wallpapers')}>
                      <i className="fa-solid fa-image"></i> ${wpTotalAll || '600'}+ Wallpapers
                    </button>
                    ${currentHero.trailer && html`
                      <button className="btn-pill ghost" onClick=${() => openTrailer(currentHero.trailer)}>
                        <i className="fa-brands fa-youtube"></i> Trailer
                      </button>
                    `}
                  </div>
                </div>
                <div className="hero-controls">
                  <button className="circle-btn" onClick=${() => setSlide((s) => (s - 1 + heroPool.length) % heroPool.length)} aria-label="Previous">
                    <i className="fa-solid fa-arrow-left"></i>
                  </button>
                  <button className="circle-btn" onClick=${() => setSlide((s) => (s + 1) % heroPool.length)} aria-label="Next">
                    <i className="fa-solid fa-arrow-right"></i>
                  </button>
                  <div className="progress-line">
                    <div className="progress-fill" style=${{ width: `${((slide + 1) / (heroPool.length || 1)) * 100}%` }}></div>
                  </div>
                  <span style=${{ fontSize: '0.82rem', fontWeight: 700 }}>0${slide + 1}</span>
                  <div className="hero-thumbs">
                    ${heroPool.map((h, i) => html`
                      <button key=${h.id} className=${`hero-thumb-btn ${i === slide ? 'active' : ''}`} onClick=${() => setSlide(i)} title=${h.title}>
                        <img src=${h.cover} alt=${h.title} onError=${handleImgError} />
                      </button>
                    `)}
                  </div>
                </div>
              `}
            </div>

            <aside className="chart-col">
              <div className="chart-head">
                <h2>Most Watched</h2>
                <span style=${{ fontSize: '0.74rem', color: 'var(--muted)' }}>LIVE INDEX</span>
              </div>
              ${trending.slice(0, 5).map((item, idx) => html`
                <div key=${item.id} className="chart-row" onClick=${() => openMediaDetail(item)}>
                  <div className="chart-num">0${idx + 1}</div>
                  <img className="chart-thumb" src=${item.cover} alt=${item.title} onError=${handleImgError} />
                  <div className="chart-info">
                    <h4>${item.title}</h4>
                    <span>${item.studio || item.format || 'TV'}</span>
                  </div>
                  <span style=${{ fontSize: '0.78rem', fontWeight: 700 }}>★ ${item.score}</span>
                </div>
              `)}
            </aside>
          </section>

          ${wpPreview.length > 0 && html`
            <section className="section" style=${{ marginTop: '36px' }}>
              <div className="section-head">
                <div>
                  <h2 className="section-title">Featured HD &amp; 4K Wallpapers (${wpTotalAll}+)</h2>
                  <p style=${{ color: 'var(--muted)', fontSize: '0.82rem', marginTop: '4px' }}>Search by character — try Tanjiro, Totoro, Evangelion, Bocchi, One Piece, Christmas or Linux setups</p>
                </div>
                <button className="section-link" onClick=${() => navigate('wallpapers')}>Open Full Vault →</button>
              </div>
              <div className="chip-row" style=${{ marginBottom: '16px' }}>
                ${['Tanjiro', 'Demon Slayer', 'Totoro', 'Evangelion', 'Bocchi', 'Spy x Family', 'One Piece', 'Rimuru', 'Christmas', 'Sakura', 'Cyberpunk', 'Linux'].map((kw) => html`
                  <button key=${kw} className="chip" onClick=${() => openWallpaperSearch(kw)}>${kw}</button>
                `)}
              </div>
              <div className="wall-grid">
                ${wpPreview.slice(0, 8).map((w) => html`
                  <article key=${w.slug} className="wall-card" onClick=${() => openWallpaperDetail(w)}>
                    <div className="wall-thumb-wrap">
                      <img src=${w.thumb || w.url} alt=${w.alt || w.title} loading="lazy" onError=${handleImgError} />
                      <div className="wall-badges">
                        <span className="wall-badge">${w.res_badge || 'HD'}</span>
                        <span className="wall-badge">${w.aspect === 'portrait' ? 'MOBILE' : 'PC'}</span>
                      </div>
                    </div>
                    <div className="wall-card-body">
                      <div className="wall-card-title">${w.title}</div>
                      <div className="wall-card-meta"><span>${w.series || 'Anime'}</span><span>${w.resolution}</span></div>
                    </div>
                  </article>
                `)}
              </div>
            </section>
          `}

          <div className="chip-row" style=${{ marginTop: '28px' }}>
            ${['All', 'Action', 'Adventure', 'Fantasy', 'Drama', 'Comedy', 'Romance', 'Sci-Fi', 'Supernatural'].map((g) => html`
              <button key=${g} className=${`chip ${genreFilter === g ? 'active' : ''}`} onClick=${() => setGenreFilter(g)}>${g}</button>
            `)}
          </div>

          <section className="section" style=${{ marginTop: '32px' }}>
            <div className="section-head">
              <h2 className="section-title">Top Airing This Season</h2>
              <button className="section-link" onClick=${() => navigate('schedule')}>Weekly Schedule →</button>
            </div>
            <div className="shelf-scroll">
              ${(airingFiltered.length ? airingFiltered : airing).map((a) => html`
                <article key=${a.id} className="poster-card" onClick=${() => openMediaDetail(a)}>
                  <div className="poster-frame">
                    <img src=${a.cover} alt=${a.title} loading="lazy" onError=${handleImgError} />
                    <span className="poster-score">★ ${a.score || 'TBA'}</span>
                    <button className=${`poster-save ${isSaved(a) ? 'saved' : ''}`} onClick=${(e) => toggleWatchlist(e, a)} aria-label="Save">
                      <i className=${`fa-solid ${isSaved(a) ? 'fa-check' : 'fa-plus'}`}></i>
                    </button>
                  </div>
                  <h3 className="poster-title">${a.title}</h3>
                  <div className="poster-sub"><span>${a.studio || 'Studio'}</span><span>${a.episodes || '?'} EP</span></div>
                </article>
              `)}
            </div>
          </section>

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Upcoming Next Season</h2>
              <button className="section-link" onClick=${() => navigate('blogs')}>Upcoming News →</button>
            </div>
            <div className="shelf-scroll">
              ${(upcomingFiltered.length ? upcomingFiltered : upcoming).map((a) => html`
                <article key=${a.id} className="poster-card" onClick=${() => openMediaDetail(a)}>
                  <div className="poster-frame">
                    <img src=${a.cover} alt=${a.title} loading="lazy" onError=${handleImgError} />
                    <span className="poster-score">${a.episodes || 'TBA'} EP</span>
                    <button className=${`poster-save ${isSaved(a) ? 'saved' : ''}`} onClick=${(e) => toggleWatchlist(e, a)} aria-label="Save">
                      <i className=${`fa-solid ${isSaved(a) ? 'fa-check' : 'fa-plus'}`}></i>
                    </button>
                  </div>
                  <h3 className="poster-title">${a.title}</h3>
                  <div className="poster-sub"><span>${a.studio || 'TBA'}</span><span>Upcoming</span></div>
                </article>
              `)}
            </div>
          </section>

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Top Anime Movies</h2>
              <button className="section-link" onClick=${() => navigate('search')}>Explore All →</button>
            </div>
            <div className="shelf-scroll">
              ${(moviesFiltered.length ? moviesFiltered : movies).map((m) => html`
                <article key=${m.id} className="poster-card" onClick=${() => openMediaDetail(m)}>
                  <div className="poster-frame">
                    <img src=${m.cover} alt=${m.title} loading="lazy" onError=${handleImgError} />
                    <span className="poster-score">★ ${m.score || '8.5'}</span>
                    <button className=${`poster-save ${isSaved(m) ? 'saved' : ''}`} onClick=${(e) => toggleWatchlist(e, m)} aria-label="Save">
                      <i className=${`fa-solid ${isSaved(m) ? 'fa-check' : 'fa-plus'}`}></i>
                    </button>
                  </div>
                  <h3 className="poster-title">${m.title}</h3>
                  <div className="poster-sub"><span>${m.studio || 'Film'}</span><span>${m.year || 'Movie'}</span></div>
                </article>
              `)}
            </div>
          </section>

          ${quote && html`
            <div className="quote-strip">
              <div>
                <div className="quote-text">“${quote.quote}”</div>
                <div className="quote-author">${quote.character} — ${quote.anime}</div>
              </div>
              <button className="btn-pill ghost" onClick=${() => api('/api/quote').then((q) => q && q.quote && setQuote(q))}>
                <i className="fa-solid fa-rotate"></i> Another Line
              </button>
            </div>
          `}

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Editorial &amp; Wallpaper Guides</h2>
              <button className="section-link" onClick=${() => navigate('blogs')}>All ${blogs.length} Articles →</button>
            </div>
            ${blogs.length > 0 && html`
              <div className="editorial-split">
                <article className="lead-story" onClick=${() => openBlog(blogs[0].slug)}>
                  <img src=${blogs[0].cover_image} alt=${blogs[0].title} loading="lazy" onError=${handleImgError} />
                  <div className="lead-story-body">
                    <span style=${{ fontSize: '0.74rem', color: 'var(--muted)', textTransform: 'uppercase' }}>${blogs[0].category}</span>
                    <h3>${blogs[0].title}</h3>
                    <p>${blogs[0].excerpt}</p>
                  </div>
                </article>
                <div className="story-list">
                  ${blogs.slice(1, 6).map((b) => html`
                    <article key=${b.slug} className="story-row" onClick=${() => openBlog(b.slug)}>
                      <h4>${b.title}</h4>
                      <div className="story-meta"><span>${b.category}</span><span>${b.read_time || 4} min read</span></div>
                    </article>
                  `)}
                </div>
              </div>
            `}
          </section>

          <section className="section">
            <div className="section-head"><h2 className="section-title">Studio Ghibli Archive</h2></div>
            <div className="shelf-scroll">
              ${ghibli.slice(0, 6).map((g) => html`
                <article key=${g.id} className="poster-card" onClick=${() => openMediaDetail(g)}>
                  <div className="poster-frame">
                    <img src=${g.cover} alt=${g.title} loading="lazy" onError=${handleImgError} />
                    <button className=${`poster-save ${isSaved(g) ? 'saved' : ''}`} onClick=${(e) => toggleWatchlist(e, g)} aria-label="Save">
                      <i className=${`fa-solid ${isSaved(g) ? 'fa-check' : 'fa-plus'}`}></i>
                    </button>
                  </div>
                  <h3 className="poster-title">${g.title}</h3>
                  <div className="poster-sub"><span>${g.director}</span><span>${g.release_date}</span></div>
                </article>
              `)}
            </div>
          </section>
        `}

        ${tab === 'wallpapers' && html`
          <section className="section" style=${{ marginTop: '12px' }}>
            <div className="wall-hero-box">
              <div className="hero-badge">HD &amp; 4K VAULT · ${wpTotalAll || '600'}+ WALLPAPERS</div>
              <h1 style=${{ fontSize: 'clamp(1.7rem, 3.4vw, 2.6rem)', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1.1 }}>
                ${wpQuery ? `Wallpapers matching “${wpQuery}”` : (wpCat !== 'all' ? ((wpFacets.categories.find((c) => c.id === wpCat) || {}).label || 'Anime Wallpapers') : 'Searchable Anime Wallpaper Vault')}
              </h1>
              <p style=${{ color: 'var(--muted)', fontSize: '0.92rem', marginTop: '8px', maxWidth: '64ch' }}>
                Instant character, series, resolution &amp; mood search. Type <strong>Tanjiro</strong>, <strong>Demon Slayer</strong>, <strong>Totoro</strong>, <strong>Evangelion</strong>, <strong>Bocchi</strong>, <strong>Christmas</strong>, <strong>Sakura</strong>, <strong>Dark</strong>, or <strong>4K</strong>.
              </p>

              <div className="wall-toolbar">
                <div className="wall-search-box">
                  <i className="fa-solid fa-magnifying-glass" style=${{ color: 'var(--muted)' }}></i>
                  <input
                    ref=${wpInputRef}
                    placeholder="Search Tanjiro, Totoro, Bocchi, Christmas, 4K, Mobile, Dark..."
                    value=${wpQuery}
                    onInput=${(e) => setWpQuery(e.target.value)}
                  />
                  ${wpQuery && html`
                    <button type="button" className="section-link" onClick=${() => { setWpQuery(''); wpInputRef.current && wpInputRef.current.focus(); }}>Clear</button>
                  `}
                </div>
                <select className="chip" style=${{ background: '#050505', color: '#fff' }} value=${wpAspect} onChange=${(e) => setWpAspect(e.target.value)}>
                  <option value="all">All Devices</option>
                  <option value="landscape">Desktop / PC (16:9)</option>
                  <option value="portrait">Mobile / Portrait</option>
                  <option value="square">Square / Tablet</option>
                </select>
                <select className="chip" style=${{ background: '#050505', color: '#fff' }} value=${wpRes} onChange=${(e) => setWpRes(e.target.value)}>
                  <option value="all">All Resolutions</option>
                  <option value="4k">4K UHD Only</option>
                  <option value="2k">2K QHD+</option>
                  <option value="fhd">Full HD 1080p+</option>
                </select>
                <button className="btn-pill ghost" type="button" onClick=${() => navigate('gallery')}>
                  <i className="fa-solid fa-globe"></i> Live 8-API Gallery
                </button>
              </div>

              <div className="chip-row" style=${{ marginTop: '14px' }}>
                ${(wpFacets.popular_searches || ['Tanjiro', 'Demon Slayer', 'Totoro', 'Evangelion', 'Bocchi', 'Christmas', 'Sakura', 'Cyberpunk', 'Monochrome', 'Linux']).map((kw) => html`
                  <button key=${kw} className=${`chip ${wpQuery.toLowerCase() === kw.toLowerCase() ? 'active' : ''}`} onClick=${() => setWpQuery(wpQuery.toLowerCase() === kw.toLowerCase() ? '' : kw)}>${kw}</button>
                `)}
              </div>
            </div>

            <div className="chip-row" style=${{ marginBottom: '12px' }}>
              ${(wpFacets.categories || []).map((c) => html`
                <button key=${c.id} className=${`chip ${wpCat === c.id ? 'active' : ''}`} onClick=${() => { setWpCat(c.id); if (c.id === 'all') setWpQuery(''); }}>
                  ${c.label} (${c.count})
                </button>
              `)}
            </div>

            <div className="wall-stats-bar">
              <span>Showing <strong>${wpItems.length}</strong> of <strong>${wpTotal}</strong> wallpapers ${wpQuery ? `for “${wpQuery}”` : ''}</span>
              <div style=${{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <span>Sort:</span>
                ${[['relevance', 'Featured'], ['resolution', 'Highest Res'], ['newest', 'Newest'], ['title', 'A–Z']].map(([id, label]) => html`
                  <button key=${id} className=${`chip ${wpSort === id ? 'active' : ''}`} onClick=${() => setWpSort(id)}>${label}</button>
                `)}
              </div>
            </div>

            ${wpLoading && wpItems.length === 0 && html`
              <div className="wall-grid">
                ${Array.from({ length: 12 }).map((_, i) => html`<div key=${i} className="skeleton" style=${{ aspectRatio: '16/10' }}></div>`)}
              </div>
            `}

            ${!wpLoading && wpItems.length === 0 && html`
              <div className="empty-state">
                <h3>No local wallpapers matched “${wpQuery}”</h3>
                <p style=${{ marginBottom: '16px' }}>Try another character like Tanjiro, Totoro, Evangelion, Bocchi, Christmas, or search 8 live anime APIs.</p>
                <div style=${{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
                  <button className="btn-pill primary" onClick=${() => { setWpQuery(''); setWpCat('all'); setWpAspect('all'); setWpRes('all'); }}>Show All Wallpapers</button>
                  <button className="btn-pill ghost" onClick=${() => { setGalTag(wpQuery || 'anime'); setGalSource('wallhaven'); navigate('gallery'); }}>Search Live Wallhaven API →</button>
                </div>
              </div>
            `}

            <div className="wall-grid">
              ${wpItems.map((w) => html`
                <article key=${w.slug} className="wall-card" onClick=${() => openWallpaperDetail(w)}>
                  <div className=${`wall-thumb-wrap ${w.aspect === 'portrait' ? 'portrait' : ''}`}>
                    <img src=${w.thumb || w.url} alt=${w.alt || w.title} loading="lazy" onError=${handleImgError} />
                    <div className="wall-badges">
                      <span className="wall-badge">${w.res_badge || 'HD'}</span>
                      <span className="wall-badge">${w.aspect === 'portrait' ? 'MOBILE' : (w.aspect === 'square' ? 'SQ' : 'PC')}</span>
                    </div>
                  </div>
                  <div className="wall-card-body">
                    <div className="wall-card-title" title=${w.title}>${w.title}</div>
                    <div className="wall-card-meta">
                      <span>${w.series || 'Anime'}</span>
                      <span>${w.resolution}</span>
                    </div>
                    <div className="wall-tag-mini">
                      ${(w.tags || []).slice(0, 3).map((t) => html`<span key=${t}>#${t}</span>`)}
                    </div>
                  </div>
                </article>
              `)}
            </div>

            ${wpHasMore && html`
              <div className="wall-load-more">
                <button className="btn-pill primary" disabled=${wpLoading} onClick=${loadMoreWallpapers}>
                  ${wpLoading ? 'Loading...' : `Load More (${wpTotal - wpItems.length} left)`}
                </button>
              </div>
            `}
          </section>
        `}

        ${tab === 'watch' && html`
          <section className="section" style=${{ marginTop: '24px' }}>
            <div className="section-head">
              <div>
                <h2 className="section-title">Official Anime Streaming &amp; Episodes</h2>
                <p style=${{ color: 'var(--muted)', fontSize: '0.84rem', marginTop: '4px' }}>
                  In-app Cinema Player (Official YouTube PVs/Releases) + Direct Crunchyroll, Netflix &amp; Muse Asia Links
                </p>
              </div>
              <div className="chip-row">
                <a className="chip" href="https://www.youtube.com/@MuseAsia" target="_blank" rel="noopener">Muse Asia (Free) ↗</a>
                <a className="chip" href="https://www.youtube.com/@AniOneAsia" target="_blank" rel="noopener">Ani-One Asia (Free) ↗</a>
              </div>
            </div>

            ${activeStream && html`
              <div className="page-card" style=${{ marginTop: '0', marginBottom: '28px', padding: '24px' }}>
                <div className="watch-layout">
                  <div>
                    ${activeStream.youtube_id ? html`
                      <div style=${{ position: 'relative', paddingTop: '56.25%', background: '#000', border: '1px solid var(--hairline)' }}>
                        <iframe
                          src=${'https://www.youtube.com/embed/' + activeStream.youtube_id}
                          title=${activeStream.title}
                          allow="autoplay; encrypted-media"
                          allowFullScreen
                          style=${{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
                        ></iframe>
                      </div>
                    ` : html`
                      <img src=${activeStream.banner || activeStream.cover} alt=${activeStream.title} onError=${handleImgError} style=${{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', border: '1px solid var(--hairline)' }} />
                    `}
                    <h3 style=${{ fontSize: '1.4rem', fontWeight: 800, marginTop: '14px' }}>${activeStream.title}</h3>
                    <div className="chip-row" style=${{ marginTop: '12px' }}>
                      ${(activeStream.watch_links || []).map((l, i) => html`
                        <a key=${i} className="btn-pill primary" href=${l.url} target="_blank" rel="noopener">
                          <i className="fa-solid fa-play"></i> Watch on ${l.site} ↗
                        </a>
                      `)}
                      <button className="btn-pill ghost" onClick=${() => openMediaDetail(activeStream)}>Full Details</button>
                    </div>
                  </div>
                  <div>
                    <h4 style=${{ fontSize: '0.84rem', color: 'var(--muted)', textTransform: 'uppercase', marginBottom: '12px' }}>
                      Official Episodes (${(activeStream.episodes_list || []).length})
                    </h4>
                    <div style=${{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '380px', overflowY: 'auto' }}>
                      ${(activeStream.episodes_list || []).length === 0 && html`
                        <p style=${{ color: 'var(--muted)', fontSize: '0.86rem' }}>Use the official platform buttons to stream full episodes.</p>
                      `}
                      ${(activeStream.episodes_list || []).map((ep, idx) => html`
                        <a key=${idx} href=${ep.url} target="_blank" rel="noopener" className="search-hit" style=${{ gridTemplateColumns: '88px 1fr' }}>
                          <img src=${ep.thumbnail} alt=${ep.title} onError=${handleImgError} style=${{ width: '88px', height: '52px', objectFit: 'cover' }} />
                          <div>
                            <h4 style=${{ fontSize: '0.82rem' }}>${ep.title}</h4>
                            <span>${ep.site} ↗</span>
                          </div>
                        </a>
                      `)}
                    </div>
                  </div>
                </div>
              </div>
            `}

            <div className="grid-cards">
              ${watchItems.map((w) => html`
                <article key=${w.id} className="media-card" onClick=${() => { setActiveStream(w); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                  <div className="media-poster-wrap">
                    <img src=${w.cover} alt=${w.title} loading="lazy" onError=${handleImgError} />
                    <span className="media-pill-float">★ ${w.score}</span>
                  </div>
                  <div className="media-body">
                    <h3>${w.title}</h3>
                    <div className="media-sub"><span>${w.episodes} EP</span><span>Stream ↗</span></div>
                  </div>
                </article>
              `)}
            </div>
          </section>
        `}

        ${tab === 'schedule' && html`
          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Weekly Airing Schedule</h2>
              <div className="chip-row">
                ${DAYS.map((d) => html`
                  <button key=${d} className=${`chip ${day === d ? 'active' : ''}`} onClick=${() => setDay(d)}>${d.toUpperCase()}</button>
                `)}
              </div>
            </div>
            <div className="grid-cards">
              ${schedule.map((s) => html`
                <article key=${s.id} className="media-card">
                  ${s.cover && html`<img src=${s.cover} alt=${s.title} loading="lazy" onError=${handleImgError} />`}
                  <div className="media-body">
                    <h3>${s.title}</h3>
                    <div className="media-sub"><span>${s.time} ${s.timezone}</span><span>★ ${s.score}</span></div>
                  </div>
                </article>
              `)}
            </div>
          </section>
        `}

        ${tab === 'search' && html`
          <section className="section">
            <div className="section-head" style=${{ flexWrap: 'wrap' }}>
              <h2 className="section-title">Search Wallpapers, Anime &amp; Manga</h2>
              <form className="chip-row" onSubmit=${runSearch}>
                ${['anime', 'wallpaper', 'manga', 'character', 'kitsu', 'shikimori'].map((k) => html`
                  <button type="button" key=${k} className=${`chip ${searchKind === k ? 'active' : ''}`} onClick=${() => setSearchKind(k)}>${k.toUpperCase()}</button>
                `)}
                <input
                  className="chip"
                  style=${{ minWidth: '220px', color: '#fff', textAlign: 'left', background: '#050505' }}
                  placeholder="Try Tanjiro, Frieren, One Piece..."
                  value=${searchQ}
                  onInput=${(e) => setSearchQ(e.target.value)}
                />
                <button className="chip active" type="submit">Search</button>
              </form>
            </div>

            ${searchWallHits.length > 0 && searchKind !== 'wallpaper' && html`
              <div style=${{ marginBottom: '28px' }}>
                <div style=${{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h3 style=${{ fontSize: '1rem', fontWeight: 800 }}>Matching Local HD Wallpapers (${searchWallHits.length})</h3>
                  <button className="section-link" onClick=${() => openWallpaperSearch(searchQ)}>See All Wallpapers →</button>
                </div>
                <div className="wall-grid">
                  ${searchWallHits.slice(0, 4).map((w) => html`
                    <article key=${w.slug} className="wall-card" onClick=${() => openWallpaperDetail(w)}>
                      <div className="wall-thumb-wrap">
                        <img src=${w.thumb || w.url} alt=${w.alt || w.title} loading="lazy" onError=${handleImgError} />
                        <div className="wall-badges"><span className="wall-badge">${w.res_badge || 'HD'}</span></div>
                      </div>
                      <div className="wall-card-body">
                        <div className="wall-card-title">${w.title}</div>
                        <div className="wall-card-meta"><span>${w.series || 'Anime'}</span><span>${w.resolution}</span></div>
                      </div>
                    </article>
                  `)}
                </div>
              </div>
            `}

            ${searchBusy && html`<div className="skeleton" style=${{ height: '120px', marginBottom: '20px' }}></div>`}

            ${searchKind === 'wallpaper' ? html`
              <div className="wall-grid">
                ${searchResults.map((w) => html`
                  <article key=${w.slug} className="wall-card" onClick=${() => openWallpaperDetail(w)}>
                    <div className="wall-thumb-wrap">
                      <img src=${w.thumb || w.url} alt=${w.alt || w.title} loading="lazy" onError=${handleImgError} />
                      <div className="wall-badges"><span className="wall-badge">${w.res_badge || 'HD'}</span></div>
                    </div>
                    <div className="wall-card-body">
                      <div className="wall-card-title">${w.title}</div>
                      <div className="wall-card-meta"><span>${w.series || 'Anime'}</span><span>${w.resolution}</span></div>
                    </div>
                  </article>
                `)}
              </div>
            ` : html`
              <div className="grid-cards">
                ${searchResults.map((r) => html`
                  <article key=${`${r.source || 'item'}-${r.id}`} className="media-card" onClick=${() => openMediaDetail(r)}>
                    <div className="media-poster-wrap">
                      <img src=${r.cover || FALLBACK_IMG} alt=${r.title} loading="lazy" onError=${handleImgError} />
                    </div>
                    <div className="media-body">
                      <h3>${r.title}</h3>
                      <div className="media-sub"><span>${r.source || 'API'}</span><span>${r.score || r.status || ''}</span></div>
                    </div>
                  </article>
                `)}
              </div>
            `}

            ${!searchBusy && searchQ.trim() && searchResults.length === 0 && searchWallHits.length === 0 && html`
              <div className="empty-state"><h3>No results found for “${searchQ}”</h3><p>Try searching a shorter title or character name like Tanjiro, Naruto, or Frieren.</p></div>
            `}
          </section>
        `}

        ${tab === 'gallery' && html`
          <section className="section">
            <div className="section-head" style=${{ flexWrap: 'wrap' }}>
              <div>
                <h2 className="section-title">Live 8-API SFW Anime Gallery</h2>
                <p style=${{ color: 'var(--muted)', fontSize: '0.84rem', marginTop: '4px' }}>
                  Live feeds from Wallhaven, Konachan, Danbooru, Zerochan, Nekos.best, Waifu.pics &amp; Waifu.im
                </p>
              </div>
              <div style=${{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button className="btn-pill primary" type="button" onClick=${() => navigate('wallpapers')}>← Local ${wpTotalAll}+ Vault</button>
                <form className="chip-row" onSubmit=${(e) => { e.preventDefault(); setGalLoading(true); api(`/api/gallery?source=${encodeURIComponent(galSource)}&tag=${encodeURIComponent(galTag)}`).then((d) => { setGallery(d.items || []); setGalLoading(false); }); }}>
                  <input className="chip" style=${{ minWidth: '170px', color: '#fff', textAlign: 'left', background: '#050505' }} placeholder="Custom tag..." value=${galTag} onInput=${(e) => setGalTag(e.target.value)} />
                  <button className="chip active" type="submit">Load</button>
                </form>
              </div>
            </div>
            <div className="chip-row" style=${{ marginBottom: '12px' }}>
              ${WALLPAPER_CATEGORIES.map((c) => html`
                <button key=${c.label} className=${`chip ${galCat === c.label ? 'active' : ''}`} onClick=${() => { setGalCat(c.label); setGalSource(c.source); setGalTag(c.tag); }}>${c.label}</button>
              `)}
            </div>
            <div className="chip-row" style=${{ marginBottom: '20px' }}>
              ${GALLERY_SOURCES.map((s) => html`
                <button key=${s.id} className=${`chip ${galSource === s.id ? 'active' : ''}`} onClick=${() => { setGalSource(s.id); setGalTag(s.tag); setGalCat(''); }}>${s.label}</button>
              `)}
            </div>
            ${galLoading && html`<div className="skeleton" style=${{ height: '240px' }}></div>`}
            ${!galLoading && gallery.length === 0 && html`
              <div className="empty-state"><h3>Live API returned no items</h3><p>Some external wallpaper APIs throttle requests. Browse our fast local ${wpTotalAll}+ wallpaper vault anytime.</p><button className="btn-pill primary" style=${{ marginTop: '12px' }} onClick=${() => navigate('wallpapers')}>Open Local Vault</button></div>
            `}
            <div className="grid-cards">
              ${gallery.map((g, i) => html`
                <article key=${i} className="media-card" onClick=${() => setActiveWall(g)}>
                  <div className="media-poster-wrap">
                    <img src=${g.url} alt=${g.artist} loading="lazy" onError=${handleImgError} />
                    <span className="media-pill-float">${g.source}</span>
                  </div>
                  <div className="media-body">
                    <div className="media-sub"><span>${g.artist}</span><span>HD ↗</span></div>
                  </div>
                </article>
              `)}
            </div>
          </section>
        `}

        ${tab === 'music' && html`
          <section className="section">
            <div className="section-head" style=${{ flexWrap: 'wrap' }}>
              <h2 className="section-title">AnimeThemes Openings &amp; Endings</h2>
              <form className="chip-row" onSubmit=${(e) => { e.preventDefault(); api(`/api/music?q=${encodeURIComponent(musicQ)}`).then((d) => setThemes(d.items || [])); }}>
                <input className="chip" style=${{ minWidth: '220px', color: '#fff', background: '#050505', textAlign: 'left' }} placeholder="Filter by anime..." value=${musicQ} onInput=${(e) => setMusicQ(e.target.value)} />
                <button className="chip active" type="submit">Load Themes</button>
              </form>
            </div>
            <div className="blog-grid">
              ${themes.map((t, idx) => html`
                <div key=${idx} className="blog-card" style=${{ padding: '18px' }}>
                  <div style=${{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <span style=${{ fontSize: '0.72rem', color: 'var(--muted)', textTransform: 'uppercase' }}>${t.slug}</span>
                    ${t.youtube_id && html`
                      <button className="chip active" onClick=${() => setActiveTrailer(`https://www.youtube.com/embed/${t.youtube_id}?autoplay=1`)}>
                        <i className="fa-solid fa-play"></i> Play
                      </button>
                    `}
                  </div>
                  <h3>${t.anime}</h3>
                  <p style=${{ color: 'var(--muted)', fontSize: '0.84rem', marginTop: '4px' }}>${t.song}</p>
                  ${t.video && html`<video controls preload="none" style=${{ width: '100%', marginTop: '12px' }} src=${t.video}></video>`}
                  ${!t.video && t.cover && html`
                    <img src=${t.cover} alt=${t.anime} onError=${handleImgError} style=${{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', marginTop: '12px', cursor: 'pointer' }} onClick=${() => t.youtube_id ? setActiveTrailer(`https://www.youtube.com/embed/${t.youtube_id}?autoplay=1`) : window.open(t.youtube_search, '_blank')} />
                  `}
                  ${t.youtube_search && html`
                    <a className="section-link" href=${t.youtube_search} target="_blank" rel="noopener" style=${{ marginTop: '10px', display: 'inline-block' }}>Search Full OP/ED on YouTube ↗</a>
                  `}
                </div>
              `)}
            </div>
          </section>
        `}

        ${tab === 'scene' && html`
          <section className="section">
            <div className="section-head">
              <h2 className="section-title">trace.moe Scene Search</h2>
              <button className="section-link" onClick=${() => setSceneUrl('https://images.plurk.com/32B15UXxymfSMwKGTObY5e.jpg')}>Try Sample Screenshot</button>
            </div>
            <form onSubmit=${runSceneSearch} style=${{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '24px' }}>
              <input
                className="form-input"
                style=${{ flex: '1', minWidth: '240px' }}
                placeholder="Paste any anime screenshot URL..."
                value=${sceneUrl}
                onInput=${(e) => setSceneUrl(e.target.value)}
              />
              <button className="btn-pill primary" type="submit" disabled=${sceneLoading}>${sceneLoading ? 'Scanning...' : 'Identify Scene'}</button>
            </form>
            ${sceneErr && html`<div className="empty-state" style=${{ marginBottom: '18px' }}><p>${sceneErr}</p></div>`}
            <div className="blog-grid">
              ${sceneMatches.map((m, i) => html`
                <div key=${i} className="blog-card">
                  ${m.video ? html`<video controls preload="none" poster=${m.image} src=${m.video} style=${{ width: '100%' }}></video>` : (m.image && html`<img src=${m.image} alt=${m.title} onError=${handleImgError} />`)}
                  <div className="blog-card-body">
                    <h3>${m.title}</h3>
                    <p>Episode ${m.episode || '?'} · ${m.from_sec}s – ${m.to_sec}s (${m.similarity}% match)</p>
                  </div>
                </div>
              `)}
            </div>
          </section>
        `}

        ${tab === 'blogs' && html`
          <section className="section">
            <div className="section-head" style=${{ flexWrap: 'wrap' }}>
              <div>
                <h2 className="section-title">Animeverse Editorial, Wallpaper Guides &amp; News</h2>
                <p style=${{ color: 'var(--muted)', fontSize: '0.84rem', marginTop: '4px' }}>
                  ${blogs.length} static SEO articles · Updated by editorial &amp; daily anime news pipeline
                </p>
              </div>
              <input className="chip" style=${{ minWidth: '220px', color: '#fff', textAlign: 'left', background: '#050505' }} placeholder="Filter articles..." value=${blogSearch} onInput=${(e) => setBlogSearch(e.target.value)} />
            </div>
            <div className="chip-row" style=${{ marginBottom: '22px' }}>
              ${blogCategories.map((c) => html`
                <button key=${c} className=${`chip ${blogCat === c ? 'active' : ''}`} onClick=${() => setBlogCat(c)}>${c}</button>
              `)}
            </div>
            <div className="blog-grid">
              ${filteredBlogs.map((b) => html`
                <article key=${b.slug} className="blog-card" onClick=${() => openBlog(b.slug)}>
                  <img src=${b.cover_image} alt=${b.title} loading="lazy" onError=${handleImgError} />
                  <div className="blog-card-body">
                    <h3>${b.title}</h3>
                    <p>${b.excerpt}</p>
                    <div className="blog-meta">
                      <span>${b.category}</span>
                      <span>${b.read_time || 4} min read${b.views ? ` · ${b.views} views` : ''}</span>
                    </div>
                  </div>
                </article>
              `)}
            </div>
          </section>
        `}

        ${tab === 'watchlist' && html`
          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Saved Watchlist (${watchlist.length})</h2>
              <button className="section-link" onClick=${() => navigate('discover')}>← Back to Discover</button>
            </div>
            ${watchlist.length === 0 ? html`
              <div className="page-card">
                <p>No anime saved yet. Tap the <strong>+</strong> button on any poster to save it to your local watchlist.</p>
              </div>
            ` : html`
              <div className="shelf-scroll">
                ${watchlist.map((a) => html`
                  <article key=${`${a.id}-${a.title}`} className="poster-card" onClick=${() => openMediaDetail(a)}>
                    <div className="poster-frame">
                      <img src=${a.cover} alt=${a.title} loading="lazy" onError=${handleImgError} />
                      <button className="poster-save saved" onClick=${(e) => toggleWatchlist(e, a)} aria-label="Remove">
                        <i className="fa-solid fa-check"></i>
                      </button>
                    </div>
                    <h3 className="poster-title">${a.title}</h3>
                    <div className="poster-sub"><span>${a.studio || 'Saved'}</span><span>★ ${a.score || '—'}</span></div>
                  </article>
                `)}
              </div>
            `}
          </section>
        `}

        ${tab === 'privacy' && html`
          <section className="page-card">
            <div className="hero-badge">LEGAL · ANIMEVERSE</div>
            <h1>Privacy Policy</h1>
            <p>Last updated: December 2026 · Applies to <strong>animeverse.knightltd.cyou</strong>.</p>
            <h2>1. Information We Collect</h2>
            <p>Animeverse does not require account registration. We record minimal, anonymized pageview counts (hashed request signature without storing raw IP addresses) to measure daily site traffic and improve content.</p>
            <h2>2. Third-Party Anime APIs &amp; External Links</h2>
            <p>Live anime, manga, soundtrack, and wallpaper metadata is fetched on your behalf from public community APIs (AniList, Jikan, MangaDex, AnimeThemes, Wallhaven, trace.moe) with SFW filters enabled. Curated local wallpapers are served directly from Animeverse in optimized WebP format with fast browser caching.</p>
            <h2>3. Feedback &amp; Contact Submissions</h2>
            <p>Messages submitted through our Feedback or Contact forms are used solely to respond to inquiries or improve Animeverse. We never sell or rent user data.</p>
            <h2>4. Contact</h2>
            <p>For privacy questions, reach us via our <a href="/contact" onClick=${(e) => { e.preventDefault(); navigate('contact'); }} style=${{ textDecoration: 'underline' }}>Contact Us</a> page or on Telegram at <a href="https://t.me/knight_ltd" target="_blank" rel="noopener" style=${{ textDecoration: 'underline' }}>t.me/knight_ltd</a>.</p>
          </section>
        `}

        ${tab === 'terms' && html`
          <section className="page-card">
            <div className="hero-badge">LEGAL · KNIGHT LTD</div>
            <h1>Terms &amp; Conditions</h1>
            <p>By accessing <strong>Animeverse (animeverse.knightltd.cyou)</strong>, you agree to the following terms:</p>
            <h2>1. Informational &amp; Personal Use</h2>
            <p>All anime schedules, scores, synopses, editorial articles, and wallpapers are provided for informational and personal wallpaper use. We do not host or stream copyrighted full-length episodes.</p>
            <h2>2. Attribution &amp; Trademarks</h2>
            <p>All anime titles, characters, and artwork belong to their respective studios, artists, and creators. If you are a copyright owner and want an artwork credited or removed, please contact us via <a href="/contact" onClick=${(e) => { e.preventDefault(); navigate('contact'); }} style=${{ textDecoration: 'underline' }}>Contact Us</a> or Telegram.</p>
            <h2>3. Acceptable Use</h2>
            <ul>
              <li>Do not abuse API endpoints with automated scraping or denial-of-service traffic.</li>
              <li>Do not submit abusive, spam, or unlawful content through Feedback or Contact forms.</li>
            </ul>
          </section>
        `}

        ${tab === 'sitemap' && html`
          <section className="page-card">
            <div className="hero-badge">NAVIGATION · XML &amp; HTML</div>
            <h1>Site Map</h1>
            <p>Browse all sections, wallpaper collections, legal pages, Knight LTD links, and static SEO blog posts (<a href="/sitemap.xml" target="_blank" rel="noopener" style=${{ textDecoration: 'underline' }}>View sitemap.xml ↗</a>).</p>
            <div className="sitemap-grid">
              <div className="sitemap-col">
                <h3>Core Sections</h3>
                <a href="/" onClick=${(e) => { e.preventDefault(); navigate('discover'); }}>Discover &amp; Trending</a>
                <a href="/wallpapers" onClick=${(e) => { e.preventDefault(); navigate('wallpapers'); }}>HD Wallpaper Vault (${wpTotalAll}+)</a>
                <a href="/gallery" onClick=${(e) => { e.preventDefault(); navigate('gallery'); }}>Live 8-API Gallery</a>
                <a href="/watch" onClick=${(e) => { e.preventDefault(); navigate('watch'); }}>Watch Official Anime</a>
                <a href="/schedule" onClick=${(e) => { e.preventDefault(); navigate('schedule'); }}>Weekly Airing Schedule</a>
                <a href="/search" onClick=${(e) => { e.preventDefault(); navigate('search'); }}>Multi-API Search</a>
                <a href="/music" onClick=${(e) => { e.preventDefault(); navigate('music'); }}>AnimeThemes Soundtracks</a>
                <a href="/scene-search" onClick=${(e) => { e.preventDefault(); navigate('scene'); }}>trace.moe Scene Search</a>
                <a href="/blogs" onClick=${(e) => { e.preventDefault(); navigate('blogs'); }}>All Blogs (${blogs.length})</a>
              </div>
              <div className="sitemap-col">
                <h3>Wallpaper Collections</h3>
                ${(wpFacets.categories || []).filter((c) => c.id !== 'all').map((c) => html`
                  <a key=${c.id} href=${`/wallpapers/${c.id}`} onClick=${(e) => { e.preventDefault(); openWallpaperSearch('', c.id); }}>${c.label} (${c.count})</a>
                `)}
                ${['Tanjiro', 'Totoro', 'Evangelion', 'Bocchi', 'One Piece', 'Christmas'].map((kw) => html`
                  <a key=${kw} href=${`/wallpapers/${kw.toLowerCase().replace(/\s+/g, '-')}`} onClick=${(e) => { e.preventDefault(); openWallpaperSearch(kw); }}>${kw} Wallpapers</a>
                `)}
              </div>
              <div className="sitemap-col">
                <h3>Latest Blog Posts</h3>
                ${blogs.slice(0, 14).map((b) => html`
                  <a key=${b.slug} href=${`/blogs/post/${b.slug}.html`}>${b.title}</a>
                `)}
              </div>
            </div>
          </section>
        `}

        ${tab === 'feedback' && html`
          <section className="page-card">
            <div className="hero-badge">COMMUNITY</div>
            <h1>Share Feedback</h1>
            <p>Help us improve Animeverse. Tell us what features, characters, wallpapers, or blog topics you want next.</p>
            <form className="form-stack" onSubmit=${submitFeedback}>
              <select className="form-select" value=${fbRating} onChange=${(e) => setFbRating(e.target.value)}>
                <option value="5">★★★★★ — 5 / 5 Excellent</option>
                <option value="4">★★★★☆ — 4 / 5 Good</option>
                <option value="3">★★★☆☆ — 3 / 5 Average</option>
                <option value="2">★★☆☆☆ — 2 / 5 Needs Work</option>
                <option value="1">★☆☆☆☆ — 1 / 5 Poor</option>
              </select>
              <select className="form-select" value=${fbCat} onChange=${(e) => setFbCat(e.target.value)}>
                <option value="UI / Design">UI / Design</option>
                <option value="Wallpapers">Wallpapers Request</option>
                <option value="Anime APIs">Anime APIs &amp; Search</option>
                <option value="Blogs & News">Blogs &amp; News</option>
                <option value="Bug Report">Bug Report</option>
              </select>
              <textarea className="form-textarea" rows="5" required placeholder="Write your feedback here..." value=${fbMsg} onInput=${(e) => setFbMsg(e.target.value)}></textarea>
              <button className="btn-pill primary" type="submit" style=${{ alignSelf: 'flex-start' }}>Submit Feedback</button>
              ${fbStatus && html`<p style=${{ color: '#fff', fontWeight: 600 }}>${fbStatus}</p>`}
            </form>
          </section>
        `}

        ${tab === 'contact' && html`
          <section className="page-card">
            <div className="hero-badge">SUPPORT · KNIGHT LTD</div>
            <h1>Contact Us</h1>
            <p>Questions, partnership inquiries, DMCA notices, or wallpaper credit requests? Send a message or reach us directly on Telegram.</p>
            <div style=${{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '14px' }}>
              <a className="eco-pill" href="https://t.me/knight_ltd" target="_blank" rel="noopener"><i className="fa-brands fa-telegram"></i> Telegram @knight_ltd</a>
              <a className="eco-pill" href="https://youtube.com/@kinghtltd?si=y_uxbTuy21KtHN3O" target="_blank" rel="noopener"><i className="fa-brands fa-youtube"></i> YouTube</a>
              <a className="eco-pill" href="https://knightltd.cyou/" target="_blank" rel="noopener">knightltd.cyou ↗</a>
            </div>
            <form className="form-stack" onSubmit=${submitContact}>
              <input className="form-input" required placeholder="Your Name" value=${ctName} onInput=${(e) => setCtName(e.target.value)} />
              <input className="form-input" type="email" required placeholder="Your Email" value=${ctEmail} onInput=${(e) => setCtEmail(e.target.value)} />
              <input className="form-input" required placeholder="Subject" value=${ctSubj} onInput=${(e) => setCtSubj(e.target.value)} />
              <textarea className="form-textarea" rows="5" required placeholder="Your message..." value=${ctMsg} onInput=${(e) => setCtMsg(e.target.value)}></textarea>
              <button className="btn-pill primary" type="submit" style=${{ alignSelf: 'flex-start' }}>Send Message</button>
              ${ctStatus && html`<p style=${{ color: '#fff', fontWeight: 600 }}>${ctStatus}</p>`}
            </form>
          </section>
        `}
      </main>

      ${searchOpen && html`
        <div className="search-overlay" onClick=${() => setSearchOpen(false)}>
          <div className="search-palette" onClick=${(e) => e.stopPropagation()}>
            <form className="search-palette-top" onSubmit=${(e) => { setSearchOpen(false); runSearch(e); }}>
              <i className="fa-solid fa-magnifying-glass" style=${{ color: 'var(--muted)' }}></i>
              <input
                autoFocus
                placeholder="Type Tanjiro, Demon Slayer, Totoro, Frieren, One Piece..."
                value=${searchQ}
                onInput=${(e) => setSearchQ(e.target.value)}
              />
              ${searchQ && html`<button type="button" className="section-link" onClick=${() => { setSearchQ(''); setSearchResults([]); setSearchWallHits([]); }}>Clear</button>`}
              <button type="button" className="circle-btn" onClick=${() => setSearchOpen(false)}>✕</button>
            </form>
            <div className="search-palette-tabs">
              ${['anime', 'wallpaper', 'manga', 'character', 'kitsu', 'shikimori'].map((k) => html`
                <button key=${k} className=${`chip ${searchKind === k ? 'active' : ''}`} onClick=${() => setSearchKind(k)}>${k.toUpperCase()}</button>
              `)}
            </div>
            <div className="search-palette-body">
              ${!searchQ.trim() && html`
                <div>
                  <div style=${{ fontSize: '0.74rem', color: 'var(--muted)', marginBottom: '10px', textTransform: 'uppercase' }}>Popular Wallpapers &amp; Anime Searches</div>
                  <div className="chip-row">
                    ${['Tanjiro', 'Demon Slayer', 'Totoro', 'Evangelion', 'Bocchi', 'Frieren', 'One Piece', 'Christmas', 'Sakura', 'Cyberpunk'].map((term) => html`
                      <button key=${term} className="chip" onClick=${() => setSearchQ(term)}>${term}</button>
                    `)}
                  </div>
                </div>
              `}
              ${searchQ.trim() && searchWallHits.length > 0 && html`
                <div>
                  <div style=${{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span style=${{ fontSize: '0.72rem', color: 'var(--muted)', textTransform: 'uppercase' }}>Instant HD Wallpapers (${searchWallHits.length})</span>
                    <button className="section-link" onClick=${() => { setSearchOpen(false); openWallpaperSearch(searchQ); }}>View All →</button>
                  </div>
                  <div className="wall-search-hit-grid">
                    ${searchWallHits.slice(0, 4).map((w) => html`
                      <div key=${w.slug} className="wall-search-hit" onClick=${() => { setSearchOpen(false); openWallpaperDetail(w); }}>
                        <img src=${w.thumb || w.url} alt=${w.title} onError=${handleImgError} />
                        <div>${w.character || w.title}</div>
                      </div>
                    `)}
                  </div>
                </div>
              `}
              ${searchBusy && html`<div className="skeleton" style=${{ height: '64px' }}></div>`}
              ${searchQ.trim() && !searchBusy && searchKind !== 'wallpaper' && searchResults.slice(0, 6).map((r) => html`
                <div key=${`${r.source || 'item'}-${r.id}`} className="search-hit" onClick=${() => { setSearchOpen(false); openMediaDetail(r); }}>
                  ${r.cover ? html`<img src=${r.cover} alt=${r.title} onError=${handleImgError} />` : html`<div style=${{ width: '48px', height: '64px', background: '#151515' }}></div>`}
                  <div>
                    <h4>${r.title}</h4>
                    <span>${(r.source || 'API').toUpperCase()} · ${r.episodes || 'Info'}</span>
                  </div>
                  <span style=${{ fontSize: '0.8rem', fontWeight: 700 }}>★ ${r.score || '—'}</span>
                </div>
              `)}
            </div>
          </div>
        </div>
      `}

      ${menuOpen && html`
        <div className="drawer-backdrop" onClick=${() => setMenuOpen(false)}>
          <aside className="drawer-panel" onClick=${(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div className="brand"><img src="/assets/logo.png" alt="Animeverse" /><span>ALL CATEGORIES</span></div>
              <button className="circle-btn" onClick=${() => setMenuOpen(false)}>✕</button>
            </div>

            <form className="wall-search-box" style=${{ width: '100%' }} onSubmit=${(e) => { setMenuOpen(false); runSearch(e); }}>
              <i className="fa-solid fa-magnifying-glass" style=${{ color: 'var(--muted)' }}></i>
              <input placeholder="Search Tanjiro, anime, manga..." value=${searchQ} onInput=${(e) => setSearchQ(e.target.value)} />
            </form>

            <div className="drawer-group">
              <h4>Wallpaper Vault (${wpTotalAll}+ HD &amp; 4K)</h4>
              <div className="drawer-grid">
                <button className="drawer-item" onClick=${() => { openWallpaperSearch(''); setMenuOpen(false); }}><i className="fa-solid fa-images"></i> All Wallpapers</button>
                <button className="drawer-item" onClick=${() => { openWallpaperSearch('Tanjiro'); setMenuOpen(false); }}><i className="fa-solid fa-fire"></i> Tanjiro / KNY</button>
                <button className="drawer-item" onClick=${() => { openWallpaperSearch('', 'christmas-winter'); setMenuOpen(false); }}><i className="fa-solid fa-snowflake"></i> Christmas Anime</button>
                <button className="drawer-item" onClick=${() => { openWallpaperSearch('', 'ghibli-aesthetic'); setMenuOpen(false); }}><i className="fa-solid fa-leaf"></i> Studio Ghibli</button>
                <button className="drawer-item" onClick=${() => { openWallpaperSearch('', 'linux-coding'); setMenuOpen(false); }}><i className="fa-solid fa-terminal"></i> Linux &amp; Coding</button>
                <button className="drawer-item" onClick=${() => { navigate('gallery'); setMenuOpen(false); }}><i className="fa-solid fa-globe"></i> Live 8-API</button>
              </div>
            </div>

            <div className="drawer-group">
              <h4>Anime, Manga &amp; Tools</h4>
              <div className="drawer-grid">
                <button className="drawer-item" onClick=${() => { navigate('discover'); setMenuOpen(false); }}><i className="fa-solid fa-fire"></i> Trending Anime</button>
                <button className="drawer-item" onClick=${() => { navigate('watch'); setMenuOpen(false); }}><i className="fa-solid fa-tv"></i> Watch / Stream</button>
                <button className="drawer-item" onClick=${() => { navigate('schedule'); setMenuOpen(false); }}><i className="fa-solid fa-calendar"></i> Airing Schedule</button>
                <button className="drawer-item" onClick=${() => { setSearchKind('manga'); navigate('search'); setMenuOpen(false); }}><i className="fa-solid fa-book-open"></i> Manga Search</button>
                <button className="drawer-item" onClick=${() => { navigate('music'); setMenuOpen(false); }}><i className="fa-solid fa-music"></i> AnimeThemes</button>
                <button className="drawer-item" onClick=${() => { navigate('scene'); setMenuOpen(false); }}><i className="fa-solid fa-camera"></i> Scene AI Search</button>
                <button className="drawer-item" onClick=${() => { navigate('blogs'); setMenuOpen(false); }}><i className="fa-solid fa-newspaper"></i> Journal (${blogs.length})</button>
                <button className="drawer-item" onClick=${() => { navigate('watchlist'); setMenuOpen(false); }}><i className="fa-solid fa-bookmark"></i> Watchlist (${watchlist.length})</button>
              </div>
            </div>

            <div className="drawer-group">
              <h4>Pages &amp; Support</h4>
              <div className="drawer-grid">
                <button className="drawer-item" onClick=${() => { navigate('privacy'); setMenuOpen(false); }}>Privacy Policy</button>
                <button className="drawer-item" onClick=${() => { navigate('terms'); setMenuOpen(false); }}>Terms &amp; Conditions</button>
                <button className="drawer-item" onClick=${() => { navigate('sitemap'); setMenuOpen(false); }}>Sitemap</button>
                <button className="drawer-item" onClick=${() => { navigate('feedback'); setMenuOpen(false); }}>Feedback</button>
                <button className="drawer-item" onClick=${() => { navigate('contact'); setMenuOpen(false); }}>Contact Us</button>
              </div>
            </div>
          </aside>
        </div>
      `}

      ${activeWall && html`
        <div className="modal-backdrop" onClick=${() => setActiveWall(null)}>
          <div className="modal-card" style=${{ maxWidth: '960px' }} onClick=${(e) => e.stopPropagation()}>
            <button className="modal-close" onClick=${() => setActiveWall(null)}>✕</button>
            <img src=${activeWall.url} alt=${activeWall.alt || activeWall.title || activeWall.artist || 'Anime Wallpaper'} onError=${handleImgError} style=${{ width: '100%', maxHeight: '68vh', objectFit: 'contain', borderRadius: '10px', background: '#000' }} />
            <div style=${{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h2 style=${{ fontSize: '1.15rem', fontWeight: 800 }}>${activeWall.title || activeWall.source || 'Anime Wallpaper'}</h2>
                <div style=${{ color: 'var(--muted)', fontSize: '0.82rem', marginTop: '4px' }}>
                  ${activeWall.series || activeWall.artist || 'Curated'} ${activeWall.resolution ? `· ${activeWall.resolution}` : ''} ${activeWall.res_badge ? `(${activeWall.res_badge})` : ''} ${activeWall.size_kb ? `· ${activeWall.size_kb} KB WebP` : ''}
                </div>
              </div>
              <div style=${{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button className="btn-pill ghost" onClick=${() => copyWallLink(activeWall)}>
                  <i className=${`fa-solid ${copiedId === (activeWall.slug || activeWall.url) ? 'fa-check' : 'fa-link'}`}></i> ${copiedId === (activeWall.slug || activeWall.url) ? 'Copied!' : 'Copy Link'}
                </button>
                <a className="btn-pill primary" href=${activeWall.url} target="_blank" rel="noopener" download=${activeWall.filename || `${activeWall.slug || 'animeverse-wallpaper-knightltd'}.webp`}>
                  <i className="fa-solid fa-download"></i> Download HD
                </a>
              </div>
            </div>
            ${activeWall.tags && activeWall.tags.length > 0 && html`
              <div className="chip-row" style=${{ marginTop: '14px' }}>
                ${activeWall.tags.slice(0, 12).map((t) => html`
                  <button key=${t} className="chip" onClick=${() => openWallpaperSearch(t)}>#${t}</button>
                `)}
              </div>
            `}
            ${activeWallRelated.length > 0 && html`
              <div style=${{ marginTop: '22px', paddingTop: '16px', borderTop: '1px solid var(--hairline)' }}>
                <h4 style=${{ fontSize: '0.8rem', color: 'var(--muted)', textTransform: 'uppercase', marginBottom: '12px' }}>Related Wallpapers</h4>
                <div className="wall-search-hit-grid">
                  ${activeWallRelated.slice(0, 6).map((rw) => html`
                    <div key=${rw.slug} className="wall-search-hit" onClick=${() => openWallpaperDetail(rw)}>
                      <img src=${rw.thumb || rw.url} alt=${rw.title} loading="lazy" onError=${handleImgError} />
                      <div>${rw.character || rw.title}</div>
                    </div>
                  `)}
                </div>
              </div>
            `}
          </div>
        </div>
      `}

      ${activeTrailer && html`
        <div className="modal-backdrop" onClick=${() => setActiveTrailer(null)}>
          <div className="modal-card" style=${{ maxWidth: '900px', padding: '18px' }} onClick=${(e) => e.stopPropagation()}>
            <button className="modal-close" onClick=${() => setActiveTrailer(null)}>✕</button>
            <div style=${{ position: 'relative', paddingTop: '56.25%', marginTop: '12px' }}>
              <iframe src=${activeTrailer} title="Trailer" allow="autoplay; encrypted-media" allowFullScreen style=${{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}></iframe>
            </div>
          </div>
        </div>
      `}

      ${activeMedia && html`
        <div className="modal-backdrop" onClick=${() => setActiveMedia(null)}>
          <div className="modal-card" onClick=${(e) => e.stopPropagation()}>
            <button className="modal-close" onClick=${() => setActiveMedia(null)}>✕</button>
            <div className="media-detail-grid">
              ${activeMedia.cover && html`<img src=${activeMedia.cover} alt=${activeMedia.title} onError=${handleImgError} style=${{ width: '100%', borderRadius: '12px' }} />`}
              <div>
                <h2 style=${{ fontSize: '1.5rem', fontWeight: 800, marginBottom: '10px' }}>${activeMedia.title}</h2>
                <div className="hero-meta-row" style=${{ marginBottom: '12px' }}>
                  ${activeMedia.studio && html`<span className="hero-meta-pill">${activeMedia.studio}</span>`}
                  ${(activeMedia.genres || []).slice(0, 4).map((g) => html`<span key=${g} className="hero-meta-pill">${g}</span>`)}
                </div>
                <p style=${{ color: '#d4d4d4', fontSize: '0.9rem', lineHeight: 1.6, marginBottom: '14px' }}>${activeMedia.synopsis}</p>
                <div style=${{ fontSize: '0.82rem', color: 'var(--muted)', marginBottom: '14px' }}>
                  Score: ★ ${activeMedia.score || 'TBA'} · Episodes: ${activeMedia.episodes || 'TBA'} · Status: ${activeMedia.status || activeMedia.format || 'Anime'}
                </div>
                <div style=${{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                  ${activeMedia.trailer && html`
                    <button className="btn-pill primary" onClick=${() => openTrailer(activeMedia.trailer)}>
                      <i className="fa-brands fa-youtube"></i> Watch Trailer
                    </button>
                  `}
                  <button className="btn-pill ghost" onClick=${() => { setActiveMedia(null); openWallpaperSearch(activeMedia.title); }}>
                    <i className="fa-solid fa-image"></i> Find Wallpapers
                  </button>
                  ${(activeMedia.watch_links || []).map((l, idx) => html`
                    <a key=${idx} className="btn-pill ghost" href=${l.url} target="_blank" rel="noopener">
                      <i className="fa-solid fa-tv"></i> ${l.site} ↗
                    </a>
                  `)}
                </div>
              </div>
            </div>
            ${activeMedia.episodes_list && activeMedia.episodes_list.length > 0 && html`
              <div style=${{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--hairline)' }}>
                <h4 style=${{ fontSize: '0.84rem', color: 'var(--muted)', marginBottom: '10px', textTransform: 'uppercase' }}>Official Episodes</h4>
                <div style=${{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '10px', maxHeight: '220px', overflowY: 'auto' }}>
                  ${activeMedia.episodes_list.map((ep, idx) => html`
                    <a key=${idx} href=${ep.url} target="_blank" rel="noopener" className="search-hit" style=${{ gridTemplateColumns: '76px 1fr' }}>
                      <img src=${ep.thumbnail} alt=${ep.title} onError=${handleImgError} style=${{ width: '76px', height: '46px', objectFit: 'cover' }} />
                      <div>
                        <h4 style=${{ fontSize: '0.78rem' }}>${ep.title}</h4>
                        <span>${ep.site} ↗</span>
                      </div>
                    </a>
                  `)}
                </div>
              </div>
            `}
            ${mangaChapters.length > 0 && html`
              <div style=${{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--hairline)' }}>
                <h4 style=${{ fontSize: '0.84rem', color: 'var(--muted)', marginBottom: '10px', textTransform: 'uppercase' }}>Read English Chapters (MangaDex)</h4>
                <div className="chip-row" style=${{ maxHeight: '160px', overflowY: 'auto' }}>
                  ${mangaChapters.map((ch) => html`
                    <button key=${ch.id} className="chip" onClick=${async () => {
                      const p = await api(`/api/manga/pages?chapter_id=${encodeURIComponent(ch.id)}`);
                      setMangaPages(p.pages || []);
                    }}>Ch. ${ch.chapter} (${ch.pages}p)</button>
                  `)}
                </div>
              </div>
            `}
            ${mangaPages.length > 0 && html`
              <div style=${{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                ${mangaPages.map((pg, i) => html`<img key=${i} src=${pg} alt=${`Page ${i + 1}`} style=${{ width: '100%' }} loading="lazy" onError=${handleImgError} />`)}
              </div>
            `}
            ${activeMedia.characters && activeMedia.characters.length > 0 && html`
              <div style=${{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--hairline)' }}>
                <h4 style=${{ fontSize: '0.84rem', color: 'var(--muted)', marginBottom: '10px', textTransform: 'uppercase' }}>Main Characters</h4>
                <div style=${{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '10px' }}>
                  ${activeMedia.characters.map((c, idx) => html`
                    <div key=${idx} style=${{ textAlign: 'center', fontSize: '0.78rem', cursor: 'pointer' }} onClick=${() => { setActiveMedia(null); openWallpaperSearch(c.name.split(' ')[0]); }}>
                      <img src=${c.image} alt=${c.name} onError=${handleImgError} style=${{ width: '100%', aspectRatio: '1/1', objectFit: 'cover', borderRadius: '10px', marginBottom: '6px' }} />
                      <div>${c.name}</div>
                    </div>
                  `)}
                </div>
              </div>
            `}
          </div>
        </div>
      `}

      <footer className="footer">
        <div className="container footer-grid">
          <div>
            <div className="brand" style=${{ marginBottom: '12px' }}>
              <img src="/assets/logo.png" alt="Animeverse" />
              <span>ANIMEVERSE</span>
            </div>
            <p style=${{ color: 'var(--muted)', fontSize: '0.88rem', lineHeight: 1.6, maxWidth: '42ch' }}>
              All-in-one monochrome anime hub featuring ${wpTotalAll || '600'}+ searchable 4K &amp; HD wallpapers, trending anime, manga, soundtracks, scene AI search, and editorial guides at animeverse.knightltd.cyou.
            </p>
          </div>
          <div>
            <h4 style=${{ fontSize: '0.9rem', marginBottom: '10px' }}>Pages &amp; Legal</h4>
            <div className="ecosystem-links">
              <a className="eco-pill" href="/wallpapers" onClick=${(e) => { e.preventDefault(); navigate('wallpapers'); }}>Wallpapers</a>
              <a className="eco-pill" href="/blogs" onClick=${(e) => { e.preventDefault(); navigate('blogs'); }}>Blogs</a>
              <a className="eco-pill" href="/privacy-policy" onClick=${(e) => { e.preventDefault(); navigate('privacy'); }}>Privacy Policy</a>
              <a className="eco-pill" href="/terms" onClick=${(e) => { e.preventDefault(); navigate('terms'); }}>Terms</a>
              <a className="eco-pill" href="/sitemap" onClick=${(e) => { e.preventDefault(); navigate('sitemap'); }}>Sitemap</a>
              <a className="eco-pill" href="/feedback" onClick=${(e) => { e.preventDefault(); navigate('feedback'); }}>Feedback</a>
              <a className="eco-pill" href="/contact" onClick=${(e) => { e.preventDefault(); navigate('contact'); }}>Contact</a>
              <a className="eco-pill" href="https://t.me/knight_ltd" target="_blank" rel="noopener"><i className="fa-brands fa-telegram"></i> Telegram</a>
              <a className="eco-pill" href="https://youtube.com/@kinghtltd?si=y_uxbTuy21KtHN3O" target="_blank" rel="noopener"><i className="fa-brands fa-youtube"></i> YouTube</a>
            </div>
          </div>
          <div>
            <h4 style=${{ fontSize: '0.9rem', marginBottom: '10px' }}>Knight LTD Ecosystem</h4>
            <div className="ecosystem-links">
              ${KNIGHT_SITES.map((s) => html`
                <a key=${s.name} className="eco-pill" href=${s.url} target="_blank" rel="noopener">${s.name} ↗</a>
              `)}
            </div>
          </div>
        </div>
      </footer>
      <nav className="mobile-bottom-nav" aria-label="Mobile Navigation">
        <button className=${`mb-btn ${tab === 'discover' ? 'active' : ''}`} onClick=${() => navigate('discover')}>
          <i className="fa-solid fa-compass"></i><span>Discover</span>
        </button>
        <button className=${`mb-btn ${tab === 'wallpapers' || tab === 'gallery' ? 'active' : ''}`} onClick=${() => navigate('wallpapers')}>
          <i className="fa-solid fa-image"></i><span>Walls</span>
        </button>
        <button className=${`mb-btn ${searchOpen || tab === 'search' ? 'active' : ''}`} onClick=${() => setSearchOpen(true)}>
          <i className="fa-solid fa-magnifying-glass"></i><span>Search</span>
        </button>
        <button className=${`mb-btn ${tab === 'blogs' ? 'active' : ''}`} onClick=${() => navigate('blogs')}>
          <i className="fa-solid fa-newspaper"></i><span>Journal</span>
        </button>
        <button className=${`mb-btn ${menuOpen ? 'active' : ''}`} onClick=${() => setMenuOpen(true)}>
          <i className="fa-solid fa-bars"></i><span>Menu</span>
        </button>
      </nav>
    </div>
  `;
}

try {
  createRoot(document.getElementById('root')).render(html`<${App} />`);
} catch (err) {
  document.getElementById('root').innerHTML = `<pre style="color:#fff;padding:24px;white-space:pre-wrap">${err && err.stack ? err.stack : err}</pre>`;
}

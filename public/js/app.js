const { useEffect, useState } = window.React;
const { createRoot } = window.ReactDOM;
const html = window.htm.bind(window.React.createElement);

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const GALLERY_SOURCES = [
  { id: 'all', label: 'All APIs', tag: 'anime' },
  { id: 'wallhaven', label: 'Wallhaven HD', tag: 'anime' },
  { id: 'konachan', label: 'Konachan Safe', tag: 'scenery' },
  { id: 'danbooru', label: 'Danbooru Safe', tag: '1girl' },
  { id: 'zerochan', label: 'Zerochan', tag: 'Naruto' },
  { id: 'nekos_best', label: 'Nekos.best', tag: 'neko' },
  { id: 'waifu_pics', label: 'Waifu.pics', tag: 'waifu' },
  { id: 'waifu_im', label: 'Waifu.im', tag: 'maid' },
  { id: 'nekos_life', label: 'Nekos.life', tag: 'wallpaper' },
];
const WALLPAPER_CATEGORIES = [
  { label: 'All Wallpapers', source: 'all', tag: 'anime' },
  { label: 'Monochrome / B&W', source: 'wallhaven', tag: 'monochrome anime' },
  { label: 'Anime Scenery', source: 'konachan', tag: 'scenery' },
  { label: 'Cyberpunk', source: 'wallhaven', tag: 'cyberpunk anime' },
  { label: 'Shonen Characters', source: 'zerochan', tag: 'Jujutsu Kaisen' },
  { label: 'Studio Ghibli Art', source: 'wallhaven', tag: 'studio ghibli' },
  { label: 'Waifu & Neko', source: 'nekos_best', tag: 'neko' },
  { label: 'Reactions & GIFs', source: 'nekos_best', tag: 'hug' },
  { label: 'Night Sky', source: 'danbooru', tag: 'night_sky' },
];
const KNIGHT_SITES = [
  { name: 'Knight LTD', url: 'https://knightltd.cyou/' },
  { name: 'KairoSEO', url: 'https://kairoseo.knightltd.cyou/' },
  { name: 'TempMail', url: 'https://tempmail.knightltd.cyou/' },
  { name: 'KairoTyper', url: 'https://kairotyper.knightltd.cyou/' },
  { name: 'KairoHub', url: 'https://kairohub.knightltd.cyou/' },
  { name: 'KairoPlay', url: 'https://kairoplay.knightltd.cyou/' },
  { name: 'KairoVaani', url: 'https://kairovaani.knightltd.cyou/' },
];

async function api(path, opts = {}) {
  const res = await fetch(path, opts);
  return res.json();
}

const ROUTE_TO_TAB = {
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

const TAB_TO_ROUTE = {
  discover: '/',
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

function App() {
  const [tab, setTab] = useState(() => ROUTE_TO_TAB[window.location.pathname] || 'discover');
  const [trending, setTrending] = useState([]);
  const [airing, setAiring] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [movies, setMovies] = useState([]);
  const [ghibli, setGhibli] = useState([]);
  const [genreFilter, setGenreFilter] = useState('All');
  const [quote, setQuote] = useState(null);
  const [slide, setSlide] = useState(0);

  const [searchQ, setSearchQ] = useState('');
  const [searchKind, setSearchKind] = useState('anime');
  const [searchResults, setSearchResults] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchBusy, setSearchBusy] = useState(false);

  const [day, setDay] = useState('monday');
  const [schedule, setSchedule] = useState([]);

  const [galSource, setGalSource] = useState('all');
  const [galTag, setGalTag] = useState('anime');
  const [galCat, setGalCat] = useState('All Wallpapers');
  const [gallery, setGallery] = useState([]);

  const [musicQ, setMusicQ] = useState('');
  const [themes, setThemes] = useState([]);
  const [watchItems, setWatchItems] = useState([]);
  const [activeStream, setActiveStream] = useState(null);

  const [sceneUrl, setSceneUrl] = useState('');
  const [sceneMatches, setSceneMatches] = useState([]);
  const [sceneLoading, setSceneLoading] = useState(false);

  const [blogs, setBlogs] = useState([]);
  const [blogCat, setBlogCat] = useState('All');
  const [activeBlog, setActiveBlog] = useState(null);
  const [agentBusy, setAgentBusy] = useState(false);
  const [agentMsg, setAgentMsg] = useState('');

  const [activeMedia, setActiveMedia] = useState(null);
  const [activeWall, setActiveWall] = useState(null);
  const [activeTrailer, setActiveTrailer] = useState(null);
  const [mangaChapters, setMangaChapters] = useState([]);
  const [mangaPages, setMangaPages] = useState([]);
  const [blogSearch, setBlogSearch] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [watchlist, setWatchlist] = useState(() => {
    try { return JSON.parse(localStorage.getItem('av_watchlist') || '[]'); } catch { return []; }
  });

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

  const navigate = (nextTab) => {
    setTab(nextTab);
    const targetUrl = TAB_TO_ROUTE[nextTab] || '/';
    if (window.location.pathname !== targetUrl) {
      window.history.pushState({}, '', targetUrl);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onPop = () => setTab(ROUTE_TO_TAB[window.location.pathname] || 'discover');
    const onKey = (e) => {
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA')) {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
      }
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  useEffect(() => {
    if (!searchOpen || !searchQ.trim()) return;
    const t = setTimeout(async () => {
      setSearchBusy(true);
      const d = await api(`/api/anime/search?q=${encodeURIComponent(searchQ)}&kind=${searchKind}`);
      setSearchResults(d.items || []);
      setSearchBusy(false);
    }, 300);
    return () => clearTimeout(t);
  }, [searchQ, searchKind, searchOpen]);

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
    });
  }, []);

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
    window.gsap.fromTo('.section', { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.55, stagger: 0.08, ease: 'power2.out' });
  }, [tab, trending.length]);

  useEffect(() => {
    if (tab === 'watch') api('/api/watch').then((d) => {
      const list = d.items || [];
      setWatchItems(list);
      if (!activeStream && list.length > 0) setActiveStream(list[0]);
    });
    if (tab === 'schedule') api(`/api/anime/schedule?day=${day}`).then((d) => setSchedule(d.items || []));
    if (tab === 'gallery') api(`/api/gallery?source=${galSource}&tag=${encodeURIComponent(galTag)}`).then((d) => setGallery(d.items || []));
    if (tab === 'music') api(`/api/music?q=${encodeURIComponent(musicQ)}`).then((d) => setThemes(d.items || []));
  }, [tab, day, galSource, galTag]);

  const runSearch = async (e) => {
    e.preventDefault();
    if (!searchQ.trim()) return;
    navigate('search');
    const d = await api(`/api/anime/search?q=${encodeURIComponent(searchQ)}&kind=${searchKind}`);
    setSearchResults(d.items || []);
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
    const d = await api('/api/scene-search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image_url: sceneUrl }),
    });
    setSceneMatches(d.matches || []);
    setSceneLoading(false);
  };

  const triggerAgent = async () => {
    setAgentBusy(true);
    setAgentMsg('GitHub AI Agent writing 5 fresh anime news posts...');
    const res = await api('/api/agent/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ count: 5 }),
    });
    const list = await api('/api/blogs?limit=60');
    setBlogs(list.items || []);
    setAgentBusy(false);
    setAgentMsg(`Published ${res.created_count || 0} new posts.`);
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
  const blogCategories = ['All', 'Upcoming News', 'Anime News', 'Reviews', 'Manga', 'Craft & Sound', 'Guides', 'Studio Spotlight'];
  const filteredBlogs = blogs.filter((b) => {
    const catOk = blogCat === 'All' || b.category === blogCat;
    const qOk = !blogSearch.trim() || b.title.toLowerCase().includes(blogSearch.toLowerCase()) || b.excerpt.toLowerCase().includes(blogSearch.toLowerCase());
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
              ['watch', 'Watch'],
              ['schedule', 'Schedule'],
              ['gallery', 'Wallpapers'],
              ['music', 'Music'],
              ['blogs', `Journal (${blogs.length})`],
            ].map(([id, label]) => html`
              <a key=${id} href=${TAB_TO_ROUTE[id]} className=${`nav-btn ${tab === id ? 'active' : ''}`} onClick=${(e) => { e.preventDefault(); navigate(id); }}>${label}</a>
            `)}
          </nav>

          <div className="nav-right">
            <button className="nav-search-pill" onClick=${() => setSearchOpen(true)}>
              <i className="fa-solid fa-magnifying-glass"></i>
              <span>Search anime, manga...</span>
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
          <span>ANIME · MANGA · SOUND · SCENE AI · JOURNAL</span>
          <div style=${{ display: 'flex', gap: '16px' }}>
            <button className="section-link" onClick=${surpriseMe}><i className="fa-solid fa-shuffle"></i> Surprise Me</button>
            <button className="section-link" onClick=${() => navigate('watchlist')}>Saved Watchlist (${watchlist.length})</button>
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
                  <img className="hero-bg" src=${currentHero.banner || currentHero.cover} alt=${currentHero.title} />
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
                    ${currentHero.trailer && html`
                      <button className="btn-pill ghost" onClick=${() => openTrailer(currentHero.trailer)}>
                        <i className="fa-brands fa-youtube"></i> Watch Trailer
                      </button>
                    `}
                    <button className="btn-pill ghost" onClick=${(e) => toggleWatchlist(e, currentHero)}>
                      <i className=${`fa-solid ${isSaved(currentHero) ? 'fa-check' : 'fa-plus'}`}></i> ${isSaved(currentHero) ? 'Saved' : 'Watchlist'}
                    </button>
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
                        <img src=${h.cover} alt=${h.title} />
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
                  <img className="chart-thumb" src=${item.cover} alt=${item.title} />
                  <div className="chart-info">
                    <h4>${item.title}</h4>
                    <span>${item.studio || item.format || 'TV'}</span>
                  </div>
                  <span style=${{ fontSize: '0.78rem', fontWeight: 700 }}>★ ${item.score}</span>
                </div>
              `)}
            </aside>
          </section>

          <div className="chip-row" style=${{ marginTop: '22px' }}>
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
                    <img src=${a.cover} alt=${a.title} loading="lazy" />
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
                    <img src=${a.cover} alt=${a.title} loading="lazy" />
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
                    <img src=${m.cover} alt=${m.title} loading="lazy" />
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
              <button className="btn-pill ghost" onClick=${() => api('/api/quote').then(setQuote)}>
                <i className="fa-solid fa-rotate"></i> Another Line
              </button>
            </div>
          `}

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Editorial & News</h2>
              <button className="section-link" onClick=${() => navigate('blogs')}>All ${blogs.length} Articles →</button>
            </div>
            ${blogs.length > 0 && html`
              <div className="editorial-split">
                <article className="lead-story" onClick=${() => openBlog(blogs[0].slug)}>
                  <img src=${blogs[0].cover_image} alt=${blogs[0].title} loading="lazy" />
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
                      <div className="story-meta"><span>${b.category}</span><span>${b.read_time} min read</span></div>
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
                    <img src=${g.cover} alt=${g.title} loading="lazy" />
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

        ${tab === 'watch' && html`
          <section className="section" style=${{ marginTop: '24px' }}>
            <div className="section-head">
              <div>
                <h2 className="section-title">Official Anime Streaming & Episodes</h2>
                <p style=${{ color: 'var(--muted)', fontSize: '0.84rem', marginTop: '4px' }}>
                  In-app Cinema Player (Official YouTube PVs/Releases) + Direct Crunchyroll, Netflix & Muse Asia Episode Links
                </p>
              </div>
              <div className="chip-row">
                <a className="chip" href="https://www.youtube.com/@MuseAsia" target="_blank" rel="noopener">Muse Asia (Free) ↗</a>
                <a className="chip" href="https://www.youtube.com/@AniOneAsia" target="_blank" rel="noopener">Ani-One Asia (Free) ↗</a>
              </div>
            </div>

            ${activeStream && html`
              <div className="page-card" style=${{ marginTop: '0', marginBottom: '28px', padding: '24px' }}>
                <div style=${{ display: 'grid', gridTemplateColumns: '1.3fr 0.7fr', gap: '24px' }}>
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
                      <img src=${activeStream.banner || activeStream.cover} alt=${activeStream.title} style=${{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', border: '1px solid var(--hairline)' }} />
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
                        <p style=${{ color: 'var(--muted)', fontSize: '0.86rem' }}>Use the official platform buttons on the left to stream full episodes.</p>
                      `}
                      ${(activeStream.episodes_list || []).map((ep, idx) => html`
                        <a key=${idx} href=${ep.url} target="_blank" rel="noopener" className="search-hit" style=${{ gridTemplateColumns: '88px 1fr' }}>
                          <img src=${ep.thumbnail} alt=${ep.title} style=${{ width: '88px', height: '52px', objectFit: 'cover' }} />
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
                    <img src=${w.cover} alt=${w.title} loading="lazy" />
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
                  ${s.cover && html`<img src=${s.cover} alt=${s.title} loading="lazy" />`}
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
            <div className="section-head">
              <h2 className="section-title">Multi-API Search</h2>
              <form className="chip-row" onSubmit=${runSearch}>
                ${['anime', 'manga', 'character', 'kitsu', 'shikimori'].map((k) => html`
                  <button type="button" key=${k} className=${`chip ${searchKind === k ? 'active' : ''}`} onClick=${() => setSearchKind(k)}>${k.toUpperCase()}</button>
                `)}
                <input
                  className="chip"
                  style=${{ minWidth: '220px', color: '#fff', textAlign: 'left' }}
                  placeholder="Type title and press Enter..."
                  value=${searchQ}
                  onInput=${(e) => setSearchQ(e.target.value)}
                />
                <button className="chip active" type="submit">Search</button>
              </form>
            </div>
            <div className="grid-cards">
              ${searchResults.map((r) => html`
                <article key=${`${r.source}-${r.id}`} className="media-card" onClick=${() => setActiveMedia(r)}>
                  ${r.cover && html`<img src=${r.cover} alt=${r.title} loading="lazy" />`}
                  <div className="media-body">
                    <h3>${r.title}</h3>
                    <div className="media-sub"><span>${r.source}</span><span>${r.score || r.status || ''}</span></div>
                  </div>
                </article>
              `)}
            </div>
          </section>
        `}

        ${tab === 'gallery' && html`
          <section className="section">
            <div className="section-head">
              <div>
                <h2 className="section-title">SFW Anime Wallpapers & Art Hub</h2>
                <p style=${{ color: 'var(--muted)', fontSize: '0.84rem', marginTop: '4px' }}>
                  Aggregated from Wallhaven, Konachan, Danbooru, Zerochan, Nekos.best, Waifu.pics, Waifu.im & Nekos.life
                </p>
              </div>
              <form className="chip-row" onSubmit=${(e) => { e.preventDefault(); api(`/api/gallery?source=${galSource}&tag=${encodeURIComponent(galTag)}`).then((d) => setGallery(d.items || [])); }}>
                <input className="chip" style=${{ minWidth: '180px', color: '#fff', textAlign: 'left' }} placeholder="Custom tag..." value=${galTag} onInput=${(e) => setGalTag(e.target.value)} />
                <button className="chip active" type="submit">Load</button>
              </form>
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
            <div className="grid-cards">
              ${gallery.map((g, i) => html`
                <article key=${i} className="media-card" onClick=${() => setActiveWall(g)}>
                  <div className="media-poster-wrap">
                    <img src=${g.url} alt=${g.artist} loading="lazy" />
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
            <div className="section-head">
              <h2 className="section-title">AnimeThemes Openings & Endings</h2>
              <form className="chip-row" onSubmit=${(e) => { e.preventDefault(); api(`/api/music?q=${encodeURIComponent(musicQ)}`).then((d) => setThemes(d.items || [])); }}>
                <input className="chip" style=${{ minWidth: '220px', color: '#fff' }} placeholder="Filter by anime..." value=${musicQ} onInput=${(e) => setMusicQ(e.target.value)} />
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
                    <img src=${t.cover} alt=${t.anime} style=${{ width: '100%', aspectRatio: '16/9', objectFit: 'cover', marginTop: '12px', cursor: 'pointer' }} onClick=${() => t.youtube_id ? setActiveTrailer(`https://www.youtube.com/embed/${t.youtube_id}?autoplay=1`) : window.open(t.youtube_search, '_blank')} />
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
              <button className="btn-pill primary" type="submit">${sceneLoading ? 'Scanning...' : 'Identify Scene'}</button>
            </form>
            <div className="blog-grid">
              ${sceneMatches.map((m, i) => html`
                <div key=${i} className="blog-card">
                  ${m.video ? html`<video controls preload="none" poster=${m.image} src=${m.video} style=${{ width: '100%' }}></video>` : (m.image && html`<img src=${m.image} alt=${m.title} />`)}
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
            <div className="section-head">
              <div>
                <h2 className="section-title">Animeverse Editorial & AI News</h2>
                <p style=${{ color: 'var(--muted)', fontSize: '0.84rem', marginTop: '4px' }}>
                  ${blogs.length} static SEO articles · ${agentMsg || 'Daily 5-post GitHub AI Agent ready'}
                </p>
              </div>
              <div style=${{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <input className="chip" style=${{ minWidth: '200px', color: '#fff', textAlign: 'left' }} placeholder="Filter articles..." value=${blogSearch} onInput=${(e) => setBlogSearch(e.target.value)} />
                <button className="btn-pill primary" disabled=${agentBusy} onClick=${triggerAgent}>
                  <i className="fa-solid fa-robot"></i> ${agentBusy ? 'Running Agent...' : 'Run AI Agent (+5)'}
                </button>
              </div>
            </div>
            <div className="chip-row" style=${{ marginBottom: '22px' }}>
              ${blogCategories.map((c) => html`
                <button key=${c} className=${`chip ${blogCat === c ? 'active' : ''}`} onClick=${() => setBlogCat(c)}>${c}</button>
              `)}
            </div>
            <div className="blog-grid">
              ${filteredBlogs.map((b) => html`
                <article key=${b.slug} className="blog-card" onClick=${() => openBlog(b.slug)}>
                  <img src=${b.cover_image} alt=${b.title} loading="lazy" />
                  <div className="blog-card-body">
                    <h3>${b.title}</h3>
                    <p>${b.excerpt}</p>
                    <div className="blog-meta"><span>${b.category}</span><span>${b.read_time} min · ${b.views} views</span></div>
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
                      <img src=${a.cover} alt=${a.title} loading="lazy" />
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
            <h2>2. Third-Party Anime APIs & External Links</h2>
            <p>Live anime, manga, soundtrack, and wallpaper metadata is fetched on your behalf from public community APIs (such as AniList, Jikan, MangaDex, AnimeThemes, Wallhaven, and trace.moe) with SFW filters enabled. Clicking external links to Knight LTD services, Telegram, or YouTube is subject to their respective privacy policies.</p>
            <h2>3. Feedback & Contact Submissions</h2>
            <p>Messages submitted through our Feedback or Contact forms are used solely to respond to inquiries or improve Animeverse. We never sell or rent user data.</p>
            <h2>4. Contact</h2>
            <p>For privacy questions, reach us via our <a href="/contact" onClick=${(e) => { e.preventDefault(); navigate('contact'); }} style=${{ textDecoration: 'underline' }}>Contact Us</a> page or on Telegram at <a href="https://t.me/knight_ltd" target="_blank" rel="noopener" style=${{ textDecoration: 'underline' }}>t.me/knight_ltd</a>.</p>
          </section>
        `}

        ${tab === 'terms' && html`
          <section className="page-card">
            <div className="hero-badge">LEGAL · KNIGHT LTD</div>
            <h1>Terms & Conditions</h1>
            <p>By accessing <strong>Animeverse (animeverse.knightltd.cyou)</strong>, you agree to the following terms:</p>
            <h2>1. Informational & Editorial Use</h2>
            <p>All anime schedules, scores, synopses, and editorial blog articles are provided for informational and entertainment purposes. We do not host or stream copyrighted full-length episodes.</p>
            <h2>2. Attribution & Trademarks</h2>
            <p>All anime titles, characters, and cover artwork belong to their respective studios, publishers, and creators. Metadata is sourced from public APIs including AniList, Jikan (MyAnimeList), Kitsu, MangaDex, and AnimeThemes.</p>
            <h2>3. Acceptable Use</h2>
            <ul>
              <li>Do not abuse API endpoints with automated scraping or denial-of-service traffic.</li>
              <li>Do not submit abusive, spam, or unlawful content through Feedback or Contact forms.</li>
            </ul>
            <h2>4. Changes</h2>
            <p>Knight LTD may update these terms at any time. Continued use of Animeverse constitutes acceptance of the updated terms.</p>
          </section>
        `}

        ${tab === 'sitemap' && html`
          <section className="page-card">
            <div className="hero-badge">NAVIGATION · XML & HTML</div>
            <h1>Site Map</h1>
            <p>Browse all sections, legal pages, Knight LTD ecosystem links, and static SEO blog posts (<a href="/sitemap.xml" target="_blank" rel="noopener" style=${{ textDecoration: 'underline' }}>View sitemap.xml ↗</a>).</p>
            <div className="sitemap-grid">
              <div className="sitemap-col">
                <h3>Core Sections</h3>
                <a href="/" onClick=${(e) => { e.preventDefault(); navigate('discover'); }}>Discover & Trending</a>
                <a href="/schedule" onClick=${(e) => { e.preventDefault(); navigate('schedule'); }}>Weekly Airing Schedule</a>
                <a href="/search" onClick=${(e) => { e.preventDefault(); navigate('search'); }}>Multi-API Search</a>
                <a href="/gallery" onClick=${(e) => { e.preventDefault(); navigate('gallery'); }}>SFW Gallery & Wallpapers</a>
                <a href="/music" onClick=${(e) => { e.preventDefault(); navigate('music'); }}>AnimeThemes Soundtracks</a>
                <a href="/scene-search" onClick=${(e) => { e.preventDefault(); navigate('scene'); }}>trace.moe Scene Search</a>
                <a href="/blogs" onClick=${(e) => { e.preventDefault(); navigate('blogs'); }}>All Blogs (${blogs.length})</a>
              </div>
              <div className="sitemap-col">
                <h3>Support & Legal</h3>
                <a href="/privacy-policy" onClick=${(e) => { e.preventDefault(); navigate('privacy'); }}>Privacy Policy</a>
                <a href="/terms" onClick=${(e) => { e.preventDefault(); navigate('terms'); }}>Terms & Conditions</a>
                <a href="/feedback" onClick=${(e) => { e.preventDefault(); navigate('feedback'); }}>Send Feedback</a>
                <a href="/contact" onClick=${(e) => { e.preventDefault(); navigate('contact'); }}>Contact Us</a>
                <a href="/admin">Admin Console</a>
              </div>
              <div className="sitemap-col">
                <h3>Latest Blog Posts</h3>
                ${blogs.slice(0, 12).map((b) => html`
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
            <p>Help us improve Animeverse. Tell us what features, anime APIs, or blog topics you want next.</p>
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
                <option value="Anime APIs">Anime APIs & Search</option>
                <option value="Blogs & News">Blogs & News</option>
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
            <p>Questions, partnership inquiries, DMCA notices, or API suggestions? Send a message or reach us directly on Telegram.</p>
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

      ${activeBlog && html`
        <div className="modal-backdrop" onClick=${() => { setActiveBlog(null); window.history.pushState({}, '', '/'); }}>
          <article className="modal-card" onClick=${(e) => e.stopPropagation()}>
            <button className="modal-close" onClick=${() => { setActiveBlog(null); window.history.pushState({}, '', '/'); }}>✕</button>
            <img src=${activeBlog.cover_image} alt=${activeBlog.title} style=${{ width: '100%', borderRadius: '12px', marginBottom: '18px' }} />
            <div style=${{ fontSize: '0.8rem', color: 'var(--muted)', marginBottom: '8px' }}>
              ${activeBlog.category} · ${activeBlog.author} · Source: ${activeBlog.source_name}
            </div>
            <h2 style=${{ fontSize: '1.8rem', fontWeight: 800, marginBottom: '16px', lineHeight: 1.15 }}>${activeBlog.title}</h2>
            <div style=${{ color: '#d4d4d4', lineHeight: 1.7, whiteSpace: 'pre-line', fontSize: '0.96rem' }}>${activeBlog.content}</div>
          </article>
        </div>
      `}

      ${searchOpen && html`
        <div className="search-overlay" onClick=${() => setSearchOpen(false)}>
          <div className="search-palette" onClick=${(e) => e.stopPropagation()}>
            <form className="search-palette-top" onSubmit=${(e) => { setSearchOpen(false); runSearch(e); }}>
              <i className="fa-solid fa-magnifying-glass" style=${{ color: 'var(--muted)' }}></i>
              <input
                autoFocus
                placeholder="Search anime, manga, characters..."
                value=${searchQ}
                onInput=${(e) => setSearchQ(e.target.value)}
              />
              ${searchQ && html`<button type="button" className="section-link" onClick=${() => { setSearchQ(''); setSearchResults([]); }}>Clear</button>`}
              <button type="button" className="circle-btn" onClick=${() => setSearchOpen(false)}>✕</button>
            </form>
            <div className="search-palette-tabs">
              ${['anime', 'manga', 'character', 'kitsu', 'shikimori'].map((k) => html`
                <button key=${k} className=${`chip ${searchKind === k ? 'active' : ''}`} onClick=${() => setSearchKind(k)}>${k.toUpperCase()}</button>
              `)}
            </div>
            <div className="search-palette-body">
              ${!searchQ.trim() && html`
                <div>
                  <div style=${{ fontSize: '0.74rem', color: 'var(--muted)', marginBottom: '10px', textTransform: 'uppercase' }}>Popular Searches</div>
                  <div className="chip-row">
                    ${['Chainsaw Man', 'Frieren', 'Solo Leveling', 'Dandadan', 'One Piece', 'Jujutsu Kaisen'].map((term) => html`
                      <button key=${term} className="chip" onClick=${() => setSearchQ(term)}>${term}</button>
                    `)}
                  </div>
                </div>
              `}
              ${searchBusy && html`<div className="skeleton" style=${{ height: '64px' }}></div>`}
              ${searchQ.trim() && !searchBusy && searchResults.slice(0, 8).map((r) => html`
                <div key=${`${r.source}-${r.id}`} className="search-hit" onClick=${() => { setSearchOpen(false); openMediaDetail(r); }}>
                  ${r.cover ? html`<img src=${r.cover} alt=${r.title} />` : html`<div style=${{ width: '48px', height: '64px', background: '#151515' }}></div>`}
                  <div>
                    <h4>${r.title}</h4>
                    <span>${r.source.toUpperCase()} · ${r.episodes || 'Info'}</span>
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

            <form className="nav-search" style=${{ display: 'flex', width: '100%' }} onSubmit=${(e) => { setMenuOpen(false); runSearch(e); }}>
              <i className="fa-solid fa-magnifying-glass"></i>
              <input placeholder="Search anime, manga, characters..." value=${searchQ} onInput=${(e) => setSearchQ(e.target.value)} />
            </form>

            <div className="drawer-group">
              <h4>Anime, Manga & Characters</h4>
              <div className="drawer-grid">
                <button className="drawer-item" onClick=${() => { navigate('discover'); setMenuOpen(false); }}><i className="fa-solid fa-fire"></i> Trending Anime</button>
                <button className="drawer-item" onClick=${() => { navigate('watch'); setMenuOpen(false); }}><i className="fa-solid fa-tv"></i> Watch / Stream</button>
                <button className="drawer-item" onClick=${() => { navigate('schedule'); setMenuOpen(false); }}><i className="fa-solid fa-calendar"></i> Airing Schedule</button>
                <button className="drawer-item" onClick=${() => { setSearchKind('manga'); navigate('search'); setMenuOpen(false); }}><i className="fa-solid fa-book-open"></i> Manga Search</button>
                <button className="drawer-item" onClick=${() => { setSearchKind('character'); navigate('search'); setMenuOpen(false); }}><i className="fa-solid fa-user-astronaut"></i> Characters</button>
                <button className="drawer-item" onClick=${() => { navigate('music'); setMenuOpen(false); }}><i className="fa-solid fa-music"></i> AnimeThemes</button>
                <button className="drawer-item" onClick=${() => { navigate('scene'); setMenuOpen(false); }}><i className="fa-solid fa-camera"></i> Scene AI Search</button>
              </div>
            </div>

            <div className="drawer-group">
              <h4>Wallpaper & Art Categories</h4>
              <div className="drawer-grid">
                ${WALLPAPER_CATEGORIES.slice(0, 6).map((c) => html`
                  <button key=${c.label} className="drawer-item" onClick=${() => { setGalCat(c.label); setGalSource(c.source); setGalTag(c.tag); navigate('gallery'); setMenuOpen(false); }}>
                    <i className="fa-solid fa-image"></i> ${c.label}
                  </button>
                `)}
              </div>
            </div>

            <div className="drawer-group">
              <h4>Anime News & Blog Categories</h4>
              <div className="drawer-grid">
                ${['All', 'Upcoming News', 'Anime News', 'Reviews', 'Manga', 'Craft & Sound', 'Studio Spotlight', 'Guides'].map((cat) => html`
                  <button key=${cat} className="drawer-item" onClick=${() => { setBlogCat(cat); navigate('blogs'); setMenuOpen(false); }}>
                    <i className="fa-solid fa-newspaper"></i> ${cat}
                  </button>
                `)}
              </div>
            </div>

            <div className="drawer-group">
              <h4>Pages & Support</h4>
              <div className="drawer-grid">
                <button className="drawer-item" onClick=${() => { navigate('privacy'); setMenuOpen(false); }}>Privacy Policy</button>
                <button className="drawer-item" onClick=${() => { navigate('terms'); setMenuOpen(false); }}>Terms & Conditions</button>
                <button className="drawer-item" onClick=${() => { navigate('sitemap'); setMenuOpen(false); }}>Sitemap</button>
                <button className="drawer-item" onClick=${() => { navigate('feedback'); setMenuOpen(false); }}>Feedback</button>
                <button className="drawer-item" onClick=${() => { navigate('contact'); setMenuOpen(false); }}>Contact Us</button>
                <a className="drawer-item" href="/admin">Admin Console ↗</a>
              </div>
            </div>
          </aside>
        </div>
      `}

      ${activeWall && html`
        <div className="modal-backdrop" onClick=${() => setActiveWall(null)}>
          <div className="modal-card" style=${{ maxWidth: '920px' }} onClick=${(e) => e.stopPropagation()}>
            <button className="modal-close" onClick=${() => setActiveWall(null)}>✕</button>
            <img src=${activeWall.url} alt=${activeWall.artist} style=${{ width: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: '14px', background: '#000' }} />
            <div style=${{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <strong>${activeWall.source}</strong>
                <span style=${{ color: 'var(--muted)', marginLeft: '10px', fontSize: '0.86rem' }}>${activeWall.artist}</span>
              </div>
              <a className="btn-pill primary" href=${activeWall.url} target="_blank" rel="noopener" download>
                <i className="fa-solid fa-download"></i> Open Full HD
              </a>
            </div>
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
            <div style=${{ display: 'grid', gridTemplateColumns: '180px 1fr', gap: '20px', alignItems: 'start' }}>
              ${activeMedia.cover && html`<img src=${activeMedia.cover} alt=${activeMedia.title} style=${{ width: '100%', borderRadius: '12px' }} />`}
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
                  ${(activeMedia.watch_links || []).map((l, idx) => html`
                    <a key=${idx} className="btn-pill ghost" href=${l.url} target="_blank" rel="noopener">
                      <i className="fa-solid fa-tv"></i> ${l.site} ↗
                    </a>
                  `)}
                </div>
              </div>
            </div>
            ${activeMedia.episodes_list && activeMedia.episodes_list.length > 0 && html`
              <div style=${{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
                <h4 style=${{ fontSize: '0.84rem', color: 'var(--muted)', marginBottom: '10px', textTransform: 'uppercase' }}>Official Episodes</h4>
                <div style=${{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '10px', maxHeight: '220px', overflowY: 'auto' }}>
                  ${activeMedia.episodes_list.map((ep, idx) => html`
                    <a key=${idx} href=${ep.url} target="_blank" rel="noopener" className="search-hit" style=${{ gridTemplateColumns: '76px 1fr' }}>
                      <img src=${ep.thumbnail} alt=${ep.title} style=${{ width: '76px', height: '46px', objectFit: 'cover' }} />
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
              <div style=${{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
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
                ${mangaPages.map((pg, i) => html`<img key=${i} src=${pg} alt=${`Page ${i + 1}`} style=${{ width: '100%' }} loading="lazy" />`)}
              </div>
            `}
            ${activeMedia.characters && activeMedia.characters.length > 0 && html`
              <div style=${{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--border)' }}>
                <h4 style=${{ fontSize: '0.84rem', color: 'var(--muted)', marginBottom: '10px', textTransform: 'uppercase' }}>Main Characters</h4>
                <div style=${{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: '10px' }}>
                  ${activeMedia.characters.map((c, idx) => html`
                    <div key=${idx} style=${{ textAlign: 'center', fontSize: '0.78rem' }}>
                      <img src=${c.image} alt=${c.name} style=${{ width: '100%', aspectRatio: '1/1', objectFit: 'cover', borderRadius: '10px', marginBottom: '6px' }} />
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
              All-in-one monochrome anime, manga, soundtrack, scene-search, and AI-curated editorial hub at animeverse.knightltd.cyou.
            </p>
          </div>
          <div>
            <h4 style=${{ fontSize: '0.9rem', marginBottom: '10px' }}>Pages & Legal</h4>
            <div className="ecosystem-links">
              <a className="eco-pill" href="/privacy-policy" onClick=${(e) => { e.preventDefault(); navigate('privacy'); }}>Privacy Policy</a>
              <a className="eco-pill" href="/terms" onClick=${(e) => { e.preventDefault(); navigate('terms'); }}>Terms & Conditions</a>
              <a className="eco-pill" href="/sitemap" onClick=${(e) => { e.preventDefault(); navigate('sitemap'); }}>Sitemap</a>
              <a className="eco-pill" href="/feedback" onClick=${(e) => { e.preventDefault(); navigate('feedback'); }}>Feedback</a>
              <a className="eco-pill" href="/contact" onClick=${(e) => { e.preventDefault(); navigate('contact'); }}>Contact Us</a>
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
        <button className=${`mb-btn ${searchOpen || tab === 'search' ? 'active' : ''}`} onClick=${() => setSearchOpen(true)}>
          <i className="fa-solid fa-magnifying-glass"></i><span>Search</span>
        </button>
        <button className=${`mb-btn ${tab === 'gallery' ? 'active' : ''}`} onClick=${() => navigate('gallery')}>
          <i className="fa-solid fa-image"></i><span>Walls</span>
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

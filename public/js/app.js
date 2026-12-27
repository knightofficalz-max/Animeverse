import React, { useEffect, useState } from 'https://esm.sh/react@18.3.1';
import { createRoot } from 'https://esm.sh/react-dom@18.3.1/client';
import htm from 'https://esm.sh/htm@3.1.1';

const html = htm.bind(React.createElement);

const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const GALLERY_SOURCES = [
  { id: 'nekos_best', label: 'Nekos.best', tag: 'neko' },
  { id: 'waifu_pics', label: 'Waifu.pics', tag: 'waifu' },
  { id: 'waifu_im', label: 'Waifu.im', tag: 'maid' },
  { id: 'wallhaven', label: 'Wallhaven', tag: 'anime' },
  { id: 'danbooru', label: 'Danbooru Safe', tag: '1girl' },
  { id: 'konachan', label: 'Konachan Safe', tag: 'scenery' },
  { id: 'zerochan', label: 'Zerochan', tag: 'Naruto' },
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

function App() {
  const [tab, setTab] = useState(() => (window.location.pathname.startsWith('/blog/') ? 'blogs' : 'discover'));
  const [trending, setTrending] = useState([]);
  const [upcoming, setUpcoming] = useState([]);
  const [ghibli, setGhibli] = useState([]);
  const [quote, setQuote] = useState(null);
  const [slide, setSlide] = useState(0);

  const [searchQ, setSearchQ] = useState('');
  const [searchKind, setSearchKind] = useState('anime');
  const [searchResults, setSearchResults] = useState([]);

  const [day, setDay] = useState('monday');
  const [schedule, setSchedule] = useState([]);

  const [galSource, setGalSource] = useState('nekos_best');
  const [galTag, setGalTag] = useState('neko');
  const [gallery, setGallery] = useState([]);

  const [musicQ, setMusicQ] = useState('');
  const [themes, setThemes] = useState([]);

  const [sceneUrl, setSceneUrl] = useState('');
  const [sceneMatches, setSceneMatches] = useState([]);
  const [sceneLoading, setSceneLoading] = useState(false);

  const [blogs, setBlogs] = useState([]);
  const [blogCat, setBlogCat] = useState('All');
  const [activeBlog, setActiveBlog] = useState(null);
  const [agentBusy, setAgentBusy] = useState(false);
  const [agentMsg, setAgentMsg] = useState('');

  const [activeMedia, setActiveMedia] = useState(null);

  useEffect(() => {
    fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: window.location.pathname }) }).catch(() => {});
    api('/api/anime/trending?limit=10').then((d) => setTrending(d.items || []));
    api('/api/anime/seasonal?mode=upcoming&limit=8').then((d) => setUpcoming(d.items || []));
    api('/api/ghibli').then((d) => setGhibli(d.items || []));
    api('/api/quote').then((d) => setQuote(d));
    api('/api/blogs?limit=60').then((d) => {
      setBlogs(d.items || []);
      if (window.location.pathname.startsWith('/blog/')) {
        const slug = window.location.pathname.replace('/blog/', '').replace(/\/$/, '');
        api(`/api/blogs/${encodeURIComponent(slug)}`).then((b) => { if (b && b.title) setActiveBlog(b); });
      }
    });
  }, []);

  useEffect(() => {
    if (trending.length < 2) return;
    const id = setInterval(() => setSlide((s) => (s + 1) % Math.min(trending.length, 5)), 6500);
    return () => clearInterval(id);
  }, [trending]);

  useEffect(() => {
    if (tab === 'schedule') api(`/api/anime/schedule?day=${day}`).then((d) => setSchedule(d.items || []));
    if (tab === 'gallery') api(`/api/gallery?source=${galSource}&tag=${encodeURIComponent(galTag)}`).then((d) => setGallery(d.items || []));
    if (tab === 'music') api(`/api/music?q=${encodeURIComponent(musicQ)}`).then((d) => setThemes(d.items || []));
  }, [tab, day, galSource]);

  const runSearch = async (e) => {
    e.preventDefault();
    if (!searchQ.trim()) return;
    setTab('search');
    const d = await api(`/api/anime/search?q=${encodeURIComponent(searchQ)}&kind=${searchKind}`);
    setSearchResults(d.items || []);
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

  const heroPool = trending.slice(0, 5);
  const currentHero = heroPool[slide % (heroPool.length || 1)];
  const blogCategories = ['All', 'Upcoming News', 'Anime News', 'Reviews', 'Manga', 'Craft & Sound', 'Guides', 'Studio Spotlight'];
  const filteredBlogs = blogCat === 'All' ? blogs : blogs.filter((b) => b.category === blogCat);

  return html`
    <div className="orbital-bg">
      <div className="orbital-ring r1"></div>
      <div className="orbital-ring r2"></div>
      <div className="orbital-ring r3"></div>
    </div>

    <div className="app-shell">
      <header className="navbar">
        <div className="container nav-inner">
          <a href="/" className="brand" onClick=${(e) => { e.preventDefault(); setTab('discover'); }}>
            <img src="/assets/logo.png" alt="Animeverse Logo" />
            <span>ANIMEVERSE</span>
          </a>

          <nav className="nav-links">
            ${[
              ['discover', 'Discover'],
              ['schedule', 'Schedule'],
              ['search', 'Multi-Search'],
              ['gallery', 'Gallery & Walls'],
              ['music', 'AnimeThemes'],
              ['scene', 'Scene AI'],
              ['blogs', `Blogs (${blogs.length})`],
            ].map(([id, label]) => html`
              <button key=${id} className=${`nav-btn ${tab === id ? 'active' : ''}`} onClick=${() => setTab(id)}>${label}</button>
            `)}
          </nav>

          <form className="nav-search" onSubmit=${runSearch}>
            <i className="fa-solid fa-magnifying-glass"></i>
            <input
              placeholder="Search anime, manga..."
              value=${searchQ}
              onInput=${(e) => setSearchQ(e.target.value)}
            />
          </form>
        </div>
      </header>

      <div className="ticker-wrap">
        <div className="ticker-track">
          <span><strong>ANIMEVERSE.KNIGHTLTD.CYOU</strong> · MONOCHROME MOTION EDITION</span>
          <span>ALL-IN-ONE: <strong>ANILIST · JIKAN · MANGADEX · KITSU · SHIKIMORI · TRACE.MOE · ANIMETHEMES</strong></span>
          <span>GITHUB AI AGENT: <strong>5 DAILY HUMAN-WRITTEN ANIME BLOGS</strong></span>
          <span>PART OF <strong>KNIGHT LTD</strong> ECOSYSTEM</span>
          <span><strong>ANIMEVERSE.KNIGHTLTD.CYOU</strong> · MONOCHROME MOTION EDITION</span>
          <span>ALL-IN-ONE: <strong>ANILIST · JIKAN · MANGADEX · KITSU · SHIKIMORI · TRACE.MOE · ANIMETHEMES</strong></span>
        </div>
      </div>

      <main className="container">
        ${tab === 'discover' && html`
          <section className="hero-grid">
            <div className="hero-stage">
              ${currentHero && html`
                <img className="hero-bg" src=${currentHero.banner || currentHero.cover} alt=${currentHero.title} />
                <div className="hero-vignette"></div>
                <div className="hero-content">
                  <div className="hero-badge">#${slide + 1} TRENDING · ${currentHero.studio || 'ANIMEVERSE'}</div>
                  <h1 className="hero-title">${currentHero.title}</h1>
                  <p className="hero-desc">${currentHero.synopsis}</p>
                  <div className="hero-actions">
                    <button className="btn-pill primary" onClick=${() => setActiveMedia(currentHero)}>
                      <i className="fa-solid fa-play"></i> Explore Details
                    </button>
                    ${currentHero.trailer && html`
                      <a className="btn-pill ghost" href=${currentHero.trailer} target="_blank" rel="noopener">
                        <i className="fa-brands fa-youtube"></i> Watch Trailer
                      </a>
                    `}
                  </div>
                </div>
                <div className="hero-controls">
                  <button className="circle-btn" onClick=${() => setSlide((s) => (s - 1 + heroPool.length) % heroPool.length)}>
                    <i className="fa-solid fa-arrow-left"></i>
                  </button>
                  <button className="circle-btn" onClick=${() => setSlide((s) => (s + 1) % heroPool.length)}>
                    <i className="fa-solid fa-arrow-right"></i>
                  </button>
                  <div className="progress-line">
                    <div className="progress-fill" style=${{ width: `${((slide + 1) / (heroPool.length || 1)) * 100}%` }}></div>
                  </div>
                  <div className="slide-num">0${slide + 1}</div>
                </div>
              `}
            </div>

            <aside className="sidebar-rank">
              <div className="sidebar-head">
                <span>MOST WATCHED</span>
                <i className="fa-solid fa-fire"></i>
              </div>
              ${trending.slice(0, 5).map((item, idx) => html`
                <div key=${item.id} className="rank-item" onClick=${() => setActiveMedia(item)}>
                  <div className="rank-num">0${idx + 1}</div>
                  <img className="rank-thumb" src=${item.cover} alt=${item.title} />
                  <div className="rank-meta">
                    <h4>${item.title}</h4>
                    <span>${item.format || 'TV'} · ★ ${item.score}</span>
                  </div>
                </div>
              `)}
            </aside>
          </section>

          ${quote && html`
            <div className="quote-box">
              <div>
                <div className="quote-text">“${quote.quote}”</div>
                <div className="quote-author">— ${quote.character} (${quote.anime})</div>
              </div>
              <button className="btn-pill ghost" onClick=${() => api('/api/quote').then(setQuote)}>
                <i className="fa-solid fa-rotate"></i> Next Quote
              </button>
            </div>
          `}

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Upcoming & Seasonal</h2>
              <button className="chip" onClick=${() => setTab('schedule')}>Weekly Schedule →</button>
            </div>
            <div className="grid-cards">
              ${upcoming.map((a) => html`
                <article key=${a.id} className="media-card" onClick=${() => setActiveMedia(a)}>
                  <img src=${a.cover} alt=${a.title} loading="lazy" />
                  <div className="media-body">
                    <h3>${a.title}</h3>
                    <div className="media-sub"><span>${a.studio || 'TBA'}</span><span>EP ${a.episodes || '?'}</span></div>
                  </div>
                </article>
              `)}
            </div>
          </section>

          <section className="section">
            <div className="section-head">
              <h2 className="section-title">Latest Anime News & Guides</h2>
              <button className="chip active" onClick=${() => setTab('blogs')}>Read All ${blogs.length} Blogs</button>
            </div>
            <div className="blog-grid">
              ${blogs.slice(0, 6).map((b) => html`
                <article key=${b.slug} className="blog-card" onClick=${() => openBlog(b.slug)}>
                  <img src=${b.cover_image} alt=${b.title} loading="lazy" />
                  <div className="blog-card-body">
                    <h3>${b.title}</h3>
                    <p>${b.excerpt}</p>
                    <div className="blog-meta"><span>${b.category}</span><span>${b.read_time} min read</span></div>
                  </div>
                </article>
              `)}
            </div>
          </section>

          <section className="section">
            <div className="section-head"><h2 className="section-title">Studio Ghibli Archive</h2></div>
            <div className="grid-cards">
              ${ghibli.slice(0, 4).map((g) => html`
                <article key=${g.id} className="media-card" onClick=${() => setActiveMedia(g)}>
                  <img src=${g.cover} alt=${g.title} loading="lazy" />
                  <div className="media-body">
                    <h3>${g.title}</h3>
                    <div className="media-sub"><span>${g.director}</span><span>${g.release_date}</span></div>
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
              <h2 className="section-title">SFW Anime Art & Wallpapers</h2>
              <div className="chip-row">
                ${GALLERY_SOURCES.map((s) => html`
                  <button key=${s.id} className=${`chip ${galSource === s.id ? 'active' : ''}`} onClick=${() => { setGalSource(s.id); setGalTag(s.tag); }}>${s.label}</button>
                `)}
              </div>
            </div>
            <div className="grid-cards">
              ${gallery.map((g, i) => html`
                <a key=${i} href=${g.url} target="_blank" rel="noopener" className="media-card">
                  <img src=${g.url} alt=${g.artist} loading="lazy" />
                  <div className="media-body">
                    <div className="media-sub"><span>${g.source}</span><span>${g.artist}</span></div>
                  </div>
                </a>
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
                  <h3>${t.anime}</h3>
                  <p>${t.slug} · ${t.song}</p>
                  ${t.video && html`<video controls preload="none" style=${{ width: '100%', marginTop: '12px', borderRadius: '10px' }} src=${t.video}></video>`}
                </div>
              `)}
            </div>
          </section>
        `}

        ${tab === 'scene' && html`
          <section className="section">
            <div className="section-head"><h2 className="section-title">trace.moe Scene Search</h2></div>
            <form onSubmit=${runSceneSearch} style=${{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '24px' }}>
              <input
                className="chip"
                style=${{ flex: '1', minWidth: '260px', color: '#fff', textAlign: 'left', padding: '12px 18px' }}
                placeholder="Paste any anime screenshot URL..."
                value=${sceneUrl}
                onInput=${(e) => setSceneUrl(e.target.value)}
              />
              <button className="btn-pill primary" type="submit">${sceneLoading ? 'Scanning...' : 'Identify Scene'}</button>
            </form>
            <div className="blog-grid">
              ${sceneMatches.map((m, i) => html`
                <div key=${i} className="blog-card">
                  ${m.image && html`<img src=${m.image} alt=${m.title} />`}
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
                <p style=${{ color: 'var(--muted)', fontSize: '0.86rem', marginTop: '4px' }}>
                  50+ human-toned guides & daily 5-post GitHub AI Agent updates. ${agentMsg}
                </p>
              </div>
              <button className="btn-pill primary" disabled=${agentBusy} onClick=${triggerAgent}>
                <i className="fa-solid fa-robot"></i> ${agentBusy ? 'Running Agent...' : 'Run GitHub AI Agent (+5 Blogs)'}
              </button>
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

      ${activeMedia && html`
        <div className="modal-backdrop" onClick=${() => setActiveMedia(null)}>
          <div className="modal-card" onClick=${(e) => e.stopPropagation()}>
            <button className="modal-close" onClick=${() => setActiveMedia(null)}>✕</button>
            <div style=${{ display: 'grid', gridTemplateColumns: '180px 1fr', gap: '20px', alignItems: 'start' }}>
              ${activeMedia.cover && html`<img src=${activeMedia.cover} alt=${activeMedia.title} style=${{ width: '100%', borderRadius: '12px' }} />`}
              <div>
                <h2 style=${{ fontSize: '1.5rem', fontWeight: 800, marginBottom: '10px' }}>${activeMedia.title}</h2>
                <p style=${{ color: 'var(--muted)', fontSize: '0.9rem', lineHeight: 1.6, marginBottom: '14px' }}>${activeMedia.synopsis}</p>
                <div style=${{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                  Score: ${activeMedia.score || 'TBA'} · Episodes: ${activeMedia.episodes || 'TBA'} · Source: ${activeMedia.source || 'Archive'}
                </div>
              </div>
            </div>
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
            <h4 style=${{ fontSize: '0.9rem', marginBottom: '10px' }}>Support & Community</h4>
            <div className="ecosystem-links">
              <a className="eco-pill" href="https://t.me/knight_ltd" target="_blank" rel="noopener"><i className="fa-brands fa-telegram"></i> Telegram</a>
              <a className="eco-pill" href="https://youtube.com/@kinghtltd?si=y_uxbTuy21KtHN3O" target="_blank" rel="noopener"><i className="fa-brands fa-youtube"></i> YouTube</a>
              <a className="eco-pill" href="https://knightltd.cyou/" target="_blank" rel="noopener">Official Site</a>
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
    </div>
  `;
}

createRoot(document.getElementById('root')).render(html`<App />`);

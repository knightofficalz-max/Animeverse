const { useEffect, useState } = window.React;
const { createRoot } = window.ReactDOM;
const html = window.htm.bind(window.React.createElement);

async function api(path, opts = {}) {
  const token = sessionStorage.getItem('av_admin_token') || '';
  const headers = { ...(opts.headers || {}) };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(path, { ...opts, headers });
  if (res.status === 401 && path !== '/api/admin/login') {
    sessionStorage.removeItem('av_admin');
    sessionStorage.removeItem('av_admin_token');
    throw new Error('Session expired. Please log in again.');
  }
  return res.json();
}

function AdminApp() {
  const [authed, setAuthed] = useState(() => Boolean(sessionStorage.getItem('av_admin_token')));
  const [password, setPassword] = useState('');
  const [authErr, setAuthErr] = useState('');

  const [stats, setStats] = useState(null);
  const [cfg, setCfg] = useState({
    ai_provider: 'xkiro',
    ai_endpoint: '',
    ai_api_key: '',
    ai_model: 'gpt-4o-mini',
    daily_blog_count: 5,
    cpm_usd: 2.5,
    telegram_bot_token: '',
    telegram_chat_id: '',
  });
  const [blogs, setBlogs] = useState([]);
  const [statusMsg, setStatusMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const loadAll = async () => {
    try {
      const [s, c, b] = await Promise.all([
        api('/api/admin/stats'),
        api('/api/admin/config'),
        api('/api/blogs?limit=15'),
      ]);
      setStats(s);
      if (c && c.ai_provider) setCfg(c);
      setBlogs(b.items || []);
    } catch (err) {
      setStatusMsg(err.message || 'Auth required');
      setAuthed(false);
    }
  };

  useEffect(() => {
    if (authed) loadAll();
  }, [authed]);

  const handleLogin = async (e) => {
    e.preventDefault();
    const res = await api('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (res.ok && res.token) {
      sessionStorage.setItem('av_admin', '1');
      sessionStorage.setItem('av_admin_token', res.token);
      setAuthed(true);
      setAuthErr('');
    } else {
      setAuthErr('Invalid admin password');
    }
  };

  const saveConfig = async (e) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg('Saving xkiro / AI config & CPM...');
    const res = await api('/api/admin/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cfg),
    });
    setCfg(res.config || cfg);
    await loadAll();
    setBusy(false);
    setStatusMsg('Settings saved successfully.');
  };

  const runAgentNow = async () => {
    setBusy(true);
    setStatusMsg('Generating daily SEO HTML blogs...');
    const res = await api('/api/agent/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ count: cfg.daily_blog_count || 5 }),
    });
    await loadAll();
    setBusy(false);
    setStatusMsg(`Generated ${res.created_count || 0} new HTML posts under /blogs/post/`);
  };

  if (!authed) {
    return html`
      <div className="orbital-bg"><div className="orbital-ring r1"></div></div>
      <div style=${{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: '24px', position: 'relative', zIndex: 1 }}>
        <form onSubmit=${handleLogin} className="panel-box" style=${{ width: '100%', maxWidth: '400px' }}>
          <div className="brand" style=${{ marginBottom: '20px' }}>
            <img src="/assets/logo.png" alt="Animeverse" />
            <span>ANIMEVERSE ADMIN</span>
          </div>
          <div className="field">
            <label>Admin Password (set via ADMIN_PASSWORD in .env)</label>
            <input type="password" value=${password} onInput=${(e) => setPassword(e.target.value)} placeholder="Enter admin password" />
          </div>
          ${authErr && html`<p style=${{ color: '#ff6b6b', fontSize: '0.84rem', marginBottom: '12px' }}>${authErr}</p>`}
          <button className="btn-pill primary" style=${{ width: '100%', justifyContent: 'center' }} type="submit">Unlock Console</button>
        </form>
      </div>
    `;
  }

  const maxViews = Math.max(1, ...((stats?.daily_series || []).map((d) => d.views)));

  return html`
    <div className="orbital-bg"><div className="orbital-ring r1"></div><div className="orbital-ring r3"></div></div>
    <header className="navbar">
      <div className="container nav-inner">
        <a href="/" className="brand"><img src="/assets/logo.png" alt="Animeverse" /><span>ANIMEVERSE ADMIN</span></a>
        <div className="nav-links">
          <a href="/" className="nav-btn">View Live Site ↗</a>
          <button className="nav-btn active" onClick=${runAgentNow} disabled=${busy}>
            <i className="fa-solid fa-robot"></i> Run AI Agent (+${cfg.daily_blog_count})
          </button>
          <button className="nav-btn" onClick=${() => { sessionStorage.removeItem('av_admin'); sessionStorage.removeItem('av_admin_token'); setAuthed(false); }}>Logout</button>
        </div>
      </div>
    </header>

    <main className="admin-wrap">
      ${statusMsg && html`<div className="hero-badge" style=${{ marginBottom: '20px' }}>${statusMsg}</div>`}

      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Static SEO Blogs</div>
          <div className="kpi-val">${stats?.blog_count ?? '—'}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Total Pageviews</div>
          <div className="kpi-val">${stats?.total_views ?? '—'}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Unique Visitors</div>
          <div className="kpi-val">${stats?.unique_visitors ?? '—'}</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Est. Revenue (@ $${stats?.cpm_usd ?? cfg.cpm_usd} CPM)</div>
          <div className="kpi-val">$${stats?.estimated_revenue_usd ?? '0.00'}</div>
        </div>
      </div>

      <div className="panel-grid">
        <form className="panel-box" onSubmit=${saveConfig}>
          <div className="panel-title">
            <span><i className="fa-solid fa-sliders"></i> xkiro / AI Agent & CPM Config</span>
            <span className="hero-badge" style=${{ margin: 0 }}>${stats?.ai_configured ? 'ACTIVE' : 'FALLBACK'}</span>
          </div>
          <div className="field">
            <label>AI Provider</label>
            <select value=${cfg.ai_provider} onChange=${(e) => setCfg({ ...cfg, ai_provider: e.target.value })}>
              <option value="xkiro">xkiro API</option>
              <option value="github">GitHub Models</option>
              <option value="custom">Custom OpenAI-Compatible</option>
            </select>
          </div>
          <div className="field">
            <label>API Endpoint URL (xkiro / Chat Completions)</label>
            <input value=${cfg.ai_endpoint} onInput=${(e) => setCfg({ ...cfg, ai_endpoint: e.target.value })} placeholder="https://api.xkiro.../v1/chat/completions" />
          </div>
          <div className="field">
            <label>API Key</label>
            <input type="password" value=${cfg.ai_api_key} onInput=${(e) => setCfg({ ...cfg, ai_api_key: e.target.value })} placeholder="Paste xkiro API key" />
          </div>
          <div style=${{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
            <div className="field">
              <label>Model Preset</label>
              <select value=${['gpt-4o-mini', 'gpt-4o', 'Meta-Llama-3.3-70B-Instruct', 'DeepSeek-R1', 'Mistral-large-2407'].includes(cfg.ai_model) ? cfg.ai_model : 'custom'} onChange=${(e) => { if (e.target.value !== 'custom') setCfg({ ...cfg, ai_model: e.target.value }); }}>
                <option value="gpt-4o-mini">gpt-4o-mini</option>
                <option value="gpt-4o">gpt-4o</option>
                <option value="Meta-Llama-3.3-70B-Instruct">Llama-3.3-70B-Instruct</option>
                <option value="DeepSeek-R1">DeepSeek-R1</option>
                <option value="Mistral-large-2407">Mistral-large-2407</option>
                <option value="custom">Custom Model</option>
              </select>
            </div>
            <div className="field">
              <label>Model Name (Editable)</label>
              <input value=${cfg.ai_model} onInput=${(e) => setCfg({ ...cfg, ai_model: e.target.value })} />
            </div>
            <div className="field">
              <label>Daily Blogs / CPM ($)</label>
              <div style=${{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                <input type="number" min="1" max="20" value=${cfg.daily_blog_count} onInput=${(e) => setCfg({ ...cfg, daily_blog_count: e.target.value })} title="Daily Blogs" />
                <input type="number" step="0.1" min="0" value=${cfg.cpm_usd} onInput=${(e) => setCfg({ ...cfg, cpm_usd: e.target.value })} title="CPM USD" />
              </div>
            </div>
          </div>
          <div style=${{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div className="field">
              <label>Telegram Bot Token</label>
              <input type="password" value=${cfg.telegram_bot_token || ''} onInput=${(e) => setCfg({ ...cfg, telegram_bot_token: e.target.value })} placeholder="123456:ABC-DEF..." />
            </div>
            <div className="field">
              <label>Telegram Channel / Chat ID</label>
              <input value=${cfg.telegram_chat_id || ''} onInput=${(e) => setCfg({ ...cfg, telegram_chat_id: e.target.value })} placeholder="@knight_ltd or -100..." />
            </div>
          </div>
          <button className="btn-pill primary" type="submit" disabled=${busy}>Save Configuration</button>
        </form>

        <div className="panel-box">
          <div className="panel-title"><span><i className="fa-solid fa-chart-column"></i> 7-Day Traffic & Top Pages</span></div>
          <div className="bar-row">
            ${(stats?.daily_series || []).map((d) => html`
              <div key=${d.date} className="bar-col" title=${`${d.date}: ${d.views} views, ${d.visitors} visitors`}>
                <div className="bar-fill" style=${{ height: `${Math.max(8, (d.views / maxViews) * 110)}px` }}></div>
                <span className="bar-lbl">${d.date.slice(5)}</span>
              </div>
            `)}
          </div>
          <table className="tbl" style=${{ marginTop: '14px' }}>
            <thead><tr><th>Page</th><th>Views</th></tr></thead>
            <tbody>
              ${(stats?.top_pages || []).slice(0, 5).map((p) => html`
                <tr key=${p.path}><td>${p.path}</td><td>${p.views}</td></tr>
              `)}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel-box">
        <div className="panel-title"><span>Recent Static SEO HTML Blogs (/blogs/post/)</span></div>
        <table className="tbl">
          <thead><tr><th>Title</th><th>Category</th><th>File</th><th>Date</th></tr></thead>
          <tbody>
            ${blogs.map((b) => html`
              <tr key=${b.slug}>
                <td>${b.title}</td>
                <td>${b.category}</td>
                <td><a href=${`/blogs/post/${b.slug}.html`} target="_blank" rel="noopener" style=${{ textDecoration: 'underline' }}>/blogs/post/${b.slug}.html ↗</a></td>
                <td>${(b.published_at || '').slice(0, 10)}</td>
              </tr>
            `)}
          </tbody>
        </table>
      </div>
    </main>
  `;
}

try {
  createRoot(document.getElementById('admin-root')).render(html`<${AdminApp} />`);
} catch (err) {
  document.getElementById('admin-root').innerHTML = `<pre style="color:#fff;padding:24px;white-space:pre-wrap">${err && err.stack ? err.stack : err}</pre>`;
}

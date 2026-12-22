// prototype shell — injected into every wrapped page. Configured by window.__PROTO (written by wrap.mjs).
// The launcher page (cfg.shell) is the outer frame: it draws the top bar once and opens each screen in an
// iframe below it, so moving between screens never redraws the bar.
(() => {
  const cfg = window.__PROTO || {};
  const BAR = cfg.bar ?? 44;
  const inFrame = window.top !== window;
  const file = location.pathname.split('/').pop() || 'index.html';
  const isShell = !cfg.single && file === cfg.shell;

  {
    // The page background must match the bar, or bands of another color show beside a scaled frame.
    const s = document.createElement('style');
    s.textContent = (cfg.bg ? 'html,body{background:' + cfg.bg + '!important}' : '') +
      (cfg.hide && cfg.hide.length ? cfg.hide.join(',') + '{display:none!important}' : '') + (cfg.css || '');
    document.head.append(s);
  }

  function topBar() {
    // iOS 26+ home-screen web apps blur the top of the page unless an opaque, full-width,
    // fixed element sits at the very top. 44px is the height verified to clear it.
    const t = document.createElement('div');
    t.id = 'proto-top';
    t.style.cssText = 'position:fixed;top:0;left:0;right:0;height:' + BAR + 'px;z-index:2147483000;' +
      'background-color:' + (cfg.bg || '#fff') + ';display:flex;align-items:center;padding:0 20px;box-sizing:border-box;' +
      'font:700 18px/1 -apple-system,system-ui,sans-serif;color:' + (cfg.ink || '#111');
    if (cfg.logo) {
      const i = document.createElement('img');
      i.src = cfg.logo; i.alt = cfg.name || ''; i.style.cssText = 'height:24px;width:auto;display:block';
      t.append(i);
    } else t.textContent = cfg.name || '';
    document.body.prepend(t);
  }

  if (isShell) {
    topBar();
    document.body.style.paddingTop = BAR + 'px';
    const f = document.createElement('iframe');
    f.id = 'proto-frame';
    f.style.cssText = 'position:fixed;left:0;right:0;top:' + BAR + 'px;bottom:0;width:100%;height:calc(100% - ' + BAR +
      'px);border:0;z-index:2147482000;display:none;background:' + (cfg.bg || '#fff');
    document.body.append(f);
    const open = (u) => { f.src = u; f.style.display = 'block'; document.documentElement.style.overflow = 'hidden'; };
    const close = () => { f.style.display = 'none'; f.src = 'about:blank'; document.documentElement.style.overflow = ''; };
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-screen]');
      if (!a) return;
      e.preventDefault(); open(a.href);
    });
    addEventListener('message', (e) => { if (e.data === 'proto-list') close(); });
    const q = new URLSearchParams(location.search).get('open'); // for checking: proto.html?open=home.html
    if (q) open(q);
    return;
  }

  const off = inFrame ? 0 : BAR;
  if (!inFrame) { topBar(); document.body.style.paddingTop = BAR + 'px'; }
  if (!cfg.single) {
    const a = document.createElement('a');
    a.id = 'proto-back'; a.href = cfg.shell; a.textContent = cfg.backLabel || '‹ 목록';
    // Bottom corner, never the top: anything near the top edge sits in the system blur zone.
    a.style.cssText = 'position:fixed;left:14px;bottom:6px;z-index:2147483000;padding:4px 8px;text-decoration:none;' +
      'font:600 12px/1.2 -apple-system,system-ui,sans-serif;color:' + (cfg.muted || '#666');
    if (inFrame) a.onclick = (e) => { e.preventDefault(); parent.postMessage('proto-list', '*'); };
    document.body.append(a);
  }
  const fit = () => {
    const el = cfg.frame && document.querySelector(cfg.frame);
    if (!el || !cfg.designW) return;
    const h = innerHeight - off;
    const z = Math.min(document.documentElement.clientWidth / cfg.designW, cfg.designH ? h / cfg.designH : Infinity);
    el.style.zoom = z;
    el.style.width = cfg.designW + 'px';
    el.style.height = h / z + 'px';
    el.style.marginLeft = el.style.marginRight = 'auto';
    el.style.borderRadius = '0';
    el.style.boxShadow = 'none';
  };
  fit(); addEventListener('resize', fit);
})();

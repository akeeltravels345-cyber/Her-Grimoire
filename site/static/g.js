/* Grimoire site: attribution, event tracking, lead capture.
   No cookies and no third parties. First touch (where she came from) is kept in
   localStorage and handed to the app through the link, so every signup can be
   traced to the post, page or person that brought her. */
(function () {
  var C = window.GRIMOIRE = {
    APP_URL: 'https://grimoire-circle.vercel.app',
    SB_URL: 'https://ytflldwrljslndfkzegd.supabase.co',
    SB_KEY: 'sb_publishable_fStKr6B-9wrH85AitSzBlw_q7wJFZv6'
  };
  var LS = window.localStorage;
  function get(k) { try { return LS.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { LS.setItem(k, v); } catch (e) {} }
  function clip(s, n) { return s ? String(s).slice(0, n) : null; }

  // Anonymous id: random, not tied to any personal detail.
  var aid = get('g_aid');
  if (!aid) { aid = (Date.now().toString(36) + Math.random().toString(36).slice(2, 12)); set('g_aid', aid); }

  // First-touch attribution, written once.
  var attr = null;
  try { attr = JSON.parse(get('g_attr') || 'null'); } catch (e) {}
  if (!attr) {
    var q = new URLSearchParams(location.search), ref = document.referrer || '';
    var host = '';
    try { host = ref ? new URL(ref).hostname.replace(/^www\./, '') : ''; } catch (e) {}
    if (host === location.hostname) host = '';
    var src = q.get('utm_source') || (q.get('ref') ? 'invite' : '') ||
      (/google|bing|duckduckgo|yahoo|ecosia|brave/.test(host) ? 'search' :
       /instagram/.test(host) ? 'instagram' : /tiktok/.test(host) ? 'tiktok' : /facebook|fb\./.test(host) ? 'facebook' :
       /pinterest/.test(host) ? 'pinterest' : /youtube|youtu\.be/.test(host) ? 'youtube' : /reddit/.test(host) ? 'reddit' :
       /threads/.test(host) ? 'threads' : host ? 'referral' : 'direct');
    attr = { source: clip(src, 60), medium: clip(q.get('utm_medium'), 60), campaign: clip(q.get('utm_campaign'), 80),
      content: clip(q.get('utm_content'), 80), ref: clip(q.get('ref'), 40), referrer: clip(host, 120),
      landing: clip(location.pathname, 120), at: new Date().toISOString() };
    set('g_attr', JSON.stringify(attr));
  }
  C.aid = aid; C.attr = attr;

  function post(table, row) {
    return fetch(C.SB_URL + '/rest/v1/' + table, {
      method: 'POST', keepalive: true,
      headers: { apikey: C.SB_KEY, Authorization: 'Bearer ' + C.SB_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(row)
    }).catch(function () { return null; });
  }
  function base() {
    return { aid: aid, source: attr.source, medium: attr.medium, campaign: attr.campaign, content: attr.content,
      ref: attr.ref, referrer: attr.referrer, path: clip(location.pathname, 120) };
  }
  C.track = function (name, meta) { var r = base(); r.name = name; if (meta) r.meta = meta; return post('growth_events', r); };
  C.lead = function (email, profile, answers) {
    var r = base(); delete r.path; delete r.referrer;
    r.email = email; r.profile = profile || null; r.answers = answers || null;
    return post('growth_leads', r).then(function (res) { return !!res && (res.ok || res.status === 409); });
  };

  // Link to the app carrying where she came from (source only, nothing personal).
  C.appLink = function (extra) {
    var p = new URLSearchParams();
    p.set('utm_source', attr.source || 'site');
    if (attr.medium) p.set('utm_medium', attr.medium);
    if (attr.campaign) p.set('utm_campaign', attr.campaign);
    if (attr.content) p.set('utm_content', attr.content);
    if (attr.ref) p.set('ref', attr.ref);
    p.set('aid', aid);
    if (extra) Object.keys(extra).forEach(function (k) { if (extra[k]) p.set(k, extra[k]); });
    return C.APP_URL + '/?' + p.toString();
  };

  // Waitlist forms. On success the form becomes a thank-you with her own share link.
  C.waitDone = function (form) {
    var url = location.origin + '/?ref=' + aid.slice(-10);
    var d = document.createElement('div'); d.className = 'wait-done';
    d.innerHTML = '<b>You are on the list.</b><p>One email, the moment the doors open.</p>' +
      '<p class="pass">Know a witch who would want in?</p><button class="btn ghost" type="button">Send her the link</button>';
    d.querySelector('button').addEventListener('click', function () {
      var b = this; C.track('invite_share', { via: 'waitlist' });
      if (navigator.share) navigator.share({ title: 'Grimoire', text: 'The app that holds your witchcraft practice. I joined the waitlist and thought of you.', url: url }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { b.textContent = 'Link copied'; });
    });
    var note = form.nextElementSibling; if (note && note.className.indexOf('btn-note') > -1) note.style.display = 'none';
    form.replaceWith(d);
  };
  function wireWait() {
    var joined = get('g_joined') === '1';
    document.querySelectorAll('form[data-wait]').forEach(function (f) {
      if (joined && !f.closest('.q-step')) { C.waitDone(f); return; }
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var input = f.querySelector('input'), err = f.querySelector('.err'), btn = f.querySelector('button'), em = input.value.trim();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(em)) { err.textContent = 'That email does not look right. Please check it.'; input.focus(); return; }
        err.textContent = ''; btn.disabled = true; btn.textContent = 'One moment';
        C.lead(em, 'waitlist', { via: f.getAttribute('data-wait') }).then(function (ok) {
          if (!ok) { btn.disabled = false; btn.textContent = 'Join the waitlist'; err.textContent = 'That did not go through. Please try again.'; return; }
          set('g_joined', '1'); C.track('lead', { via: f.getAttribute('data-wait') });
          document.querySelectorAll('form[data-wait]').forEach(function (x) { C.waitDone(x); });
        });
      });
    });
  }

  function wire() {
    wireWait();
    document.querySelectorAll('a[data-app]').forEach(function (a) {
      a.href = C.appLink({ via: a.getAttribute('data-app') || location.pathname });
      a.addEventListener('click', function () { C.track('app_click', { via: a.getAttribute('data-app') }); });
    });
    // Moon event times shown in the reader's own time zone.
    document.querySelectorAll('[data-local]').forEach(function (el) {
      var d = new Date(+el.getAttribute('data-local'));
      el.textContent = d.toLocaleString(undefined, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
    });
    // Live moon line, wherever a page asks for it.
    if (window.GAstro) {
      var m = GAstro.moonNow();
      document.querySelectorAll('[data-moon]').forEach(function (el) {
        var days = Math.ceil((m.nextNew - new Date()) / 86400000);
        el.innerHTML = '<span>' + m.phase.glyph + '</span><span>Tonight: <b>' + m.phase.name + '</b> · new moon ' +
          (days <= 0 ? 'today' : days === 1 ? 'tomorrow' : 'in ' + days + ' days') + '</span>';
      });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();

  // One visit event per browser session per page.
  var seen = 'g_seen_' + location.pathname;
  try { if (!sessionStorage.getItem(seen)) { sessionStorage.setItem(seen, '1'); C.track(document.body && document.body.dataset.tool ? 'tool_view' : 'visit'); } } catch (e) {}
})();

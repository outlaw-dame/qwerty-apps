/* The signed-in app: what "AniF7v4 Newsfeed.dc.html" shows a real person instead of the demo account.
   The page's logic object (`L`) owns the feeds and the session (L.lf). This file adds the parts around them: the person's own profile,
   their notifications, saved posts, writing a post or reply, the buttons under a post, and For You on a server that has none.
   It is only used in production with a sign-in (L.liveApp()); the demo never runs any of it.

   Everything from the server goes through L.lfStatus or QwertyLive's helpers and is drawn with createElement and textContent.
   Nothing here says something was sent, liked or saved before the server has answered. */
(function (root) {
  'use strict';
  const Q = root.QwertyLive, MAX = 5000;
  const PILL = 'width:auto;min-height:44px;padding:0 18px;border:0;border-radius:999px;font-family:inherit;font-size:15px;font-weight:600;cursor:pointer;';
  const QUIET = PILL + 'background:var(--bg-recess);color:var(--fg1)', LOUD = PILL + 'background:var(--ani-accent);color:var(--ani-on-accent)';
  const NOTE = 'margin:0;padding:32px 24px;text-align:center;font-size:15px;line-height:1.45;color:var(--fg2)';
  // Sections that have nothing behind them yet are hidden from someone who is signed in, so demo people and numbers never look real.
  const CSS = 'html.q-live [data-tab="view-casts"],html.q-live [data-tab="view-communities"],html.q-live a[href="#view-casts"],html.q-live a[href="#view-communities"],'
    + 'html.q-live [data-act="explore"],html.q-live [data-act="actsearch"],html.q-live [data-stats-btn],html.q-live a[href="#act-subs"],html.q-live #home-foryou>:not([data-feed]){display:none !important}'
    + 'html.q-live [data-la]{width:auto}html.q-live [data-la]:focus-visible{outline:2px solid var(--ani-accent);outline-offset:2px}';

  // The buttons under a post. `on` and `count` are fields of the post as L.lfStatus makes it.
  const ACTS = {
    like: { icon: 'ph-heart', on: 'liked', count: 'favs', path: ['favourite', 'unfavourite'], label: ['Like', 'Liked'], again: true },
    boost: { icon: 'ph-repeat', on: 'boosted', count: 'reblogs', path: ['reblog', 'unreblog'], label: ['Repost', 'Reposted'], again: false },
    mark: { icon: 'ph-bookmark-simple', on: 'marked', count: '', path: ['bookmark', 'unbookmark'], label: ['Save', 'Saved'], again: true }
  };
  const TYPES = { mention: ['ph-chat-circle', 'mentioned you'], favourite: ['ph-heart', 'liked your post'], reblog: ['ph-repeat', 'reposted your post'], follow: ['ph-user-plus', 'followed you'], follow_request: ['ph-user-plus', 'asked to follow you'], quote: ['ph-quotes', 'quoted your post'], status: ['ph-article', 'posted'], update: ['ph-pencil-simple', 'edited a post'] };

  function create(L) {
    const E = (t, c, a, k) => L.lfEl(t, c, a, k), sess = L.lf.sess;
    const app = { me: null, acts: null, actAt: 0 }, busyIds = new Set();
    const icon = (n, css) => E('i', 'font-size:20px;flex:none;' + (css || ''), { class: n, 'aria-hidden': 'true' });
    const btn = (label, css, go, attrs) => { const b = E('button', css, { type: 'button', 'data-la': '1', ...(attrs || {}) }, [].concat(label)); b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); go(b); }); return b; };
    const get = path => { const gen = L.lf.gen; return Q.request(sess, path, { gone: () => L._gone || L.lf.gen !== gen, onAuthFail: (st, tok) => L.lfAuth(st, tok) }); };
    // A 403 on a write means the sign-in may read but not write. It is kept, and only the message is shown.
    const send = (path, o = {}) => Q.request(sess, path, { method: 'POST', timeout: 20000, ...o, gone: () => L._gone, onAuthFail: (st, tok) => { if (st === 401) L.lfAuth(st, tok); } });
    const why = e => e && e.status === 404 ? sess.host + ' does not offer this.' : e && e.detail ? sess.host + ' said: ' + e.detail : L.lfWhy(e);
    const posts = (json, f) => { const seen = new Set(); return (Array.isArray(json) ? json : []).slice(0, 60).map(s => L.lfStatus(s, 0, f || { id: '' })).filter(p => p && !seen.has(p.id) && seen.add(p.id)); };
    const face = (src, size) => src ? E('img', 'flex:none;width:' + size + 'px;height:' + size + 'px;border-radius:999px;object-fit:cover;background:var(--ani-avatar-bg)', { src, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' })
      : E('span', 'flex:none;display:grid;place-items:center;width:' + size + 'px;height:' + size + 'px;border-radius:999px;background:var(--ani-avatar-bg);color:var(--fg2)', {}, [icon('ph ph-user', 'font-size:' + Math.round(size * 0.55) + 'px')]);
    const failed = (e, again) => E('div', 'display:flex;flex-direction:column;align-items:center;gap:12px;padding:32px 24px', { role: 'status' }, sess.token
      ? [E('p', 'margin:0;text-align:center;font-size:15px;color:var(--fg2)', {}, [why(e)]), btn('Try again', QUIET, again)]
      : [E('p', 'margin:0;text-align:center;font-size:15px;color:var(--fg2)', {}, ['Your sign-in ended. Sign in again.']), btn('Sign in', LOUD, () => location.assign('Onboarding.dc.html'))]);

    // ---- who is signed in ----
    app.whoami = async force => {
      if (app.me && !force) return app.me;
      const a = (await get('/api/v1/accounts/verify_credentials')).json, num = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
      const acct = Q.text(a.acct, 200) || Q.text(a.username, 100);
      if (!acct || typeof a.id !== 'string') throw Object.assign(new Error(Q.words(0)), { status: 0 });
      app.me = { id: a.id, name: Q.text(a.display_name, 100) || acct.split('@')[0], handle: '@' + acct + (acct.includes('@') ? '' : '@' + sess.host), avatar: Q.url(a.avatar), header: Q.url(a.header), bio: L.lfBody(a.note), link: Q.url(a.url), following: num(a.following_count), followers: num(a.followers_count), posts: num(a.statuses_count) };
      brand();
      return app.me;
    };
    // The demo account's face in the navigation becomes the person's own.
    function brand() {
      document.querySelectorAll('a[href="/writer/lina/"] img, a[href="/writer/lina/"] [data-la-face]').forEach(im => {
        const n = face(app.me && app.me.avatar, parseInt(im.style.width, 10) || 32);
        n.setAttribute('data-la-face', ''); im.replaceWith(n);
      });
    }

    // ---- the buttons under a post ----
    app.actions = v => {
      const row = E('div', 'display:flex;align-items:center;gap:4px;padding:8px 12px 0', { 'data-la-row': v.id });
      const make = (k, busy) => {
        const A = ACTS[k], on = !!v[A.on], n = A.count ? v[A.count] : 0;
        const b = btn([icon((on ? 'ph-fill ' : 'ph ') + A.icon), n ? E('span', '', {}, [String(n)]) : ''], 'display:flex;align-items:center;gap:6px;min-width:44px;height:44px;padding:0 10px;border:0;border-radius:999px;background:transparent;font-family:inherit;font-size:14px;cursor:pointer;color:' + (on ? 'var(--ani-link)' : 'var(--fg2)') + (busy ? ';opacity:0.5' : ''),
          () => toggle(k), { 'data-la-act': k, 'aria-pressed': String(on), 'aria-label': (on ? A.label[1] : A.label[0]) + (n ? ', ' + n : '') });
        if (busy) b.setAttribute('aria-disabled', 'true');
        return b;
      };
      const put = (k, busy) => { const old = row.querySelector('[data-la-act="' + k + '"]'), had = document.activeElement === old, nb = make(k, busy); old.replaceWith(nb); if (had) nb.focus(); };
      const toggle = async k => {
        if (busyIds.has(v.id)) return;
        const A = ACTS[k], want = !v[A.on];
        busyIds.add(v.id); put(k, true);
        try {
          await send('/api/v1/statuses/' + encodeURIComponent(v.id) + '/' + A.path[want ? 0 : 1], { idempotent: A.again });
          v[A.on] = want; if (A.count) v[A.count] = Math.max(0, v[A.count] + (want ? 1 : -1));
          if (k === 'mark') { const f = L.lf.feeds.saved; if (f && f.st !== 'loading') { f.st = 'idle'; } L.toast(want ? 'Saved.' : 'Removed from Saved.'); }
        } catch (e) { L.toast(why(e)); }
        busyIds.delete(v.id); put(k);
      };
      const reply = btn([icon('ph ph-chat-circle'), v.replies ? E('span', '', {}, [String(v.replies)]) : ''], 'display:flex;align-items:center;gap:6px;min-width:44px;height:44px;padding:0 10px;border:0;border-radius:999px;background:transparent;font-family:inherit;font-size:14px;cursor:pointer;color:var(--fg2)', () => app.compose(v), { 'data-la-act': 'reply', 'aria-label': 'Reply' + (v.replies ? ', ' + v.replies : '') });
      row.append(reply, make('boost'), make('like'), E('span', 'flex:1'), make('mark'));
      return row;
    };

    // ---- writing ----
    let draft = '';
    app.compose = to => {
      const field = E('textarea', 'display:block;width:100%;min-height:140px;max-height:40vh;border:0;background:transparent;font-family:var(--font-body);font-size:17px;line-height:1.45;color:var(--fg1);resize:none;outline:none;padding:8px 0;box-sizing:border-box', { 'aria-label': to ? 'Your reply' : 'Your post', placeholder: to ? 'Write your reply…' : 'What are you reading, thinking, making?', maxlength: String(MAX) });
      field.value = to ? to.handle + ' ' : draft;
      const say = E('p', 'margin:0;min-height:20px;font-size:14px;line-height:1.4;color:var(--fg2)', { role: 'status' });
      const where = to ? 'Replying to ' + to.handle + '. Public on ' + sess.host + '.' : 'Public. Anyone can see it on ' + sess.host + '.';
      say.textContent = where;
      let sheet, busy = false;
      const post = btn(to ? 'Reply' : 'Post', LOUD, async () => {
        const status = field.value.trim();
        if (busy) return;
        if (!status || (to && status === to.handle)) { say.textContent = 'Write something first.'; field.focus(); return; }
        busy = true; post.style.opacity = '0.5'; say.textContent = to ? 'Sending your reply…' : 'Sending your post…';
        try {
          // One try only: sending it again after an unclear answer could publish it twice.
          const j = (await send('/api/v1/statuses', { body: JSON.stringify({ status, visibility: 'public', ...(to ? { in_reply_to_id: to.id } : {}) }) })).json;
          if (!to) draft = '';
          const p = L.lfStatus(j, 0, { id: '' });
          const home = L.lf.feeds.subs;
          if (p && !to && (home.st === 'ok' || home.st === 'empty')) { home.items.unshift(p); home.st = 'ok'; }
          if (to) to.replies++;
          sheet.close(); L.lfSoon(); L.toast(to ? 'Reply sent.' : 'Posted.');
          if (app.me) app.me.posts++;
        } catch (e) {
          busy = false; post.style.opacity = '1';
          say.textContent = e && e.status === 0 ? 'No answer from ' + sess.host + ', so it may or may not have been posted. Check your profile before you try again.' : 'Not posted. ' + why(e);
        }
      }, { 'data-la-post': '' });
      const el = E('div', 'height:auto', { class: 'sheet-modal' }, [E('div', '', { class: 'sheet-modal-inner' }, [
        E('div', 'display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 16px 8px', {}, [btn('Cancel', QUIET, () => sheet.close()), E('span', 'font-size:17px;font-weight:600;color:var(--fg1)', {}, [to ? 'Reply' : 'New post']), post]),
        E('div', 'padding:0 16px calc(16px + var(--f7-safe-area-bottom))', {}, [field, say])
      ])]);
      sheet = L.app.sheet.create({ el, backdrop: true, swipeToClose: false });
      sheet.on('opened', () => { field.focus(); field.setSelectionRange(field.value.length, field.value.length); });
      sheet.on('close', () => { if (!to && !busy) draft = field.value; });
      sheet.on('closed', () => { sheet.destroy(); el.remove(); });
      sheet.open();
    };

    // ---- profile ----
    app.profileHtml = () => '<div class="page" data-name="me">' + L.navbar('Profile', '') + '<div class="page-content"><div data-la-profile></div></div></div>';
    app.profile = async box => {
      if (!box) return;
      const gone = () => !box.isConnected;
      box.replaceChildren(E('p', NOTE, { role: 'status' }, ['Loading your profile…']));
      let me;
      try { me = await app.whoami(true); } catch (e) { if (!gone()) box.replaceChildren(failed(e, () => app.profile(box))); return; }
      if (gone()) return;
      const stat = (n, label) => E('span', 'font-size:15px;color:var(--fg2)', {}, [E('strong', 'color:var(--fg1)', {}, [String(n)]), ' ' + label]);
      const list = E('div', '', { 'data-la-posts': '' }, [E('p', NOTE, {}, ['Loading your posts…'])]);
      const out = btn('Sign out', QUIET, async b => { b.style.opacity = '0.5'; b.textContent = 'Signing out…'; await root.QwertyAuth.signOut(sess); location.assign('Onboarding.dc.html'); });
      box.replaceChildren(E('div', 'max-width:680px;margin:0 auto;padding-bottom:140px', {}, [
        me.header ? E('img', 'display:block;width:100%;height:160px;object-fit:cover', { src: me.header, alt: '', referrerpolicy: 'no-referrer' }) : null,
        E('div', 'display:flex;flex-direction:column;gap:12px;padding:20px', {}, [
          face(me.avatar, 88),
          E('div', '', {}, [E('h1', 'margin:0;font-size:26px;letter-spacing:-0.02em;color:var(--fg1);overflow-wrap:anywhere', {}, [me.name]), E('span', 'font-size:15px;color:var(--fg3);overflow-wrap:anywhere', {}, [me.handle])]),
          me.bio.length ? E('div', 'display:flex;flex-direction:column;gap:8px', {}, L.lfBlocks(me.bio)) : null,
          E('div', 'display:flex;flex-wrap:wrap;gap:6px 18px', {}, [stat(me.following, 'following'), stat(me.followers, me.followers === 1 ? 'follower' : 'followers'), stat(me.posts, me.posts === 1 ? 'post' : 'posts')]),
          E('div', 'display:flex;flex-wrap:wrap;gap:8px', {}, [me.link ? L.lfExt(me.link, QUIET + ';display:inline-flex;align-items:center', ['Open on ' + sess.host]) : null,
            btn('Appearance', QUIET, () => L.appearanceSheet()), btn('About and credits', QUIET, () => (((box.closest('.view') || {}).f7View) || L.app.views.current).router.navigate('/settings/about/')), out])
        ]), list]));
      const load = async () => {
        try {
          const items = posts((await get('/api/v1/accounts/' + encodeURIComponent(me.id) + '/statuses?limit=20')).json);
          if (!gone()) list.replaceChildren(...(items.length ? items.map(p => L.lfNode(p)) : [E('p', NOTE, {}, ['You have not posted anything yet.'])]));
        } catch (e) { if (!gone()) list.replaceChildren(failed(e, load)); }
      };
      return load();
    };

    // ---- activity ----
    const box = k => L.appRef.current && L.appRef.current.querySelector('[data-activity="' + k + '"]');
    const row = n => {
      const kind = TYPES[n.type], p = n.post;
      const body = [E('span', 'display:block;font-size:15px;line-height:1.35;color:var(--fg2);overflow-wrap:anywhere', {}, [E('strong', 'color:var(--fg1)', {}, [n.name]), ' ' + kind[1] + ' · ' + L.lfAge(n.ts)])];
      if (p && p.body.length) {
        const words = E('div', 'padding-top:6px', {}, L.lfBlocks(p.body.slice(0, 2)));
        // A content warning folds the words away here as it does in the feed
        body.push(p.spoiler ? E('details', 'margin:0', {}, [E('summary', 'padding-top:8px;font-size:15px;font-weight:600;color:var(--fg2);cursor:pointer', {}, [p.spoiler]), words]) : words);
      }
      if (p && n.type === 'mention') body.push(app.actions(p));
      return E('div', 'display:flex;gap:12px;padding:14px 20px;border-bottom:1px solid var(--line)', { 'data-la-note': n.type }, [face(n.avatar, 40), E('div', 'flex:1;min-width:0', {}, body), icon('ph ' + kind[0], 'color:var(--fg3)')]);
    };
    const drawActivity = () => {
      const fill = (k, items, none) => { const b = box(k); if (b) b.replaceChildren(...(items.length ? items.map(row) : [E('p', NOTE, {}, [none])]), E('div', 'height:120px')); };
      fill('all', app.acts, 'Nothing yet. When someone follows you, replies, likes or reposts, it shows here.');
      fill('mentions', app.acts.filter(n => n.type === 'mention' || n.type === 'quote'), 'No mentions yet.');
    };
    let actJob = null;
    app.activity = force => {
      if (actJob) return actJob;
      if (app.acts && !force && Date.now() - app.actAt < 30000) { drawActivity(); return Promise.resolve(); }
      if (!app.acts) ['all', 'mentions'].forEach(k => { const b = box(k); if (b) b.replaceChildren(E('p', NOTE, { role: 'status' }, ['Loading your activity…'])); });
      actJob = (async () => {
        try {
          const j = (await get('/api/v1/notifications?limit=40')).json;
          app.acts = (Array.isArray(j) ? j : []).slice(0, 80).map(n => {
            if (!n || typeof n !== 'object' || !Object.prototype.hasOwnProperty.call(TYPES, n.type)) return null;
            const a = n.account && typeof n.account === 'object' ? n.account : {}, acct = Q.text(a.acct, 200) || Q.text(a.username, 100);
            return { type: n.type, name: Q.text(a.display_name, 80) || acct || 'Someone', avatar: Q.url(a.avatar), ts: Date.parse(n.created_at) || 0, post: n.status ? L.lfStatus(n.status, 0, { id: '' }) : null };
          }).filter(Boolean);
          app.actAt = Date.now(); drawActivity();
        } catch (e) { ['all', 'mentions'].forEach(k => { const b = box(k); if (b) b.replaceChildren(failed(e, () => app.activity(true))); }); }
        finally { actJob = null; }
      })();
      return actJob;
    };

    // ---- For You where the server has none ----
    // Newest first: posts under the hashtags the person follows, from people the server suggests, and public posts on their own
    // server. Each says why it is there. One source failing leaves the others; only all of them failing is an error.
    app.forYou = async f => {
      const list = async path => { const j = (await get(path)).json; return Array.isArray(j) ? j : []; };
      const why1 = (arr, kind, label) => arr.filter(s => s && typeof s === 'object').map(s => ({ ...s, reason: { kind, label: typeof label === 'function' ? label(s) : label } }));
      const jobs = [
        (async () => {
          const tags = (await list('/api/v1/followed_tags?limit=40')).map(t => Q.text(t && t.name, 60).replace(/^#/, '')).filter(t => /^[\p{L}\p{N}_]+$/u.test(t)).slice(0, 5);
          const got = await Promise.allSettled(tags.map(async t => why1(await list('/api/v1/timelines/tag/' + encodeURIComponent(t) + '?limit=15'), 'tag', 'From #' + t + ', a hashtag you follow')));
          return got.flatMap(g => g.status === 'fulfilled' ? g.value : []);
        })(),
        (async () => {
          const who = (await list('/api/v2/suggestions?limit=6')).map(s => s && s.account).filter(a => a && typeof a.id === 'string' && a.id).slice(0, 6);
          const got = await Promise.allSettled(who.map(async a => why1(await list('/api/v1/accounts/' + encodeURIComponent(a.id) + '/statuses?limit=5&exclude_replies=true'), 'suggested', 'From ' + (Q.text(a.display_name, 60) || Q.text(a.acct, 60)) + ', suggested for you')));
          return got.flatMap(g => g.status === 'fulfilled' ? g.value : []);
        })(),
        (async () => why1(await list('/api/v1/timelines/public?local=true&limit=20'), 'nearby', 'New on ' + sess.host))()
      ];
      const got = await Promise.allSettled(jobs);
      if (got.every(g => g.status === 'rejected')) throw got[2].reason;
      const me = await app.whoami().catch(() => null), seen = new Set(), items = [];
      // The home feed already has what the person follows
      L.lf.feeds.subs.items.forEach(i => { const p = i.rb || i; seen.add(p.id); if (p.link2) seen.add(p.link2); });
      got.flatMap(g => g.status === 'fulfilled' ? g.value : []).forEach(s => {
        const p = L.lfStatus(s, 0, f), v = p && (p.rb || p);
        if (!p || seen.has(v.id) || (v.link2 && seen.has(v.link2)) || (me && v.handle === me.handle)) return;
        seen.add(v.id); if (v.link2) seen.add(v.link2);
        items.push(p);
      });
      f.mixed = true;
      return { items: items.sort((a, b) => b.ts - a.ts).slice(0, 40), next: '' };
    };

    const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
    document.documentElement.classList.add('q-live');
    // The face is only decoration, so a failure here is left to the pages that need the account and say so.
    app.whoami().catch(() => brand());
    return app;
  }
  root.QwertyLiveApp = Object.freeze({ create });
})(window);

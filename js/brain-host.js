// 頭脳を動かす担当。頭脳は画面と別の部屋（Worker）で動かすので、壊れても止まっても画面は無事。
const Brain = (() => {
  const LIMIT = 5000; // 返事を待つ時間（ミリ秒）
  const ver = src => (/VERSION\s*=\s*['"]([\d.]+)['"]/.exec(src || '') || [])[1] || '不明';
  const text = (v, n = 300) => typeof v === 'string' ? v.slice(0, n) : '';
  const point = p => p && typeof p === 'object' && text(p.title) ? { title: text(p.title), sub: text(p.sub), text: text(p.text, 600), few: !!p.few, ev: (Array.isArray(p.ev) ? p.ev : []).slice(0, 12).filter(e => e && typeof e.r === 'string' && Number.isInteger(e.h) && e.h >= 0 && e.h < 18).map(e => ({ r: e.r, h: e.h, s: Number.isInteger(e.s) ? e.s : null })) } : null;
  const count = v => Number.isInteger(v) && v >= 0 ? v : 0;
  const clubList = a => (Array.isArray(a) ? a : []).slice(0, 5).filter(c => c && text(c.club)).map(c => ({ club: text(c.club, 10), n: count(c.n), hit: count(c.hit), miss: text(c.miss, 20), missN: count(c.missN), few: !!c.few, ev: (point({ title: '-', ev: c.ev })).ev }));
  const srcs = o => { const r = {}; if (o && typeof o === 'object') for (const k of Object.keys(o).slice(0, 60)) if (/^\w{1,20}$/.test(k) && o[k] && text(o[k].t)) r[k] = { t: text(o[k].t, 60), p: (Array.isArray(o[k].p) ? o[k].p : []).slice(0, 6).filter(Array.isArray).map(x => [text(x[0], 30), text(x[1], 300)]), u: /^https:\/\/[\w.-]+\/[\w./%-]*$/.test(text(o[k].u, 200)) ? o[k].u : '' }; return r; };
  const advice = a => a && typeof a === 'object' && text(a.menu) && text(a.cause) && text(a.plan) ? { src: srcs(a.src), menu: text(a.menu, 6000), cause: text(a.cause, 6000), plan: text(a.plan, 6000), goal: text(a.goal, 6000), topics: (Array.isArray(a.topics) ? a.topics : []).slice(0, 60).filter(t => t && Array.isArray(t.w) && text(t.t)).map(t => ({ w: t.w.slice(0, 20).map(x => text(x, 20)).filter(Boolean), t: text(t.t, 2500) })) } : null;
  const dec = (v, m = 200) => typeof v === 'number' && isFinite(v) ? Math.max(-m, Math.min(m, Math.round(v * 10) / 10)) : 0;
  const gain = g => g && typeof g === 'object' && Array.isArray(g.rows) && g.rows.length ? { target: dec(g.target), holes: count(g.holes), own: dec(g.own), goal: dec(g.goal), total: dec(g.total), noPutt: count(g.noPutt), rows: g.rows.slice(0, 6).filter(x => x && text(x.k)).map(x => ({ k: text(x.k, 30), v: dec(x.v), n: count(x.n), note: text(x.note, 60) })), worst: point({ title: '-', ev: g.worst }).ev } : null;
  function clean(r) {
    if (!r || typeof r !== 'object' || !Array.isArray(r.practice) || !Array.isArray(r.details)) throw Error('頭脳の返事の形が違います');
    return { few: !!r.few, advice: advice(r.advice), gain: gain(r.gain), issue: point(r.issue), good: point(r.good), try: point(r.try), clubs: r.clubs && typeof r.clubs === 'object' ? { n: count(r.clubs.n), hit: count(r.clubs.hit), good: clubList(r.clubs.good), bad: clubList(r.clubs.bad) } : null, practice: r.practice.slice(0, 5).map(point).filter(Boolean),
      details: r.details.slice(0, 12).filter(d => d && Array.isArray(d.rows)).map(d => ({ title: text(d.title), rows: d.rows.slice(0, 20).filter(Array.isArray).map(x => [text(String(x[0])), text(String(x[1]))]) })) };
  }
  function run(src, rounds) {
    return new Promise((ok, ng) => {
      let w, url, t; const end = (f, v) => { clearTimeout(t); if (w) w.terminate(); if (url) URL.revokeObjectURL(url); f(v); };
      try {
        // 頭脳から保存場所や通信にさわれないようにしてから読み込む
        const pre = "for(const k of['indexedDB','caches','fetch','XMLHttpRequest','WebSocket','importScripts','BroadcastChannel'])try{Object.defineProperty(self,k,{value:undefined})}catch(e){}\n";
        const post = "\n;self.onmessage=function(e){try{self.postMessage({ok:1,r:GolfBrain.analyze(e.data)})}catch(x){self.postMessage({ok:0,e:String(x&&x.message||x)})}};";
        url = URL.createObjectURL(new Blob([pre, src, post], { type: 'text/javascript' }));
        w = new Worker(url);
        w.onmessage = e => { if (!e.data || !e.data.ok) return end(ng, Error(text(e.data && e.data.e) || '頭脳の中でエラー')); try { end(ok, clean(e.data.r)); } catch (x) { end(ng, x); } };
        w.onerror = e => { e.preventDefault(); end(ng, Error(e.message || '頭脳を読み込めません')); };
        t = setTimeout(() => end(ng, Error('頭脳の返事がありません（5秒で打ち切り）')), LIMIT);
        w.postMessage({ format: 1, clubs: Store.settings().carry, rounds: rounds.map(({ sample, ...r }) => r) });
      } catch (x) { end(ng, x); }
    });
  }
  const test = src => run(src, makeSampleRounds());
  const cur = () => Store.get('brain.cur'), prev = () => Store.get('brain.prev');
  async function install(src) { // 試し運転に合格したときだけ入れかえる
    if (src.length > 500000) throw Error('ファイルが大きすぎます');
    await test(src);
    const c = cur(); if (c && c.src === src) return ver(src);
    if (c && !Store.set('brain.prev', c)) throw Error('保存する空きがありません');
    if (!Store.set('brain.cur', { ver: ver(src), src, at: Date.now() })) throw Error('保存する空きがありません');
    Store.del('brain.skip'); return ver(src);
  }
  function rollback() { const c = cur(), p = prev(); if (!p) return false; Store.set('brain.cur', p); Store.set('brain.prev', c); if (c) Store.set('brain.skip', c.src.length + ':' + c.ver); return true; }
  async function load(fresh) { const r = await fetch('./brain.js' + (fresh ? '?fresh=' + Date.now() : ''), { cache: fresh ? 'no-store' : 'default' }); if (!r.ok) throw Error('頭脳のファイルが見つかりません'); return r.text(); }
  async function init() { if (!cur()) await install(await load(false)); }
  async function reinstall() { let s; try { s = await load(true); await test(s); } catch { s = await load(false); await test(s); } Store.del('brain.cur'); return install(s); }
  async function check() { const src = await load(true), c = cur(); return c && c.src === src ? null : { ver: ver(src), src, skipped: Store.get('brain.skip') === src.length + ':' + ver(src) }; }
  return { ver, run: rounds => { const c = cur(); return c ? run(c.src, rounds) : Promise.reject(Error('頭脳がまだ入っていません')); }, install, reinstall, rollback, init, check, cur, prev };
})();

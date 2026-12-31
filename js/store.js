// 保存の担当。iPhone の中（localStorage）に、このアプリ専用の名前 golfnote. で保存する。
// ラウンドは1つずつ別に保存するので、1つ壊れてもほかは無事。
const Store = (() => {
  const FORMAT = 1, P = 'golfnote.';
  const get = k => { try { const t = localStorage.getItem(P + k); return t == null ? null : JSON.parse(t); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(P + k, JSON.stringify(v)); return true; } catch { return false; } };
  const del = k => { try { localStorage.removeItem(P + k); } catch {} };
  const keys = pre => { const a = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(P + pre)) a.push(k.slice(P.length)); } } catch {} return a; };
  const num = (v, lo, hi) => typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : null;
  const meter = v => typeof v === 'number' && isFinite(v) ? Math.max(.5, Math.min(60, Math.round(v * 2) / 2)) : null; // パットの距離。50cmきざみ
  const str = v => typeof v === 'string' && v ? v.slice(0, 60) : null;

  // 古い記録や復元した記録を、今の画面で読める形にそろえる（足りない項目は null）
  function shot(s) {
    s = s && typeof s === 'object' ? s : {};
    return { ...s, lie: str(s.lie), d: num(s.d, 0, 999), club: str(s.club), res: str(s.res), al: s.al === '左' || s.al === '右' ? s.al : null, ob: !!s.ob, by: str(s.by) || 'tap' };
  }
  function normalize(r) {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !/^[\w-]{1,60}$/.test(r.id) || !Array.isArray(r.holes)) return null;
    const holes = Array.from({ length: 18 }, (_, i) => {
      const h = r.holes[i] && typeof r.holes[i] === 'object' ? r.holes[i] : {};
      return { ...h, par: num(h.par, 3, 6) ?? 4, yd: num(h.yd, 1, 999), today: num(h.today, 1, 999), putts: num(h.putts, 0, 20), puttLog: Array.isArray(h.puttLog) && num(h.putts, 0, 20) != null ? Array.from({ length: num(h.putts, 0, 20) }, (_, i) => str(h.puttLog[i])) : null, puttD: Array.isArray(h.puttD) && num(h.putts, 0, 20) != null ? Array.from({ length: num(h.putts, 0, 20) }, (_, i) => meter(h.puttD[i])) : null, talk: typeof h.talk === 'string' && h.talk ? h.talk.slice(0, 1000) : null, talkDone: !!h.talkDone, adj: num(h.adj, -20, 20) ?? 0, shots: Array.isArray(h.shots) ? h.shots.slice(0, 40).map(shot) : [] };
    });
    return { ...r, v: num(r.v, 1, 999) ?? 1, date: /^\d{4}-\d\d-\d\d$/.test(r.date) ? r.date : '2000-01-01', course: str(r.course) || 'コース', courseId: str(r.courseId), tee: str(r.tee), hand: r.hand === '右' ? '右' : '左', updatedAt: num(r.updatedAt, 0, 9e15) ?? 0, startedAt: num(r.startedAt, 0, 9e15) ?? 0, endedAt: num(r.endedAt, 0, 9e15), holes };
  }
  function course(c) {
    if (!c || typeof c.id !== 'string' || !/^[\w-]{1,60}$/.test(c.id) || !Array.isArray(c.par) || !Array.isArray(c.tees) || !c.tees.length) return null;
    const a18 = (a, f) => Array.from({ length: 18 }, (_, i) => f((a || [])[i]));
    return { id: c.id, name: str(c.name) || 'コース', updatedAt: num(c.updatedAt, 0, 9e15) ?? 0, par: a18(c.par, v => num(v, 3, 6) ?? 4), tees: c.tees.slice(0, 8).map(t => ({ name: str(t && t.name) || 'ティー', yd: a18(t && t.yd, v => num(v, 1, 999)) })) };
  }

  // 番手のキャリー（ヤード）の初期値。設定で直せる
  const CARRY = { '1W': 195, '5W': 180, '5U': 160, '6U': 150, '6I': 140, '7I': 130, '8I': 120, '9I': 110, 'PW': 100, 'UW': 90, '54°': 85, '58°': 70 };
  const S = {
    FORMAT, get, set, del, normalize,
    round: id => normalize(get('round.' + id)),
    rounds: () => keys('round.').map(k => normalize(get(k))).filter(Boolean).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.startedAt - b.startedAt),
    saveRound: r => { r.updatedAt = Date.now(); return set('round.' + r.id, r); },
    // 消したラウンドは、30日の間だけ「消したラウンド」に取っておく（何も記録していないものと見本は残さない）。取っておけたら true
    delRound: id => { const r = get('round.' + id), kept = !!r && !r.sample && normalize(r)?.holes.some(h => h.shots.length || h.putts != null || h.talk) && set('trash.' + id, { at: Date.now(), r }); S.dropRound(id); return kept; },
    trash: () => keys('trash.').map(k => { const t = get(k), r = normalize(t && t.r); return r && { at: num(t.at, 0, 9e15) ?? 0, r }; }).filter(Boolean).sort((a, b) => b.at - a.at),
    // 戻したラウンドは「終えた記録」として入れる
    unTrash: id => { const t = get('trash.' + id), r = normalize(t && t.r); if (!r) return false; if (!S.round(id) && !set('round.' + id, { ...r, endedAt: r.endedAt ?? Date.now() })) return false; del('trash.' + id); return true; },
    emptyTrash: (days = 0) => { for (const k of keys('trash.')) if (!days || Date.now() - (get(k)?.at || 0) > days * 864e5) del(k); },
    dropRound: id => { del('round.' + id); del('ui.' + id); if (get('current') === id) del('current'); },
    settings: () => ({ hand: '左', clubs: ['1W','5W','5U','6U','6I','7I','8I','9I','PW','UW','54°','58°'], lastBackup: 0, puttDist: true, ...(get('settings') || {}), carry: { ...CARRY, ...((get('settings') || {}).carry || {}) } }),
    saveSettings: s => set('settings', s),
    courses: () => { const own = keys('course.').map(k => course(get(k))).filter(Boolean); return [...BUILTIN_COURSES.map(b => own.find(o => o.id === b.id) || structuredClone(b)), ...own.filter(o => !BUILTIN_COURSES.some(b => b.id === o.id))]; },
    saveCourse: c => { c.updatedAt = Date.now(); return set('course.' + c.id, c); },
    delCourse: id => del('course.' + id),
    ownCourse: id => get('course.' + id) != null,

    // バックアップ（見本データは入れない）
    backup() {
      return JSON.stringify({ app: 'golfnote', format: FORMAT, exportedAt: Date.now(), rounds: S.rounds().filter(r => !r.sample), courses: keys('course.').map(k => course(get(k))).filter(Boolean), settings: S.settings() });
    },
    readBackup(text) {
      let j; try { j = JSON.parse(text); } catch { return { error: 'ファイルを読めませんでした。バックアップのファイルか確かめてください。' }; }
      if (!j || j.app !== 'golfnote' || !Array.isArray(j.rounds)) return { error: 'The 19th のバックアップではありません。' };
      if (j.format > FORMAT) return { error: 'このバックアップは、より新しい版で作られています。先にアプリを更新してください。' };
      return { rounds: j.rounds.map(normalize).filter(Boolean), bad: j.rounds.filter(r => !normalize(r)).length, courses: (Array.isArray(j.courses) ? j.courses : []).map(course).filter(Boolean), settings: j.settings && typeof j.settings === 'object' ? j.settings : null, exportedAt: num(j.exportedAt, 0, 9e15) };
    },
    // 同じラウンドがあれば、新しく直したほうを残す。今ある記録は消さない
    restore(b) {
      let added = 0, updated = 0, same = 0, failed = 0;
      const first = !S.rounds().some(r => !r.sample);
      for (const r of b.rounds) { const now = S.round(r.id); if (now && now.updatedAt >= r.updatedAt) { same++; continue; } if (set('round.' + r.id, r)) { now ? updated++ : added++; if (now) del('ui.' + r.id); } else failed++; }
      for (const c of b.courses) { const now = course(get('course.' + c.id)); if (!now || now.updatedAt < c.updatedAt) set('course.' + c.id, c); }
      if (first && b.settings) { const s = S.settings(); if (typeof b.settings.puttDist === 'boolean') s.puttDist = b.settings.puttDist; if (b.settings.hand === '右' || b.settings.hand === '左') s.hand = b.settings.hand; if (Array.isArray(b.settings.clubs)) { const c = b.settings.clubs.map(str).filter(Boolean).slice(0, 15); if (c.length) s.clubs = c; } if (b.settings.carry && typeof b.settings.carry === 'object') for (const [k, v] of Object.entries(b.settings.carry).slice(0, 40)) if (str(k)) s.carry[k] = num(v, 1, 400); S.saveSettings(s); }
      if (!get('current') || !S.round(get('current'))) { const live = S.rounds().filter(r => !r.endedAt && !r.sample).at(-1); if (live) set('current', live.id); }
      return { added, updated, same, failed };
    }
  };
  return S;
})();
if (typeof module !== 'undefined') module.exports = Store;

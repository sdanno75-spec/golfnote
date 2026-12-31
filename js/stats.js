// 集計の担当。事実を数えるだけで、良し悪しは決めない（それは頭脳の役目）。
const Stats = (() => {
  const pen = h => Math.max(0, h.shots.filter(s => s.ob).length + (h.adj || 0));
  const score = h => h.putts == null ? null : h.shots.length + h.putts + pen(h);
  const total = holes => { const d = holes.filter(h => h.putts != null); return { n: d.length, s: d.reduce((t, h) => t + score(h), 0), r: d.reduce((t, h) => t + score(h) - h.par, 0), putts: d.reduce((t, h) => t + h.putts, 0) }; };
  // パットの振り返り。パット数と同じ長さの一覧にそろえる（入れていない所は null）。最後の1打はカップインか OK
  const putts = h => Array.from({ length: h.putts || 0 }, (_, i) => (Array.isArray(h.puttLog) && h.puttLog[i]) || null);
  // パットを打つ前の、カップまでの距離（m）。パット数と同じ長さにそろえる（入れていない所は null）
  const puttD = h => Array.from({ length: h.putts || 0 }, (_, i) => { const d = Array.isArray(h.puttD) ? h.puttD[i] : null; return typeof d === 'number' && d > 0 ? d : null; });
  // 距離ごとのパット。a/b＝入った数／入ったか外れたか分かる数（OK は数えない）、rest＝外れた後に残った距離の平均、t/f＝3パット以上／1回目だった数
  const BAND = [[1, '1mまで'], [2, '1.5〜2m'], [3, '2.5〜3m'], [5, '3.5〜5m'], [10, '5.5〜10m'], [1e3, '10m超']];
  function puttDist(rounds) {
    const m = BAND.map(x => ({ k: x[1], n: 0, a: 0, b: 0, r: [], t: 0, f: 0 }));
    rounds.forEach(r => r.holes.forEach(h => { const D = puttD(h), L = putts(h); D.forEach((d, i) => {
      if (d == null) return; const x = m[BAND.findIndex(b => d <= b[0])], last = i === D.length - 1; x.n++;
      if (!last) { x.b++; if (D[i + 1] != null) x.r.push(D[i + 1]); } else if (L[i] === 'カップイン') { x.a++; x.b++; }
      if (!i) { x.f++; if (D.length >= 3) x.t++; }
    }); }));
    return m.filter(x => x.n).map(({ r, ...x }) => ({ ...x, rest: r.length ? (r.reduce((t, v) => t + v, 0) / r.length).toFixed(1) : null }));
  }
  const puttMiss = p => !!p && !['グッド', 'カップイン', 'OK'].includes(p);
  // パットのミスの数。最後の1打より前で、振り返りを入れたものだけ。first＝1回目のパットで出た数
  function puttMisses(rounds) {
    const m = {}; let n = 0, good = 0;
    rounds.forEach(r => r.holes.forEach((h, hi) => putts(h).slice(0, -1).forEach((p, i) => { if (!p) return; n++; if (!puttMiss(p)) { good++; return; } const x = m[p] ||= { k: p, n: 0, first: 0, ev: [] }; x.n++; if (!i) x.first++; x.ev.push({ r: r.id, h: hi, s: null }); })));
    return { n, good, rows: Object.values(m).sort((a, b) => b.n - a.n) };
  }
  // 飛距離
  function flown(h, i) {
    const s = h.shots[i]; if (!s || s.ob || s.d == null) return null;
    const n = h.shots[i + 1], e = n ? n.d : h.putts != null ? 0 : null;
    return e == null ? null : { y: s.res === 'オーバー' ? s.d + e : Math.abs(s.d - e) };
  }
  const each = (rounds, f) => rounds.forEach(r => r.holes.forEach((h, hi) => h.shots.forEach((s, si) => f(s, h, r, hi, si))));
  // クラブ別の飛距離（転がり込み）。キャリーの設定があれば、残りがその8割以上の「しっかり振った打」だけを数える
  function clubs(rounds, carry = {}) {
    const m = {};
    each(rounds, (s, h, r, hi, si) => { if (s.res !== 'グッド' || !s.club || (carry[s.club] > 0 && s.d < carry[s.club] * .8)) return; const f = flown(h, si); if (!f) return; (m[s.club] ||= []).push(f); });
    return Object.fromEntries(Object.entries(m).map(([c, a]) => [c, { n: a.length, avg: Math.round(a.reduce((t, f) => t + f.y, 0) / a.length), max: Math.max(...a.map(f => f.y)) }]));
  }
  // ミスの数。club を渡すと、そのクラブだけ
  function misses(rounds, club) {
    const m = {}; let n = 0, good = 0; const used = {};
    each(rounds, (s, h, r, hi, si) => {
      if (s.club && s.res) used[s.club] = (used[s.club] || 0) + 1;
      if (club && s.club !== club) return; if (s.res) n++; if (s.res === 'グッド') good++;
      const add = k => { const x = m[k] ||= { n: 0, c: {}, ev: [] }; x.n++; x.ev.push({ r: r.id, h: hi, s: si }); if (s.club) x.c[s.club] = (x.c[s.club] || 0) + 1; };
      if (s.res && s.res !== 'グッド') add(s.res); if (s.al) add('アライメント ' + s.al); if (s.ob) add('OB・池');
    });
    return { n, good, used, rows: Object.entries(m).map(([k, x]) => ({ k, n: x.n, ev: x.ev, club: Object.entries(x.c).sort((a, b) => b[1] - a[1])[0]?.[0] || '−' })).sort((a, b) => b.n - a.n) };
  }
  // バンカーに入った回ごとにまとめる。n＝出るまでの打数、out＝出た、near＝グリーン周り（残り80y以下）
  function sand(h) {
    const S = h.shots, stay = i => S[i].res === '出なかった' || (!S[i].ob && S[i + 1]?.lie === 'バンカー' && S[i].d != null && S[i + 1].d != null && Math.abs(S[i].d - S[i + 1].d) <= 10), l = [];
    S.forEach((s, i) => { if (s.lie !== 'バンカー') return; if (i && S[i - 1].lie === 'バンカー' && stay(i - 1)) l.at(-1).n++; else l.push({ i, n: 1, near: s.d == null || s.d <= 80 }); l.at(-1).out = !stay(i); });
    return l;
  }
  // 率。a＝できた数、b＝数えたホール（または打）、ev＝もとになったホール
  function rates(rounds) {
    const H = []; rounds.forEach(r => r.holes.forEach((h, hi) => { if (h.putts != null && h.shots.length) H.push({ h, r: r.id, hi, on: h.shots.length + pen(h) }); }));
    const mk = (k, note, list, ok) => ({ k, note, a: list.filter(ok).length, b: list.length, ev: list.map(x => ({ r: x.r, h: x.hi, ok: !!ok(x) })) });
    const gir = x => x.on <= x.h.par - 2;
    const fw = H.filter(x => x.h.par > 3 && x.h.shots[0].lie === 'ティー' && (x.h.shots[0].ob || !x.h.shots[1] || x.h.shots[1].lie));
    const appr = []; H.forEach(x => x.h.shots.forEach((s, i) => { if (s.d != null && s.d <= 80 && s.lie !== 'ティー' && s.lie !== 'バンカー') appr.push({ ...x, on80: i === x.h.shots.length - 1 && !s.ob }); }));
    const sd = H.flatMap(x => sand(x.h).map(v => ({ ...x, v })));
    const avg = l => l.length ? (l.reduce((t, x) => t + x, 0) / l.length).toFixed(1) : '−', gp = H.filter(gir), ob = H.reduce((t, x) => t + x.h.shots.filter(s => s.ob).length, 0);
    return {
      rows: [
        mk('パーオン', 'パーより2つ少ない打数までに乗せた', H, gir),
        mk('ボギーオン', 'パーより1つ少ない打数までに乗せた（パーオンも含む）', H, x => x.on <= x.h.par - 1),
        mk('フェアウェイキープ', 'パー4・5で、2打目がフェアウェイか花道', fw, x => { const n = x.h.shots[1]; return !x.h.shots[0].ob && (!n || n.lie === 'フェアウェイ' || n.lie === '花道・カラー'); }),
        mk('寄せワン', 'パーオンを逃しても、パー以下で上がった', H.filter(x => !gir(x)), x => score(x.h) <= x.h.par),
        mk('アプローチ', '残り80y以下から、1打で乗せた', appr, x => x.on80),
        mk('バンカー脱出', '入ったうち、1打で出た', sd, x => x.v.out && x.v.n === 1),
        mk('サンドセーブ', 'グリーン周りのバンカーから、パットも入れて2打以内', sd.filter(x => x.v.near), x => score(x.h) - x.v.i - x.h.shots.slice(0, x.v.i).filter(s => s.ob).length - (x.h.adj || 0) <= 2),
        mk('3パット', '少ないほど良い', H, x => x.h.putts >= 3)
      ],
      nums: [['バンカーから出るまでの打数', avg(sd.map(x => x.v.n))], ['パーオン時の平均パット', avg(gp.map(x => x.h.putts))], ...(ap => ap.length ? [['80y以下から乗せて残った距離', avg(ap) + 'm']] : [])(appr.filter(x => x.on80).map(x => puttD(x.h)[0]).filter(d => d != null)), ['OB・池（18ホールあたり）', H.length ? (ob / H.length * 18).toFixed(1) : '−']],
      par: [3, 4, 5].map(p => { const l = rounds.flatMap(r => r.holes).filter(h => h.par === p && h.putts != null); return [p, avg(l.map(score))]; })
    };
  }
  function summary(rounds) {
    const f = rounds.map(r => total(r.holes)).filter(t => t.n === 18), avg = k => f.length ? (f.reduce((t, x) => t + x[k], 0) / f.length).toFixed(1) : '−';
    return { n: f.length, avg: avg('s'), best: f.length ? Math.min(...f.map(t => t.s)) : '−', putts: avg('putts') };
  }
  return { putts, puttD, puttDist, puttMiss, puttMisses, pen, score, total, flown, clubs, misses, sand, rates, summary };
})();
if (typeof module !== 'undefined') module.exports = Stats;

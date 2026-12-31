// 架空のラウンド（動作確認と「見本データ」用）。毎回同じ内容になる。
function makeSampleRounds() {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const AVG = { '1W': 208, '5W': 178, '5U': 166, '6U': 157, '6I': 147, '7I': 137, '8I': 127, '9I': 117, 'PW': 106, 'UW': 95, '54°': 80, '58°': 65 };
  const CUT = { 'ダフリ': .4, 'トップ': .5, 'テンプラ': .6, 'シャンク': .3, 'チャックリ': .3, 'だるま落とし': .35, 'ショート': .7, 'オーバー': 1.3, 'スライス': .88, 'フック': .9 };
  let seed2 = 11; const rnd2 = () => (seed2 = seed2 * 16807 % 2147483647) / 2147483647; // パットの振り返り用。ほかの数字を変えないよう別にする
  const puttLog = n => Array.from({ length: n }, (_, i) => { const x = rnd2(); return i === n - 1 ? (x < .6 ? 'カップイン' : 'OK') : n === 2 && x < .35 ? 'グッド' : ['距離感ミス', '距離感ミス', '読みが甘い', '読みが甘い', '読み間違い', 'インパクトミス', 'アライメントミス 右', 'アライメントミス 左'][Math.floor(rnd2() * 8)]; });
  let seed3 = 23; const rnd3 = () => (seed3 = seed3 * 16807 % 2147483647) / 2147483647, half = v => Math.max(.5, Math.round(v * 2) / 2); // パットの距離用（m）
  const puttD = (n, near) => { const a = []; for (let i = 0; i < n; i++) a.push(half(i ? (n - i > 1 ? 1.5 + rnd3() * 1.5 : .3 + rnd3() * 1.4) : n === 1 ? .5 + rnd3() * 3 : (near ? 2 : 5) + rnd3() * (n > 2 ? 11 : 6))); return a; };
  return ['2026-08-30', '2026-09-13', '2026-09-27', '2026-10-11', '2026-10-25', '2026-11-08', '2026-11-22', '2026-12-06'].map((date, k) => {
    const c = BUILTIN_COURSES[k % 2];
    const holes = c.par.map((par, i) => {
      const yd = c.tees[0].yd[i], today = i % 3 === 0 ? yd - 12 + Math.floor(rnd() * 20) : null;
      let d = today ?? yd, lie = 'ティー'; const shots = [];
      while (shots.length < 9) {
        const club = par > 3 && !shots.length ? '1W' : Object.keys(AVG).filter(x => x !== '1W').find(x => AVG[x] <= d + 6) || (rnd() < .6 ? '58°' : '54°');
        if (lie === 'バンカー') { // 出るまで同じ所から打つ
          const out = rnd() < .6; shots.push({ lie, d: Math.round(d), club: '58°', res: out ? 'グッド' : '出なかった', al: null, ob: false, by: 'tap' });
          if (!out) continue; if (rnd() < .7) break; d = 8 + rnd() * 10; lie = '花道・カラー'; continue;
        }
        const near = d <= 80 && shots.length > 0, bad = rnd() < (near ? (club === '58°' ? .55 : .25) : club === '5W' ? .5 : .4);
        const res = !bad ? 'グッド' : near ? pick(['チャックリ', 'チャックリ', 'トップ', 'ショート', 'オーバー', 'だるま落とし']) : club === '5W' ? pick(['スライス', 'スライス', 'トップ']) : pick(['スライス', 'フック', 'ダフリ', '引っかけ']);
        const ob = bad && !near && rnd() < .07;
        shots.push({ lie, d: Math.round(d), club, res, al: !near && rnd() < .12 ? '右' : null, ob, by: 'tap' });
        if (ob) continue;
        const go = Math.min(d, AVG[club]) * (CUT[res] || 1) * (.96 + rnd() * .08), short = Math.abs(d - go), left = short < 14 && !near && rnd() < .5 ? 14 + rnd() * 14 : short;
        if (left < 14 && !(bad && near)) break;
        d = Math.max(8, left); lie = d < 45 && !near && rnd() < .18 ? 'バンカー' : d < 45 ? '花道・カラー' : bad ? 'ラフ' : 'フェアウェイ';
      }
      const putts = rnd() < .14 ? 3 : rnd() < .25 ? 1 : 2;
      return { par, yd, today, shots, putts, puttLog: puttLog(putts), puttD: puttD(putts, shots.at(-1).d <= 80), adj: 0 };
    });
    const t = new Date(date + 'T08:00:00').getTime();
    return { id: 'sample-' + (k + 1), v: 1, date, course: c.name, courseId: c.id, tee: c.tees[0].name, hand: '左', startedAt: t, endedAt: t + 18e6, updatedAt: t + 18e6, sample: true, holes };
  });
}
if (typeof module !== 'undefined') module.exports = makeSampleRounds;

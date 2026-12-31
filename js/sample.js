// 架空のラウンド（動作確認と「見本データ」用）。毎回同じ内容になる。
// 平均100くらいの左打ちの人が、アプリで入力できるものをひととおり使った記録、という想定。
function makeSampleRounds() {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(rnd() * a.length)], half = v => Math.min(60, Math.max(.5, Math.round(v * 2) / 2)), hit = p => rnd() < p;
  // 番手ごとの、転がりこみの飛距離と、ミスの割合
  const AVG = { '1W': 208, '5W': 186, '5U': 168, '6U': 157, '6I': 147, '7I': 137, '8I': 127, '9I': 117, 'PW': 106, 'UW': 95, '54°': 84, '58°': 68 };
  const BAD = { '1W': .5, '5W': .66, '5U': .48, '6U': .48, '6I': .5, '7I': .36, '8I': .44, '9I': .4, 'PW': .4, 'UW': .42 };
  // ミスごとの、飛ぶ割合
  const CUT = { 'ダフリ': .45, 'トップ': .55, 'テンプラ': .65, 'シャンク': .3, 'スライス': .86, 'フック': .92, '押し出し': .94, '引っかけ': .95, 'その他ミス': .7, 'チャックリ': .35, 'だるま落とし': .45, 'ショート': .7, 'オーバー': 1.35 };
  const LONG = { '1W': ['スライス', 'スライス', 'スライス', 'テンプラ', '押し出し', '引っかけ', 'トップ'], '5W': ['スライス', 'スライス', 'トップ', 'ダフリ', '押し出し'] }, IRON = ['ダフリ', 'ダフリ', 'スライス', 'フック', '引っかけ', '押し出し', 'トップ', 'シャンク', 'その他ミス'];
  const club = (d, lie) => lie === '林・悪いライ' ? (d > 60 ? '7I' : '58°') : Object.keys(AVG).slice(lie === 'ティー' ? 1 : lie === 'ラフ' || lie === '傾斜' ? 2 : 1).find(c => AVG[c] <= d + 6) || (hit(.6) ? '58°' : '54°');

  // パット：1回目の距離から順に打つ。入らなければ、残った距離から次を打つ
  function putting(first) {
    const D = [], L = []; let d = first;
    while (D.length < 5) {
      D.push(d); if (D.length > 1 && d <= .5 && hit(.75)) { L.push('OK'); break; }
      if (hit(d <= .5 ? .97 : d <= 1 ? .86 : d <= 2 ? .5 : d <= 3 ? .32 : d <= 5 ? .16 : .05)) { L.push('カップイン'); break; }
      const far = d >= 6, m = hit(far ? .3 : .15) ? 'グッド' : pick(far ? ['距離感ミス', '距離感ミス', '距離感ミス', '読みが甘い', '読み間違い', 'インパクトミス'] : ['読みが甘い', '読みが甘い', '距離感ミス', '読み間違い', 'インパクトミス', 'アライメントミス 右', 'アライメントミス 左']);
      L.push(m); d = half(m === 'グッド' ? .4 : m === '距離感ミス' ? d * (.16 + rnd() * .26) + .3 : d * (.07 + rnd() * .16) + .3);
    }
    return { putts: D.length, puttLog: L, puttD: D };
  }

  function play(par, yd, today, slip) {
    const shots = []; let d = today ?? yd, lie = 'ティー', adj = 0, on = 0; // on＝グリーンに乗ったときの、カップまでの距離（m）。-1は直接入った
    while (!on) {
      const c = shots.length || par === 3 ? (par === 3 && !shots.length ? club(d, 'ティー') : lie === 'ティー' ? '1W' : club(d, lie)) : hit(.12) ? '5W' : '1W', near = d <= 80 && shots.length > 0, s = { lie, d: Math.round(d), club: c, res: 'グッド', al: null, ob: false, by: 'tap' };
      shots.push(s); if (shots.length > 9) { on = 3; break; }
      if (lie === 'バンカー' && near) { // 出るまで同じ所から打つ
        s.club = '58°';
        if (hit(.27)) { s.res = '出なかった'; continue; }
        if (hit(.68)) { on = half(2 + rnd() * 9); if (hit(.3)) s.res = pick(['ショート', 'オーバー']); continue; }
        s.res = pick(['オーバー', 'トップ']); d = 10 + rnd() * 16; lie = hit(.5) ? 'ラフ' : '花道・カラー'; continue;
      }
      if (lie === '林・悪いライ') { // まず出す
        const bad = hit(.35); if (bad) s.res = pick(near ? ['トップ'] : ['トップ', 'ダフリ', 'その他ミス']);
        d = Math.max(12, d - (bad ? 15 + rnd() * 25 : 45 + rnd() * 50)); lie = bad ? hit(.4) ? '林・悪いライ' : 'ラフ' : hit(.6) ? 'フェアウェイ' : 'ラフ'; continue;
      }
      if (near) {
        const bad = hit((c === '58°' ? .5 : .33) + (lie === 'ラフ' ? .06 : 0) - slip);
        if (!bad) { if (d < 25 && hit(.06)) on = -1; else on = half(1 + rnd() * (d < 30 ? 5 : 9)); continue; }
        s.res = pick(lie === 'ラフ' ? ['チャックリ', 'だるま落とし', 'だるま落とし', 'トップ', 'ショート', 'オーバー'] : ['チャックリ', 'チャックリ', 'チャックリ', 'トップ', 'ショート', 'オーバー']);
        const left = Math.abs(d - d * CUT[s.res]);
        if ((s.res === 'ショート' || s.res === 'オーバー') && hit(.6)) { on = half(6 + rnd() * 8); continue; } // 乗ったけれど遠い
        d = Math.max(6, left); lie = hit(.06) ? 'バンカー' : hit(.4) ? 'ラフ' : '花道・カラー'; continue;
      }
      // 80yより長い打。向きがずれていると、ミスが増える
      if (hit(.15)) s.al = hit(.75) ? '右' : '左';
      const bad = hit(BAD[c] + (s.al ? .2 : 0) + (lie === '傾斜' ? .12 : lie === 'ラフ' ? .06 : 0) - slip);
      if (bad) s.res = pick(LONG[c] || IRON);
      if (bad && hit(c === '1W' ? .1 : .05)) { // OB・池。ティーショットは、半分くらいが前進4打
        s.ob = true;
        if (lie === 'ティー' && par > 3 && !adj && hit(.6)) { adj = 1; lie = '特設ティー'; d = Math.max(90, d - 190 - rnd() * 20); }
        continue;
      }
      const go = Math.min(d + 8, AVG[c]) * (CUT[s.res] || 1) * (.95 + rnd() * .1), left = Math.abs(d - go), side = ['スライス', 'フック', '押し出し', '引っかけ', 'シャンク'].includes(s.res);
      if (!bad && left < 22 && hit(d > 150 ? .5 : .68)) { on = half(4 + rnd() * 13); continue; }
      d = Math.max(9 + rnd() * 18, left);
      lie = d < 45 ? hit(.22) ? 'バンカー' : hit(.45) ? 'ラフ' : '花道・カラー' : side ? hit(.17) ? '林・悪いライ' : hit(.15) ? '傾斜' : hit(.8) ? 'ラフ' : 'フェアウェイ' : hit(.1) ? '傾斜' : hit(.2) ? 'ラフ' : 'フェアウェイ';
    }
    const p = on < 0 ? { putts: 0, puttLog: [], puttD: [] } : putting(on);
    return { par, yd, today, shots, ...p, adj, talk: null, talkDone: false };
  }

  // 話して入れたホール。話した文章と記録が合うようにする
  const say = h => h.shots.map((s, i) => (i ? '残り' + s.d + 'ヤード、' + s.lie + 'から、' : '') + s.club + 'で' + s.res + (s.ob ? '、OB' : '')).join('。') + '。' + h.puttD.map((d, i) => (i ? '次が' : 'パットは最初が') + (d ? d + 'メートルで' : '') + (h.puttLog[i] || '忘れた')).join('、') + '。';

  return ['2026-08-30', '2026-09-13', '2026-09-27', '2026-10-11', '2026-10-25', '2026-11-08', '2026-11-22', '2026-12-06'].map((date, k) => {
    const c = BUILTIN_COURSES[k % 2];
    const holes = c.par.map((par, i) => { const yd = c.tees[0].yd[i]; return play(par, yd, i % 3 === 0 ? yd - 12 + Math.floor(rnd() * 20) : null, k * .012); });
    // 入力を飛ばしたところ（1ラウンドに2つくらい）
    const h1 = holes[(k * 5 + 3) % 18], h2 = holes[(k * 7 + 9) % 18];
    if (h1.putts > 1) h1.puttLog[0] = null; if (h2.putts > 1) h2.puttD[1] = null;
    if (k === 7) for (const i of [4, 12]) { const h = holes[i]; h.shots.forEach(s => { s.by = 'voice'; }); h.talk = say(h); h.talkDone = true; }
    const t = new Date(date + 'T08:00:00').getTime();
    return { id: 'sample-' + (k + 1), v: 1, date, course: c.name, courseId: c.id, tee: c.tees[0].name, hand: '左', startedAt: t, endedAt: t + 18e6, updatedAt: t + 18e6, sample: true, holes };
  });
}
if (typeof module !== 'undefined') module.exports = makeSampleRounds;

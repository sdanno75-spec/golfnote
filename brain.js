/* ============================================================
   The 19th の「頭脳」
   ラウンドのデータを受け取り、分析結果を返すだけのファイルです。
   画面にも保存データにもさわりません。
   受け渡しの形は「データの形.md」にあります。
   中身を変えたら、必ず下の VERSION の数字を上げてください。
   ============================================================ */
var GolfBrain = (function () {
  'use strict';
  var VERSION = '1.5.1';

  /* ---------- 判定の基準値（ここだけ直せば、考え方を調整できます） ---------- */
  var K = {
    // 打数がこれより少ない項目には「まだ参考程度」と付ける
    fewShots: 10,
    // ラウンド数がこれより少ないとき、全体に「まだ参考程度」と付ける
    fewRounds: 3,
    // これより少ない打数の項目は、課題として取り上げない
    ignoreShots: 3,
    // 短いアプローチの距離の区切り（ヤード）と、グリーンに乗せたい割合（仮の目標）
    bands: [
      { from: 1, to: 30, goal: 0.80 },
      { from: 31, to: 50, goal: 0.65 },
      { from: 51, to: 70, goal: 0.55 },
      { from: 71, to: 100, goal: 0.45 }
    ],
    // ミス1回で失うと考える打数（目安）
    loss: { 'ダフリ': 0.7, 'トップ': 0.6, 'テンプラ': 0.5, 'シャンク': 1.0, 'スライス': 0.4, 'フック': 0.4, '押し出し': 0.35, '引っかけ': 0.35, 'その他ミス': 0.4,
      // ここからはアプローチ（残り80y以下）のミス
      'チャックリ': 0.8, 'だるま落とし': 0.7, 'ショート': 0.4, 'オーバー': 0.5, '出なかった': 1.0 },
    // 「良かった点」にバンカーを出すのに必要な、1打で出る割合と、入った回数
    sandGood: 0.8, sandMin: 5,
    // OB・池1回で、ミスの分に足して失うと考える打数
    lossOB: 1.2,
    // アライメントのズレ1回で失うと考える打数
    lossAlign: 0.3,
    // ミスはだれにでも出るので、1打あたりこの分は差し引く
    allow: 0.12,
    // 「ほかのクラブのほうが良い」と言うのに必要な、グリーンに乗る割合・グッドの割合の差
    better: 0.15,
    // ほかのクラブをすすめるのに必要な打数
    betterShots: 4,
    // 番手選び：残り距離がキャリーよりこの分（ヤード）以上長いと「番手が小さめ」と数える
    clubShort: 5,
    // 得意・苦手なクラブ：この打数に足りないクラブは出さない
    clubMin: 5,
    // 得意・苦手なクラブ：自分の平均のグッド率から、この分以上離れたら出す
    clubGap: 0.05,
    // 得意・苦手なクラブ：打数が少ないと率が極端になるので、この打数分だけ自分の平均を混ぜて比べる
    clubMix: 5,
    // 得意・苦手なクラブを、それぞれ何本まで出すか
    clubTop: 3,
    // 練習の優先順位に出す数
    top: 3
  };

  /* ---------- ミスごとの「次に試すこと」 ---------- */
  var TRY = {
    'ダフリ': '打つ前に、芝の同じ所を2回こする素振りをしてから打つ',
    'トップ': '振り幅を小さめにして、最後まで前傾を保つ',
    'テンプラ': 'ティーの高さを少し低くして打つ',
    'シャンク': 'ボールから指2本分だけ離れて構える',
    'スライス': '曲がる幅を先に見込み、反対側の端を狙う',
    'フック': '曲がる幅を先に見込み、反対側の端を狙う',
    '押し出し': '8割の力で、フィニッシュを3秒止める',
    '引っかけ': '8割の力で、フィニッシュを3秒止める',
    'チャックリ': '手首を使わず、胸の回転だけで振る。打ち終わりに胸を目標へ向ける',
    'だるま落とし': 'ラフで球が浮いていたら、クラブを短く持って横から払う',
    'ショート': 'カップではなく、カップの2m先に止めるつもりで打つ',
    'オーバー': '先に落とし所を決め、振り幅を1つ小さくする',
    '出なかった': 'ボールの5cm手前の砂にヘッドを入れ、止めずに最後まで振り抜く',
    'その他ミス': '1つ大きいクラブを、8割の力で打つ'
  };

  /* ---------- パットのミスごとの「次に試すこと」 ---------- */
  var TRYP = {
    '読み間違い': 'カップの反対側からも見て、曲がる向きを決めてから構える',
    '読みが甘い': '思った曲がり幅より多めに見て、カップの高い側を狙う',
    '距離感ミス': 'カップを見ながら素振りを3回して、その振り幅のまま打つ',
    'インパクトミス': '振り幅を小さめにして、打ち終わるまで頭を動かさない',
    'アライメントミス': 'ボールの先30cmに目印を決め、先にパターの面を合わせてから足を決める'
  };
  // 最後の1打より前のパットで、振り返りを入れたもの。k はミスの種類（左右はまとめる）、good は狙いどおり
  function puttList(holes) {
    var a = [];
    holes.forEach(function (x) {
      var l = x.h.puttLog; if (!l || !l.length || !(x.h.putts > 1)) return;
      for (var i = 0; i < x.h.putts - 1; i++) if (typeof l[i] === 'string' && l[i]) a.push({ k: l[i].split(' ')[0], raw: l[i], i: i, good: l[i] === 'グッド', three: x.h.putts >= 3 });
    });
    return a;
  }

  /* ---------- ここから下は計算 ---------- */
  function list(rounds) { // すべての打を、周りの情報つきで1列に並べる
    var a = [];
    rounds.forEach(function (r) {
      (r.holes || []).forEach(function (h, hi) {
        var S = h.shots || [];
        S.forEach(function (s, si) {
          var last = si === S.length - 1 && h.putts != null && !s.ob;
          a.push({ s: s, h: h, on: last, bad: !!s.ob || (!!s.res && s.res !== 'グッド'), known: !!s.res || !!s.ob, prev: si ? S[si - 1] : null, ev: { r: r.id, h: hi, s: si } });
        });
      });
    });
    return a;
  }
  function evs(a) { return a.slice(-12).reverse().map(function (x) { return x.ev; }); }
  function pct(a, b) { return b ? Math.round(a / b * 100) + '%' : '−'; }
  function topKey(a, f) {
    var m = {}, best = null;
    a.forEach(function (x) { var k = f(x); if (k) { m[k] = (m[k] || 0) + 1; if (!best || m[k] > m[best]) best = k; } });
    return best ? { k: best, n: m[best] } : null;
  }
  function group(a, f) { var m = {}; a.forEach(function (x) { var k = f(x); if (k) (m[k] = m[k] || []).push(x); }); return m; }
  function pens(h) { return Math.max(0, (h.shots || []).filter(function (s) { return s.ob; }).length + (h.adj || 0)); }
  function isShort(x) { return x.s.d != null && x.s.d <= 100 && x.s.lie !== 'ティー' && x.s.lie !== '特設ティー'; }

  function isSand(x) { return x.s.lie === 'バンカー' && (x.s.d == null || x.s.d <= 80); }
  function sandVisits(all) { // バンカーに入った回ごとに、出るまでの打をまとめる
    var l = [];
    all.forEach(function (x) {
      if (x.s.lie !== 'バンカー') return;
      var p = x.prev, same = p && p.lie === 'バンカー' && (p.res === '出なかった' || (!p.ob && p.d != null && x.s.d != null && Math.abs(p.d - x.s.d) <= 10));
      if (same && l.length) l[l.length - 1].push(x); else l.push([x]);
    });
    return l.filter(function (v) { return v[0].h.putts != null; });
  }

  function themes(all, holes, nR) { // 課題の候補を集め、失った打数の目安を付ける
    var out = [];
    K.bands.forEach(function (b) {
      var a = all.filter(function (x) { return isShort(x) && !isSand(x) && x.s.d >= b.from && x.s.d <= b.to && x.h.putts != null; });
      if (a.length < K.ignoreShots) return;
      var on = a.filter(function (x) { return x.on; }), off = a.filter(function (x) { return !x.on; });
      var name = b.from === 1 ? b.to + 'y以内のアプローチ' : b.from + '〜' + b.to + 'yのアプローチ';
      var miss = topKey(off, function (x) { return x.s.res !== 'グッド' ? x.s.res : null; });
      var byClub = group(a, function (x) { return x.s.club; }), tip = null, worst = topKey(off, function (x) { return x.s.club; });
      if (worst) {
        var rate = function (c) { return byClub[c].filter(function (x) { return x.on; }).length / byClub[c].length; };
        Object.keys(byClub).filter(function (c) { return c !== worst.k && byClub[c].length >= K.betterShots && rate(c) - rate(worst.k) >= K.better; })
          .sort(function (p, q) { return rate(q) - rate(p); }).slice(0, 1).forEach(function (c) { tip = name.replace('のアプローチ', '') + 'は、' + worst.k + 'をやめて' + c + 'で打つ'; });
      }
      out.push({ type: 'short', title: name, goal: 'グリーンに乗せる', loss: a.length * b.goal - on.length, n: a.length, rate: on.length / a.length, over: on.length / a.length - b.goal,
        sub: a.length + '打のうち、乗ったのは' + on.length + '打',
        text: off.length ? '乗らなかった' + off.length + '打のうち、' + (miss ? miss.k + 'が' + miss.n + '打' : 'ミスの種類は未入力') + (worst ? '。いちばん多いクラブは' + worst.k + '（' + worst.n + '打）' : '') + '。' : 'すべて乗っています。',
        ev: evs(off), tip: tip || (miss ? TRY[miss.k] : 'ピンではなく、グリーンの中央を狙う') });
    });
    var full = all.filter(function (x) { return x.s.club && x.known && !isShort(x) && !isSand(x); }), byC = group(full, function (x) { return x.s.club; });
    Object.keys(byC).forEach(function (c) {
      var a = byC[c], bad = a.filter(function (x) { return x.bad; }), ob = a.filter(function (x) { return x.s.ob; });
      if (a.length < K.ignoreShots) return;
      var miss = topKey(bad, function (x) { return x.s.res !== 'グッド' ? x.s.res : null; });
      var loss = bad.reduce(function (t, x) { return t + (K.loss[x.s.res] || 0) + (x.s.ob ? K.lossOB : 0); }, 0) - a.length * K.allow;
      var rate = 1 - bad.length / a.length, lie = topKey(bad, function (x) { return x.s.lie; }), tip = null;
      if (a[0].s.lie !== 'ティー' || c !== '1W') Object.keys(byC).forEach(function (o) {
        if (tip || o === c || o === '1W' || byC[o].length < K.betterShots) return;
        var r2 = 1 - byC[o].filter(function (x) { return x.bad; }).length / byC[o].length;
        var near = Math.abs(avgD(byC[o]) - avgD(a)) <= 25;
        if (near && r2 - rate >= K.better) tip = c + 'の代わりに' + o + 'を使ってみる';
      });
      out.push({ type: 'club', title: c + (miss ? 'の' + miss.k : ob.length ? 'のOB・池' : ''), goal: 'を減らす', loss: loss, n: a.length, rate: rate, club: c,
        sub: a.length + '打のうち、ミスは' + bad.length + '打' + (ob.length ? '（OB・池' + ob.length + '回）' : ''),
        text: (miss ? miss.k + 'が' + miss.n + '打' : 'ミスの種類は未入力') + (lie ? '。いちばん多いライは' + lie.k + '（' + lie.n + '打）' : '') + '。',
        ev: evs(bad), ob: ob.length, tip: tip || (miss ? TRY[miss.k] : '1つ短いクラブで、広い側を狙う') });
    });
    ['左', '右'].forEach(function (v) {
      var a = all.filter(function (x) { return x.s.al === v; }); if (a.length < K.ignoreShots) return;
      var c = topKey(a, function (x) { return x.s.club; });
      out.push({ type: 'align', title: 'アライメント（' + v + 'を向くくせ）', goal: 'を直す', loss: a.length * K.lossAlign, n: a.length, rate: 0,
        sub: a.length + '回', text: (c ? 'いちばん多いクラブは' + c.k + '（' + c.n + '回）。' : ''), ev: evs(a), tip: 'ボールの1m先に目印を決め、先にクラブの面を合わせてから足を決める' });
    });
    var sv = sandVisits(all), one = sv.filter(function (v) { return v.length === 1 && v[0].s.res !== '出なかった'; }), tot = sv.reduce(function (t, v) { return t + v.length; }, 0);
    if (sv.length >= K.ignoreShots) out.push({ type: 'sand', title: 'バンカー脱出', goal: 'を1打で決める', loss: tot - sv.length, n: sv.length, rate: one.length / sv.length,
      sub: sv.length + '回入って、1打で出たのは' + one.length + '回', text: '出るまでに、平均' + (tot / sv.length).toFixed(1) + '打かかっています。', ev: evs(sv.filter(function (v) { return v.length > 1; }).map(function (v) { return v[0]; })), tip: 'バンカーでは、' + TRY['出なかった'] });
    var p = holes.filter(function (x) { return x.h.putts != null; }), three = p.filter(function (x) { return x.h.putts >= 3; });
    var pl = puttList(three).filter(function (x) { return !x.good; }), pk = topKey(pl, function (x) { return x.k; });
    var fd = three.map(function (x) { return x.h.puttD && x.h.puttD[0]; }).filter(function (d) { return typeof d === 'number' && d > 0; });
    var far = fd.length ? '3パットしたホールの1回目は、平均' + (fd.reduce(function (t, d) { return t + d; }, 0) / fd.length).toFixed(1) + 'mから。' : '';
    if (three.length) out.push({ type: 'putt', title: '3パット', goal: 'を減らす', loss: three.reduce(function (t, x) { return t + x.h.putts - 2; }, 0), n: p.length, rate: 0,
      sub: nR + 'ラウンドで' + three.length + '回', text: far + (pk ? '3パットしたホールで、いちばん多いミスは' + pk.k + '（' + pl.length + '回のうち' + pk.n + '回）。' : far ? '' : '最初のパットの距離が未入力なので、距離が原因かどうかは分かりません。'), ev: three.slice(-12).reverse().map(function (x) { return { r: x.r, h: x.hi, s: null }; }), tip: pk && TRYP[pk.k] || '最初のパットは入れにいかず、カップの周り1mに止める' });
    return out;
  }
  // 番手選び：設定のキャリーと残り距離を比べる（グリーンを狙える距離の打だけ）
  function clubChoice(all, clubs) {
    var c = clubs || {}, reach = Object.keys(c).filter(function (k) { return k !== '1W' && c[k] > 0; }).map(function (k) { return c[k]; });
    var max = reach.length ? Math.max.apply(null, reach) : 0;
    var a = all.filter(function (x) { return x.s.d > 80 && x.s.d <= max && x.s.res === 'グッド' && !x.s.ob && c[x.s.club] > 0 && x.h.putts != null; });
    var small = a.filter(function (x) { return x.s.d - c[x.s.club] >= K.clubShort; }), fit = a.filter(function (x) { return x.s.d - c[x.s.club] < K.clubShort; });
    var on = function (l) { return l.filter(function (x) { return x.on; }).length; };
    return { small: small, fit: fit, onS: on(small), onF: on(fit) };
  }
  // 得意・苦手なクラブ：グッドショットの割合を、自分の全クラブの平均と比べる（OB・池はミスに数える）
  function clubRank(all) {
    var a = all.filter(function (x) { return x.known && x.s.club && !isSand(x); }), hit = a.filter(function (x) { return !x.bad; }).length, avg = a.length ? hit / a.length : 0, g = group(a, function (x) { return x.s.club; });
    var l = Object.keys(g).filter(function (c) { return g[c].length >= K.clubMin; }).map(function (c) {
      var ok = g[c].filter(function (x) { return !x.bad; }), ng = g[c].filter(function (x) { return x.bad; });
      var m = topKey(ng, function (x) { return x.s.res && x.s.res !== 'グッド' ? x.s.res : 'OB・池'; });
      return { club: c, n: g[c].length, hit: ok.length, miss: m ? m.k : '', missN: m ? m.n : 0, few: g[c].length < K.fewShots, gap: (ok.length + avg * K.clubMix) / (g[c].length + K.clubMix) - avg, ok: ok, ng: ng };
    });
    var out = function (x, e) { return { club: x.club, n: x.n, hit: x.hit, miss: x.miss, missN: x.missN, few: x.few, ev: evs(e) }; };
    return { n: a.length, hit: hit,
      good: l.filter(function (x) { return x.gap >= K.clubGap; }).sort(function (p, q) { return q.gap - p.gap; }).slice(0, K.clubTop).map(function (x) { return out(x, x.ok); }),
      bad: l.filter(function (x) { return x.gap <= -K.clubGap; }).sort(function (p, q) { return p.gap - q.gap; }).slice(0, K.clubTop).map(function (x) { return out(x, x.ng); }) };
  }
  function avgD(a) { var v = a.filter(function (x) { return x.s.d != null && x.s.lie !== 'ティー'; }); return v.length ? v.reduce(function (t, x) { return t + x.s.d; }, 0) / v.length : 999; }

  function goodPoint(th, all) { // 良かった点は、目標をいちばん上回ったもの
    var c = [];
    th.forEach(function (t) {
      if (t.type === 'short' && t.over > 0) c.push({ v: t.over * 2, title: t.title + 'が、よく乗っている', sub: t.sub, n: t.n });
      if (t.type === 'sand' && t.rate >= K.sandGood && t.n >= K.sandMin) c.push({ v: t.rate - 0.6, title: 'バンカーから、よく出ている', sub: t.sub, n: t.n });
      if (t.type === 'club' && t.rate >= 0.6 && !t.ob) c.push({ v: t.rate - 0.5 + Math.min(t.n, 20) / 100, title: t.club + 'が安定している', sub: t.n + '打のうち、グッドショットは' + Math.round(t.rate * t.n) + '打', n: t.n, club: t.club });
    });
    c.sort(function (a, b) { return b.v - a.v; });
    if (!c.length) return null;
    var g = c[0];
    return { title: g.title, sub: g.sub, text: '', few: g.n < K.fewShots, ev: g.club ? evs(all.filter(function (x) { return x.s.club === g.club && x.s.res === 'グッド' && !isShort(x); })) : [] };
  }

  function details(all, holes, cc) {
    var H = holes.filter(function (x) { return x.h.putts != null && x.h.shots && x.h.shots.length; });
    var toGreen = function (h) { return h.shots.length + pens(h); };
    // ミス：グッド以外、またはOB・池。グリーンに乗った最後の打のミスは数えない
    var missed = function (h) { return h.shots.some(function (s, i) { return s.ob || (i < h.shots.length - 1 && s.res && s.res !== 'グッド'); }); };
    var clean = H.filter(function (x) { return !missed(x.h); }), dirty = H.filter(function (x) { return missed(x.h); });
    var par = clean.filter(function (x) { return toGreen(x.h) <= x.h.par - 2; }), bog = dirty.filter(function (x) { return toGreen(x.h) <= x.h.par - 1; });
    var aft = all.filter(function (x) { return x.known && x.prev && (x.prev.ob || (x.prev.res && x.prev.res !== 'グッド')); }), aftG = all.filter(function (x) { return x.known && x.prev && !x.prev.ob && x.prev.res === 'グッド'; });
    var bad = function (a) { return a.filter(function (x) { return x.bad; }).length; };
    var lies = group(all.filter(function (x) { return x.known; }), function (x) { return x.s.lie; });
    var pen = H.reduce(function (t, x) { return t + pens(x.h); }, 0), tp = H.reduce(function (t, x) { return t + Math.max(0, x.h.putts - 2); }, 0);
    var over = H.reduce(function (t, x) { return t + toGreen(x.h) + x.h.putts - x.h.par; }, 0);
    var choice = cc.small.length + cc.fit.length ? [{ title: '番手選び（グッドショットだけ）', rows: [['キャリーが足りる番手で、乗った', cc.onF + '/' + cc.fit.length + '（' + pct(cc.onF, cc.fit.length) + '）'], ['キャリーが足りない番手で、乗った', cc.onS + '/' + cc.small.length + '（' + pct(cc.onS, cc.small.length) + '）']] }] : [];
    var pa = puttList(H), pg = group(pa, function (x) { return x.good ? 'グッドパット' : x.raw; }), row = function (k) { return [k, pg[k].length + '/' + pa.length + '（' + pct(pg[k].length, pa.length) + '）']; };
    var putt = pa.length ? [{ title: 'パットの振り返り（最後の1打より前）', rows: Object.keys(pg).sort(function (a, b) { return pg[b].length - pg[a].length; }).map(row) }] : [];
    return choice.concat(putt, [
      { title: 'パーオン狙いと、ミス後のボギーオン', rows: [['ミスなしのホールでパーオン', par.length + '/' + clean.length + '（' + pct(par.length, clean.length) + '）'], ['ミスしたホールでボギーオン', bog.length + '/' + dirty.length + '（' + pct(bog.length, dirty.length) + '）']] },
      { title: 'ミスのすぐ後の打', rows: [['ミスの後に、またミス', bad(aft) + '/' + aft.length + '（' + pct(bad(aft), aft.length) + '）'], ['グッドの後にミス', bad(aftG) + '/' + aftG.length + '（' + pct(bad(aftG), aftG.length) + '）']] },
      { title: 'スコアを落とした原因', rows: [['パーより多く打った数', String(over)], ['うち ペナルティ', String(pen)], ['うち 3パット以上', String(tp)], ['うち ショットなど残り', String(over - pen - tp)]] },
      { title: 'ライごとのミスの割合', rows: Object.keys(lies).map(function (k) { return [k, bad(lies[k]) + '/' + lies[k].length + '（' + pct(bad(lies[k]), lies[k].length) + '）']; }) }
    ]);
  }

  function analyze(input) {
    var rounds = (input && input.rounds) || [], all = list(rounds), holes = [];
    rounds.forEach(function (r) { (r.holes || []).forEach(function (h, hi) { holes.push({ h: h, r: r.id, hi: hi }); }); });
    var few = rounds.length < K.fewRounds, th = themes(all, holes, rounds.length), cc = clubChoice(all, input && input.clubs);
    var rs = cc.small.length ? cc.onS / cc.small.length : 0, rf = cc.fit.length ? cc.onF / cc.fit.length : 0;
    if (cc.small.length >= K.betterShots && cc.fit.length >= K.betterShots && rf - rs >= K.better) th.push({ type: 'choice', title: '番手が小さめになるくせ', goal: 'を直す', loss: cc.small.length * (rf - rs), n: cc.small.length, rate: rs,
      sub: 'キャリーが足りない番手で' + cc.small.length + '打。乗ったのは' + cc.onS + '打', text: '足りる番手では' + cc.fit.length + '打のうち' + cc.onF + '打が乗っています。', ev: evs(cc.small.filter(function (x) { return !x.on; })), tip: 'グリーンを狙うときは、キャリーで届く番手を持つ' });
    var bad = th.filter(function (t) { return t.loss > 0; }).sort(function (a, b) { return b.loss - a.loss; }).slice(0, K.top);
    var out = function (t) { return { title: t.title, sub: t.sub, text: t.text, few: t.type !== 'putt' ? t.n < K.fewShots : few, ev: t.ev }; };
    var one = bad[0], issue = null, tryIt = null;
    if (one) {
      issue = out(one); issue.title = one.title + (one.type === 'short' ? 'で、' + one.goal : one.type === 'club' && !/の/.test(one.title) ? 'のミスを減らす' : one.goal);
      tryIt = { title: one.tip, sub: '', text: '', few: issue.few, ev: [] };
    }
    return { few: few, issue: issue, good: goodPoint(th, all), 'try': tryIt, practice: bad.map(out), clubs: clubRank(all), details: details(all, holes, cc) };
  }

  return { VERSION: VERSION, FORMAT: 1, analyze: analyze };
})();

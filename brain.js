/* ============================================================
   The 19th の「頭脳」
   ラウンドのデータを受け取り、分析結果を返すだけのファイルです。
   画面にも保存データにもさわりません。
   受け渡しの形は「データの形.md」にあります。
   中身を変えたら、必ず下の VERSION の数字を上げてください。
   ============================================================ */
var GolfBrain = (function () {
  'use strict';
  var VERSION = '1.6.0';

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
      out.push({ type: 'short', miss: miss && miss.k, title: name, goal: 'グリーンに乗せる', loss: a.length * b.goal - on.length, n: a.length, rate: on.length / a.length, over: on.length / a.length - b.goal,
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
      out.push({ type: 'club', miss: miss && miss.k, title: c + (miss ? 'の' + miss.k : ob.length ? 'のOB・池' : ''), goal: 'を減らす', loss: loss, n: a.length, rate: rate, club: c,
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
    if (three.length) out.push({ type: 'putt', miss: pk && pk.k, title: '3パット', goal: 'を減らす', loss: three.reduce(function (t, x) { return t + x.h.putts - 2; }, 0), n: p.length, rate: 0,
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

  /* ---------- 内蔵AI：相談への答え（端末の中だけで、記録から文を組み立てる） ---------- */
  // ミスごとの、c＝考えられる原因と確かめ方、d＝練習、g＝できたと言える目安。原因は一般的なもので、記録だけでは決められない
  var WHY = {
    'ダフリ': { c: [['体重が後ろの足に残っている', '振り終わりに、目標側の足だけで3秒立てるか'], ['手だけで打ちにいっている', '腰から腰までの小さい振りにすると減るか']], d: 'マットに線を引き、線より目標側にヘッドを落とす素振りを10回。同じつもりで10球', g: '10球のうち7球、手前をこすらずに当たる' },
    'トップ': { c: [['打つときに体が起き上がる', '横から動画を撮り、頭の高さが変わっていないか'], ['力んで腕がちぢむ', '7割の力にすると減るか']], d: '腰から腰までの振りで20球。打ったあとも、ボールのあった所を1秒見続ける', g: '20球のうち15球、ふつうの高さで飛ぶ' },
    'テンプラ': { c: [['ティーが高すぎる', '構えたとき、ボールが半分より多くヘッドの上に出ていないか'], ['上から打ちこんでいる', 'ティーの手前の芝やマットをこすっていないか']], d: 'ティーをいつもより少し低くして、ティーだけを払うつもりで10球', g: '10球のうち8球、ヘッドの上に傷や跡がつかない' },
    'シャンク': { c: [['ボールに近づきながら振っている', '振り終わりに、つま先へ体重が移っていないか'], ['構えが近すぎる', 'グリップと体の間に、こぶし1つ半が入るか']], d: 'ボールの外側（体から遠い側）に、こぶし1つ分あけて箱などのやわらかい目印を置き、当てずに10球', g: '10球続けて、目印に当たらない' },
    'スライス': { c: [['面が開いたまま当たっている', '腰の高さで止めたとき、面が空を向いていないか'], ['外から内へ振っている', '打ったあとの芝の跡が、曲がる側と反対を向いていないか']], d: '両足をそろえて、7割の力で10球。そのあと、ふつうの足幅で10球', g: '20球のうち14球、曲がりがグリーンの幅に収まる' },
    'フック': { c: [['手首を返しすぎている', '振り終わりで、面が地面を向いていないか'], ['握りが強い、または深い', '親指と人差し指の間の線が、肩より外を指していないか']], d: '胸の高さで振り終える小さめの振りで20球。面を返す意識を持たない', g: '20球のうち14球、曲がりがグリーンの幅に収まる' },
    '押し出し': { c: [['体が目標側へ流れている', '振り終わりに、3秒止まっていられるか'], ['構えの向きがずれている', '足元にクラブを置き、向きを見る']], d: '足元にクラブを1本置いて向きを決め、振り終わりで3秒止めて15球', g: '15球のうち10球、ねらった幅に出る' },
    '引っかけ': { c: [['上半身から先に打ちにいっている', '7割の力にすると減るか'], ['構えの向きがずれている', '足元にクラブを置き、向きを見る']], d: '足元にクラブを1本置いて向きを決め、7割の力で15球', g: '15球のうち10球、ねらった幅に出る' },
    'チャックリ': { c: [['打つ直前に手首をゆるめている', '打ち終わりに、手首の形が構えたときと同じか'], ['ボールが目標側に寄りすぎ', 'ボールを足の真ん中に置くと減るか'], ['体が止まっている', '打ち終わりに、胸が目標を向いているか']], d: '20y・30y・40yを、手首を使わず胸の回転だけで10球ずつ', g: '30球のうち24球、手前をこすらない' },
    'だるま落とし': { c: [['浮いた球の下をくぐっている', '打つ前に、球と地面のすき間を見たか'], ['上から打ちこんでいる', 'クラブを短く持って払うと減るか']], d: '低いティーに球をのせ、ティーを打たずに球だけを払って15球', g: '15球のうち12球、ティーが動かない' },
    'ショート': { c: [['乗せる場所ではなく、カップだけを見ている', '打つ前に、落とす場所を決めたか'], ['当たる前に振りがゆるむ', '振り終わりが、振り上げより小さくなっていないか']], d: '10y・20y・30yの目印を、少し越えた所に止める練習を10球ずつ', g: '30球のうち20球、目印を越える' },
    'オーバー': { c: [['転がる分を見ていない', '落ちた所から、何歩転がったか数える'], ['振り幅が決まっていない', '同じ距離を3球続けて、間かくがそろうか']], d: '落とす場所にタオルを置き、振り幅を変えずに10球。落ちた所から転がった歩数を覚える', g: '10球のうち6球、タオルの前後1歩に落ちる' },
    '出なかった': { c: [['砂に当たったところで止めている', '最後まで振り切っているか'], ['砂に入る所が手前すぎる', '砂に線を引き、線からどこに入ったかを見る']], d: '砂に線を引き、球を置かずに線の上へ20回。そのあと、線の先に球を置いて10球', g: '10球のうち8球、1回で出る' },
    'その他ミス': { c: [['力みや、番手の迷い', '7割の力と、1つ大きい番手で減るか']], d: '1つ大きい番手を、7割の力で20球', g: '20球のうち14球、グッドショットと思える' }
  };
  var WHYP = {
    '読み間違い': { c: [['ボールの後ろからしか見ていない', 'カップの反対側から見ると、傾きが逆に見えないか']], d: '練習グリーンで曲がる場所を選び、曲がる向きを声に出してから、2mを10球', g: '10球のうち9球、向きが当たる' },
    '読みが甘い': { c: [['曲がり幅を小さく見積もっている', '外れた球が、いつもカップの低い側を通っていないか']], d: '曲がる2mに目印を置き、カップの高い側だけを通すつもりで10球', g: '外れた球の半分以上が、高い側を通る' },
    '距離感ミス': { c: [['振り幅が毎回ちがう', '同じ振り幅で3球打ち、止まる所がそろうか'], ['長い距離の練習が足りない', '5m・10mを打つ時間があるか']], d: '5m・10m・15mを3球ずつ、順番を変えて3周。カップではなく、周り1mの輪をねらう', g: '27球のうち20球、1mの輪に止まる' },
    'インパクトミス': { c: [['打つときに頭が動く', '打ったあと、カップを見るのを1秒がまんできるか'], ['振り幅が大きすぎる', '振り幅を小さくすると芯に当たるか']], d: '1mを、打ったあと頭を残したまま20球', g: '20球のうち17球入る' },
    'アライメントミス': { c: [['体を先に決めて、面をあとで合わせている', '構えたまま、面の向きをだれかに見てもらう']], d: 'ボールの線をねらいに合わせ、面、足の順に構えて1.5mを15球', g: '15球のうち10球入る' }
  };
  function advise(c) {
    var P = function (a, b) { return a + '/' + b + '（' + pct(a, b) + '）'; }, Q = function (a, b) { return a + '打（' + pct(a, b) + '）'; }, key = function (s) { return String(s || '').split(' ')[0]; };
    var why = function (t) { return t.type === 'putt' ? WHYP[key(t.miss)] : t.type === 'sand' ? WHY['出なかった'] : WHY[t.miss]; };
    var drill = function (t) {
      var w = why(t);
      if (t.type === 'align') return { d: '足元にクラブを1本、ねらいと平行に置いて20球。5球ごとに外して、同じ向きに立てるか確かめる', g: '外したあとも、4回のうち3回は同じ向きに立てる' };
      if (t.type === 'choice') return { d: '練習場で、番手ごとに「落ちた所」の距離を5球ずつ確かめ、設定のキャリーを直す', g: '100y以上の番手すべてで、キャリーを言える' };
      if (t.type === 'putt' && !w) return WHYP['距離感ミス'];
      return w || { d: t.type === 'short' ? 'その距離だけを20球。5球ごとに、乗ったと思える数を数える' : 'その番手だけを、7割の力で20球', g: '20球のうち14球、グッドショットと思える' };
    };
    var share = [['50%', '半分'], ['30%', '3割'], ['20%', '2割']], few = c.few ? '- 記録が' + c.nR + 'ラウンドなので、まだ参考程度です。' : '';
    var join = function (a) { return a.filter(function (x) { return x !== '' && x != null && x !== false; }).join('\n'); };
    var miss = function (l) { return topKey(l.filter(function (x) { return x.bad; }), function (x) { return x.s.res && x.s.res !== 'グッド' ? x.s.res : x.s.ob ? 'OB・池' : null; }); };

    // 練習メニュー：失った打数の多い順に、時間を多く配る
    var menu = c.bad.length ? join([few].concat(c.bad.map(function (t, i) { var d = drill(t); return join(['## ' + (i + 1) + '. ' + t.title, '- **なぜ先に**：' + t.sub + '。' + t.text, '- **やり方**：' + d.d, '- **できた目安**：' + d.g, '- **時間**：練習の' + share[i][1], t.n < K.fewShots ? '- 数が少ないので、たまたまの可能性があります。' : '']); }), ['## コースで試すこと', '- ' + c.bad[0].tip]))
      : join([few, '## 大きな課題は見つかっていません', '- 今の記録では、目立って打数を失っている所がありません。', '- 迷ったら、80y以内に半分、パットに3割、フルショットに2割を配ってください。']);

    // 苦手の原因：記録から言えることと、一般に考えられる原因を分けて書く
    var cs = c.bad.filter(function (t) { return why(t); });
    var cause = join([few].concat(cs.length ? cs.map(function (t) {
      var same = t.club ? c.all.filter(function (x) { return x.bad && x.s.club === t.club && !isShort(x); }) : [], al = same.filter(function (x) { return x.s.al; }).length, aft = same.filter(function (x) { return x.prev && (x.prev.ob || (x.prev.res && x.prev.res !== 'グッド')); }).length;
      return join(['## ' + t.title, '- **記録から言えること**：' + t.sub + '。' + t.text, same.length >= 4 && al / same.length >= .3 ? '- ミスした' + same.length + '打のうち' + al + '打で、構えの向きもずれています。先に向きを直すと減るかもしれません。' : '', same.length >= 4 && aft / same.length >= .5 ? '- ミスした' + same.length + '打のうち' + aft + '打は、前の打もミスでした。難しい場所や、あせりの影響かもしれません。' : ''].concat(why(t).c.map(function (x, i) { return (i + 1) + '. **考えられる原因**：' + x[0] + '。**確かめ方**：' + x[1]; })));
    }).concat(['## 読み方', '- 原因は、そのミスで一般によくあるものです。あなたの振りを見て決めたものではありません。上から順に確かめてください。']) : ['## 原因を言えるほどのミスは、まだ集まっていません', '- 当たりの種類を入れた打が増えると、答えられるようになります。']));

    // 攻め方
    var tee = c.all.filter(function (x) { return x.s.lie === 'ティー' && x.h.par > 3 && x.known && x.s.club; }), tg = group(tee, function (x) { return x.s.club; }), tk = Object.keys(tg).sort(function (a, b) { return tg[b].length - tg[a].length; }), m = tk[0], good = function (l) { return l.filter(function (x) { return !x.bad; }).length; }, ob = function (l) { return l.filter(function (x) { return x.s.ob; }).length; };
    var alt = tk.filter(function (k) { return k !== m && tg[k].length >= K.betterShots && good(tg[k]) / tg[k].length - good(tg[m]) / tg[m].length >= K.better; })[0];
    if (!alt && m) alt = c.clubs.good.map(function (x) { return x.club; }).filter(function (k) { return /^[3-7][WU]$/.test(k) && k !== m; })[0];
    var tl = m ? ['- ' + m + 'は' + tg[m].length + '打のうち、グッドは' + Q(good(tg[m]), tg[m].length) + (ob(tg[m]) ? '、OB・池が' + ob(tg[m]) + '回' : '') + '。', good(tg[m]) / tg[m].length < .5 || ob(tg[m]) / tg[m].length >= .08 ? (alt ? '- せまいホールは、' + alt + 'で打つ。' : '- せまいホールは、OBのない側の端をねらう。飛ばすより、次が打てる所を選ぶ。') : '- ふだんどおり' + m + 'で、広い側をねらう。'] : ['- ティーショットの記録が、まだありません。広い側をねらってください。'];
    var bands = K.bands.map(function (b) { var l = c.all.filter(function (x) { return isShort(x) && !isSand(x) && x.s.d >= b.from && x.s.d <= b.to && x.h.putts != null; }), on = l.filter(function (x) { return x.on; }).length; return { b: b, n: l.length, on: on, r: l.length ? on / l.length : 0 }; }).filter(function (x) { return x.n >= K.ignoreShots; });
    var lay = bands.filter(function (x) { return x.b.from > 30 && x.n >= K.fewShots; }).sort(function (a, b) { return b.r - a.r; })[0], sg = group(c.all.filter(function (x) { return isShort(x) && !isSand(x) && x.s.d <= 80 && x.s.club && x.h.putts != null; }), function (x) { return x.s.club; });
    var sr = function (k) { return sg[k].filter(function (x) { return x.on; }).length / sg[k].length; }, sc = Object.keys(sg).filter(function (k) { return sg[k].length >= K.betterShots; }).sort(function (a, b) { return sr(b) - sr(a); });
    var cc = c.cc, three = c.holes.filter(function (x) { return x.h.putts >= 3; }), fd = three.map(function (x) { return x.h.puttD && x.h.puttD[0]; }).filter(function (d) { return typeof d === 'number' && d > 0; }), fa = fd.length ? Math.round(fd.reduce(function (t, d) { return t + d; }, 0) / fd.length) : 0, done = c.holes.filter(function (x) { return x.h.putts != null; }).length;
    var after = c.all.filter(function (x) { return x.known && x.prev && (x.prev.ob || (x.prev.res && x.prev.res !== 'グッド')); }), ab = after.filter(function (x) { return x.bad; }).length;
    var pl = { tee: tl, green: ['- キャリーで届く番手を持つ。' + (cc.small.length + cc.fit.length ? '届く番手では' + P(cc.onF, cc.fit.length) + '、足りない番手では' + P(cc.onS, cc.small.length) + '乗っています。' + (cc.fit.length && cc.small.length && cc.onF / cc.fit.length - cc.onS / cc.small.length < K.better ? '今の記録では、はっきりした差はまだ出ていません。' : '') : ''), '- ピンではなく、グリーンの真ん中をねらう。'],
      miss: ['- 1回ミスしたら、パーオンをあきらめてボギーオンに切りかえる。', after.length >= K.betterShots ? '- ミスの次の打は、' + P(ab, after.length) + 'でまたミスしています。' + (ab / after.length >= .45 ? '次の1打は、いちばん自信のある番手で。' : '') : '', lay ? '- 届かないときは、残り' + lay.b.from + '〜' + lay.b.to + 'yを残す。この距離は' + P(lay.on, lay.n) + '乗っています。' : ''],
      near: [sc.length ? '- 80y以内で、いちばん乗っているのは' + sc[0] + '（' + sg[sc[0]].length + '打のうち' + pct(Math.round(sr(sc[0]) * sg[sc[0]].length), sg[sc[0]].length) + '）。迷ったらこれ。' : '- 迷ったら、転がせる番手を選ぶ。', '- まず乗せる。カップに寄せるのは、その次。'],
      putt: ['- ' + (fa ? fa + 'm以上は' : '長いパットは') + '入れにいかず、カップの周り1mに止める。', done ? '- 3パットは、' + done + 'ホールのうち' + three.length + 'ホール。' + (fa ? '1回目の平均は' + fa + 'mでした。' : '') : ''] };
    var plan = join([few, '## ティーショット'].concat(pl.tee, ['## グリーンをねらう打'], pl.green, ['## ミスしたあと'], pl.miss, ['## 80y以内'], pl.near, ['## パット'], pl.putt, c.bad.length ? ['## 次のラウンドで1つだけ守るなら', '- ' + c.bad[0].tip] : []));

    // 自由に聞く：言葉で項目を選ぶ。w＝きっかけの言葉、t＝答え
    var T = [], add = function (w, h, l) { var t = join(l); if (t) T.push({ w: w, t: '## ' + h + '\n' + t }); };
    var of = function (type) { return c.th.filter(function (t) { return t.type === type; }).sort(function (a, b) { return b.loss - a.loss; })[0]; }, brief = function (t) { if (!t) return []; var d = drill(t); return ['- **記録**：' + t.sub + '。' + t.text, '- **練習**：' + d.d, '- **目安**：' + d.g]; };
    var pa = puttList(c.holes.filter(function (x) { return x.h.putts != null; })), pm = topKey(pa.filter(function (x) { return !x.good; }), function (x) { return x.k; });
    add(['パット', 'パター', 'グリーン上', '距離感'], 'パット', pl.putt.concat(pm ? ['- いちばん多いミスは' + pm.k + '（' + pa.length + '回のうち' + pm.n + '回）。', '- **練習**：' + (WHYP[pm.k] || WHYP['距離感ミス']).d, '- **目安**：' + (WHYP[pm.k] || WHYP['距離感ミス']).g] : ['- **練習**：' + WHYP['距離感ミス'].d]));
    add(['バンカー', '砂'], 'バンカー', (of('sand') ? brief(of('sand')) : ['- バンカーの記録は、まだ3回分ありません。', '- **練習**：' + WHY['出なかった'].d]).concat(['- コースでは、' + TRY['出なかった'] + '。']));
    add(['アプローチ', '寄せ', '80y', '50y', '30y', '80ヤード', '50ヤード', '30ヤード', 'ウェッジ'], '80y以内', pl.near.concat(brief(of('short'))));
    add(['ドライバー', 'ティーショット', 'ティー', '1w'], 'ティーショット', pl.tee);
    add(['アライメント', '構え', '向き'], '構えの向き', of('align') ? brief(of('align')) : ['- 向きのずれは、まだ3回以上記録されていません。', '- **練習**：' + drill({ type: 'align' }).d]);
    add(['番手', '飛距離', 'キャリー'], '番手選び', pl.green);
    add(['ミスの後', 'ミスのあと', 'ミスした', '連続', 'メンタル', '気持ち', 'あせ', '焦', '切りかえ', '切り替え'], 'ミスしたあと', pl.miss);
    add(['ob', '池', 'ペナルティ'], 'OB・池', (function () { var l = c.all.filter(function (x) { return x.s.ob; }), k = topKey(l, function (x) { return x.s.club; }); return l.length ? ['- ' + c.nR + 'ラウンドで' + l.length + '回。' + (k ? 'いちばん多いのは' + k.k + '（' + k.n + '回）。' : ''), '- OBのある側と反対の端をねらい、届いても困らない番手を選ぶ。'] : ['- OB・池の記録はありません。']; })());
    add(['家', '自宅', '室内', '部屋'], '家でできる練習', ['- **パット**：1mの直線を、頭を残したまま20球。', '- **素振り**：両足をそろえて、7割の力で20回。', '- **構え**：床の線に合わせて立ち、向きを10回作り直す。', c.bad.length ? '- いまの課題は「' + c.bad[0].title + '」。素振りのときに思い出してください。' : '']);
    add(['スコア', '縮め', '何から', '優先', '課題'], 'スコアを縮めるには', c.bad.length ? c.bad.map(function (t, i) { return (i + 1) + '. **' + t.title + '**：' + t.sub + '。'; }).concat(['- 1番目から手をつけるのが、いちばん効く見こみです。']) : ['- 目立って打数を失っている所は、まだ見つかっていません。']);
    add(['得意', 'よかった', '良かった'], '得意なところ', (c.good ? ['- ' + c.good.title + '。' + c.good.sub + '。'] : []).concat(c.clubs.good.map(function (x) { return '- ' + x.club + '：グッド' + P(x.hit, x.n); })).concat(!c.good && !c.clubs.good.length ? ['- 記録が増えると、答えられるようになります。'] : []));
    var bc = group(c.all.filter(function (x) { return x.s.club && x.known; }), function (x) { return x.s.club; });
    Object.keys(bc).slice(0, 20).forEach(function (k) { var l = bc[k], ms = miss(l), w = ms && WHY[ms.k], num = /^(\d+)([WUI°])$/.exec(k), a = [k.toLowerCase()]; if (num && num[2] === 'I') a.push(num[1] + '番', num[1] + 'アイアン'); if (num && num[2] === 'U') a.push(num[1] + 'ユーティリティ'); if (num && num[2] === '°') a.push(num[1] + '度'); if (k === '1W') a.push('ドライバー');
      add(a, k + 'の記録', ['- ' + l.length + '打のうち、グッドは' + Q(good(l), l.length) + '。' + (ms ? '多いミスは' + ms.k + '（' + ms.n + '打）。' : ''), w ? '- **まず確かめる**：' + w.c[0][1] : '', w ? '- **練習**：' + w.d : '', l.length < K.fewShots ? '- 数が少ないので、参考程度です。' : '']); });
    var mg = group(c.all.filter(function (x) { return x.s.res && WHY[x.s.res]; }), function (x) { return x.s.res; });
    Object.keys(WHY).forEach(function (k) { if (k === 'その他ミス') return; var l = mg[k] || [], q = topKey(l, function (x) { return x.s.club; }), w = WHY[k]; add([k.toLowerCase()].concat(k === '出なかった' ? ['出ない'] : k === 'ダフリ' ? ['ダフる', 'ダフっ'] : []), k, [l.length ? '- ' + c.nR + 'ラウンドで' + l.length + '回。' + (q ? 'いちばん多いのは' + q.k + '（' + q.n + '回）。' : '') : '- このミスの記録はありません。'].concat(w.c.map(function (x, i) { return (i + 1) + '. **考えられる原因**：' + x[0] + '。**確かめ方**：' + x[1]; }), ['- **練習**：' + w.d, '- **目安**：' + w.g])); });
    return { menu: menu, cause: cause, plan: plan, topics: T };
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
    var good = goodPoint(th, all), clubs = clubRank(all), advice = null;
    // 相談の答えでつまずいても、分析は出す
    try { if (all.length) advice = advise({ all: all, holes: holes, nR: rounds.length, few: few, th: th, bad: bad, cc: cc, good: good, clubs: clubs }); } catch (e) { advice = null; }
    return { few: few, issue: issue, good: good, 'try': tryIt, practice: bad.map(out), clubs: clubs, advice: advice, details: details(all, holes, cc) };
  }

  return { VERSION: VERSION, FORMAT: 1, analyze: analyze };
})();

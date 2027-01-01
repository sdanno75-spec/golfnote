/* ============================================================
   The 19th の「頭脳」
   ラウンドのデータを受け取り、分析結果を返すだけのファイルです。
   画面にも保存データにもさわりません。
   受け渡しの形は「データの形.md」にあります。
   中身を変えたら、必ず下の VERSION の数字を上げてください。
   ============================================================ */
var GolfBrain = (function () {
  'use strict';
  var VERSION = '2.6.0';

  /* ---------- 判定の基準値（ここだけ直せば、考え方を調整できます） ---------- */
  var K = {
    // 目指すスコア。この人なら平均あと何打か、を基準に1打ごとの損得を計算する（75〜95くらいで使う）
    target: 85,
    // 「80台を出す」の相談で目指すスコア（1回でも出したいスコアの上限）
    line: 89,
    // 80台の人の18ホール（Shot Scope、Golf Monthly の記事から）。hc＝ハンディキャップ、bogey・dbl（ダブルボギー以上）は1ラウンドの数。
    // 元の表は 0・10・20 だけ。パーオン率 gir と寄せワン up は 15 もあるので、ほかの 15 は 10 と 20 の真ん中を入れた
    eighty: { hc: [0, 10, 15, 20], bogey: [3.87, 7.2, 7.29, 7.38], dbl: [0.27, 2.88, 4.77, 6.66], gir: [0.59, 0.32, 0.21, 0.14], up: [0.54, 0.39, 0.34, 0.31], fw: [0.50, 0.48, 0.465, 0.45], putts: [29.9, 31.2, 32.1, 33.4] },
    // 1ラウンドあたりの損がこれより小さいものは、課題にしない
    minPer: 0.2,
    // 打数がこれより少ない項目には「まだ参考程度」と付ける
    fewShots: 10,
    // ラウンド数がこれより少ないとき、全体に「まだ参考程度」と付ける
    fewRounds: 3,
    // これより少ない打数の項目は、課題として取り上げない
    ignoreShots: 3,
    // 短いアプローチの距離の区切り（ヤード）と、アマチュアがグリーンに乗せる割合
    // hc＝ハンディキャップ（平均スコア − 75 とみなす。85の人は10）、rate＝その人たちの割合。目標は target に合わせて間を読む
    bands: [
      // 論文（Broadie 2008 表2）の20〜60yの値から、外す割合を半分とみなした推定
      { from: 1, to: 30, hc: [2, 15.5, 33], rate: [0.95, 0.88, 0.85], est: true },
      // 同じ表の20〜60y。フェアウェイとラフの真ん中（平均77・90.5・108の人）
      { from: 31, to: 50, hc: [2, 15.5, 33], rate: [0.895, 0.765, 0.695], est: true },
      // Shot Scope の 50〜75y と 75〜100y
      { from: 51, to: 70, hc: [5, 10, 15], rate: [0.68, 0.60, 0.54] },
      { from: 71, to: 100, hc: [5, 10, 15], rate: [0.63, 0.53, 0.45] }
    ],
    // 3パットするホールの割合（Shot Scope）
    three: { hc: [0, 5, 10, 15, 20, 25], rate: [0.03, 0.06, 0.07, 0.11, 0.13, 0.13] },
    // バンカーから1打で出る割合（Shot Scope の「同じバンカーに残る割合」から）
    sandOut: { hc: [2, 8, 14, 20, 26], rate: [0.99, 0.96, 0.92, 0.86, 0.79] },
    // ミス1回で失うと考える打数（目安）
    loss: { 'ダフリ': 0.7, 'トップ': 0.6, 'テンプラ': 0.5, 'シャンク': 1.0, 'スライス': 0.4, 'フック': 0.4, '押し出し': 0.35, '引っかけ': 0.35, 'その他ミス': 0.4,
      // ここからはアプローチ（残り80y以下）のミス
      'チャックリ': 0.8, 'だるま落とし': 0.7, 'ショート': 0.4, 'オーバー': 0.5, '出なかった': 1.0 },
    // 「良かった点」にバンカーを出すのに必要な、入った回数
    sandMin: 5,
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
    // 大たたきのホール：パーよりこの打数以上多いホール
    blow: 3,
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
    '出なかった': 'ボールを目標側の足の前に置き、ボールの手前から砂ごと、最後まで振り抜く',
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

  /* ---------- 1打ごとの損得 ----------
     打つ前の「平均であと何打か」− 打った後の「平均であと何打か」− 1（OBなどがあれば、その分も引く）
     ツアーの表：Broadie (2011) Assessing Golfer Performance on the PGA TOUR の表9
     90で回る人：同じ論文にある、ティーからの平均 2.79 + 0.0066 × 距離、パットは5フィートで半分入り、19フィートで平均2打
     目標の人の表は、ツアーと90の人の間をとった推定。ラフ・バンカーの上乗せと、短い距離の細かい値も推定 */
  var YD = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300, 320, 340, 360, 380, 400, 420, 440, 460, 480, 500, 520, 540, 560, 580, 600];
  var TOUR = {
    tee: [2.18, 2.40, 2.52, 2.60, 2.66, 2.70, 2.72, 2.75, 2.77, 2.92, 2.99, 2.97, 2.99, 3.05, 3.12, 3.17, 3.25, 3.45, 3.65, 3.71, 3.79, 3.86, 3.92, 3.96, 3.99, 4.02, 4.08, 4.17, 4.28, 4.41, 4.54, 4.65, 4.74, 4.79, 4.82],
    fair: [2.18, 2.40, 2.52, 2.60, 2.66, 2.70, 2.72, 2.75, 2.77, 2.80, 2.85, 2.91, 2.98, 3.08, 3.19, 3.32, 3.45, 3.58, 3.69, 3.78, 3.84, 3.88, 3.95, 4.03, 4.11, 4.19, 4.27, 4.34, 4.42, 4.50, 4.58, 4.66, 4.74, 4.82, 4.89],
    rough: [2.34, 2.59, 2.70, 2.78, 2.87, 2.91, 2.93, 2.96, 2.99, 3.02, 3.08, 3.15, 3.23, 3.31, 3.42, 3.53, 3.64, 3.74, 3.83, 3.90, 3.95, 4.02, 4.11, 4.21, 4.30, 4.40, 4.49, 4.58, 4.68, 4.77, 4.87, 4.96, 5.06, 5.15, 5.25],
    sand: [2.43, 2.53, 2.66, 2.82, 2.92, 3.15, 3.21, 3.24, 3.24, 3.23, 3.21, 3.22, 3.28, 3.40, 3.55, 3.70, 3.84, 3.93, 4.00, 4.04, 4.12, 4.26, 4.41, 4.55, 4.69, 4.83, 4.97, 5.11, 5.25, 5.40, 5.54, 5.68, 5.82, 5.96, 6.10],
    wood: [3.45, 3.51, 3.57, 3.71, 3.79, 3.83, 3.84, 3.84, 3.82, 3.80, 3.78, 3.80, 3.81, 3.82, 3.87, 3.92, 3.97, 4.03, 4.10, 4.20, 4.31, 4.44, 4.56, 4.66, 4.75, 4.84, 4.94, 5.03, 5.13, 5.22, 5.32, 5.41, 5.51, 5.60, 5.70]
  };
  // 90で回る人が、ツアーより多くかかる打数（距離ごと）と、ライごとの上乗せ
  var MORE_D = [10, 20, 50, 100, 150, 200, 300, 400, 500, 600], MORE = [0.35, 0.42, 0.55, 0.66, 0.80, 0.97, 1.10, 1.42, 1.68, 1.93], MORE_LIE = { tee: 0, fair: 0, rough: -0.05, sand: 0.15, wood: 0 };
  // パット：距離（m）、ツアーの平均パット数、90で回る人の平均パット数
  var PM = [0.5, 1, 1.5, 2, 3, 4, 5, 7, 10, 15, 20, 30], PT = [1.01, 1.06, 1.22, 1.38, 1.60, 1.73, 1.81, 1.91, 2.00, 2.13, 2.24, 2.42], P90 = [1.04, 1.21, 1.51, 1.64, 1.79, 1.88, 1.96, 2.06, 2.18, 2.36, 2.50, 2.70];
  var LIE = { 'ティー': 'tee', '特設ティー': 'fair', 'フェアウェイ': 'fair', '花道・カラー': 'fair', 'ラフ': 'rough', '傾斜': 'rough', 'バンカー': 'sand', '林・悪いライ': 'wood' };
  function line(X, Y, x) { // 表の間は、まっすぐつないで読む
    if (x <= X[0]) return Y[0]; for (var i = 1; i < X.length; i++) if (x <= X[i]) return Y[i - 1] + (Y[i] - Y[i - 1]) * (x - X[i - 1]) / (X[i] - X[i - 1]); return Y[Y.length - 1];
  }
  function goalOf(t) { return line(t.hc, t.rate, K.target - 75); } // 目標の人なら、どのくらいの割合か
  function vs(rate, t) { return '割合は' + Math.round(rate * 100) + '%、' + K.target + 'で回る人は' + Math.round(goalOf(t) * 100) + '%' + (t.est ? '（推定）' : '') + '。'; }
  var LEVEL = (K.target - 68.3) / 22.2; // 0＝ツアー、1＝90で回る人（同じ6,100yのコースなら、ツアーは68.3打、90の人は90.5打）
  function left(s) { var c = LIE[s.lie]; return c && s.d > 0 ? line(YD, TOUR[c], s.d) + LEVEL * (line(MORE_D, MORE, s.d) + MORE_LIE[c]) : null; }
  function leftPutt(m) { var t = line(PM, PT, m); return t + LEVEL * (line(PM, P90, m) - t); }
  function gains(all, holes) { // all の各打に sg を付け、分野ごとの合計を返す
    var at = {}, sum = { tee: 0, long: 0, near: 0, putt: 0, other: 0 }, num = { tee: 0, long: 0, near: 0, putt: 0 }, n = 0, par = 0, own = 0;
    all.forEach(function (x) { x.sg = null; at[x.ev.r + '|' + x.ev.h + '|' + x.ev.s] = x; });
    holes.forEach(function (x) {
      var h = x.h, S = h.shots || []; x.pg = null; if (h.putts == null || !S.length) return;
      var pd = h.puttD && h.puttD[0], last = S[S.length - 1], g = h.putts ? (pd > 0 ? leftPutt(pd) : leftPutt(last.d > 0 && last.d <= 50 ? 3 : 6)) : 0; // 距離がないときは、寄せの後3m、ほかは6mとみなす
      var v = S.map(left), used = 0, whole = v[0] != null;
      if (whole) { n++; par += v[0]; own += S.length + h.putts + pens(h); }
      for (var i = 0; i < S.length; i++) {
        if (v[i] == null) continue; var to = i + 1 < S.length ? v[i + 1] : g; if (to == null) continue;
        var drop = S[i].ob && i + 1 < S.length && S[i + 1].lie === '特設ティー' && (h.adj || 0) > 0 ? 1 : 0, sg = v[i] - to - 1 - (S[i].ob ? 1 : 0) - drop, k = S[i].lie === 'ティー' && h.par > 3 ? 'tee' : S[i].d > 100 || S[i].lie === 'ティー' ? 'long' : 'near', y = at[x.r + '|' + x.hi + '|' + i];
        if (y) { y.sg = sg; y.cat = k; } used += sg; if (whole) { sum[k] += sg; num[k]++; }
      }
      if (h.putts) { x.pg = g - h.putts; x.pgKnown = pd > 0; if (whole) { sum.putt += x.pg; num.putt++; } used += x.pg; }
      if (whole) sum.other += v[0] - (S.length + h.putts + pens(h)) - used;
    });
    if (!n) return null; var q = function (z) { return Math.round(z / n * 180) / 10; };
    var rows = [['ティーショット', 'tee', 'パー4・5の1打目'], ['100yより長い打', 'long', 'グリーンをねらう打など'], ['100y以内', 'near', 'アプローチとバンカー'], ['パット', 'putt', '']].map(function (r) { return { k: r[0], id: r[1], v: q(sum[r[1]]), n: num[r[1]], note: r[2] }; });
    if (Math.abs(q(sum.other)) >= 0.1) rows.push({ k: 'そのほか', id: 'other', v: q(sum.other), n: 0, note: '距離やライが未入力の打と、手直ししたペナルティ' });
    return { target: K.target, holes: n, rows: rows, own: q(own), goal: q(par), total: q(par - own), noPutt: holes.filter(function (x) { return x.pg != null && !x.pgKnown; }).length,
      big: all.filter(function (x) { return x.sg != null && x.sg < -0.8; }).length, bigH: holes.filter(function (x) { return x.h.putts != null && (x.h.shots || []).length; }).length,
      worst: all.filter(function (x) { return x.sg != null && x.sg <= -0.8; }).sort(function (a, b) { return a.sg - b.sg; }).slice(0, 8).map(function (x) { return x.ev; }) };
  }
  // 損得の分かる打が7割以上あれば、その合計を「失った打数」にする。足りなければ、前からの目安を使う
  function lossOf(a, old) { var k = a.filter(function (x) { return x.sg != null; }); return k.length && k.length >= a.length * 0.7 ? { v: -k.reduce(function (t, x) { return t + x.sg; }, 0) * a.length / k.length, sg: true } : { v: old, sg: false }; }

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
      var lo = lossOf(a, a.length * goalOf(b) - on.length);
      out.push({ type: 'short', miss: miss && miss.k, title: name, goal: on.length / a.length >= goalOf(b) ? 'カップに近づける' : 'グリーンに乗せる', // 目標どおり乗っていて損があるなら、距離が残りすぎ
        loss: lo.v, sg: lo.sg, n: a.length, rate: on.length / a.length, over: on.length / a.length - goalOf(b),
        sub: a.length + '打のうち、乗ったのは' + on.length + '打',
        text: '乗った' + vs(on.length / a.length, b) + (off.length ? '乗らなかった' + off.length + '打のうち、' + (miss ? miss.k + 'が' + miss.n + '打' : 'ミスの種類は未入力') + (worst ? '。いちばん多いクラブは' + worst.k + '（' + worst.n + '打）' : '') + '。' : ''),
        ev: evs(off), tip: tip || (miss ? TRY[miss.k] : 'ピンではなく、グリーンの中央を狙う') });
    });
    var full = all.filter(function (x) { return x.s.club && x.known && !isShort(x) && !isSand(x); }), byC = group(full, function (x) { return x.s.club; });
    Object.keys(byC).forEach(function (c) {
      var a = byC[c], bad = a.filter(function (x) { return x.bad; }), ob = a.filter(function (x) { return x.s.ob; });
      if (a.length < K.ignoreShots) return;
      var miss = topKey(bad, function (x) { return x.s.res !== 'グッド' ? x.s.res : null; });
      var loss = bad.reduce(function (t, x) { return t + (K.loss[x.s.res] || 0) + (x.s.ob ? K.lossOB : 0); }, 0) - a.length * K.allow;
      var lo = lossOf(a, loss), rate = 1 - bad.length / a.length, lie = topKey(bad, function (x) { return x.s.lie; }), tip = null;
      if (a[0].s.lie !== 'ティー' || c !== '1W') Object.keys(byC).forEach(function (o) {
        if (tip || o === c || o === '1W' || byC[o].length < K.betterShots) return;
        var r2 = 1 - byC[o].filter(function (x) { return x.bad; }).length / byC[o].length;
        var near = Math.abs(avgD(byC[o]) - avgD(a)) <= 25;
        if (near && r2 - rate >= K.better) tip = c + 'の代わりに' + o + 'を使ってみる';
      });
      out.push({ type: 'club', miss: miss && miss.k, title: c + (miss ? 'の' + miss.k : ob.length ? 'のOB・池' : ''), goal: 'を減らす', loss: lo.v, sg: lo.sg, n: a.length, rate: rate, club: c,
        sub: a.length + '打のうち、ミスは' + bad.length + '打' + (ob.length ? '（OB・池' + ob.length + '回）' : ''),
        text: (miss ? miss.k + 'が' + miss.n + '打' : 'ミスの種類は未入力') + (lie ? '。いちばん多いライは' + lie.k + '（' + lie.n + '打）' : '') + '。',
        ev: evs(bad), ob: ob.length, tip: tip || (miss ? TRY[miss.k] : '1つ短いクラブで、広い側を狙う') });
    });
    ['左', '右'].forEach(function (v) {
      var a = all.filter(function (x) { return x.s.al === v; }); if (a.length < K.ignoreShots) return;
      var c = topKey(a, function (x) { return x.s.club; });
      // 向きがずれた打が、ずれていない打より平均でどれだけ損か。クラブの損と二重に数えないため、差だけを見る
      var ka = a.filter(function (x) { return x.sg != null; }), kb = all.filter(function (x) { return x.sg != null && !x.s.al && !isShort(x); }), avgSg = function (l) { return l.reduce(function (t, x) { return t + x.sg; }, 0) / l.length; }, as = ka.length >= a.length * 0.7 && kb.length >= K.fewShots;
      out.push({ type: 'align', title: 'アライメント（' + v + 'を向くくせ）', goal: 'を直す', loss: as ? (avgSg(kb) - avgSg(ka)) * a.length : a.length * K.lossAlign, sg: as, n: a.length, rate: 0,
        sub: a.length + '回', text: (c ? 'いちばん多いクラブは' + c.k + '（' + c.n + '回）。' : ''), ev: evs(a), tip: 'ボールの1m先に目印を決め、先にクラブの面を合わせてから足を決める' });
    });
    var sv = sandVisits(all), one = sv.filter(function (v) { return v.length === 1 && v[0].s.res !== '出なかった'; }), tot = sv.reduce(function (t, v) { return t + v.length; }, 0);
    var so = lossOf(sv.reduce(function (t, v) { return t.concat(v); }, []), tot - sv.length - sv.length * (1 - goalOf(K.sandOut)));
    if (sv.length >= K.ignoreShots) out.push({ type: 'sand', title: 'バンカー脱出', goal: 'を1打で決める', loss: so.v, sg: so.sg, n: sv.length, rate: one.length / sv.length,
      sub: sv.length + '回入って、1打で出たのは' + one.length + '回', text: '1打で出た' + vs(one.length / sv.length, K.sandOut) + '出るまでに、平均' + (tot / sv.length).toFixed(1) + '打かかっています。', ev: evs(sv.filter(function (v) { return v.length > 1; }).map(function (v) { return v[0]; })), tip: 'バンカーでは、' + TRY['出なかった'] });
    var p = holes.filter(function (x) { return x.h.putts != null; }), three = p.filter(function (x) { return x.h.putts >= 3; });
    var pl = puttList(three).filter(function (x) { return !x.good; }), pk = topKey(pl, function (x) { return x.k; });
    var fd = three.map(function (x) { return x.h.puttD && x.h.puttD[0]; }).filter(function (d) { return typeof d === 'number' && d > 0; });
    var far = fd.length ? '3パットしたホールの1回目は、平均' + (fd.reduce(function (t, d) { return t + d; }, 0) / fd.length).toFixed(1) + 'mから。' : '';
    // パット全体の損得。距離の入ったホールが7割以上のときだけ使う
    var pk2 = p.filter(function (x) { return x.pg != null && x.pgKnown; }), ps = pk2.length && pk2.length >= p.length * 0.7, pv = ps ? -pk2.reduce(function (t, x) { return t + x.pg; }, 0) * p.length / pk2.length : 0;
    if (three.length) out.push({ type: 'putt', miss: pk && pk.k, title: '3パット', goal: 'を減らす', loss: ps ? pv : three.reduce(function (t, x) { return t + x.h.putts - 2; }, 0) - p.length * goalOf(K.three), sg: ps, n: p.length, rate: 0,
      sub: nR + 'ラウンドで' + three.length + '回', text: '3パットした' + vs(three.length / p.length, K.three) + far + (pk ? '3パットしたホールで、いちばん多いミスは' + pk.k + '（' + pl.length + '回のうち' + pk.n + '回）。' : far ? '' : '最初のパットの距離が未入力なので、距離が原因かどうかは分かりません。'), ev: three.slice(-12).reverse().map(function (x) { return { r: x.r, h: x.hi, s: null }; }), tip: pk && TRYP[pk.k] || '最初のパットは入れにいかず、カップの周り1mに止める' });
    var done = holes.filter(function (x) { return x.h.putts != null && x.h.shots && x.h.shots.length; }).length;
    out.forEach(function (t) { if (t.sg && t.loss > 0 && done) { t.per = (t.loss / done * 18).toFixed(1); if (+t.per < K.minPer) { t.loss = 0; return; } t.text += (t.type === 'putt' ? 'パット全体で、' : '') + '1ラウンドあたり' + t.per + '打の損（推定）。'; } });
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
      if (t.type === 'sand' && t.rate >= goalOf(K.sandOut) && t.n >= K.sandMin) c.push({ v: t.rate - 0.6, title: 'バンカーから、よく出ている', sub: t.sub, n: t.n });
      if (t.type === 'club' && t.rate >= 0.6 && !t.ob) c.push({ v: t.rate - 0.5 + Math.min(t.n, 20) / 100, title: t.club + 'が安定している', sub: t.n + '打のうち、グッドショットは' + Math.round(t.rate * t.n) + '打', n: t.n, club: t.club });
    });
    c.sort(function (a, b) { return b.v - a.v; });
    if (!c.length) return null;
    var g = c[0];
    return { title: g.title, sub: g.sub, text: '', few: g.n < K.fewShots, ev: g.club ? evs(all.filter(function (x) { return x.s.club === g.club && x.s.res === 'グッド' && !isShort(x); })) : [] };
  }

  function details(all, holes, cc, fl) {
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
    var run = [], tag = function (s) { return s.sure ? '' : s.enough ? '・差ははっきりしない' : '・参考程度'; };
    if (fl.next) run.push(['大たたき（+3以上）の次のホールは、ほかより（' + fl.next.n + '回' + tag(fl.next) + '）', plus(fl.next.m) + '打']);
    if (fl.half) run.push(['10〜18番は、1〜9番より（' + fl.half.n + 'ラウンド' + tag(fl.half) + '）', plus(fl.half.m) + '打']);
    if (fl.fn) run.push(['ティーショットの後、フェアウェイ', fl.fw + '/' + fl.fn + '（' + pct(fl.fw, fl.fn) + '）']);
    return choice.concat(putt, run.length ? [{ title: 'ラウンドの流れ', rows: run }] : [], [
      { title: 'パーオン狙いと、ミス後のボギーオン', rows: [['ミスなしのホールでパーオン', par.length + '/' + clean.length + '（' + pct(par.length, clean.length) + '）'], ['ミスしたホールでボギーオン', bog.length + '/' + dirty.length + '（' + pct(bog.length, dirty.length) + '）']] },
      { title: 'ミスのすぐ後の打', rows: [['ミスの後に、またミス', bad(aft) + '/' + aft.length + '（' + pct(bad(aft), aft.length) + '）'], ['グッドの後にミス', bad(aftG) + '/' + aftG.length + '（' + pct(bad(aftG), aftG.length) + '）']] },
      { title: 'スコアを落とした原因', rows: [['パーより多く打った数', String(over)], ['うち ペナルティ', String(pen)], ['うち 3パット以上', String(tp)], ['うち ショットなど残り', String(over - pen - tp)]] },
      { title: 'ライごとのミスの割合', rows: Object.keys(lies).map(function (k) { return [k, bad(lies[k]) + '/' + lies[k].length + '（' + pct(bad(lies[k]), lies[k].length) + '）']; }) }
    ]);
  }

  /* ---------- 大たたきの次のホール・前半と後半・フェアウェイ率 ----------
     どれも、たまたまの差を「くせ」と言わないように、回数と差の大きさの両方を見る */
  function flow(holes) {
    var by = group(holes.filter(function (x) { return x.h.putts != null && x.h.shots && x.h.shots.length; }), function (x) { return x.r; });
    var over = function (x) { return x.h.shots.length + pens(x.h) + x.h.putts - x.h.par; }, sum = function (l) { return l.reduce(function (t, v) { return t + v; }, 0); }, nx = [], half = [], bigN = 0;
    Object.keys(by).forEach(function (r) {
      var l = by[r], v = l.map(over), all = sum(v);
      l.forEach(function (x, i) {
        if (v[i] < K.blow) return; bigN++;
        var n = l[i + 1]; if (!n || n.hi !== x.hi + 1 || l.length < 9) return;
        nx.push(v[i + 1] - (all - v[i] - v[i + 1]) / (l.length - 2)); // 同じラウンドの、残りのホールの平均と比べる
      });
      if (l.length === 18) half.push(sum(v.slice(9)) - sum(v.slice(0, 9)));
    });
    var stat = function (a, min, gap) { // 平均の差が、ばらつきから見て大きいときだけ sure にする
      if (!a.length) return null; var m = sum(a) / a.length, sd = a.length > 1 ? Math.sqrt(sum(a.map(function (z) { return (z - m) * (z - m); })) / (a.length - 1)) : 0;
      return { n: a.length, m: m, enough: a.length >= min, sure: a.length >= min && Math.abs(m) >= gap && Math.abs(m) >= 2 * sd / Math.sqrt(a.length) };
    };
    var fw = 0, fn = 0; // ティーショットの次の打が、フェアウェイ（花道をふくむ）だった割合。OB・池は外れに数える
    holes.forEach(function (x) { var s = x.h.shots; if (!(x.h.par > 3) || !s || !s.length || s[0].lie !== 'ティー') return; if (s[0].ob) { fn++; return; } if (!s[1] || !s[1].lie) return; fn++; if (s[1].lie === 'フェアウェイ' || s[1].lie === '花道・カラー') fw++; });
    return { big: bigN, next: stat(nx, 10, 0.4), half: stat(half, K.fewRounds, 1.5), fw: fw, fn: fn };
  }
  function plus(v) { v = Math.round(v * 10) / 10; return (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(1); }

  /* ---------- 内蔵AI：相談への答え（端末の中だけで、記録から文を組み立てる） ---------- */
  // ミスごとの、c＝考えられる原因と確かめ方、d＝練習、g＝できたと言える目安、s＝だれの教えか（SRC の名前。ないものは一般的な教え方）。
  // 教える人は分野ごとに1人：ショット＝井上透、80y以内＝デーブ・ペルツ、パット＝フィル・ケニヨン（足りない所は井上透）。球数と目安は、このアプリで決めたもの
  var WHY = {
    'ダフリ': { s: 'ino1', c: [['手首が早くほどけて、ヘッドが先に落ちている', '素振りで地面をこする所が、ボールより手前になっていないか'], ['体重が目標側の足に移っていない', '振り終わりに、目標側の足だけで3秒立てるか']], d: '目標側の目の前あたりで、ヘッドが地面をかすめる素振りを10回。次に7〜9番で、グリップがボールより10cmほど先に行った形で当てるつもりで、軽く20球', g: '20球のうち14球、手前をこすらずに当たる' },
    'トップ': { s: 'ino2', c: [['力んで、体が伸び上がる', '7割の力にすると減るか'], ['当たる所がずれている', 'フェースに打点シールを貼って5球打ち、跡が下に寄っていないか']], d: '足ぶみのテンポで軽く3回続けて振り、止まらずに4回目で打つ。これを20球', g: '20球のうち15球、ふつうの高さで飛ぶ' },
    'テンプラ': { c: [['ティーが高すぎる', '構えたとき、ボールが半分より多くヘッドの上に出ていないか'], ['上から打ちこんでいる', 'ティーの手前の芝やマットをこすっていないか']], d: 'ティーをいつもより少し低くして、ティーだけを払うつもりで10球', g: '10球のうち8球、ヘッドの上に傷や跡がつかない' },
    'シャンク': { c: [['当たる所が、根元に寄っている', 'フェースに打点シールを貼って5球打ち、跡が根元に集まっていないか'], ['構えが近すぎる', 'グリップと体の間に、こぶし1つ半が入るか']], d: 'ボールの外側（体から遠い側）に、こぶし1つ分あけて箱などのやわらかい目印を置き、当てずに10球', g: '10球続けて、目印に当たらない' },
    'スライス': { s: 'ino3', c: [['面が開いたまま当たっている', '打ち出しから、ねらいより曲がる側へ出ていないか'], ['握りが弱い', '目標側の手を少しかぶせて握ると、曲がりが減るか']], d: '振り上げるとき、目標側の手首を手のひら側へ軽く折り、面を開かない形を作る。腰から腰の振りで20球', g: '20球のうち14球、曲がりがグリーンの幅に収まる' },
    'フック': { s: 'ino4', c: [['面が閉じて当たっている', '打ち出しから、ねらいより曲がる側へ出ていないか'], ['クラブの角度が合っていない', 'ソールの跡が、根元側だけについていないか']], d: '1球ごとに、打ち出した向きを見て「面が開いた・閉じた」を声に出す。閉じていたら、次は面を少し開いて握り直す。20球', g: '20球のうち14球、ねらった幅に打ち出せる' },
    '押し出し': { s: 'ino4', c: [['面が開いて当たっている', '打ち出した向きが、いつも同じ側か'], ['構えの向きがずれている', '足元にクラブを置き、向きを見る']], d: '1球ごとに、打ち出した向きを見て「面が開いた・閉じた」を声に出す。開いていたら、次は面を少しかぶせて握り直す。20球', g: '20球のうち14球、ねらった幅に打ち出せる' },
    '引っかけ': { s: 'ino4', c: [['面が閉じて当たっている', '打ち出した向きが、いつも同じ側か'], ['つま先上がりで打っている', '平らな所でも出るか。坂だけなら、短く持って構えの向きで調整する']], d: '1球ごとに、打ち出した向きを見て「面が開いた・閉じた」を声に出す。閉じていたら、次は面を少し開いて握り直す。20球', g: '20球のうち14球、ねらった幅に打ち出せる' },
    'チャックリ': { s: 'pel1', c: [['手首を折って、ヘッドだけが先に動いている', '打ち終わりに、手首の形が構えたときと同じか'], ['体が止まっている', '打ち終わりに、胸が目標を向いているか']], d: '手と腕とクラブを1本の棒のようにそろえて振り、8y・12y・14yを10球ずつ', g: '30球のうち24球、手前をこすらない' },
    'だるま落とし': { c: [['浮いた球の下をくぐっている', '打つ前に、球と地面のすき間を見たか'], ['上から打ちこんでいる', 'クラブを短く持って払うと減るか']], d: '低いティーに球をのせ、ティーを打たずに球だけを払って15球', g: '15球のうち12球、ティーが動かない' },
    'ショート': { s: 'pel2', c: [['当たる前に振りがゆるむ', '振り終わりまで、しっかり振れているか'], ['振り幅と距離の関係を決めていない', '同じ振り幅で3球打ち、何y飛ぶか言えるか']], d: '目標側の腕を時計の針に見立て、7時半・9時・10時半まで上げる3つの振りを10球ずつ。リズムは同じで、最後まで振り切る。それぞれ何y飛んだかを書いておく', g: '3つの振りの距離を、yで言える' },
    'オーバー': { s: 'pel2', c: [['振り幅が決まっていない', '同じ振り幅で3球打ち、距離がそろうか'], ['転がる分を見ていない', '落ちた所から、何歩転がったか数える']], d: '目標側の腕を時計の針に見立て、7時半・9時・10時半まで上げる3つの振りを10球ずつ。力ではなく、上げる高さだけで距離を変える', g: '10球のうち6球、同じ所の前後3yに落ちる' },
    '出なかった': { s: 'pel3', c: [['砂に入る所が、毎回ちがう', '砂に線を引き、線からどこに入ったかを見る'], ['砂に当たったところで止めている', '最後まで振り切っているか']], d: '砂に13cmあけて線を2本引き、目標側の線を目標側の足の内側に合わせて立つ。球を置かずに振り、後ろの線から砂を取る。続けてできたら、目標側の線に球を置いて10球', g: '10球のうち9球、1回で出る' },
    'その他ミス': { s: 'ino2', c: [['力みや、番手の迷い', '7割の力と、1つ大きい番手で減るか']], d: '足ぶみのテンポで軽く3回続けて振り、止まらずに4回目で打つ。これを20球', g: '20球のうち14球、グッドショットと思える' }
  };
  var WHYP = {
    '読み間違い': { s: 'ino5', c: [['ボールの後ろからしか見ていない', 'カップの反対側から見ると、傾きが逆に見えないか']], d: 'カップを時計の真ん中に見立て、12の方向から2mを1球ずつ。打つ前に、曲がる向きを声に出す', g: '12球のうち11球、向きが当たる' },
    '読みが甘い': { s: 'ken1', c: [['曲がり幅を小さく見積もっている', '外れた球が、いつもカップの低い側を通っていないか']], d: '曲がる3mで、いつものねらいにティーを1本、その2倍ふくらんだ所にもう1本置く。2倍のほうをねらって10球打ち、本当の曲がり幅を見る', g: '外れた球の半分以上が、高い側を通る' },
    '距離感ミス': { s: 'ino6', c: [['思った強さで打てていない', '同じ振り幅で3球打ち、止まる所がそろうか'], ['長い距離の練習が足りない', '5m・10mを打つ時間があるか']], d: '5m・10m・15mへ、まず手で3球ずつ転がす。その強さの感じのまま、パターで3球ずつ', g: 'パターの9球のうち7球、カップの周り1mに止まる' },
    'インパクトミス': { s: 'ken2', c: [['結果が気になって、頭が動く', '打ったあと、カップを見るのを1秒がまんできるか'], ['振り幅が大きすぎる', '振り幅を小さくすると芯に当たるか']], d: '1mを、頭を残したまま20球。目で追わず、カップに落ちる音を聞く', g: '20球のうち17球入る' },
    'アライメントミス': { s: 'ken3', c: [['体を先に決めて、面をあとで合わせている', '構えたまま、面の向きをだれかに見てもらう']], d: 'ボールのすぐ先に、芝の葉1枚くらいの小さな目印を決める。面を目印に合わせてから足を決め、目印の上を通して1.5mを15球', g: '15球のうち10球入る' }
  };
  // 練習の文に、だれの教えかを付ける
  function D(w) { return w.d + (w.s ? '（' + SRC[w.s].who + '）' + S(w.s) : '（一般的な教え方）'); }
  /* ---------- 助言の出どころ ----------
     答えの文の中の [[?名前]] が、画面では「?」になる。t＝題、p＝[見出し, 文]
     ここに足して、文に S('名前') を付ければ、助言を増やせる */
  var SRC = {
    e80: { t: '80台の人の数字', p: [['分かったこと', 'ハンディキャップ0・10・20の人の、ボギーやダブルボギーの数、パーオン、寄せワン、パットなどです。平均89打の人は、ハンディ10と20の間を読んだ推定です。'], ['だれの記録か', '計測機器 Shot Scope を使うアマチュア。Golf Monthly の記事に載った数字です。'], ['確かさ', 'ふつう。機器を買うほど熱心な海外の人の記録で、日本のコースとは条件がちがいます。寄せワンは数え方が少しちがうかもしれません。']], u: 'https://www.golfmonthly.com/features/scratch-vs-10-vs-20-handicap-how-the-stats-compare' },
    am: { t: '85で回る人の数字', p: [['分かったこと', 'ハンディキャップ別の、グリーンに乗る割合、3パットの割合、バンカーから出る割合です。'], ['だれの記録か', '計測機器 Shot Scope を使うアマチュア。50y以内だけは、ブローディ教授の2008年の論文からの推定です。'], ['確かさ', 'ふつう。人数は多いですが、機器を買うほど熱心な人の記録です。']] },
    dist: { t: '寄せは、方向より距離', p: [['分かったこと', '20〜60yのアプローチとバンカーでは、距離のずれが、方向のずれのおよそ3倍ありました。'], ['だれの記録か', 'アマチュアを中心に130人以上、約500ラウンド（ブローディ、2008年）。'], ['確かさ', '高め。腕前がちがっても、アマチュアでは同じ形でした。']] },
    near: { t: '短いパットの練習が先', p: [['分かったこと', '98〜120で回る人がパットで失っていた5.1打のうち、2.4打は1〜2mのパットでした。7mより長いパットは0.7打です。'], ['だれの記録か', '同じ論文の、スコアが98〜120の人たち（ブローディ、2008年）。ハンディ0の人と比べた数字です。'], ['確かさ', 'ふつう。あなたも同じとは限りません。パットの距離を入れると、自分の記録で確かめられます。']] },
    low: { t: '外れるのは、低い側が多い', p: [['分かったこと', '1〜2mのパットの外れは、60%がカップの低い側でした。曲がりを少なく見すぎ、短く打つ人が多いためです。'], ['だれの記録か', 'スコアが98〜120の人たち（ブローディ、2008年）。'], ['確かさ', 'ふつう。']] },
    eye: { t: '打つ前に、ボールの1点を見る', p: [['分かったこと', 'この見方を練習した人は、1ラウンドのパットが1.9打減りました。練習しなかった人は、変わりませんでした。'], ['だれの記録か', '平均ハンディ2.8の上級者22人（ヴァインほか、2011年）。'], ['確かさ', '低め。人数が少なく、上級者だけの結果です。お金も時間もかからないので、試す価値はあります。']] },
    wood: { t: 'ラフより、林がこわい', p: [['分かったこと', '残り150yからの平均打数は、フェアウェイより、ラフが0.2打、林などの打ちにくい所が0.9打多くなります。'], ['だれの記録か', 'PGAツアーの800万打以上（ブローディ、2011年）。'], ['確かさ', 'ツアーの数字としては高い。アマチュアでは、差の大きさが変わります。']] },
    close: { t: '届かないときは、近くまで', p: [['分かったこと', 'フェアウェイからの平均打数は、残り40yで2.60、100yで2.80。近いほど少なくなりました。バンカーに入ると、50yでも2.92です。'], ['だれの記録か', 'PGAツアーの800万打以上（ブローディ、2011年）。'], ['確かさ', 'ツアーの数字としては高い。中途半端な距離が苦手な人には、当てはまらないことがあります。']] },
    fit: { t: '外すのは、手前が多い', p: [['分かったこと', 'どの腕前の人も、奥より手前に外すほうがずっと多くなりました。ハンディ25の人は、150yから手前が63%、奥が4%です。'], ['だれの記録か', '計測機器 Shot Scope を使うアマチュア（Golf Monthly、2026年）。'], ['確かさ', '高め。ただし、手前になる理由は、番手のほかに当たりそこねもあります。']] },
    big: { t: '大きな失敗の数', p: [['分かったこと', '1打で0.8打より多く損をした打の数は、スコアとほぼ決まった関係がありました。式に入れると、101の人は1ラウンドに7回、85の人は3回です。'], ['だれの記録か', 'プロからアマチュアまで130人以上（ブローディ、2008年）。パットは入れていません。'], ['確かさ', 'ふつう。論文とこのアプリでは、比べる相手が少しちがうので、目安です。']] },
    rout: { t: '打つ前の手順を決める', p: [['分かったこと', '打つ前にいつも同じことをする人は、成績が良くなりました。緊張する場面でも、効果がありました。'], ['だれの記録か', '15種目、800人の研究をまとめたもの（ルプレヒトほか、2021年）。ゴルフだけではありません。'], ['確かさ', '高め。手順の中身は、どれでも大きな差はありませんでした。']] },
    mix: { t: '距離や番手を混ぜて練習する', p: [['分かったこと', '順番を混ぜて練習した人は、練習中はうまくいかなくても、1週間後のパットが正確でした。'], ['だれの記録か', 'ゴルフを始めたばかりの人の、パットの実験（2017年）。'], ['確かさ', 'ふつう。初心者のパットの結果で、ショットでも同じとは限りません。まず同じ距離で形を作ってから混ぜてください。']] },
    way: { t: '飛ばすより、フェアウェイ', p: [['分かったこと', '平均スコア100の人は、ドライバーが20y伸びると1打、フェアウェイに行く割合が10%上がると2.6打、スコアが縮む計算でした。'], ['だれの記録か', 'アマチュアとプロの記録をもとにした、コンピューターの計算（ブローディとコー、2009年）。'], ['確かさ', 'ふつう。平均100の人の計算なので、あなたに近い数字です。ただし実際に練習した結果ではなく、アプリの作り手が確かめたのは論文の要約です。']] },
    cold: { t: '大たたきの次は、くずれやすい', p: [['分かったこと', 'ダブルボギー以上のすぐ後のホールは、スコアが悪くなりやすいと分かりました。良いホールの後に、良いホールが続きやすいことはありませんでした。'], ['だれの記録か', 'アメリカの男女プロの約120大会、2年分（クロスビーとエバンス、2021年）。'], ['確かさ', 'プロでは高め。アマチュアでは結果が分かれています。このアプリでは、パーより3打以上多いホールの次を、あなたの記録で確かめます。']] },
    warm: { t: '動く体操をしてから打つ', p: [['分かったこと', '体を動かす体操と素振りをしてから打つと、ヘッドの速さが1.1%上がり、当たりの自己採点が40%良くなりました。クラブを振るだけでは、はっきりした差は出ませんでした。止まって伸ばすストレッチは、直前には逆効果になることがあります。'], ['だれの記録か', '平均ハンディ1.8の若い選手21人（2018年）と、23の研究をまとめたもの（エラートとウィルソン、2019年）。'], ['確かさ', 'ふつう。向きは多くの研究で同じですが、上級者の結果が多く、当たりの良さは本人の採点です。']] },
    water: { t: '水分が足りないと、距離が落ちる', p: [['分かったこと', '体重の1.5%ほど水分が減ると、アイアンの距離が11%落ち、ねらいからのずれが2倍近くになりました。別の6人の実験では、はっきりした差は出ませんでした。'], ['だれの記録か', '上級者の男性7人の実験と、大学の女子選手6人の実験（2019年）。'], ['確かさ', '低め。人数がとても少なく、結果も分かれています。体調のためにも、飲んで損はありません。']] },
    tired: { t: '頭の疲れは、パットに出やすい', p: [['分かったこと', '頭が疲れると、18ホールのスコア、アイアンの正確さ、飛距離が落ち、とくにパットに影響が出ました。'], ['だれの記録か', '10の研究をまとめたもの（2025年）。'], ['確かさ', 'ふつう。パットの多くは練習場や研究室での結果です。アプリの作り手が確かめたのは要約です。']] },
    face: { t: 'パットの向きは、ほとんど面で決まる', p: [['分かったこと', '打ち出す向きのばらつきのうち、当たる瞬間の面の向きが80%、振る道すじが17%、芯を外すことが3%でした。'], ['だれの記録か', '平均ハンディ1.8の上級者71人の、約4mのパット1301回（カールセンほか、2008年）。'], ['確かさ', '高め。ただし上級者の結果です。芯を外すと距離が変わるので、芯に当てる練習がむだという意味ではありません。']] },
    read: { t: '距離のずれは、読みからも来る', p: [['分かったこと', 'パットの距離のばらつきは、60%が傾きや速さの読み、34%が打ち方から来ていました。'], ['だれの記録か', '上級者43人が40回ずつ打った結果（カールセンとニルソン、2008年）。'], ['確かさ', 'ふつう。上級者の結果です。初心者ほど、打ち方の割合が大きいかもしれません。数字は、別の論文での紹介で確かめました。']] },
    // ここから下は、教える人の練習法。who＝文に出す名前、u＝元の記事
    ino1: { t: '手前をこするとき', who: '井上透', p: [['教えていること', '手首が早くほどけると、ヘッドが早く落ちて手前をこすります。当たる瞬間のグリップは、構えたときより10cmほど先にあります。まず軽く打って、その形を覚えます。'], ['だれの教えか', 'プロコーチの井上透。ツアープロを教え、部員のほとんどが未経験だった東大ゴルフ部を、約10か月でブロック優勝に導いた人です（中日スポーツの連載、2019年）。'], ['確かさ', '本人の記事で確かめました。経験にもとづく教えで、効果を比べた研究ではありません。球数と目安は、このアプリで決めたものです。']], u: 'https://www.chunichi.co.jp/article/14807' },
    ino2: { t: 'テンポを作る素振り', who: '井上透', p: [['教えていること', '止まった形から始めようとすると、考えすぎて力みます。足ぶみのようなテンポで何回か軽く振り、最後の1回をしっかり振ると、芯に当たりやすくなります。'], ['だれの教えか', 'プロコーチの井上透。ツアープロを教え、部員のほとんどが未経験だった東大ゴルフ部を、約10か月でブロック優勝に導いた人です（中日スポーツの連載、2019年）。'], ['確かさ', '本人の記事で確かめました。経験にもとづく教えで、効果を比べた研究ではありません。球数と目安は、このアプリで決めたものです。']], u: 'https://www.chunichi.co.jp/article/14801' },
    ino3: { t: '曲がりは、面の管理から', who: '井上透', p: [['教えていること', 'スライスの多くは、面が開いたまま当たることが原因です。振り上げで目標側の手首を手のひら側に折ることや、かぶせぎみの握りをすすめています。'], ['だれの教えか', 'プロコーチの井上透。ツアープロを教え、部員のほとんどが未経験だった東大ゴルフ部を、約10か月でブロック優勝に導いた人です（中日スポーツの連載、2019年）。'], ['確かさ', '本人の記事で確かめました。経験にもとづく教えで、効果を比べた研究ではありません。手首を折りすぎると痛めることがあるので、軽く。球数と目安は、このアプリで決めたものです。']], u: 'https://www.chunichi.co.jp/article/14816' },
    ino4: { t: '打ち出しは、面の向き', who: '井上透', p: [['教えていること', '打ち出す向きの70〜80%は、当たるときの面の向きで決まります。打ち出しから自分の面の向きを当てる力をつけると、自分で直せるようになります。'], ['だれの教えか', 'プロコーチの井上透。ツアープロを教え、部員のほとんどが未経験だった東大ゴルフ部を、約10か月でブロック優勝に導いた人です（中日スポーツの連載、2020年）。'], ['確かさ', '70〜80%という数字は、研究ともよく合います。声に出すやり方と、球数・目安は、このアプリで決めたものです。']], u: 'https://www.chunichi.co.jp/article/14809' },
    ino5: { t: 'いろいろな向きから打つ', who: '井上透', p: [['教えていること', 'カップの周りを12に分けて、それぞれの方向から打ち、曲がり方のちがいを覚えます。1打ごとの原因より、くせを数で見ることを大事にしています。'], ['だれの教えか', 'プロコーチの井上透。ツアープロを教え、部員のほとんどが未経験だった東大ゴルフ部を、約10か月でブロック優勝に導いた人です（中日スポーツの連載、2020年）。'], ['確かさ', '本人の記事で確かめました。経験にもとづく教えで、効果を比べた研究ではありません。声に出すことと、球数と目安は、このアプリで決めたものです。']], u: 'https://www.chunichi.co.jp/article/14798' },
    ino6: { t: '距離感は、まず手で転がす', who: '井上透', p: [['教えていること', '距離感が合わないのは、思った強さで打てていないからです。はじめのうちは、手で転がすほうが良い結果が出やすいので、その感覚を先に作ります。家では、丸めた紙をごみ箱に投げるのも練習になります。'], ['だれの教えか', 'プロコーチの井上透。ツアープロを教え、部員のほとんどが未経験だった東大ゴルフ部を、約10か月でブロック優勝に導いた人です（中日スポーツの連載、2020年）。'], ['確かさ', '本人の記事で確かめました。経験にもとづく教えで、効果を比べた研究ではありません。パターに持ちかえる順番と、球数と目安は、このアプリで決めたものです。']], u: 'https://www.chunichi.co.jp/article/14800' },
    ino7: { t: '行ってはいけない所を決める', who: '井上透', p: [['教えていること', '打つ前に「最悪の場所」を1つ決め、それ以外ならよしとします。バンカーが苦手なら、バンカーに届かない距離で打ちます。150y、120y、寄せ、とつなぐだけで、大きくくずれません。'], ['だれの教えか', 'プロコーチの井上透。ツアープロを教え、部員のほとんどが未経験だった東大ゴルフ部を、約10か月でブロック優勝に導いた人です（中日スポーツの連載、2020年）。'], ['確かさ', '本人の記事で確かめました。経験にもとづく教えで、効果を比べた研究ではありません。']], u: 'https://www.chunichi.co.jp/article/14795' },
    ino8: { t: '100を切る人の、転がす寄せ', who: '井上透', p: [['教えていること', '100切りのころは、上げる寄せより、少し上げて転がす寄せが合っています。58度より52度のほうが、飛ぶ距離と転がる距離が同じくらいになりやすく、計算しやすくなります。'], ['だれの教えか', 'プロコーチの井上透。ツアープロを教え、部員のほとんどが未経験だった東大ゴルフ部を、約10か月でブロック優勝に導いた人です（中日スポーツの連載、2019年）。'], ['確かさ', '本人の記事で確かめました。経験にもとづく教えで、効果を比べた研究ではありません。転がり方は、平らな所で自分で確かめてください。']], u: 'https://www.chunichi.co.jp/article/14811' },
    ino9: { t: '練習するクラブをしぼる', who: '井上透', p: [['教えていること', '課題と合わない練習は、効果が出ません。100切りなら、5番ウッド、5番ユーティリティ、8番アイアン、ピッチングウェッジ、56度の5本で足ります。'], ['だれの教えか', 'プロコーチの井上透。ツアープロを教え、部員のほとんどが未経験だった東大ゴルフ部を、約10か月でブロック優勝に導いた人です（中日スポーツの連載、2020年）。'], ['確かさ', '本人の記事で確かめました。経験にもとづく教えで、効果を比べた研究ではありません。']], u: 'https://www.chunichi.co.jp/article/14796' },
    ino10: { t: '坂からの打ち方', who: '井上透', p: [['教えていること', 'つま先上がりは短く持ち、番手を1つ上げる。つま先下がりは、ひざを曲げて8割の力。上り坂は番手を上げて軽く。下り坂は上げようとせず、転がすつもりで近くまで運びます。'], ['だれの教えか', 'プロコーチの井上透。ツアープロを教え、部員のほとんどが未経験だった東大ゴルフ部を、約10か月でブロック優勝に導いた人です（中日スポーツの連載、2020年）。'], ['確かさ', '本人の記事で確かめました。経験にもとづく教えで、効果を比べた研究ではありません。']], u: 'https://www.chunichi.co.jp/article/14799' },
    pel1: { t: '手首を折らない', who: 'デーブ・ペルツ', p: [['教えていること', '寄せで手首を折ると、手前をこすったり、トップしたりします。手と腕とクラブを1つにして振ります。一般の人には、8・12・14yを正確に打つ練習を、いちばんにすすめていました。'], ['だれの教えか', 'デーブ・ペルツ。元NASAの科学者で、寄せとパットを測って研究し、プロにも一般の人にも教えました（GOLF Magazine 2006年、Sky Sports 2012年）。'], ['確かさ', '本人の記事で確かめました。経験にもとづく教えで、効果を比べた研究ではありません。2つの教えを組み合わせたのと、球数と目安は、このアプリで決めたものです。']], u: 'https://golf.com/instruction/10-brilliant-short-game-tips-dave-pelz-timeless-tips/' },
    pel2: { t: '時計の振り幅で、距離を決める', who: 'デーブ・ペルツ', p: [['教えていること', '力ではなく、振り上げの大きさで距離を変えます。腕を時計の針に見立て、7時半・9時・10時半の3つを使います。リズムと、最後まで振ることは変えません。'], ['だれの教えか', 'デーブ・ペルツ。元NASAの科学者で、寄せとパットを測って研究し、プロにも一般の人にも教えました（GOLF Magazine 2006年）。'], ['確かさ', '本人の記事で確かめました。経験にもとづく教えで、効果を比べた研究ではありません。球数と目安は、このアプリで決めたものです。']], u: 'https://golf.com/instruction/10-brilliant-short-game-tips-dave-pelz-timeless-tips/' },
    pel3: { t: '砂に線を2本引く', who: 'デーブ・ペルツ', p: [['教えていること', '約13cmあけて線を2本引き、目標側の足を前の線に合わせます。後ろの線から砂を取れるようになるまで、球を置かずに振ります。砂は深く取りすぎません。'], ['だれの教えか', 'デーブ・ペルツ。元NASAの科学者で、寄せとパットを測って研究し、プロにも一般の人にも教えました（GOLF Magazine 2006年）。'], ['確かさ', '本人の記事で確かめました。経験にもとづく教えで、効果を比べた研究ではありません。球数と目安は、このアプリで決めたものです。']], u: 'https://golf.com/instruction/10-brilliant-short-game-tips-dave-pelz-timeless-tips/' },
    ken1: { t: '曲がり幅を2倍に見る練習', who: 'フィル・ケニヨン', p: [['教えていること', 'アマチュアは、曲がりを少なく見がちです。思った曲がりの2倍の所をねらって打ち、本当はどれだけ曲がるかを目で確かめます。練習だけのやり方で、本番で2倍ねらうわけではありません。'], ['だれの教えか', 'フィル・ケニヨン。マキロイなど、多くのトッププロを教えるパット専門のコーチです（golfmagic 2023年）。'], ['確かさ', '本人の記事で確かめました。経験にもとづく教えで、効果を比べた研究ではありません。距離と、球数と目安は、このアプリで決めたものです。']], u: 'https://www.golfmagic.com/tips/putting/double-distance-phil-kenyons-fantastic-drill-green-reading' },
    ken2: { t: '入った音を聞く', who: 'フィル・ケニヨン', p: [['教えていること', '短いパットでは、頭を早く上げず、カップに落ちる音を聞くまで動きません。'], ['だれの教えか', 'フィル・ケニヨン。マキロイなど、多くのトッププロを教えるパット専門のコーチです（GOLF.com 2020年）。'], ['確かさ', '本人の記事で確かめました。経験にもとづく教えで、効果を比べた研究ではありません。1.5mより短いパットの話です。球数と目安は、このアプリで決めたものです。']], u: 'https://golf.com/instruction/putting/renowned-putting-coach-reveals-keys-short-putts/' },
    ken3: { t: '小さな目印の上を通す', who: 'フィル・ケニヨン', p: [['教えていること', '短いパットでは、芝の葉1枚のような小さな目印を決めて、その上を転がします。打ち方や感覚のことは考えません。'], ['だれの教えか', 'フィル・ケニヨン。マキロイなど、多くのトッププロを教えるパット専門のコーチです（GOLF.com 2020年）。'], ['確かさ', '本人の記事で確かめました。経験にもとづく教えで、効果を比べた研究ではありません。1.5mより短いパットの話です。球数と目安は、このアプリで決めたものです。']], u: 'https://golf.com/instruction/putting/renowned-putting-coach-reveals-keys-short-putts/' }
  };
  function S(k) { return '[[?' + k + ']]'; }

  function advise(c) {
    var P = function (a, b) { return a + '/' + b + '（' + pct(a, b) + '）'; }, Q = function (a, b) { return a + '打（' + pct(a, b) + '）'; }, key = function (s) { return String(s || '').split(' ')[0]; };
    var why = function (t) { return t.type === 'putt' ? WHYP[key(t.miss)] : t.type === 'sand' ? WHY['出なかった'] : WHY[t.miss]; };
    var drill = function (t) {
      var w = why(t);
      if (t.type === 'align') return { d: '足元にクラブを1本、ねらいと平行に置いて20球。5球ごとに外して、同じ向きに立てるか確かめる', g: '外したあとも、4回のうち3回は同じ向きに立てる' };
      if (t.type === 'choice') return { d: '練習場で、番手ごとに「落ちた所」の距離を5球ずつ確かめ、設定のキャリーを直す', g: '100y以上の番手すべてで、キャリーを言える' };
      if (t.type === 'putt' && !w) return WHYP['距離感ミス'];
      return w || WHY[t.type === 'short' ? 'ショート' : 'その他ミス'];
    };
    var share = [['50%', '半分'], ['30%', '3割'], ['20%', '2割']], few = c.few ? '- 記録が' + c.nR + 'ラウンドなので、まだ参考程度です。' : '';
    var join = function (a) { return a.filter(function (x) { return x !== '' && x != null && x !== false; }).join('\n'); };
    var am = function (t) { return /で回る人は/.test(t.text) ? S('am') : ''; };
    // 練習のコツ（出どころつき）
    var knack = function (t) { return t.type === 'short' ? '- **コツ**：左右のずれより、止まる距離をそろえることを先に。' + S('dist') : t.type === 'putt' ? (key(t.miss) === 'アライメントミス' ? '- **コツ**：振る道すじより、当たるときの面の向きを先に直す。' + S('face') : key(t.miss) === '距離感ミス' ? '- **コツ**：打つ前に「上りか下りか、速いか遅いか」を声に出してから、振り幅を決める。' + S('read') : key(t.miss) === 'インパクトミス' ? '- **コツ**：ボールの後ろ側の1点を2〜3秒見てから打つ。' + S('eye') : '- **コツ**：長いパットだけでなく、1〜2mも10球まぜる。' + S('near')) : t.club === '1W' ? '- **コツ**：林に見立てた側を決め、そちらにだけは行かないように打つ。' + S('wood') : ''; };
    var bigR = c.gain && c.gain.bigH >= 9 ? (c.gain.big / c.gain.bigH * 18).toFixed(1) : '', bigG = Math.max(0, 0.24 * K.target - 17.1).toFixed(1);
    var bigL = bigR ? '- 1打で0.8打より多く損をした「大きな失敗」は、1ラウンドに' + bigR + '回。' + K.target + 'で回る人の目安は' + bigG + '回です。' + S('big') : '';
    var F = c.flow, nh = F.next, hf = F.half;
    var coldL = nh ? '- 大たたき（パー+3以上）の次のホールは、同じ日のほかのホールより平均' + plus(nh.m) + '打（' + nh.n + '回）。' + (!nh.enough ? '回数が少ないので、まだ参考程度です。' : nh.sure ? (nh.m > 0 ? '引きずるくせがありそうです。' : '引きずっていません。この切りかえを続けてください。') : 'はっきりした差はありません。') + S('cold') : '';
    var halfL = hf ? '- 10〜18番は、1〜9番より平均' + plus(hf.m) + '打（' + hf.n + 'ラウンド）。' + (!hf.enough ? 'まだ参考程度です。' : hf.sure ? (hf.m > 0 ? '後のホールで落ちています。疲れか、難しいホールが多いせいかもしれません。' : '後のホールのほうが良くなっています。始まる前の準備で、前半が縮むかもしれません。') : 'はっきりした差はありません。') : '';
    var fwL = F.fn >= K.fewShots ? '- ティーショットの後、フェアウェイにあったのは' + P(F.fw, F.fn) + '。' : '';
    var warmL = '- **打つ前の体操**：足ぶみ、腰をひねる、腕を回すなど、動きながら5〜10分。そのあと素振りをしてから打つ。' + S('warm');
    var miss = function (l) { return topKey(l.filter(function (x) { return x.bad; }), function (x) { return x.s.res && x.s.res !== 'グッド' ? x.s.res : x.s.ob ? 'OB・池' : null; }); };

    // 練習メニュー：失った打数の多い順に、時間を多く配る
    var menu = c.bad.length ? join([few].concat(c.bad.map(function (t, i) { var d = drill(t); return join(['## ' + (i + 1) + '. ' + t.title, '- **なぜ先に**：' + t.sub + '。' + t.text + am(t), '- **やり方**：' + D(d), knack(t), '- **できた目安**：' + d.g, '- **時間**：練習の' + share[i][1], t.n < K.fewShots ? '- 数が少ないので、たまたまの可能性があります。' : '']); }), ['## 練習の順番', '- 形ができてきたら、1球ごとに距離や番手を変える。' + S('mix'), '## コースで試すこと', '- ' + c.bad[0].tip]))
      : join([few, '## 大きな課題は見つかっていません', '- 今の記録では、目立って打数を失っている所がありません。', '- 迷ったら、80y以内に半分、パットに3割、フルショットに2割を配ってください。']);

    // 苦手の原因：記録から言えることと、一般に考えられる原因を分けて書く
    var cs = c.bad.filter(function (t) { return why(t); });
    var cause = join([few].concat(cs.length ? cs.map(function (t) {
      var same = t.club ? c.all.filter(function (x) { return x.bad && x.s.club === t.club && !isShort(x); }) : [], al = same.filter(function (x) { return x.s.al; }).length, aft = same.filter(function (x) { return x.prev && (x.prev.ob || (x.prev.res && x.prev.res !== 'グッド')); }).length;
      return join(['## ' + t.title, '- **記録から言えること**：' + t.sub + '。' + t.text + am(t), t.type === 'putt' ? '- 曲がるパットの外れは、カップの低い側が多くなりがちです。自分はどちら側かを、次に見てください。' + S('low') : '', same.length >= 4 && al / same.length >= .3 ? '- ミスした' + same.length + '打のうち' + al + '打で、構えの向きもずれています。先に向きを直すと減るかもしれません。' : '', same.length >= 4 && aft / same.length >= .5 ? '- ミスした' + same.length + '打のうち' + aft + '打は、前の打もミスでした。難しい場所や、あせりの影響かもしれません。' : ''].concat(why(t).c.map(function (x, i) { return (i + 1) + '. **考えられる原因**：' + x[0] + '。**確かめ方**：' + x[1]; })));
    }).concat(['## 読み方', '- 原因は、そのミスで一般によくあるものです。あなたの振りを見て決めたものではありません。上から順に確かめてください。']) : ['## 原因を言えるほどのミスは、まだ集まっていません', '- 当たりの種類を入れた打が増えると、答えられるようになります。']));

    // 攻め方
    var tee = c.all.filter(function (x) { return x.s.lie === 'ティー' && x.h.par > 3 && x.known && x.s.club; }), tg = group(tee, function (x) { return x.s.club; }), tk = Object.keys(tg).sort(function (a, b) { return tg[b].length - tg[a].length; }), m = tk[0], good = function (l) { return l.filter(function (x) { return !x.bad; }).length; }, ob = function (l) { return l.filter(function (x) { return x.s.ob; }).length; };
    var alt = tk.filter(function (k) { return k !== m && tg[k].length >= K.betterShots && good(tg[k]) / tg[k].length - good(tg[m]) / tg[m].length >= K.better; })[0];
    if (!alt && m) alt = c.clubs.good.map(function (x) { return x.club; }).filter(function (k) { return /^[3-7][WU]$/.test(k) && k !== m; })[0];
    var tl = m ? ['- ' + m + 'は' + tg[m].length + '打のうち、グッドは' + Q(good(tg[m]), tg[m].length) + (ob(tg[m]) ? '、OB・池が' + ob(tg[m]) + '回' : '') + '。', good(tg[m]) / tg[m].length < .5 || ob(tg[m]) / tg[m].length >= .08 ? (alt ? '- せまいホールは、' + alt + 'で打つ。' : '- せまいホールは、OBのない側の端をねらう。飛ばすより、次が打てる所を選ぶ。') : '- ふだんどおり' + m + 'で、広い側をねらう。'] : ['- ティーショットの記録が、まだありません。広い側をねらってください。'];
    var wd = c.all.filter(function (x) { return x.s.lie === '林・悪いライ' && x.prev && x.prev.lie === 'ティー'; }).length;
    tl.push('- 打つ前に「いちばん行ってはいけない所」を1つ決め、そこ以外ならよしとする。' + S('ino7'));
    if (fwL) tl.push(fwL + '飛ばすことより、フェアウェイの割合を上げるほうが、スコアに効く計算です。' + S('way'));
    tl.push('- ' + (wd && tee.length ? 'ティーショットの次が林だったのは' + wd + '回。' : '') + 'ラフの損は小さく、林の損は大きい。迷ったら、林のない側をねらう。' + S('wood'));
    var bands = K.bands.map(function (b) { var l = c.all.filter(function (x) { return isShort(x) && !isSand(x) && x.s.d >= b.from && x.s.d <= b.to && x.h.putts != null; }), on = l.filter(function (x) { return x.on; }).length; return { b: b, n: l.length, on: on, r: l.length ? on / l.length : 0 }; }).filter(function (x) { return x.n >= K.ignoreShots; });
    var lay = bands.filter(function (x) { return x.b.from > 30 && x.n >= K.fewShots; }).sort(function (a, b) { return b.r - a.r; })[0], sg = group(c.all.filter(function (x) { return isShort(x) && !isSand(x) && x.s.d <= 80 && x.s.club && x.h.putts != null; }), function (x) { return x.s.club; });
    var sr = function (k) { return sg[k].filter(function (x) { return x.on; }).length / sg[k].length; }, sc = Object.keys(sg).filter(function (k) { return sg[k].length >= K.betterShots; }).sort(function (a, b) { return sr(b) - sr(a); });
    var cc = c.cc, three = c.holes.filter(function (x) { return x.h.putts >= 3; }), fd = three.map(function (x) { return x.h.puttD && x.h.puttD[0]; }).filter(function (d) { return typeof d === 'number' && d > 0; }), fa = fd.length ? Math.round(fd.reduce(function (t, d) { return t + d; }, 0) / fd.length) : 0, done = c.holes.filter(function (x) { return x.h.putts != null; }).length;
    var after = c.all.filter(function (x) { return x.known && x.prev && (x.prev.ob || (x.prev.res && x.prev.res !== 'グッド')); }), ab = after.filter(function (x) { return x.bad; }).length;
    var pl = { tee: tl, green: ['- キャリーで届く番手を持つ。' + (cc.small.length + cc.fit.length ? '届く番手では' + P(cc.onF, cc.fit.length) + '、足りない番手では' + P(cc.onS, cc.small.length) + '乗っています。' + (cc.fit.length && cc.small.length && cc.onF / cc.fit.length - cc.onS / cc.small.length < K.better ? '今の記録では、はっきりした差はまだ出ていません。' : '') : ''), '- アマチュアは、奥より手前に外すほうがずっと多い。番手に迷ったら、大きいほうを持つ。' + S('fit'), '- ピンではなく、グリーンの真ん中をねらう。'],
      miss: ['- 1回ミスしたら、パーオンをあきらめてボギーオンに切りかえる。', after.length >= K.betterShots ? '- ミスの次の打は、' + P(ab, after.length) + 'でまたミスしています。' + (ab / after.length >= .45 ? '次の1打は、いちばん自信のある番手で。' : '') : '', lay ? '- 届かないときは、残り' + lay.b.from + '〜' + lay.b.to + 'yを残す。この距離は' + P(lay.on, lay.n) + '乗っています。' : '- 届かないときは、バンカーをさけて、グリーンの近くまで運ぶ。' + S('close'), bigL, coldL, '- 次の1打も、いつもと同じ手順で入る（後ろに立つ、素振りを1回、など）。' + S('rout')],
      near: [sc.length ? '- 80y以内で、いちばん乗っているのは' + sc[0] + '（' + sg[sc[0]].length + '打のうち' + pct(Math.round(sr(sc[0]) * sg[sc[0]].length), sg[sc[0]].length) + '）。迷ったらこれ。' : '- 迷ったら、転がせる番手を選ぶ。', '- まず乗せる。上げるより、少し上げて転がすほうが安全。' + S('ino8'), '- ねらう向きより、どこに落とすかを先に決める。' + S('dist')],
      putt: ['- ' + (fa ? fa + 'm以上は' : '長いパットは') + '入れにいかず、カップの周り1mに止める。', done ? '- 3パットは、' + done + 'ホールのうち' + three.length + 'ホール。' + (fa ? '1回目の平均は' + fa + 'mでした。' : '') : '', '- 曲がるときは、思ったより多めに見る。' + S('low')] };
    var plan = join([few, '## ティーショット'].concat(pl.tee, ['## グリーンをねらう打'], pl.green, ['## ミスしたあと'], pl.miss, ['## 80y以内'], pl.near, ['## パット'], pl.putt, c.bad.length ? ['## 次のラウンドで1つだけ守るなら', '- ' + c.bad[0].tip] : []));

    // 80台を出す：あと何打か、どこで縮めるか、ラウンドで決めておくこと
    var goal = (function () {
      var H = c.holes.filter(function (x) { return x.h.putts != null && (x.h.shots || []).length; }), n = H.length; if (n < 9) return join(['## まだ計算できません', '- 9ホール分の記録がたまると、80台の人との差を計算します。', '- 80台の人の目安は、パー6つ、ボギー8つ、ダブルボギー4つ。パー72なら88打です。' + S('e80')]);
      var tot = function (f) { return H.reduce(function (t, x) { return t + f(x.h); }, 0) / n * 18; }, score = function (h) { return h.shots.length + pens(h) + h.putts; }, f1 = function (v) { return (Math.round(v * 10) / 10).toFixed(1); };
      // 80台の人（平均 K.line 打）の18ホールを先に置いて、自分との差から逆算する
      var E = K.eighty, at = function (r) { return line(E.hc, r, K.line - 75); }, over = function (h) { return score(h) - h.par; }, one = function (f) { return tot(function (h) { return f(h) ? 1 : 0; }); };
      var par = Math.round(tot(function (h) { return h.par; })), avg = tot(score), need = avg - K.line, big = H.filter(function (x) { return over(x.h) >= 2; });
      var eb = at(E.bogey), ed = at(E.dbl), ep = 18 - eb - ed, mp = one(function (h) { return over(h) <= 0; }), mb = one(function (h) { return over(h) === 1; }), md = one(function (h) { return over(h) >= 2; });
      var onG = function (h) { return h.shots.length + pens(h) <= h.par - 2; }, near50 = function (s) { return s.d != null && s.d <= 50 && s.lie !== 'ティー'; }, in80 = function (h) { return h.shots.filter(function (s) { return s.d != null && s.d <= 80 && s.lie !== 'ティー'; }).length; };
      // 寄せワン：パーオンしなかったホールで、50y以内の最初の打から2打以内に入れた
      var up = H.map(function (x) { var k = -1; x.h.shots.some(function (s, i) { if (near50(s)) { k = i; return true; } return false; }); return onG(x.h) || k < 0 ? null : x.h.shots.length - k + x.h.shots.slice(k).filter(function (s) { return s.ob; }).length + x.h.putts <= 2; }).filter(function (v) { return v != null; });
      var three = line(K.three.hc, K.three.rate, K.line - 75) * 18, row = function (k, a, b) { return '- **' + k + '**：' + a + '（80台の人は' + b + '）'; }, pc = function (v) { return Math.round(v * 100) + '%'; };
      // ダブルボギー以上のホールで起きていたこと（1つのホールに重なることがある）
      var why2 = [['OB・池などのペナルティ', function (h) { return pens(h) > 0; }, '打つ前に、行ってはいけない所を1つ決める。' + S('ino7')], ['3パット以上', function (h) { return h.putts >= 3; }, (fa ? fa + 'm以上は' : '長いパットは') + '入れにいかず、カップの周り1mに止める。'], ['80y以内で2打以上', function (h) { return in80(h) >= 2; }, 'ピンではなく、まずグリーンに乗せる。' + S('ino8')]];
      var none = big.filter(function (x) { return !why2.some(function (w) { return w[1](x.h); }); }).length;
      var hit = why2.map(function (w) { return { k: w[0], n: big.filter(function (x) { return w[1](x.h); }).length, t: w[2] }; }).filter(function (w) { return w.n; }).sort(function (a, b) { return b.n - a.n; });
      var gp = c.gain80 ? c.gain80.rows.filter(function (r) { return r.id !== 'other' && r.v <= -0.3; }).sort(function (a, b) { return a.v - b.v; }) : [];
      var todo = [md - ed >= 0.5 ? [md - ed, '**ダブルボギー以上を、あと' + f1(md - ed) + '回へらす**（ボギーで止める）。'] : null, ep - mp >= 0.5 ? [ep - mp, '**パーを、あと' + f1(ep - mp) + '回ふやす**。'] : null].filter(Boolean).sort(function (a, b) { return b[0] - a[0]; });
      return join([few, '## 80台の人の18ホール', '- 平均' + K.line + '打の人は、パー以上が' + f1(ep) + '、ボギーが' + f1(eb) + '、ダブルボギー以上が' + f1(ed) + '。' + S('e80'), '- きりよく並べると、**パー6つ、ボギー8つ、ダブルボギー4つで' + (par + 16) + '打**。ダブルボギーは、4つ打ってもよい。',
        '## あなたとの差（1ラウンドあたり）', row('平均スコア', f1(avg) + '打', K.line + '打'), row('パー以上', f1(mp), f1(ep)), row('ボギー', f1(mb), f1(eb)), row('ダブルボギー以上', f1(md), f1(ed)), row('パーオン', f1(one(onG)) + '回', f1(at(E.gir) * 18) + '回'),
        up.length >= K.fewShots ? row('寄せワン', pc(up.filter(Boolean).length / up.length), pc(at(E.up))) : '', F.fn >= K.fewShots ? row('フェアウェイ', pc(F.fw / F.fn), pc(at(E.fw))) : '', row('パット', f1(tot(function (h) { return h.putts; })), f1(at(E.putts))), row('3パット以上', f1(one(function (h) { return h.putts >= 3; })) + '回', f1(three) + '回'),
        '## 逆算すると'].concat(need <= 0 ? ['- もう80台の人のペースです。次は平均' + K.target + '打をねらいましょう。'] : ['- あと' + f1(need) + '打。'], todo.map(function (x, k) { return (k + 1) + '. ' + x[1]; }),
        hit.length ? ['## ダブルボギー以上になった原因', '- ' + big.length + 'ホールのうち、何回あったか（重なりあり）。'] : [], hit.map(function (w, k) { return (k + 1) + '. **' + w.k + '**：' + w.n + '回。' + w.t; }), hit.length && none ? ['- どれでもない：' + none + '回。グリーンに着くまでに、打数がかかっています。'] : [],
        gp.length ? ['## 80台の人に、どの場面で負けているか（推定）'] : [], gp.map(function (r, k) { return (k + 1) + '. **' + r.k + '**：1ラウンドで' + f1(-r.v) + '打。'; }),
        ['## ラウンドでの回り方', '- **9ホールで、パー3つ、ボギー4つ、ダブルボギー2つ**。これで' + (Math.round(par / 2) + 8) + '打。前半と後半で、1回ずつ確かめる。', '- **ミスしたら取り返さない**：ダブルボギーで止めれば、まだ80台のペース。' + S('cold'), '- **届くか迷ったら**：バンカーをさけて、近くまで運ぶ。' + S('close'), '- **3パットは' + Math.max(1, Math.round(three)) + '回まで**。'],
        c.bad.length ? ['## 先に練習すること', '- ' + c.bad.slice(0, 2).map(function (t) { return '「' + t.title + '」'; }).join('、次に') + '。やり方は、相談の「練習メニュー」で見られます。'] : []));
    })();

    // 自由に聞く：言葉で項目を選ぶ。w＝きっかけの言葉、t＝答え
    var T = [], add = function (w, h, l) { var t = join(l); if (t) T.push({ w: w, t: '## ' + h + '\n' + t }); };
    var of = function (type) { return c.th.filter(function (t) { return t.type === type; }).sort(function (a, b) { return b.loss - a.loss; })[0]; }, brief = function (t) { if (!t) return []; var d = drill(t); return ['- **記録**：' + t.sub + '。' + t.text + am(t), '- **練習**：' + D(d), '- **目安**：' + d.g]; };
    var eye = '- **見る所**：カップを見るのは3回まで。最後にボールの後ろ側の1点を2〜3秒見て、当たるまで目を離さない。' + S('eye'), nearP = '- **先にやる距離**：1〜2m。長いパットより、ここで失う人が多い。' + S('near');
    var pa = puttList(c.holes.filter(function (x) { return x.h.putts != null; })), pm = topKey(pa.filter(function (x) { return !x.good; }), function (x) { return x.k; });
    add(['パット', 'パター', 'グリーン上', '距離感'], 'パット', pl.putt.concat(pm ? ['- いちばん多いミスは' + pm.k + '（' + pa.length + '回のうち' + pm.n + '回）。', '- **練習**：' + D(WHYP[pm.k] || WHYP['距離感ミス']), '- **目安**：' + (WHYP[pm.k] || WHYP['距離感ミス']).g] : ['- **練習**：' + D(WHYP['距離感ミス'])]).concat([nearP, eye, '- **向き**：ばらつきのほとんどは、面の向きから。ボールの線をねらいに合わせ、先に面を決める。' + S('face')]));
    add(['手順', 'ルーティン', '緊張', 'プレッシャー', '本番', 'メンタル'], '打つ前の手順', ['- 打つ前にすることを決め、毎回同じ順にする。中身は簡単でよい。' + S('rout'), '- **例**：後ろに立って落とす所を決める、素振りを1回、構えたら3秒以内に打つ。', '- **練習**：練習場でも、最後の10球だけは同じ手順で打つ（一般的な教え方）']);
    add(['朝', '準備', '体操', 'ストレッチ', 'ウォーミング', 'スタート前', '出だし', '1番ホール'], '始まる前の準備', [warmL, '- 止まって長く伸ばすストレッチは、打つ直前にはしない。', '- 時間がなければ、体操と素振りを先に。球を打つのは後でよい。', '- 最後に、その日のグリーンの速さを長めのパットで確かめる。' + S('read')]);
    add(['後半', '前半', '疲れ', 'つかれ', '体力', 'ばてる', 'バテ', '集中', '水分', '暑'], '後のホールでくずれないために', [halfL, '- のどがかわく前に、2〜3ホールごとに少しずつ飲む。' + S('water'), '- 頭の疲れはパットに出やすい。待つ間は考えるのを休み、自分の番が来たら、いつもの手順だけを考える。' + S('tired'), '- 疲れを感じたら、番手を1つ上げて7割の力で打つ。']);
    add(['大たたきの後', '大たたきのあと', '大叩きの後', '大叩きのあと', '次のホール', '引きず', '立て直', '流れ'], '大たたきの次のホール', [coldL || '- 大たたきの次のホールの記録は、まだありません。', '- 取り返そうとしない。次のティーショットは、いちばん自信のある番手で広い側へ。', '- 考え方を変えず、いつもの手順で打つ。' + S('rout')]);
    add(['フェアウェイ', '曲がる', '飛ばし', '飛ばす', '飛距離アップ'], '飛ばすか、曲げないか', [fwL, '- 先に上げるのは、フェアウェイに行く割合。飛ばす練習は、その後でよい。' + S('way'), '- 練習場で、フェアウェイの幅（30yくらい）に見立てた的を決め、10球のうち何球入るかを番手ごとに数える。いちばん入る番手が、せまいホールの番手です。']);
    add(['練習場', '打ちっぱなし', '練習のしかた', '練習の仕方', '練習方法'], '練習場での打ち方', ['- 練習する番手は5本くらいにしぼり、課題に合うものだけを打つ。' + S('ino9'), '- 前半は、同じ番手と距離で形を作る。', '- 後半は、1球ごとに距離や番手を変える。その場ではミスが増えても、後に残りやすい。' + S('mix'), '- 最後の10球は、コースのつもりで1球ずつ番手とねらいを変える。', c.bad.length ? '- いま先に練習するのは「' + c.bad[0].title + '」です。' : '']);
    add(['林', '木の', 'ラフ'], 'ラフと林', [tl[tl.length - 1], '- ティーショットは、フェアウェイの真ん中より「林に入らない」を目標にする。']);
    add(['傾斜', '坂', 'つま先', '左足', '右足', '斜面'], '坂からの打ち方', ['- **つま先上がり**：短く持ち、番手を1つ上げる。引っかかる側を見込んで構える。' + S('ino10'), '- **つま先下がり**：ひざを曲げたまま、8割の力で打つ。', '- **上り坂**：番手を1つ上げて、軽く打つ。', '- **下り坂**：上げようとせず、転がすつもりで近くまで運ぶ。']);
    add(['大たたき', '大叩き', '大きな失敗', '大きなミス', '安定'], '大きな失敗をへらす', [bigL || '- 残り距離とライの記録が9ホール分たまると、大きな失敗の数を出せます。', '- 分析の画面の「損が大きかった打」で、どの打だったかを見られます。', '- ミスの後は、1つ欲ばらない所をねらう。取り返そうとすると、続けて失いやすい。']);
    add(['刻', 'きざ', 'レイアップ', '届かない'], '届かないとき', [lay ? '- あなたは、残り' + lay.b.from + '〜' + lay.b.to + 'yで' + P(lay.on, lay.n) + '乗っています。' : '', '- 好きな距離に大きな差がなければ、バンカーをさけて、近くまで運ぶほうが有利です。' + S('close')]);
    add(['バンカー', '砂'], 'バンカー', (of('sand') ? brief(of('sand')) : ['- バンカーの記録は、まだ3回分ありません。', '- **練習**：' + D(WHY['出なかった'])]).concat(['- コースでは、' + TRY['出なかった'] + '。']));
    add(['アプローチ', '寄せ', '80y', '50y', '30y', '80ヤード', '50ヤード', '30ヤード', 'ウェッジ'], '80y以内', pl.near.concat(brief(of('short'))));
    add(['ドライバー', 'ティーショット', 'ティー', '1w'], 'ティーショット', pl.tee);
    add(['アライメント', '構え', '向き'], '構えの向き', of('align') ? brief(of('align')) : ['- 向きのずれは、まだ3回以上記録されていません。', '- **練習**：' + D(drill({ type: 'align' }))]);
    add(['番手', '飛距離', 'キャリー'], '番手選び', pl.green);
    add(['ミスの後', 'ミスのあと', 'ミスした', '連続', 'メンタル', '気持ち', 'あせ', '焦', '切りかえ', '切り替え'], 'ミスしたあと', pl.miss);
    add(['ob', '池', 'ペナルティ'], 'OB・池', (function () { var l = c.all.filter(function (x) { return x.s.ob; }), k = topKey(l, function (x) { return x.s.club; }); return l.length ? ['- ' + c.nR + 'ラウンドで' + l.length + '回。' + (k ? 'いちばん多いのは' + k.k + '（' + k.n + '回）。' : ''), '- OBのある側と反対の端をねらい、届いても困らない番手を選ぶ。'] : ['- OB・池の記録はありません。']; })());
    add(['家', '自宅', '室内', '部屋'], '家でできる練習', ['- **パットの向き**：1mを、頭を残したまま20球。音を聞くまで動かない。' + S('ken2'), '- **距離感**：丸めた紙を、ごみ箱に投げる。強さを合わせる感覚がつく。' + S('ino6'), '- **素振り**：両足をそろえて、7割の力で20回。', '- **構え**：床の線に合わせて立ち、向きを10回作り直す。', c.bad.length ? '- いまの課題は「' + c.bad[0].title + '」。素振りのときに思い出してください。' : '']);
    T.push({ w: ['80台', '90切り', '90を切', '100切り', '100を切', '目標スコア'], t: goal });
    add(['スコア', '縮め', '何から', '優先', '課題'], 'スコアを縮めるには', c.bad.length ? c.bad.map(function (t, i) { return (i + 1) + '. **' + t.title + '**：' + t.sub + '。'; }).concat(['- 1番目から手をつけるのが、いちばん効く見こみです。']) : ['- 目立って打数を失っている所は、まだ見つかっていません。']);
    var gl = c.gain ? c.gain.rows.slice().sort(function (a, b) { return a.v - b.v; }) : [], sg = function (v) { return (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(1); };
    add(['損得', '目標', String(K.target), 'どこで', 'どこから'], K.target + 'で回る人と比べた損得（推定）', c.gain ? ['- 1ラウンドあたり、合計' + sg(c.gain.total) + '打。'].concat(gl.map(function (r) { return '- ' + r.k + '：' + sg(r.v) + '打'; }), gl[0].v < 0 ? ['- 差がいちばん大きいのは「' + gl[0].k + '」です。'] : []) : ['- 残り距離とライの記録が増えると、答えられるようになります。']);
    add(['得意', 'よかった', '良かった'], '得意なところ', (c.good ? ['- ' + c.good.title + '。' + c.good.sub + '。'] : []).concat(c.clubs.good.map(function (x) { return '- ' + x.club + '：グッド' + P(x.hit, x.n); })).concat(!c.good && !c.clubs.good.length ? ['- 記録が増えると、答えられるようになります。'] : []));
    var bc = group(c.all.filter(function (x) { return x.s.club && x.known; }), function (x) { return x.s.club; });
    Object.keys(bc).slice(0, 20).forEach(function (k) { var l = bc[k], ms = miss(l), w = ms && WHY[ms.k], num = /^(\d+)([WUI°])$/.exec(k), a = [k.toLowerCase()]; if (num && num[2] === 'I') a.push(num[1] + '番', num[1] + 'アイアン'); if (num && num[2] === 'U') a.push(num[1] + 'ユーティリティ'); if (num && num[2] === '°') a.push(num[1] + '度'); if (k === '1W') a.push('ドライバー');
      add(a, k + 'の記録', ['- ' + l.length + '打のうち、グッドは' + Q(good(l), l.length) + '。' + (ms ? '多いミスは' + ms.k + '（' + ms.n + '打）。' : ''), w ? '- **まず確かめる**：' + w.c[0][1] : '', w ? '- **練習**：' + D(w) : '', l.length < K.fewShots ? '- 数が少ないので、参考程度です。' : '']); });
    var mg = group(c.all.filter(function (x) { return x.s.res && WHY[x.s.res]; }), function (x) { return x.s.res; });
    Object.keys(WHY).forEach(function (k) { if (k === 'その他ミス') return; var l = mg[k] || [], q = topKey(l, function (x) { return x.s.club; }), w = WHY[k]; add([k.toLowerCase()].concat(k === '出なかった' ? ['出ない'] : k === 'ダフリ' ? ['ダフる', 'ダフっ'] : []), k, [l.length ? '- ' + c.nR + 'ラウンドで' + l.length + '回。' + (q ? 'いちばん多いのは' + q.k + '（' + q.n + '回）。' : '') : '- このミスの記録はありません。'].concat(w.c.map(function (x, i) { return (i + 1) + '. **考えられる原因**：' + x[0] + '。**確かめ方**：' + x[1]; }), ['- **練習**：' + D(w), '- **目安**：' + w.g])); });
    var used = [menu, cause, plan, goal].concat(T.map(function (t) { return t.t; })).join(''), src = {};
    Object.keys(SRC).forEach(function (k) { if (used.indexOf(S(k)) >= 0) src[k] = { t: SRC[k].t, p: SRC[k].p, u: SRC[k].u }; });
    return { menu: menu, cause: cause, plan: plan, goal: goal, topics: T, src: src };
  }

  function analyze(input) {
    var rounds = (input && input.rounds) || [], all = list(rounds), holes = [];
    rounds.forEach(function (r) { (r.holes || []).forEach(function (h, hi) { holes.push({ h: h, r: r.id, hi: hi }); }); });
    var few = rounds.length < K.fewRounds, gain80 = (function () { var l = LEVEL; LEVEL = (K.line - 68.3) / 22.2; try { return gains(all, holes); } finally { LEVEL = l; } })(), gain = gains(all, holes), th = themes(all, holes, rounds.length), cc = clubChoice(all, input && input.clubs);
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
    var good = goodPoint(th, all), clubs = clubRank(all), advice = null, fl = flow(holes);
    // 相談の答えでつまずいても、分析は出す
    try { if (all.length) advice = advise({ all: all, holes: holes, nR: rounds.length, few: few, th: th, bad: bad, cc: cc, good: good, clubs: clubs, gain: gain, gain80: gain80, flow: fl }); } catch (e) { advice = null; }
    return { few: few, issue: issue, good: good, 'try': tryIt, practice: bad.map(out), clubs: clubs, gain: gain, advice: advice, details: details(all, holes, cc, fl) };
  }

  return { VERSION: VERSION, FORMAT: 1, analyze: analyze };
})();

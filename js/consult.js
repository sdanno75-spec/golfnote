// 集計を、AI に渡す相談の文章にまとめる担当。通信はしない（文章を作るだけ）。
const Consult = (() => {
  // 選べる相談。ここを直せば、AI への頼み方が変わる
  const ASK = {
    '80台を出す': '18ホールで80台（89打以下）を出すのが目標です。80台の人の18ホールの内訳と私の差から逆算して、何を何回変えればよいか（データの数字を根拠に）、ラウンド前に決めておくこと、ラウンド中に考えることと考えなくてよいことを、順番に教えてください。80台の人も、ダブルボギー以上を4回ほど打つ前提で考えてください。',
    '練習メニュー': 'いちばんスコアが縮まる練習を、優先順位をつけて3つまで教えてください。それぞれ、なぜ先にやるのか（データの数字を根拠に）、やり方、回数や時間、できたと言える目安を書いてください。',
    '苦手の原因': '苦手なクラブとミスについて、考えられる原因を可能性の高い順に教えてください。それぞれ、自分で確かめる方法と、直し方を1つずつ書いてください。',
    '攻め方': '次のラウンドで、スコアを崩さないための攻め方を教えてください。基本はパーオン狙い、1回ミスしたらボギーオン狙いに切りかえます。ティーショット、グリーンを狙う打、80ヤード以内、パットに分けて、決めごとの形で書いてください。',
    '自由に聞く': ''
  };
  const pc = (a, b) => b ? Math.round(a / b * 100) + '%（' + a + '/' + b + '）' : '記録なし';
  const sign = n => n > 0 ? '+' + n : String(n);
  function text({ rounds, carry, hand, brain, kind, free, demo }) {
    const k = Stats.summary(rounds), r = Stats.rates(rounds), m = Stats.misses(rounds), fly = Stats.clubs(rounds, carry), L = [];
    const add = (h, rows) => { if (rows.length) L.push('', '## ' + h, ...rows.map(x => '- ' + x)); };
    L.push('あなたはゴルフのコーチです。下の記録を読んで、相談に答えてください。', '', '## 相談', ...[ASK[kind], (free || '').trim()].filter(Boolean));
    if (!ASK[kind] && !(free || '').trim()) L.push('この記録を見て、気づいたことと、次にやるとよいことを教えてください。');
    add('答え方のお願い', ['日本語で、専門用語には短い説明をつける', '記録から言えることと、推測を分けて書く', '数が少ない項目（10打未満）は、たまたまの可能性があると書く', hand + '打ちなので、左右の説明は' + hand + '打ちに合わせる', '足りない情報があれば、最後に質問を3つまでする']);
    add('プレーヤー', [hand + '打ちのアマチュア', '距離の単位はヤード', rounds.length + 'ラウンド分（' + rounds[0].date + (rounds.length > 1 ? ' から ' + rounds.at(-1).date : '') + '）', ...(demo ? ['これはアプリの動きを試すための、架空の記録です'] : [])]);
    add('スコア', [...(k.n ? ['平均 ' + k.avg + '、ベスト ' + k.best + '、平均パット ' + k.putts + '（18ホールそろった' + k.n + '回）'] : []), ...r.par.filter(x => x[1] !== '−').map(x => 'パー' + x[0] + 'の平均 ' + x[1]),
      ...rounds.slice(-5).map(q => { const t = Stats.total(q.holes); return q.date + '　' + t.s + '打（' + sign(t.r) + '）、パット ' + t.putts + (t.n < 18 ? '、' + t.n + 'ホール' : ''); })]);
    add('率', [...r.rows.map(x => x.k + ' ' + pc(x.a, x.b) + '：' + x.note), ...r.nums.map(x => x[0] + ' ' + x[1])]);
    add('クラブごと', Object.keys(m.used).sort((a, b) => m.used[b] - m.used[a]).map(c => { const q = Stats.misses(rounds, c), f = fly[c]; return c + '：グッドショット ' + pc(q.good, q.n) + (carry[c] > 0 ? '、ふだんのキャリー ' + carry[c] : '') + (f ? '、実際の平均 ' + f.avg + '（転がり込み、' + f.n + '打）' : '') + (q.rows.length ? '、ミスは ' + q.rows.slice(0, 4).map(x => x.k + x.n).join('・') : ''); }));
    add('ミス全体（当たりを記録した' + m.n + '打のうち）', m.rows.map(x => x.k + ' ' + x.n + '回、多いクラブは' + x.club));
    const pm = Stats.puttMisses(rounds);
    if (pm.n) add('パットのミス（最後の1打より前の、振り返った' + pm.n + '回のうち）', ['狙いどおりに打てた ' + pm.good + '回', ...pm.rows.map(x => x.k + ' ' + x.n + '回、うち1回目のパットで' + x.first + '回')]);
    const pd = Stats.puttDist(rounds);
    if (pd.length) add('距離ごとのパット（メートル）', pd.map(x => x.k + '：入った ' + pc(x.a, x.b) + (x.rest ? '、外れた後に残った距離の平均 ' + x.rest + 'm' : '') + (x.f ? '、1回目だった' + x.f + 'ホールのうち3パット以上 ' + x.t : '')));
    if (brain?.gain) add(brain.gain.target + 'で回る人と比べた、1ラウンドあたりの損得（アプリの推定。マイナスが損）', [...brain.gain.rows.map(x => x.k + ' ' + (x.v > 0 ? '+' : '') + x.v), '合計 ' + brain.gain.total]);
    if (brain) add('アプリの自動分析（参考）', [brain.issue && '次の課題：' + brain.issue.title + '。' + brain.issue.sub, ...brain.practice.map((p, i) => '優先順位' + (i + 1) + '：' + p.title + '。' + p.sub + '。' + p.text)].filter(Boolean));
    if (kind === '80台を出す' && brain?.advice?.goal) L.push('', '## アプリの計算（参考。このまま写さず、考える材料にしてください）', plain(brain.advice.goal).replace(/^## /gm, '### '));
    if (rounds.length === 1) add('全ホールの記録（残り距離・ライ・クラブ・当たり）', rounds[0].holes.map((h, i) => h.shots.length ? (i + 1) + '番 パー' + h.par + '、スコア ' + (Stats.score(h) ?? '途中') + '、パット ' + (h.putts ?? '−') + ([...Stats.putts(h), ...Stats.puttD(h)].some(p => p) ? '（' + Stats.putts(h).map((p, i) => (i + 1) + '回目 ' + (Stats.puttD(h)[i] ? Stats.puttD(h)[i] + 'm ' : '') + (p || '未入力')).join('、') + '）' : '') + '：' + h.shots.map(s => [s.d != null ? s.d + 'y' : '', s.lie, s.club, s.res, s.al && '構えが' + s.al + '向き', s.ob && 'OB・池'].filter(Boolean).join(' ')).join(' → ') : '').filter(Boolean));
    add('記録の決まり', ['グッドショットかどうかは、本人の感覚', (pd.length ? 'パットの距離は、打つ前のカップまでの目測（メートル）。入った割合に、OKにした打は入れていない。' : 'パットの距離は記録していない。') + '風、傾斜の向き、スイングの映像も記録していない', 'パットの「読み間違い」は曲がる向きを逆に読んだこと、「読みが甘い」は曲がり幅の見積もりが足りなかったこと、「OK」は最後の1打を入れたことにしたもの', '「出なかった」は、バンカーから出なかった打', '構えの向き（アライメント）は、目標に対して体が向いていた側']);
    return L.join('\n');
  }
  // 内蔵AI：頭脳が作った答えから、聞かれたことに合うものを選ぶ。通信はしない
  const PLAN = { '80台を出す': 'goal', '練習メニュー': 'menu', '苦手の原因': 'cause', '攻め方': 'plan' };
  function local(advice, kind, free) {
    if (PLAN[kind]) return advice[PLAN[kind]] || '## この相談には、新しい頭脳がいります\n- 設定の「新しい頭脳があるか確認」を押して、更新してください。';
    const q = String(free || '').normalize('NFKC').toLowerCase(), hit = [];
    // 当てはまった言葉が長い項目から3つまで。「7番」と「17番」のような取りちがえを避けるため、数字の続きは見ない
    for (const t of advice.topics) { const n = Math.max(0, ...t.w.map(w => { const k = w.normalize('NFKC').toLowerCase(); for (let i = q.indexOf(k); i >= 0; i = q.indexOf(k, i + 1)) if (!(/^\d/.test(k) && /\d/.test(q[i - 1] || '')) && !(/\d$/.test(k) && /\d/.test(q[i + k.length] || ''))) return k.length; return 0; })); if (n) hit.push([n, t.t]); }
    if (hit.length) return hit.sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => x[1]).join('\n');
    if (/練習|メニュー/.test(q)) return advice.menu; if (/原因|なぜ|苦手|どうして/.test(q)) return advice.cause; if (/攻め|戦略|作戦|マネジメント/.test(q)) return advice.plan;
    return '## この聞き方には、まだ答えられません\n- 内蔵AIは、記録から計算して決まった形で答えます。文章の意味は読み取れません。\n- 「パット」「バンカー」「アプローチ」「7番」「スライス」「家でできる練習」のような言葉を入れて、聞いてみてください。\n- くわしい相談は、上で「Gemini」に切りかえると聞けます。';
  }
  // 答えの中の [[?名前]] は「?」のしるし。コピーや Gemini に渡すときは外す
  const plain = t => String(t).replace(/\[\[\?\w+\]\]/g, '');
  return { ASK, text, local, plain };
})();
if (typeof module !== 'undefined') module.exports = Consult;

// 画面と入力の担当
const APP_VERSION = '1.21.0'; // アプリの名前を変えるときは index.html と manifest.json も直す
const APP_NAME = 'The 19th';
{
const MASTER = ['1W','3W','4W','5W','7W','9W','2U','3U','4U','5U','6U','4I','5I','6I','7I','8I','9I','PW','UW','SW','48°','50°','52°','54°','56°','58°','60°'];
const AVG = { '1W':215,'3W':195,'4W':187,'5W':180,'7W':172,'9W':163,'2U':190,'3U':185,'4U':175,'5U':170,'6U':160,'4I':168,'5I':160,'6I':150,'7I':140,'8I':130,'9I':120,'PW':110,'UW':100,'SW':80,'48°':108,'50°':100,'52°':93,'54°':85,'56°':78,'58°':70,'60°':62 };
const CUT = { 'ダフリ':.4,'トップ':.5,'テンプラ':.6,'シャンク':.3 };
const RUN = { W: 12, U: 8, I: 6 }; // 転がりの見込み（ヤード）。残り距離の最初の数字を出すためだけに使う
const APPROACH = 80; // 残りがこの距離（ヤード）以下なら、アプローチ用のミスを出す
const LEFT = { 'グッド':.2,'チャックリ':.7,'だるま落とし':.7,'トップ':.4,'シャンク':.8,'ショート':.25,'オーバー':.3 }; // 短い打の後に残る割合の見込み
const app = document.getElementById('app');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const but = (a, v, html, c = '') => `<button data-a="${a}" data-v="${esc(v)}" class="${c}">${html}</button>`;
const rel = n => n > 0 ? '+' + n : n === 0 ? '±0' : '−' + -n;
const mark = h => { const d = Stats.score(h) - h.par; return d < 0 ? 'b1' : d === 1 ? 'o1' : d > 1 ? 'o2' : ''; };
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
// 「?」を押すと出る説明。[見出し, 文または［言葉, 意味］…]
const TIPS = {
  'スコア': ['スコアの見方', '平均スコア・ベスト・平均パットは、18ホールそろったラウンドだけで計算します。', 'パー3・4・5の平均は、終わったホールすべてで計算します。', 'ラウンドを押すと、記録を見られます。'],
  '率': ['率の見方', ['パーオン', 'パーより2つ少ない打数までに、グリーンに乗せた'], ['ボギーオン', 'パーより1つ少ない打数までに乗せた。パーオンも含む'], ['フェアウェイキープ', 'パー4・5で、2打目がフェアウェイか花道だった'], ['寄せワン', 'パーオンを逃しても、パー以下で上がった'], ['アプローチ', '残り80y以下から、1打で乗せた。バンカーは入れない'], ['バンカー脱出', 'バンカーに入ったうち、1打で出た'], ['サンドセーブ', 'グリーン周りのバンカーから、パットも入れて2打以内で上がった'], ['3パット', '3パット以上したホール。少ないほど良い'], '行を押すとホールが並びます。色の付いたホールが、当てはまったホールです。新しい54件まで出ます。'],
  'ミス': ['ミスの見方', 'グッド率は、当たりを記録した打のうち、グッドショットの割合です。', '割合は、当たりを記録した打のうち、そのミスが出た割合です。1打でミスとOBが重なると、両方に数えます。', '行を押すと、そのミスをした打が新しい順に12件まで出ます。'],
  '飛距離': ['飛距離の見方', ['平均', '転がりも含む、実際の距離。グッドショットのうち、残りが設定キャリーの8割以上の打だけで計算'], ['設定キャリー', '設定で入れた、転がりを含まない距離'], 'ティーショットは、「今日の距離」を直していなければ、カードの距離から計算します。'],
  clubs: ['得意・苦手の決め方', 'グッドショットの割合を、自分の全クラブの平均と比べています。ミスとOB・池は、どちらも「グッドではない」と数えます。', 'グリーン周りのバンカーは、クラブの得意・苦手に入れず、別に数えます。', '5打以上打ったクラブだけが対象です。打数が少ないクラブは、たまたまの結果で上位に来ないように、少し平均に寄せて比べます。', '行を押すと、もとになった打が出ます。'],
  gain: ['損得の見方', '目指すスコアで回る人なら、そこから平均あと何打で上がるか。それを1打ごとに比べて、足したものです。', ['マイナス', '目標の人より多くかかった打数'], ['プラス', '目標の人より少なくすんだ打数'], '例：残り150yから打って、林に入ると大きなマイナス、花道なら小さなマイナスになります。', '目標の人の数字は、PGAツアーと、90で回る人の研究（ブローディ教授）の間をとった推定です。', 'パットの距離が未入力のホールは、寄せの後は3m、ほかは6mとみなしています。'],
  practice: ['優先順位の決め方', '1打ごとの損得を足して、多く失っている順に並べています。目標のスコアで回る人と比べた、推定です。', '残り距離やライの未入力が多いときは、ミスの種類ごとの目安を使います。', '「85で回る人は○%」の数字は、ゴルフの計測機器 Shot Scope が集めたアマチュアの記録と、ブローディ教授の論文から取りました。「推定」は、近い数字から見積もったものです。', '「まだ参考程度」は、数が少なく、たまたまの可能性があるものです。'],
  details: ['くわしい数字', ['番手選び', 'グッドショットだけで、設定キャリーが残り距離に足りていたかを比べる'], ['ミス', 'グッド以外の打と、OB・池'], '割合の右の数字は「当てはまった数／全体の数」です。'],
  sand: ['バンカーの入れ方', ['出なかった', '押すと1打と数え、同じ距離とクラブで次の打を用意します。出るまで、1打につき1回押すだけです'], ['ナイスアウト', 'うまく出た打。グッドショットとして数えます'], ['ショート・オーバーなど', '出たけれど、思った所に行かなかった打'], '打ち直しでクラブを替えたときは、下の「クラブ変更」を押します。'],
  ask: ['AIに相談する', ['内蔵AI', 'このiPhoneの中だけで計算します。記録をどこにも送らず、圏外でも、鍵がなくても、すぐ答えます。決まった考え方で答えるので、自由な文章は苦手です。答えの中の「?」を押すと、その助言の元になった研究や統計を見られます。「?」のない練習や直し方は、一般的な教え方です'], ['Gemini', '集計を文章にまとめて、GoogleのAIに送ります。文章の意味まで読んで答えます。電波と鍵がいります'], 'Geminiに渡るのは、日付、スコア、集計、クラブの距離と、書いた相談です。押したときだけ送り、名前とコース名は入りません。', 'ClaudeやChatGPTに聞きたいときは、「渡す文章・ほかのAIアプリ」から渡せます。', '最後のやりとりは、圏外でも読み返せます。', 'AIの答えは、まちがうことがあります。試すかどうかは、自分の感覚と合わせて決めてください。'],
  res: ['当たりの入れ方', 'アライメント（構えの向き）のズレとOB・池は、当たりより先に押します。', '当たりを押すと、次へ進みます。'],
  sum: ['記録の直し方', '打やパットを押すと、そこだけ直せます。', 'パット数がちがうときは「パットを直す」を押します。'],
  putt: ['パットの振り返り方', ['読み間違い', '曲がる向きを、逆に読んだ'], ['読みが甘い', '向きは合っていたが、曲がり幅が足りなかった'], ['距離感ミス', '強すぎた、または弱すぎた'], ['インパクトミス', '芯を外した、押し出した、引っかけた'], ['アライメントミス', '構えた向きが、狙いより左・右にずれていた'], '当てはまるものが2つあるときは、大きいほうを1つ選びます。', '「グッドパット」は、狙いどおりに打てたパットです。入らなくても選べます。', '最後の1打は、カップインかOKを選びます。OKの1打も、パット数に入れておきます。'],
  talk: ['話して入れる', '1ホール分を、打った順にまとめて話します。クラブ、残り距離、ボールの場所、当たり、パットの順だと伝わりやすくなります。', '話せるのは、キーボードのマイクです。キーボードを英語にしていると、うまく聞き取れません。', '「記録の形にする」を押すと、文章とホールの距離、使うクラブをGoogleのAI「Gemini」に送ります。押したときだけ送ります。', '圏外では記録の形にできません。文章は残るので、電波のある所で続けられます。', '保存を押すまで、記録には入りません。保存したあとも「1つ戻す」で元に戻せます。'],
  pdist: ['パットの距離', '打つ前の、ボールからカップまでの距離です。目測か歩数で十分です。1歩を1mと数えると早く測れます。', '目盛りを左右に動かすか、下のボタンで合わせます。50cmきざみです。', '分からないときは「飛ばす」を押します。', '毎回聞かれるのが面倒なときは、設定の「パットの距離」で止められます。'],
  puttd: ['距離ごとのパットの見方', ['入った', '入った数／打った数。OKにした打は、入ったかどうか分からないので数えない'], ['残り', '外れた後に、カップまで残った距離の平均'], ['3パット', '1回目がその距離だったホールのうち、3パット以上した割合']],
  puttm: ['パットのミスの見方', '最後の1打（カップイン・OK）より前のパットのうち、振り返りを入れたものだけを数えています。', ['グッド率', '振り返ったパットのうち、グッドパットの割合'], ['1回目', 'その回数のうち、最初のパットで出た回数'], '行を押すと、新しい順に12件まで出ます。'],
  edit: ['コースの入れ方', 'スコアカードの数字を入れます。パーは押すと 3・4・5 と変わります。', '入れるたびに保存されます。'],
  backup: ['バックアップ', '記録は、このiPhoneの中だけにあります。ホーム画面のアイコンを消すと記録も消えるので、消す前に必ず書き出してください。', 'Safariのままで使うと、しばらく使わない間に記録が消えることがあります。共有ボタンの「ホーム画面に追加」から使ってください。'],
  carry: ['番手のキャリー', '転がりを含まない、ふだんの距離です。', '残り距離の見込み、飛距離の平均、分析の番手選びに使います。'],
  brain: ['頭脳とは', '分析の考え方だけを入れたファイルです。入れかえても、記録は変わりません。', '新しい頭脳は、試し運転に合格したときだけ入れかわります。'],
  demo: ['見本データ', '架空の8ラウンドで、集計と分析を試せます。自分の記録には混ざりません。']
};
const tip = k => `<button type="button" class="tp" data-a="tip" data-v="${k}" aria-label="${TIPS[k][0]}の説明"><i>?</i></button>`;
function showTip(k) {
  const [h, ...a] = TIPS[k], d = document.createElement('div'); d.className = 'pop'; d.dataset.a = 'untip'; d.setAttribute('role', 'dialog');
  d.innerHTML = `<div><h2>${h}</h2>${a.map(x => Array.isArray(x) ? `<p><b>${x[0]}</b>${ph(x[1])}</p>` : `<p>${ph(x)}</p>`).join('')}<button type="button" data-a="untip">閉じる</button></div>`; app.append(d); d.querySelector('button').focus({ preventScroll: true });
}
// 助言の「?」：答えと一緒に取ってある出どころを出す
function showSrc(v) {
  const [i, k] = v.split(':'), s = ai.talk[i]?.src?.[k]; if (!s) return;
  const d = document.createElement('div'); d.className = 'pop'; d.dataset.a = 'untip'; d.setAttribute('role', 'dialog');
  d.innerHTML = `<div><h2>${esc(s.t)}</h2>${s.p.map(x => `<p><b>${esc(x[0])}</b>${ph(x[1])}</p>`).join('')}${s.u ? `<p><a href="${esc(s.u)}" target="_blank" rel="noopener noreferrer">元の記事を開く</a></p>` : ''}<button type="button" data-a="untip">閉じる</button></div>`; app.append(d); d.querySelector('button').focus({ preventScroll: true });
}
const hideTip = () => document.querySelector('.pop')?.remove();
// 言葉の途中で改行しないよう、切れ目にだけ改行の候補を入れる（CSS の .ph と組で使う）
const ph = t => '<span class="ph">' + esc(t).replace(/([、。・）]|[ぁ-ん]*[のでをにはがともら])(?=[^ぁ-ん、。・）])/g, '$1<wbr>') + '</span>';
const mdEn = s => { const [y, m, d] = s.split('-'); return `${+d} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[m - 1]} ${y}`; };
const md = s => { const [y, m, d] = s.split('-'); return `${+y}/${+m}/${+d}`; };
const newId = p => p + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);

let set = Store.settings(), scr = 'top', tab = 'スコア', span = '全部', mclub = '', sheet = null, bar = null, toastT = 0, cut = false; // cut … 消すラウンドを選んでいる間
let R = null, U = null, live = false, back = 'top';           // 開いているラウンドと、その入力状態
let ana = { scope: '最新' }, ed = null, own = {}, courseSel = null, newBrain = null, swWait = null;

let ask = { kind: '練習メニュー', free: '' }; // AI への相談
const askText = () => { const all = pool(); return Consult.text({ rounds: ana.scope === '最新' ? all.slice(-1) : all, carry: set.carry, hand: set.hand, brain: ana.res, kind: ask.kind, free: ask.free, demo: !!demo }); };
const copyAsk = () => copyText(askText(), 'コピーしました。Claude や ChatGPT を開いて、貼り付けてください。');
async function copyText(t, done) {
  try { await navigator.clipboard.writeText(t); }
  catch { const x = document.createElement('textarea'); x.value = t; x.style.cssText = 'position:fixed;top:0;opacity:0'; document.body.append(x); x.select(); const ok = document.execCommand('copy'); x.remove(); if (!ok) return toast('コピーできませんでした。文章を長押ししてコピーしてください。', 6000); }
  toast(done, 5000);
}

let ai = { talk: [], busy: 0, err: null, more: '' }; // アプリの中での AI とのやりとり。busy は順番の番号（0 は待っていない）
let aiNo = 0;
const loadTalk = () => { const t = demo ? null : Store.get('aitalk'); ai = { talk: Array.isArray(t) ? t.filter(x => x && typeof x.text === 'string' && (x.who === 'me' || x.who === 'ai')) : [], busy: 0, err: null, more: '' }; };
// だれに聞くか。選んでいなければ、鍵があるときは Gemini、ないときは内蔵AI
const inner = () => set.aiMode ? set.aiMode === 'in' : !Store.get('aikey');
// 内蔵AI：頭脳の答えを選んで出すだけ。通信しない
function runLocal(kind, free) {
  aiNo++; ai.busy = 0; ai.err = null; const a = ana.res?.advice;
  if (!a) ai.err = ana.res ? { kind: 'brain', message: 'いまの頭脳は、相談に答えられません。頭脳を新しくしてください。' } : ana.err ? { kind: 'other', message: '頭脳が動いていないため、答えられません。分析の画面を開き直してください。' } : { kind: 'other', message: '計算の途中です。もう一度押してください。' };
  else { ai.talk.push({ who: 'ai', text: Consult.local(a, kind, free), src: a.src, by: 'in' }); ai.more = ''; if (!demo && !Store.set('aitalk', ai.talk)) toast('答えを保存できませんでした'); }
  toAnswer();
}
const toAnswer = () => setTimeout(() => (document.querySelector('.box.wait,.box.bad') || document.getElementById('lastq'))?.scrollIntoView({ block: (ai.busy && !ai.live) || ai.err ? 'center' : 'start' }), 0);
async function runAi() {
  const no = ++aiNo, d = demo, t0 = Date.now(); let first = 0, tick = 0; ai.busy = no; ai.err = null; ai.live = ''; ai.stop = new AbortController(); toAnswer();
  // 書けた所から順に見せる。画面全体は書き直さず、答えの所だけを直す
  const on = t => {
    if (ai.busy !== no || d !== demo) return; const begin = !ai.live; ai.live = t; first ||= Date.now() - t0;
    if (begin) { if (scr === 'ask') { draw(); toAnswer(); } return; }
    if (!tick) tick = setTimeout(() => { tick = 0; const e = document.getElementById('live'); if (e && ai.busy === no) e.innerHTML = Ai.html(ai.live); }, 80);
  };
  let out, err; try { out = await Ai.send(Store.get('aikey'), ai.talk.map(({ src, ...t }) => ({ ...t, text: Consult.plain(t.text) })), undefined, { on, stop: ai.stop.signal }); } catch (e) { err = e; }
  clearTimeout(tick);
  if (ai.busy !== no || d !== demo) return;          // やめたあと、または画面を移ったあとの返事は使わない
  ai.busy = 0; if (err) { if (!err.kind) console.error(err); ai.err = err.kind ? err : { kind: 'other', message: 'うまく動きませんでした。もう一度押してください。' }; }
  else { ai.talk.push({ who: 'ai', text: out.text, sec: [first, Date.now() - t0].map(x => Math.round(x / 100) / 10) }); ai.more = ''; if (!demo && !Store.set('aitalk', ai.talk)) toast('答えを保存できませんでした'); }
  if (scr === 'ask') { const p = document.querySelector('.pg'), y = p?.scrollTop; draw(); if (err) toAnswer(); else if (document.querySelector('.pg')) document.querySelector('.pg').scrollTop = y; } else if (!err) toast('AIの答えが届きました。「AIに相談」で見られます。', 5000);
}

// 見本モード：架空のラウンドを見るだけ。保存も変更もしない
let demo = null, want = 'data'; // want＝見本を開いたら、どちらの画面を出すか
const pool = () => demo || Store.rounds().filter(r => r.endedAt);
const findR = id => demo ? demo.find(r => r.id === id) : Store.round(id);

// 話して入れる（1ホール分）。say＝文章は h.talk に残す。d＝AIが直した下書き（保存を押すまで記録に入れない）
let voice = null, voiceNo = 0, keyFrom = 'ask';
const waiting = h => !!h.talk && !h.talkDone;
const voiceCtx = h => ({ par: h.par, yd: firstD(h), hand: R.hand, clubs: set.clubs, all: MASTER, had: voice.redo ? [] : h.shots });
async function runVoice() {
  const h = hole(), v = voice, no = ++voiceNo, ctx = voiceCtx(h); v.busy = true; v.err = null;
  let d, err; try { d = Voice.parse((await Ai.send(Store.get('aikey'), [{ who: 'me', text: Voice.prompt(h.talk, ctx) }], undefined, { rule: Voice.RULE, wait: 20 })).text, ctx); if (!d.shots.length && d.putts == null) throw Error('空'); } catch (e) { err = e; }
  if (voice !== v || no !== voiceNo) return;   // やめたあとの返事は使わない
  v.busy = false; if (err) v.err = err.kind ? err : { kind: 'form', message: '記録の形にできませんでした。クラブと当たりを、打った順に話してみてください。' }; else v.d = d;
  if (scr === 'talk') draw();
}

/* ---------- ラウンドの読み書き ---------- */
const hole = () => R.holes[U.h], st = () => U.hs[U.h];
const firstD = h => h.today ?? h.yd;
function guess(h) {
  const s = h.shots.at(-1); if (!s || s.d == null) return 100; if (s.ob) return s.d;
  if (s.d <= APPROACH) return Math.max(3, Math.round(s.d * (LEFT[s.res] ?? .3)));
  return Math.max(5, Math.round(Math.abs(s.d - (own[s.club] || (set.carry[s.club] > 0 ? set.carry[s.club] + (/^\d+[WUI]$/.test(s.club) ? RUN[s.club.slice(-1)] : 2) : 0) || AVG[s.club] || s.d * .6) * (CUT[s.res] || 1)) / 5) * 5);
}
const blank = (h) => h.shots.length ? { lie: null, d: guess(h) } : { lie: 'ティー', d: firstD(h) };
function defaultState(h) {
  if (h.putts != null) return { step: 'sum', cur: {} };
  if (h.shots.length) return { step: 'lie', cur: blank(h) };
  return h.yd == null ? { step: 'setup', cur: { d: 350, par: h.par } } : { step: 'club', cur: blank(h) };
}
function open(r, isLive, h, from) {
  R = r; live = isLive; back = from; sheet = null;
  const s = isLive ? Store.get('ui.' + r.id) : null;
  U = s && Array.isArray(s.hs) && s.hs.length === 18 && s.hs.every(x => x && V[x.step] && x.cur) ? s : { h: 0, hs: r.holes.map(defaultState), hist: [] };
  if (!Array.isArray(U.hist)) U.hist = [];
  if (!(U.h >= 0 && U.h < 18)) U.h = 0;
  if (h != null) { U.h = h; }
  own = Object.fromEntries(Object.entries(Stats.clubs(Store.rounds().filter(x => x.endedAt && !x.sample), set.carry)).filter(([, v]) => v.n >= 5).map(([k, v]) => [k, v.avg]));
  scr = 'round';
}
function persist() {
  if (demo) return;
  const ok = Store.saveRound(R) && (!live || Store.set('ui.' + R.id, U));
  if (!ok) toast('保存できませんでした。iPhoneの空きを確かめ、設定からバックアップしてください。', 6000);
}
const liveRound = () => { const id = Store.get('current'), r = id && Store.round(id); return r && !r.endedAt ? r : null; };
const remember = () => { U.hist.push({ h: U.h, hole: JSON.stringify(hole()), s: JSON.stringify(st()) }); if (U.hist.length > 40) U.hist.shift(); };

/* ---------- 1打の流れ ---------- */
const go = s => { st().step = s; };
function fresh() { st().cur = blank(hole()); go(hole().shots.length ? 'lie' : hole().yd == null ? 'setup' : 'club'); if (st().step === 'setup') st().cur = { d: 350, par: hole().par }; }
function finish() {
  const h = hole(), s = st(), c = s.cur, x = { lie: c.lie ?? null, d: c.d ?? null, club: c.club ?? null, res: c.res ?? null, al: c.al ?? null, ob: !!c.ob, by: 'tap' };
  if (s.edit != null) { h.shots[s.edit] = { ...h.shots[s.edit], ...x }; s.edit = null; s.cur = {}; return go('sum'); }
  h.shots.push(x);
  if (h.putts != null) { s.cur = {}; return go('sum'); }
  // バンカーから出なかった：同じ場所・距離・クラブで次の打を用意し、当たりだけ聞く
  if (x.res === '出なかった' && x.lie === 'バンカー' && !x.ob) { s.cur = { lie: x.lie, d: x.d, club: x.club }; return go('res'); }
  fresh();
}
// いまの打の前に、続けてバンカーから出なかった回数
const stuck = () => { const h = hole(), s = st(); let n = 0; if (s.edit == null && s.cur.lie === 'バンカー') for (let i = h.shots.length - 1; i >= 0 && h.shots[i].res === '出なかった'; i--) n++; return n; };
const nextPutt = () => { const s = st(); if (s.cur.one || !(s.cur.i < hole().putts - 1)) { s.cur = {}; go('sum'); } else askPutt(s.cur.i + 1); };
// パットを1打ずつ聞く。距離 → 振り返り。はじめの目安は、入れてあればその数字、なければ1回目7m（1パットなら2m）、2回目から1m
const askPutt = (i, one) => { const h = hole(); st().cur = { i, d: Stats.puttD(h)[i] ?? (i ? 1 : h.putts > 1 ? 7 : 2), ...(one ? { one } : {}) }; go(set.puttDist === false ? 'putt' : 'pdist'); };
const act = {
  reclub: () => go('club'),
  lie: v => { st().cur.lie = v; go('dist'); },
  drop: () => { hole().adj++; st().cur.lie = '特設ティー'; go('dist'); },
  green: () => go('putts'),
  dist: () => go('club'),
  club: v => { st().cur.club = v; go('res'); },
  al: v => { const c = st().cur; c.al = c.al === v ? null : v; },
  ob: () => { st().cur.ob = !st().cur.ob; },
  res: v => { st().cur.res = v; finish(); },
  // パット数を入れたら、1打ずつ振り返る。スコアはこの時点で決まるので、途中でやめてもよい
  putts: v => { const h = hole(), n = +v, old = Stats.putts(h), far = Stats.puttD(h); h.putts = n; h.puttD = Array.from({ length: n }, (_, i) => far[i] ?? null); h.puttLog = Array.from({ length: n }, (_, i) => i < n - 1 && i < old.length - 1 ? old[i] : null); n ? askPutt(0) : (st().cur = {}, go('sum')); },
  pdist: () => { const h = hole(), c = st().cur; h.puttD = Stats.puttD(h); h.puttD[c.i] = c.d; go('putt'); },
  putt: v => { const h = hole(); h.puttLog = Stats.putts(h); h.puttLog[st().cur.i] = v; nextPutt(); },
  pedit: v => askPutt(+v, true),
  par: v => { st().cur.par = +v; },
  setup: () => { // 初めてのコース：カードのヤードとして覚える
    const h = hole(), c = st().cur; h.par = c.par; h.yd = c.d;
    const k = Store.courses().find(x => x.id === R.courseId), t = k && k.tees.find(x => x.name === R.tee);
    if (t) { k.par[U.h] = h.par; t.yd[U.h] = h.yd; Store.saveCourse(k); }
    fresh();
  },
  today: () => { // 今日の距離：この日の記録だけに使う
    const h = hole(), s = st(), c = s.cur; h.par = c.par; h.today = c.d; if (h.yd == null) h.yd = c.d;
    if (h.shots[0] && h.shots[0].lie === 'ティー') h.shots[0].d = c.d;
    Object.assign(s, s.kept); delete s.kept; if (!h.shots.length && s.cur.lie === 'ティー') s.cur.d = c.d;
    if (s.step === 'setup') fresh();
  },
  skip: () => {
    const h = hole(), s = st();
    ({ lie: () => go('dist'), dist: () => { s.cur.d = null; go('club'); }, club: () => go('res'), res: finish, putts: () => go('sum'), pdist: () => go('putt'), putt: nextPutt,
      setup: () => { s.cur = { lie: 'ティー', d: null }; go('club'); }, today: () => { Object.assign(s, s.kept); delete s.kept; } })[s.step]?.();
  },
  edit: v => { const s = st(), h = hole(); if (!h.shots[v]) return; s.edit = +v; s.cur = { ...h.shots[v] }; go(+v ? 'lie' : 'club'); },
  del: () => { const s = st(); hole().shots.splice(s.edit, 1); s.edit = null; s.cur = {}; go('sum'); },
  add: () => fresh(),
  more: () => go('putts'),
  adj: v => { if (Stats.pen(hole()) + +v >= 0) hole().adj += +v; },
  next: () => { if (U.h < 17) U.h++; else { const o = R.holes.findIndex(h => h.putts == null); if (o >= 0) U.h = o; else if (live) sheet = 'end'; } }
};

/* ---------- 画面の移動など（取り消しの対象にしない） ---------- */
const nav = {
  undo: () => { const x = U.hist.pop(); if (!x) return; U.h = x.h; const say = R.holes[x.h].talk, h = R.holes[x.h] = JSON.parse(x.hole); if (say && h.talk !== say) { h.talk = say; h.talkDone = false; } U.hs[x.h] = JSON.parse(x.s); persist(); },
  hole: v => { U.h = +v; sheet = null; if (live) persist(); },
  sumview: () => { const s = st(); if (s.step === 'sum' || s.step === 'today' || s.edit != null || !hole().shots.length) return; remember(); s.cur = {}; go('sum'); persist(); },
  info: () => { const s = st(), h = hole(); if (s.step === 'today' || s.step === 'setup') return; remember(); s.kept = { step: s.step, cur: s.cur }; s.cur = { d: firstD(h) ?? 350, par: h.par }; s.step = 'today'; persist(); },
  pm: v => { const c = st().cur; if (st().step === 'pdist') { c.d = Math.max(.5, Math.min(40, c.d + +v)); return; } c.d = Math.max(1, Math.min(700, (c.d ?? guess(hole())) + +v)); },
  pause: () => { sheet = null; if (live) persist(); const f = back; R = null; scr = f; if (f === 'ana') analyze(); },
  talk: v => { if (demo) return; if (v !== '' && v != null) U.h = +v; sheet = null; const h = hole(); voice = { redo: h.putts != null || !!h.talkDone, busy: false, err: null, d: null }; scr = 'talk'; },
  talkback: () => { voiceNo++; if (voice.d) { voice.d = null; return; } voice = null; scr = 'round'; },
  talkmode: v => { voice.redo = v === '1'; },
  talkgo: () => { if (voice.busy) return; if (!hole().talk?.trim()) return toast('先に、1ホール分を話してください'); runVoice(); },
  talkstop: () => { voiceNo++; voice.busy = false; },
  talklater: () => { voiceNo++; voice = null; scr = 'round'; if (U.h < 17) U.h++; persist(); toast('文章を残しました。あとで、右上のスコアから記録にできます。', 5000); },
  talkdel: v => { voice.d.shots.splice(+v, 1); }, talkadd: () => { voice.d.shots.push({ lie: null, d: null, club: null, res: null, al: null, ob: false, by: 'tap' }); },
  talksave: () => { // ここで初めて記録に入る。「1つ戻す」で元に戻せる
    remember(); const h = R.holes[U.h] = Voice.merge(hole(), voice.d, voice.redo); h.talkDone = true; U.hs[U.h] = defaultState(h); voice = null; scr = 'round'; persist(); toast('記録に入れました');
  },
  card: () => { sheet = 'card'; }, close: () => { sheet = null; },
  endask: () => { sheet = 'end'; }, delask: v => { sheet = { del: v || R.id }; }, halt: () => { sheet = 'halt'; }, cut: () => { cut = !cut; },
  end: () => { R.endedAt = Date.now(); Store.saveRound(R); Store.del('ui.' + R.id); Store.del('current'); sheet = null; live = false; scr = 'done'; },
  delround: () => {
    if (demo) return; const id = sheet.del, stop = live && R?.id === id, kept = Store.delRound(id);
    if (stop) { live = false; scr = 'top'; } else { scr = 'data'; tab = 'スコア'; }
    R = null; sheet = null; cut = cut && pool().length > 0;
    toast((stop ? 'ラウンドを中止しました。' : 'ラウンドを消しました。') + (kept ? '30日以内なら、Settings から元に戻せます。' : ''), 5000);
  },
  untrash: v => { toast(Store.unTrash(v) ? '元に戻しました。「スコアとデータ」で見られます。' : '元に戻せませんでした', 4000); },
  trashask: () => { sheet = 'trash'; }, trashall: () => { Store.emptyTrash(); sheet = null; toast('完全に消しました'); },
  demo: v => { demo = structuredClone(makeSampleRounds()); sheet = null; ana.scope = '全部'; scr = v === 'ana' ? 'ana' : 'data'; if (scr === 'ana') analyze(); },
  lockend: () => { nav.resume(); sheet = 'end'; },
  resume: () => { const r = liveRound(); if (r) open(r, true, null, 'top'); },
  go: v => { cut = false; if (v === 'key') keyFrom = scr === 'talk' ? 'talk' : scr === 'key' ? keyFrom : 'ask'; if (v === 'top') demo = null; if ((v === 'data' || v === 'ana') && !demo && liveRound()) { want = v; sheet = 'lock'; return; } if (v === 'ask' && scr === 'ana' && !ai.busy) loadTalk(); scr = v; if (v === 'ana') analyze(); },
  tab: v => { tab = v; }, span: v => { span = v; }, mclub: v => { mclub = v; },
  pick: v => { courseSel = v; sheet = 'tee'; },
  start: v => {
    const c = Store.courses().find(x => x.id === courseSel), t = c && c.tees[+v]; if (!t) return;
    const old = liveRound(); if (old) { old.endedAt = Date.now(); Store.saveRound(old); Store.del('ui.' + old.id); }
    const r = { id: newId('r'), v: Store.FORMAT, date: today(), course: c.name, courseId: c.id, tee: t.name, hand: set.hand, startedAt: Date.now(), endedAt: null, updatedAt: 0, holes: c.par.map((par, i) => ({ par, yd: t.yd[i], today: null, shots: [], putts: null, adj: 0 })) };
    if (!Store.saveRound(r) || !Store.set('current', r.id)) return toast('保存できないため、始められません。iPhoneの空きを確かめてください。', 6000);
    open(r, true, 0, 'top'); persist();
    navigator.storage?.persist?.().catch(() => {});
  },
  newcourse: v => { const n = app.querySelector('#cname')?.value.trim() || 'コース ' + md(today()), c = { id: newId('c'), name: n.slice(0, 40), par: Array(18).fill(4), tees: [{ name: 'レギュラー', yd: Array(18).fill(null) }] }; if (!Store.saveCourse(c)) return toast('保存できませんでした'); if (v === 'now') { courseSel = c.id; nav.start(0); } else { ed = { c, t: 0 }; scr = 'edit'; } },
  editc: v => { ed = { c: Store.courses().find(x => x.id === v), t: 0 }; scr = 'edit'; sheet = null; },
  edpar: v => { const p = ed.c.par; p[v] = p[v] >= 5 ? 3 : p[v] + 1; Store.saveCourse(ed.c); },
  edtee: v => { ed.t = +v; },
  edadd: () => { ed.c.tees.push({ name: 'ティー' + (ed.c.tees.length + 1), yd: Array(18).fill(null) }); ed.t = ed.c.tees.length - 1; Store.saveCourse(ed.c); },
  eddel: () => { sheet = 'delcourse'; },
  eddel2: () => { Store.delCourse(ed.c.id); ed = null; sheet = null; scr = 'new'; toast('コースを消しました'); },
  view: v => { const r = findR(v); if (r) open(r, false, 0, 'data'); },
  ev: v => { const [id, h] = v.split('|'), r = findR(id); if (r) open(r, false, +h, scr); },
  scope: v => { ana.scope = v; analyze(); },
  aiask: () => { if (ai.busy) return; if (ask.kind === '自由に聞く' && !ask.free.trim()) return toast('聞きたいことを書いてください'); const free = inner() && ask.kind !== '自由に聞く' ? '' : ask.free.trim(); ai.talk = [{ who: 'me', text: askText(), show: ask.kind + (free ? '：' + free : ''), kind: ask.kind, free }]; ai.more = ''; if (inner()) runLocal(ask.kind, free); else runAi(); },
  aimode: v => { if (ai.busy) return; set.aiMode = v; Store.saveSettings(set); ai.err = null; },
  ailocal: () => { const t = ai.talk.at(-1); if (!ai.busy && t?.who === 'me') runLocal(t.kind || '自由に聞く', t.free ?? t.show); },
  aimore: () => { const t = ai.more.trim(); if (ai.busy) return; if (!t) return toast('聞きたいことを書いてください'); ai.talk.push({ who: 'me', text: t, show: t, kind: '自由に聞く', free: t }); if (inner()) runLocal('自由に聞く', t); else runAi(); },
  airetry: () => { if (!ai.busy && ai.talk.at(-1)?.who === 'me') runAi(); },
  // やめる：書けた所まであれば、それを答えとして残す
  aistop: () => { aiNo++; ai.busy = 0; ai.stop?.abort(); if (ai.live?.trim()) { ai.talk.push({ who: 'ai', text: ai.live.trim() + '\n\n（途中で止めました）' }); ai.live = ''; if (!demo) Store.set('aitalk', ai.talk); } else ai.err = { kind: 'stop', message: '止めました。' }; },
  aicopy: () => copyText(Consult.plain(ai.talk.filter(t => t.who === 'ai').at(-1).text), 'コピーしました'),
  aiclear: () => { if (!demo) Store.del('aitalk'); ai = { talk: [], busy: 0, err: null, more: '' }; },
  keysave: () => { const k = document.getElementById('aikey').value.trim(); if (!Ai.okKey(k)) return toast('鍵の形ではないようです。コピーし直して、貼り付けてください。', 5000); if (!Store.set('aikey', k)) return toast('保存できませんでした'); ai.err = null; scr = keyFrom; if (voice) voice.err = null; toast(keyFrom === 'talk' ? '鍵を保存しました。続けられます。' : '鍵を保存しました。「Geminiに聞く」を押せます。', 4000); },
  keydel: () => { Store.del('aikey'); toast('このiPhoneから鍵を消しました。もう使わないときは、Googleのページでも消してください。', 6000); },
  askkind: v => { ask.kind = v; }, askcopy: copyAsk,
  asksend: async () => { try { await navigator.share({ text: askText() }); } catch (e) { if (e.name !== 'AbortError') copyAsk(); } },
  hand: v => { set.hand = v; Store.saveSettings(set); }, puttdist: v => { set.puttDist = !!v; Store.saveSettings(set); },
  clubt: v => { const on = set.clubs.includes(v); if (on && set.clubs.length <= 1) return; if (!on && set.clubs.length >= 15) return toast('ボタンに並べられるのは15本までです'); const a = on ? set.clubs.filter(c => c !== v) : [...set.clubs, v]; set.clubs = MASTER.filter(c => a.includes(c)); Store.saveSettings(set); },
  backup, restore: () => pickFile('.json,application/json,text/plain', async t => { const b = Store.readBackup(t); if (b.error) return toast(b.error, 5000); sheet = { restore: b }; draw(); }),
  restore2: () => { const x = Store.restore(sheet.restore); set = Store.settings(); sheet = null; toast(`復元しました。追加 ${x.added}、更新 ${x.updated}、そのまま ${x.same}` + (x.failed ? `、保存できず ${x.failed}` : ''), 5000); },
  brainroll: () => { toast(Brain.rollback() ? '頭脳を1つ前に戻しました（' + Brain.cur().ver + '）' : '1つ前の頭脳はありません'); if (scr === 'ana') analyze(); },
  braincheck: () => checkBrain(true),
  brainup: async () => { const b = newBrain; if (!b) return; newBrain = null; bar = null; await putBrain(b.src); },
  brainfix: async () => { try { const v = await Brain.reinstall(); newBrain = null; notice(); toast('頭脳 ' + v + ' を入れ直しました'); analyze(); } catch { toast('入れ直せませんでした。電波のある所で試してください。', 5000); } },
  brainfile: () => pickFile('.js,text/javascript,text/plain', putBrain),
  appup: () => { if (swWait) swWait.postMessage('skip'); }
};
async function putBrain(src) {
  try { const v = await Brain.install(src); toast('頭脳を ' + v + ' にしました'); if (scr === 'ana' || scr === 'ask') { if (scr === 'ask') ai.err = null; analyze(); } }
  catch (e) { toast('この頭脳には問題があったので、入れかえませんでした。今の頭脳を使い続けます。（' + e.message + '）', 7000); }
  draw();
}
async function checkBrain(say) {
  try { const b = await Brain.check(); newBrain = b; if (say) toast(b ? '新しい頭脳 ' + b.ver + ' があります' : '頭脳は最新です'); }
  catch { if (say) toast('確認できませんでした。電波のある所で試してください。'); }
  notice(); if (scr !== 'round' && scr !== 'talk') draw();
}
function notice() { bar = swWait ? ['アプリの新しい版があります', 'appup'] : newBrain && !newBrain.skipped ? ['新しい頭脳 ' + newBrain.ver + ' があります', 'brainup'] : null; }
async function analyze() {
  const all = pool(), use = ana.scope === '最新' ? all.slice(-1) : all, key = ana.key = {};
  ana.res = ana.err = null; ana.n = use.length; ana.r = use.at(-1);
  if (!use.length) return;
  try { const r = await Brain.run(use); if (ana.key === key) ana.res = r; } catch (e) { if (ana.key === key) ana.err = e.message; }
  if (scr === 'ana' || (scr === 'ask' && !/^ask/.test(document.activeElement?.id || ''))) draw();
}
async function backup() {
  const text = Store.backup(), name = 'The19th_' + today() + '.json', done = () => { set.lastBackup = Date.now(); Store.saveSettings(set); toast('バックアップを書き出しました'); draw(); };
  try {
    const f = new File([text], name, { type: 'application/json' });
    if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer:coarse)').matches) { await navigator.share({ files: [f] }); return done(); }
  } catch (e) { if (e.name === 'AbortError') return toast('バックアップをやめました'); }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); done();
}
function pickFile(accept, f) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = async () => { if (i.files[0]) { try { await f(await i.files[0].text()); } catch { toast('ファイルを読めませんでした'); } } }; i.click(); }
function toast(t, ms = 3000) { document.querySelector('.toast')?.remove(); const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = t; app.parentNode.querySelector('#toasts').append(d); clearTimeout(toastT); toastT = setTimeout(() => d.remove(), ms); }

/* ---------- 記録画面 ---------- */
function track(h) {
  const s = st(), y = firstD(h) || 400, X = d => 22 + (1 - Math.min(1, (d || 0) / y)) * 312, on = h.putts != null || s.step === 'putts';
  const pend = !on && s.edit == null && ['dist', 'club', 'res'].includes(s.step) && s.cur.d != null;
  let g = '<path d="M0 50V34Q90 22 180 30T360 24V50z" fill="#3d5326"/><path d="M0 44Q100 26 190 36T316 34L318 46Q200 52 0 50z" fill="#627f36"/><ellipse cx="334" cy="39" rx="21" ry="7" fill="#b3c477"/>' + flag(336, 39, 25);
  h.shots.forEach((p, i) => {
    if (p.d == null) return; const n = h.shots[i + 1], a = X(p.d), e = n ? (n.d == null ? null : X(n.d)) : pend ? X(s.cur.d) : on ? 334 : null, c = p.res === 'グッド' && !p.ob ? '#fff' : '#f0b36a';
    if (e != null) g += `<path d="M${a} 40Q${(a + e) / 2} ${40 - Math.min(34, 8 + Math.abs(e - a) * .24)} ${e} 40" fill="none" stroke="${c}" stroke-width="2.5"/>`;
    g += `<circle cx="${a}" cy="40" r="4" fill="${c}"/>`;
  });
  if (pend) g += `<circle cx="${X(s.cur.d)}" cy="40" r="6.5" fill="#fff" stroke="#b04a28" stroke-width="3"/>`;
  return sv('0 0 360 50', g, 'class="track" data-a="sumview" preserveAspectRatio="none"');
}
const q = (t, s = '', k) => `<div class="q"><h1>${t}</h1>${k ? tip(k) : ''}<span>${s}</span></div>`;
const picker = (d, label, c = '', u = 'y', by = [-10, -1, 1, 10]) => `<div class="dist ${c}"><div class="v">${label}<div><span class="n" id="dv">${d ?? 0}</span><small> ${u}</small></div></div>${sv('0 0 366 86', '', 'class="rule" id="rule"')}<div class="pm">${by.map(x => but('pm', x, `<span class="n">${x > 0 ? '+' : '−'}${Math.abs(x)}</span>`)).join('')}</div>`;
const parSeg = p => `<div class="seg">${[3, 4, 5].map(x => but('par', x, 'パー' + x, p === x ? 'on' : '')).join('')}</div>`;
const face = c => /°$/.test(c) ? `<span class="n">${esc(c.slice(0, -1))}</span><i>°</i>` : `<span class="n">${esc(c.slice(0, -1))}</span><i>${esc(c.slice(-1))}</i>`;
const info = a => esc(a.filter(Boolean).join('　'));
const V = {
  setup: (h, s) => q('このホールは？', '初めてのコース') + picker(s.cur.d, '', 'sm') + parSeg(s.cur.par) + but('setup', '', '決定', 'go') + '</div>',
  today: (h, s) => q('今日の距離は？', h.yd != null ? 'カードは ' + h.yd + 'y' : '') + picker(s.cur.d, '', 'sm') + parSeg(s.cur.par) + but('today', '', '今日の距離にする', 'go') + '</div>',
  lie: (h, s) => {
    const l = h.shots.at(-1), ob = s.edit == null && l && l.ob;
    const foot = s.edit != null || h.putts != null ? '' : ob ? but('lie', 'ティー', 'ティーから打ち直し', 'big" style="font-size:16px') + (h.shots.length === 1 ? but('drop', '', '前進して4打目', 'big" style="font-size:16px') : but('dist', '', 'その他', 'tog')) : but('green', '', 'グリーンに乗った', 'big" style="grid-column:1/-1');
    return q('ボールはどこ？', s.edit != null ? (s.edit + 1) + '打目を直す' : '') + `<div class="g" style="grid-template:repeat(3,minmax(0,1fr)) ${foot ? '62px' : ''}/1fr 1fr">${LIE.map(x => but('lie', x[0], sv('0 0 160 90', x[1], 'preserveAspectRatio="xMidYMid slice"') + `<b>${x[0]}</b>`, 'lie')).join('')}${foot}</div>`;
  },
  dist: (h, s) => { const l = h.shots.at(-1); return q('残り距離は？', esc(s.cur.lie)) + picker(s.cur.d, s.edit == null && h.putts == null && l && l.d != null && !l.ob ? '<div class="fl" id="fl"></div>' : '') + but('dist', '', '決定', 'go') + '</div>'; },
  club: (h, s) => {
    const tee = s.cur.lie === 'ティー' && !(s.edit > 0) && (s.edit === 0 || !h.shots.length), n = set.clubs.length, rows = Math.max(3, Math.ceil(n / 3));
    return q('クラブは？', info([s.cur.lie, !tee && s.cur.d != null ? '残り' + s.cur.d + 'y' : ''])) + `<div class="g" style="grid-template:${tee ? '46px ' : ''}repeat(${rows},minmax(0,1fr))/repeat(3,1fr)">${tee ? but('info', '', `<span>${h.today != null ? '今日の距離（直しずみ）' : '今日の距離　ちがえば押す'}</span><span><span class="n">${firstD(h) ?? '−'}</span> y</span>`, 'tee') : ''}${set.clubs.map(c => but('club', c, face(c), 'club' + (s.edit != null && s.cur.club === c ? ' sel' : ''))).join('')}</div>`;
  },
  res: (h, s) => {
    const sand = s.cur.lie === 'バンカー', near = s.cur.d == null || s.cur.d <= APPROACH, k = stuck(), list = sand && near ? MISS_SAND : s.cur.d != null && near ? MISS_SHORT : MISS;
    const tog = (a, v, t, on) => but(a, v, t, 'tog' + (on ? ' on' : '') + '" style="grid-column:span 2');
    const good = t => sv('0 0 46 46', '<path d="M8 40Q18 8 36 34" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 7"/>' + flag(36, 40, 30) + '<path d="M4 41H44" stroke="#fff" stroke-width="3"/>') + t;
    return q(k ? h.shots.length + 1 + Stats.pen(h) + '打目の当たりは？' : '当たりは？', (k ? 'バンカー' + (k + 1) + '回目<br>' : '') + info([s.cur.d != null ? s.cur.d + 'y' : '', s.cur.club]), sand ? 'sand' : 'res')
      + `<div class="g" style="grid-template:46px 1.05fr repeat(${list.length / 3},minmax(0,1fr))/repeat(6,1fr)">${['左', '右'].map(v => tog('al', v, `<small>アライメント</small>${v === '左' ? '← 左' : '右 →'}`, s.cur.al === v)).join('')}${tog('ob', '', 'OB・池', s.cur.ob)}${sand
        ? but('res', 'グッド', good('ナイス<br>アウト'), 'big" style="grid-column:span 3') + but('res', '出なかった', SAND_ICON + '出なかった', 'big no" style="grid-column:span 3')
        : but('res', 'グッド', good('グッドショット'), 'big" style="grid-column:1/-1')}${list.map(m => but('res', m[0], sv('0 0 100 62', m[2] && R.hand === '左' ? `<g transform="translate(100)scale(-1 1)">${m[1]}</g>` : m[1]) + `<b>${m[0]}</b>`, 'miss" style="grid-column:span 2')).join('')}</div>`;
  },
  putts: () => q('パット数は？') + `<div class="g put" style="grid-template:repeat(3,1fr)/1fr 1fr">${[1, 2, 3, 4, 5].map(n => but('putts', n, `<span class="n">${n}</span>`)).join('')}${but('putts', 0, '<span class="n">0</span><br>直接入った')}</div>`,
  pdist: (h, s) => q(s.cur.i + 1 + '回目は何m？', 'パット数 ' + h.putts, 'pdist') + picker(s.cur.d, '', '', 'm', s.cur.i || h.putts < 2 ? [-1, -.5, .5, 1] : [-5, -1, 1, 5]) + but('pdist', '', '決定', 'go') + '</div>',
  putt: (h, s) => {
    const i = s.cur.i, far = Stats.puttD(h)[i], now = Stats.putts(h)[i], end = i >= h.putts - 1, on = v => now === v ? ' sel' : '';
    return q(i + 1 + '回目のパットは？', far ? far + 'm' : 'パット数 ' + h.putts, 'putt') + (end
      ? `<div class="g" style="grid-template:repeat(2,minmax(0,1fr))/1fr">${but('putt', 'カップイン', CUP_ICON + 'カップイン', 'big end' + on('カップイン'))}${but('putt', 'OK', 'OK<small>入れたことにした</small>', 'big end ok' + on('OK'))}</div>`
      : `<div class="g" style="grid-template:.8fr repeat(3,minmax(0,1fr))/1fr 1fr">${but('putt', 'グッド', CUP_ICON + 'グッドパット', 'big' + on('グッド') + '" style="grid-column:1/-1')}${PUTT_MISS.map(m => but('putt', m[0], sv('0 0 100 62', m[1]) + `<b>${m[2] || m[0]}</b>`, 'miss' + on(m[0]))).join('')}</div>`);
  },
  sum: h => {
    const s = Stats.score(h), pn = Stats.pen(h), left = R.holes.filter(x => x.putts == null).length;
    return q(U.h + 1 + '番ホール', '', 'sum') + `<div class="sum"><div class="sc"><span class="n mk ${s == null ? '' : mark(h)}">${s ?? '−'}</span><div><b>${s == null ? 'まだ途中' : rel(s - h.par)}</b><br>パット ${h.putts ?? '−'}　ペナルティ ${pn}</div></div>${h.shots.map((p, i) => { const f = Stats.flown(h, i); return but('edit', i, `<span class="n c">${esc(p.club || '−')}</span><span><b class="${p.res === 'グッド' && !p.ob ? '' : 'bad'}">${info([p.res || '未入力', p.ob && 'OB・池', p.al && 'アライメント' + p.al]).replace(/　/g, '・')}</b><small>${info([p.lie, p.d != null && '残り' + p.d + 'y'])}</small></span><span>${f ? `<span class="n y">${f.y}</span> y` : '−'}</span>`, 'sh'); }).join('')}${(h.puttLog || []).map((p, i) => but('pedit', i, `<small>パット</small><b class="${Stats.puttMiss(p) ? 'bad' : ''}">${i + 1}回目　${Stats.puttD(h)[i] ? Stats.puttD(h)[i] + 'm　' : ''}${esc(p === 'グッド' ? 'グッドパット' : p || '未入力')}</b>`, 'sh pt')).join('')}<div class="row">${but('add', '', '打を足す')}${but('more', '', 'パットを直す')}</div><div class="row">${but('adj', -1, 'ペナルティ −')}${but('adj', 1, 'ペナルティ ＋')}</div></div><div style="padding:0 12px">${s == null ? but('add', '', '続きを入力', 'go') : but('next', '', U.h < 17 ? '次のホールへ' : left ? '残りのホールへ（あと' + left + '）' : live ? 'ラウンドを終える' : '18番まで見ました', 'go')}</div>`;
  }
};
function round() {
  const h = hole(), s = st(), t = Stats.total(R.holes);
  return `<div class="hd"><div class="r">${live ? but('halt', '', '中断') : but('pause', '', '戻る')}<button class="t" data-a="info"><span><span class="n">${U.h + 1}</span> 番</span><u>パー${h.par}${firstD(h) != null ? '　' + firstD(h) + 'y' : ''}</u></button>${but('card', '', `<span class="n">${t.n ? rel(t.r) : '−'}</span>`, 'tot')}</div><div class="chips">${R.holes.map((x, i) => but('hole', i, `${i + 1}<span class="n">${Stats.score(x) ?? (waiting(x) ? '話' : x.shots.length ? '…' : '・')}</span>`, i === U.h ? 'on' : '')).join('')}</div>${track(h)}</div>${V[s.step](h, s)}<div class="ft"><button data-a="undo" ${U.hist.length ? '' : 'disabled'}>1つ戻す</button>${s.edit != null ? but('del', '', 'この打を消す') : ''}${s.step === 'res' && stuck() ? but('reclub', '', 'クラブ変更') : ''}${!demo && s.edit == null && !['setup', 'today', 'pdist', 'putt'].includes(s.step) && !(s.step === 'res' && stuck()) ? but('talk', '', MIC + (waiting(h) ? '話した文章' : '話す'), 'mic') : ''}${s.step === 'sum' ? '' : but('skip', '', s.step === 'today' ? 'やめる' : '飛ばす')}</div>`;
}

/* ---------- 下から出る確認画面 ---------- */
const waits = () => { const a = demo ? [] : R.holes.map((h, i) => waiting(h) ? i : -1).filter(i => i >= 0); return a.length ? but('talk', a[0], `話した文章を記録にする（${a.map(i => i + 1).join('・')}番）`) : ''; };
const wrap = x => `<div class="sheet" role="dialog"><div>${x}</div></div>`;
function sheetHtml() {
  if (sheet === 'card') {
    const p = (o, n) => { const a = R.holes.slice(o, o + 9), t = Stats.total(a); return `<div class="h3"><span>${n}</span><span>${t.n ? t.s + '打（' + rel(t.r) + '）' : '−'}</span></div><div class="nine">${a.map((h, i) => but('hole', i + o, `${i + o + 1}<span>P${h.par}</span><span class="n m ${h.putts == null ? '' : mark(h)}">${Stats.score(h) ?? ''}</span>`, i + o === U.h ? 'on' : '')).join('')}</div>`; };
    const t = Stats.total(R.holes);
    return wrap(`<h2>${t.n ? `${t.s}打（${rel(t.r)}）` : 'まだスコアなし'}　${t.n}ホール終了</h2>${p(0, 'OUT')}${p(9, 'IN')}<div class="stk">${but('close', '', '記録に戻る', 'go')}${waits()}${live ? but('endask', '', 'ラウンドを終える') + but('delask', R.id, 'ラウンドを中止して消す', 'thin') : demo ? '' : but('delask', R.id, 'このラウンドを消す', 'thin')}</div>`);
  }
  if (sheet === 'lock') return wrap(`<h2>${want === 'ana' ? '分析' : 'スコアとデータ'}は、プレー中は開けません</h2><p>自分の集計と分析は、ラウンドを終えると見られます。架空の見本なら、今すぐ見られます。</p><div class="stk">${but('demo', want, '見本データで見てみる', 'go')}${but('lockend', '', 'ラウンドを終える')}${but('close', '', '閉じる')}</div>`);
  if (sheet === 'end') { const n = R.holes.filter(h => h.putts == null).length; return wrap(`<h2>ラウンドを終えますか</h2><p>${n ? '入力が終わっていないホールが' + n + 'つあります。終えたあとでも足せます。' : '終えたあとでも、記録は直せます。'}</p><div class="stk">${waits()}${but('end', '', '終える', 'go')}${but('close', '', '記録に戻る')}</div>`); }
  if (sheet === 'halt') return wrap(`<h2>記録を中断します</h2><p>「あとで続ける」なら、記録は残ります。トップの Continue round から、同じ場所に戻れます。</p><div class="stk">${but('pause', '', 'あとで続ける', 'go')}${but('endask', '', 'ラウンドを終える')}${but('delask', R.id, 'ラウンドを中止して消す')}${but('close', '', '記録に戻る', 'thin')}</div>`);
  if (sheet === 'trash') return wrap(`<h2>完全に消しますか</h2><p>消したラウンド ${Store.trash().length}件を、すべて消します。もう元に戻せません。</p><div class="stk">${but('trashall', '', '完全に消す', 'warn')}${but('close', '', 'やめる')}</div>`);
  if (sheet.del) { const r = Store.round(sheet.del) || R, t = Stats.total(r.holes), stop = live && R?.id === r.id; return wrap(`<h2>${stop ? 'ラウンドを中止して、記録を消しますか' : 'このラウンドを消しますか'}</h2><p>${md(r.date)}　${esc(r.course)}<br>${t.n ? t.n + 'ホール、' + t.s + '打の記録です。' : 'スコアはまだ入っていません。'}${r.holes.some(h => h.shots.length || h.putts != null || h.talk) ? '<br>30日以内なら、Settings から元に戻せます。' : ''}</p><div class="stk">${but('delround', '', stop ? '中止して消す' : '消す', 'warn')}${but('close', '', 'やめる')}</div>`); }
  if (sheet === 'delcourse') return wrap(`<h2>${BUILTIN_COURSES.some(b => b.id === ed.c.id) ? '直した内容を捨てて、最初の数字に戻しますか' : 'このコースを消しますか'}</h2><p>これまでのラウンドの記録は、そのまま残ります。</p><div class="stk">${but('eddel2', '', 'はい', 'warn')}${but('close', '', 'やめる')}</div>`);
  if (sheet === 'tee') { const c = Store.courses().find(x => x.id === courseSel); return wrap(`<h2>${esc(c.name)}</h2><p>ティーを選ぶと始まります。${liveRound() ? '<br>途中のラウンドは終わりにして、記録は残します。' : ''}</p><div class="stk">${c.tees.map((t, i) => but('start', i, esc(t.name) + `<small style="display:block;font-size:13px;color:var(--sub)">${t.yd.every(v => v) ? t.yd.reduce((a, b) => a + b, 0).toLocaleString() + 'y' : t.yd.filter(v => v).length + '/18ホール入力ずみ'}</small>`)).join('')}${but('editc', c.id, 'パーとヤードを直す', 'thin')}${but('close', '', 'やめる', 'thin')}</div>`); }
  if (sheet.restore) { const b = sheet.restore; return wrap(`<h2>復元しますか</h2><p>${b.exportedAt ? new Date(b.exportedAt).toLocaleString('ja-JP') + ' のバックアップ<br>' : ''}ラウンド ${b.rounds.length}件、コース ${b.courses.length}件${b.bad ? `<br>読めない記録が${b.bad}件あり、それは入りません。` : ''}<br>今ある記録は消えません。同じラウンドは、新しく直したほうを残します。</p><div class="stk">${but('restore2', '', '復元する', 'go')}${but('close', '', 'やめる')}</div>`); }
  return '';
}

/* ---------- トップ・データ・分析・設定 ---------- */
const head = (t, b = 'top') => `<div class="top">${but('go', b, '戻る')}<h1>${t}</h1></div>` + (demo ? `<div class="bar"><span>架空の見本データです</span>${scr === 'ana' ? but('go', 'data', 'スコアとデータへ') : but('go', 'ana', '分析へ')}</div>` : '');
const fewTag = f => f ? '<span class="few">まだ参考程度</span>' : '';
function evList(ev) {
  return ev.map(e => { const r = findR(e.r); if (!r) return ''; const h = r.holes[e.h], s = e.s != null ? h.shots[e.s] : null; return but('ev', e.r + '|' + e.h, `${md(r.date)}　${e.h + 1}番${e.s != null ? ' ' + (e.s + 1) + '打目' : ''}<br>${s ? info([s.club, s.lie, s.d != null && '残り' + s.d + 'y', s.res, s.ob && 'OB・池']) : 'パット ' + h.putts + ([...Stats.putts(h), ...Stats.puttD(h)].some(p => p) ? '　' + Stats.putts(h).map((p, i) => '<span style="white-space:nowrap">' + (i ? '→ ' : '') + (Stats.puttD(h)[i] ? Stats.puttD(h)[i] + 'm ' : '') + esc(p || '−') + '</span>').join(' ') : '')}`, 'ev'); }).join('');
}
const S = {
  round,
  top: () => {
    const l = liveRound(), t = l && Stats.total(l.holes), at = l && (Store.get('ui.' + l.id)?.h ?? 0), rs = Store.rounds().filter(r => !r.sample && r.endedAt), n = rs.filter(r => r.updatedAt > set.lastBackup).length, z = rs.at(-1), zt = z && Stats.total(z.holes);
    const ic = p => '<svg viewBox="0 0 28 28" aria-hidden="true">' + p + '</svg>', off = l ? 'off' : '';
    const now = l ? `<p>${esc(l.course)}</p><div class="at">Hole <span class="n">${at + 1}</span>${t.n ? `<span class="n r">${rel(t.r)}</span>` : ''}</div>` : z && zt.n ? `<p>Last round, ${mdEn(z.date)}<br>${esc(z.course)}</p><div class="at"><span class="n">${zt.s}</span><span class="n r">${rel(zt.r)}</span></div>` : '';
    return `<div class="photo"></div><div class="home" lang="en"><h1>${APP_NAME}</h1><div class="now">${now}</div>${l ? but('resume', '', 'Continue round', 'cta') : but('go', 'new', 'Start round', 'cta')}<nav class="dock">${but('go', 'data', ic('<path d="M5 23V14M11.5 23V6M18 23V11M24 23V17"/>') + 'Stats', off)}${but('go', 'ana', ic('<circle cx="12.5" cy="12.5" r="7.5"/><path d="M18 18l6 6M9.5 13l2.2 2.2l4-4.6"/>') + 'Analysis', off)}${but('go', 'new', ic('<path d="M9 25V4l12 4.5L9 13"/><path d="M4 25h12"/>') + (l ? 'New' : 'Courses'))}${but('go', 'set', ic('<path d="M4 8h12M22 8h2M4 20h2M12 20h12"/><circle cx="19" cy="8" r="3"/><circle cx="9" cy="20" r="3"/>') + 'Settings' + (n ? `<b>${n}</b>` : ''))}</nav></div>`;
  },
  new: () => head('コースを選ぶ') + `<div class="pg">${Store.courses().map(c => but('pick', c.id, `${esc(c.name)}<small>${c.tees.map(t => esc(t.name)).join('・')}</small>`, 'card')).join('')}<h3>新しいコース</h3><input type="text" id="cname" placeholder="コースの名前" maxlength="40" autocomplete="off"><div style="height:9px"></div>${but('newcourse', 'edit', '先に18ホール分を入れておく', 'btn p')}${but('newcourse', 'now', '今すぐ始めて、回りながら入れる', 'btn')}</div>`,
  edit: () => { const c = ed.c, t = c.tees[ed.t], full = t.yd.filter(v => v); return head('コースを直す', 'new') + `<div class="pg"><label for="ename">コースの名前</label><input type="text" id="ename" value="${esc(c.name)}" maxlength="40" autocomplete="off"><div class="tabs">${c.tees.map((x, i) => but('edtee', i, esc(x.name), i === ed.t ? 'on' : '')).join('')}${c.tees.length < 8 ? but('edadd', '', '＋ ティー') : ''}</div><label for="tname">ティーの名前</label><input type="text" id="tname" value="${esc(t.name)}" maxlength="20" autocomplete="off"><h3>パーとヤード${tip('edit')}</h3>${c.par.map((p, i) => `<div class="ed"><span class="n">${i + 1}</span>${but('edpar', i, 'パー' + p)}<div class="y"><input type="number" inputmode="numeric" id="y${i}" data-y="${i}" value="${t.yd[i] ?? ''}" min="1" max="999" aria-label="${i + 1}番のヤード"></div></div>`).join('')}<p class="note" id="esum">${full.length}/18ホール　合計 ${full.reduce((a, b) => a + b, 0).toLocaleString()}y</p>${but('go', 'new', '保存して戻る', 'btn p')}${Store.ownCourse(c.id) ? but('eddel', '', BUILTIN_COURSES.some(b => b.id === c.id) ? '最初の数字に戻す' : 'このコースを消す', 'btn') : ''}</div>`; },
  done: () => { const t = Stats.total(R.holes); return head('おつかれさまでした') + `<div class="done"><b>${esc(R.course)}</b><span class="n">${t.s}</span><b>${t.n ? rel(t.r) : ''}　パット ${t.putts}</b><p class="note">${t.n}ホール分の記録を保存しました</p></div><div class="menu" style="margin-top:0">${but('go', 'ana', '分析を見る', 'res" style="justify-content:center;font-size:20px')}${but('backup', '', 'バックアップ<small>ファイルに保存</small>', 'card')}${but('view', R.id, '記録を直す<small>抜けた所を足す</small>', 'card')}</div>`; },
  data: () => {
    const all = pool(); if (!all.length) return head('スコアとデータ') + '<div class="pg"><div class="empty">まだ記録がありません<small>ラウンドを終えると、ここに集計が出ます。</small></div>' + but('demo', 'data', '見本データで見てみる', 'btn p') + '</div>';
    const rs = span === '最新' ? all.slice(-1) : span === '直近5' ? all.slice(-5) : all, pc = (a, b) => b ? Math.round(a / b * 100) + '%' : '−'; let b = '';
    if (tab === 'スコア') { const k = Stats.summary(rs), pr = Stats.rates(rs).par; b = `<div class="kp"><div><span class="n">${k.avg}</span>平均スコア</div><div><span class="n">${k.best}</span>ベスト</div><div><span class="n">${k.putts}</span>平均パット</div></div><div class="kp sub">${pr.map(x => `<div><span class="n">${x[1]}</span>パー${x[0]}の平均</div>`).join('')}</div><div class="ls">${rs.slice().reverse().map(r => { const t = Stats.total(r.holes); return but(cut ? 'delask' : 'view', r.id, `<span>${md(r.date)}<small>${esc(r.course)}${t.n < 18 ? '　' + t.n + 'ホール' : ''}</small></span><small>${cut ? '<b class="cut">消す</b>' : 'パット ' + t.putts}</small><span class="n">${t.n ? t.s : '−'}</span>`, 'lst'); }).join('')}</div>${demo ? '' : (cut ? '<p class="note">消したいラウンドを押してください。</p>' : '') + but('cut', '', cut ? '消すのをやめる' : 'ラウンドを消す', 'btn')}`; }
    if (tab === '率') { const x = Stats.rates(rs); b = '<div class="ls">' + x.rows.map(r => `<details class="rs"><summary><span>${r.k}</span><span class="n">${pc(r.a, r.b)}</span><small>${r.a}/${r.b}</small></summary><div class="hs">${r.ev.slice(-54).reverse().map(e => { const q = findR(e.r); return but('ev', e.r + '|' + e.h, `${q.date.slice(5).replace('-', '/').replace(/^0/, '').replace('/0', '/')}<br>${e.h + 1}番`, e.ok ? 'y' : ''); }).join('')}</div></details>`).join('') + x.nums.map(v => `<div class="rs"><div class="sm1"><span>${v[0]}</span><span class="n">${v[1]}</span><small></small></div></div>`).join('') + '</div>'; }
    if (tab === 'ミス') { const u = Stats.misses(rs).used, cs = [...MASTER.filter(c => u[c]), ...Object.keys(u).filter(c => !MASTER.includes(c))]; const pm = Stats.puttMisses(rs), pd = Stats.puttDist(rs), P = 'パット'; if (mclub && !cs.includes(mclub) && !(mclub === P && (pm.n || pd.length))) mclub = ''; const pt = mclub === P, m = pt ? pm : Stats.misses(rs, mclub); b = `<div class="tabs">${but('mclub', '', 'すべて', mclub ? '' : 'on')}${pm.n || pd.length ? but('mclub', P, P, pt ? 'on' : '') : ''}${cs.map(c => but('mclub', c, esc(c), c === mclub ? 'on' : '')).join('')}</div><div class="kp"><div><span class="n">${pc(m.good, m.n)}</span>グッド率</div><div><span class="n">${m.good}</span>グッド</div><div><span class="n">${m.n - m.good}</span>ミス</div></div>${m.rows.length ? `<div class="ls"><div class="ms hr"><div class="sm1"><span>種類</span><span>${pt ? '1回目' : mclub ? '' : '多いクラブ'}</span><span>割合</span><span>回数</span></div></div>${m.rows.map(x => `<details class="ms"><summary><span>${esc(x.k)}</span><small>${pt ? x.first : mclub ? '' : esc(x.club)}</small><small>${pc(x.n, m.n)}</small><span class="n">${x.n}</span></summary><div class="evs">${evList(x.ev.slice(-12).reverse())}</div></details>`).join('')}</div>` : '<div class="empty">ミスの記録はありません</div>'}${pt && pd.length ? `<h3>距離ごとのパット${tip('puttd')}</h3><table class="fly"><tr><th>距離</th><th>入った</th><th>割合</th><th>残り</th><th>3パット</th></tr>${pd.map(x => `<tr><td>${x.k}</td><td>${x.a}/${x.b}</td><td><span class="n">${pc(x.a, x.b)}</span></td><td>${x.rest ? x.rest + 'm' : '−'}</td><td>${pc(x.t, x.f)}</td></tr>`).join('')}</table>` : ''}`; }
    if (tab === '飛距離') { const c = Stats.clubs(rs, set.carry), ks = [...MASTER.filter(x => c[x]), ...Object.keys(c).filter(x => !MASTER.includes(x))]; b = ks.length ? `<table class="fly"><tr><th>クラブ</th><th>打数</th><th>設定キャリー</th><th>最長</th><th>平均</th></tr>${ks.map(x => `<tr><td><span class="n">${esc(x)}</span></td><td>${c[x].n}</td><td>${set.carry[x] > 0 ? set.carry[x] + 'y' : '−'}</td><td>${c[x].max}y</td><td><span class="n">${c[x].avg}</span>y</td></tr>`).join('')}</table>` : '<div class="empty">まだ計算できる打がありません</div>'; }
    return head('スコアとデータ') + `<div class="pg rd"><div class="seg four">${['スコア', '率', 'ミス', '飛距離'].map(x => but('tab', x, x, x === tab ? 'on' : '')).join('')}</div><div class="sp">${['最新', '直近5', '全部'].map(x => but('span', x, x === '直近5' ? '直近5ラウンド' : x, x === span ? 'on' : '')).join('')}${tip(tab === 'ミス' && mclub === 'パット' ? 'puttm' : tab)}</div>${b}</div>`;
  },
  ana: () => {
    const rank = (t, l) => l && l.length ? `<h3>${t}${tip('clubs')}</h3><div class="ls">${l.map(c => `<details class="rs"><summary><span><span class="n">${esc(c.club)}</span><small>${c.miss ? '多いミス　' + esc(c.miss) + ' ' + c.missN + '回' : 'ミスなし'}${c.few ? '　まだ参考程度' : ''}</small></span><span class="n">${Math.round(c.hit / c.n * 100)}%</span><small>${c.hit}/${c.n}</small></summary><div class="evs">${evList(c.ev)}</div></details>`).join('')}</div>` : '';
    const cell = v => { const m = /^(\d+\/\d+)（(.+)）$/.exec(v); return m ? `<b>${esc(m[2])}</b><small>${esc(m[1])}</small>` : `<b>${esc(v)}</b><small></small>`; };
    const gainBox = g => { if (!g) return ''; const top = Math.max(1, ...g.rows.map(x => Math.abs(x.v))), sg = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(1); return `<h3>${g.target}の人と比べた損得${tip('gain')}</h3><div class="gn"><p>1ラウンドあたり・推定${ana.res.few ? '　まだ参考程度' : ''}</p>${g.rows.map(x => `<div><span>${ph(x.k)}${x.note ? `<small>${ph(x.note)}</small>` : ''}</span><i><u class="${x.v < 0 ? 'm' : 'p'}" style="width:${Math.abs(x.v) / top * 50}%"></u></i><b class="n ${x.v < 0 ? 'm' : ''}">${sg(x.v)}</b></div>`).join('')}<div class="t"><span>合計</span><i></i><b class="n">${sg(g.total)}</b></div></div>${g.worst.length ? `<div class="ls"><details class="d"><summary><span>損が大きかった打</span><em>見る</em></summary><div class="evs">${evList(g.worst)}</div></details></div>` : ''}`; };
    const askBtn = but('go', 'ask', 'AIに相談する', 'btn p');
    const a = ana.res, con = (p, c, t) => p ? `<div class="con ${c}"><p>${t}${fewTag(p.few || a.few)}</p><h2>${ph(p.title)}</h2>${p.sub ? `<small>${ph(p.sub)}</small>` : ''}</div>` : ''; let b;
    if (!ana.n) b = '<div class="empty">まだ分析する記録がありません<small>ラウンドを終えると見られます。</small></div>' + but('demo', 'ana', '見本データで見てみる', 'btn p');
    else if (ana.err) b = `<div class="con k"><p>頭脳が動きませんでした</p><h2>記録は無事です。スコアとデータは見られます</h2><small>${esc(ana.err)}</small></div>${Brain.prev() ? but('brainroll', '', '1つ前の頭脳（' + esc(Brain.prev().ver) + '）に戻す', 'btn p') : ''}${but('brainfix', '', '頭脳を入れ直す', 'btn')}` + askBtn;
    else if (!a) b = '<div class="empty">分析しています</div>';
    else b = (a.issue ? '' : '<div class="con"><p>次の課題</p><h2>目立つ課題は見つかりませんでした</h2></div>') + con(a.issue, 'k', '次の課題') + '<div class="ls">' + con(a.try, '', '次のラウンドで試すこと') + con(a.good, '', '良かった点') + '</div>' + gainBox(a.gain) + askBtn
      + rank('得意なクラブ', a.clubs?.good) + rank('苦手なクラブ', a.clubs?.bad)
      + (a.practice.length ? '<h3>練習の優先順位' + tip('practice') + '</h3><div class="ls">' + a.practice.map((p, i) => `<details><summary><span class="n">${i + 1}</span><span>${ph(p.title)}<small>${ph(p.sub)}${p.few || a.few ? '　まだ参考程度' : ''}</small></span><em>根拠</em></summary><p>${ph(p.text)}</p><div class="evs">${evList(p.ev)}</div></details>`).join('') + '</div>' : '')
      + (a.details.length ? '<h3>くわしい数字' + tip('details') + '</h3><div class="ls">' + a.details.map(d => `<details class="d"><summary><span>${esc(d.title)}</span><em>見る</em></summary><div class="rows">${d.rows.map(r => `<span>${ph(r[0])}</span>${cell(r[1])}`).join('')}</div></details>`).join('') + '</div>' : '');
    return head('分析') + `<div class="pg rd"><div class="seg two">${['最新', '全部'].map(x => but('scope', x, x === '最新' ? '最新のラウンド' : 'これまで全部', ana.scope === x ? 'on' : '')).join('')}</div><p class="note" style="margin-top:9px">${ana.n ? (ana.scope === '最新' ? md(ana.r.date) + '　' + esc(ana.r.course) : ana.n + 'ラウンド分') : ''}</p>${b}<p class="note" style="margin-top:16px">頭脳 ${esc(Brain.cur()?.ver || 'なし')}</p></div>`;
  },
  talk: () => {
    const h = hole(), v = voice, top = `<div class="top">${but('talkback', '', '戻る')}<h1>${U.h + 1}番　${v.d ? '内容の確認' : '話して入れる'}</h1>${tip('talk')}</div>`;
    if (!v.d) return top + `<div class="pg tk"><label for="say">キーボードのマイクを押して話す</label><textarea id="say" rows="5" maxlength="1000" placeholder="例：ドライバーでスライス。残り150、ラフから7番でグッド。2パット、7メートルから距離感ミス、1メートル残ってOK">${esc(h.talk || '')}</textarea>${h.shots.length || h.putts != null ? `<div class="seg two">${[['', '続きに足す'], ['1', '最初から入れ直す']].map(x => but('talkmode', x[0], x[1], !!x[0] === v.redo ? 'on' : '')).join('')}</div>` : ''}${v.err ? `<div class="box bad" role="alert">${esc(v.err.message)}<br>話した文章は残っています。</div>` : ''}${v.busy ? '<div class="box" role="status">記録の形に直しています</div>' + but('talkstop', '', 'やめる', 'btn') : !Store.get('aikey') || v.err?.kind === 'key' ? but('go', 'key', 'AIの鍵を入れる', 'btn p') : but('talkgo', '', '記録の形にする', 'btn p')}${v.busy ? '' : but('talklater', '', U.h < 17 ? 'あとにして、次のホールへ' : '文章だけ残して戻る', 'btn')}</div>`;
    const d = v.d, m = Voice.merge(h, d, v.redo), sc = Stats.score(m), n0 = v.redo ? 0 : h.shots.length;
    const sel = (f, now, list, none, need) => `<select data-f="${f}" aria-label="${none}" class="${need && now == null ? 'mis' : ''}"><option value="">${none}${need ? '？' : ''}</option>${list.map(x => `<option${x === now ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
    const say = d.score != null && sc != null && d.score !== sc ? [`話したスコアは${d.score}、下の内容だと${sc}です。抜けがないか見てください。`] : [];
    return top + `<div class="pg tk"><div class="ck"><span class="n">${sc ?? '−'}</span><div><b>${sc == null ? 'パット数がまだです' : rel(sc - h.par)}</b><small>パー${h.par}　ペナルティ ${Stats.pen(m)}${n0 ? '　' + n0 + '打目までは入力ずみ' : ''}</small></div></div>${[...say, ...d.notes].map(t => `<div class="box bad">${esc(t)}</div>`).join('')}${d.shots.map((s, i) => `<div class="tc"><div><b>${n0 + i + 1}打目</b>${but('talkdel', i, '消す')}</div>${sel(i + '.club', s.club, MASTER.filter(c => set.clubs.includes(c) || c === s.club), 'クラブ', 1)}<span class="dy"><input type="number" inputmode="numeric" data-f="${i}.d" value="${s.d ?? ''}" placeholder="残り？" aria-label="残り距離" class="${s.d == null ? 'mis' : ''}"></span>${sel(i + '.lie', s.lie, Voice.LIES, 'ライ', 1)}${sel(i + '.res', s.res, Voice.RES, '当たり', 1)}${sel(i + '.al', s.al && '構えが' + s.al, ['構えが左', '構えが右'], '構えのズレなし')}${sel(i + '.ob', s.ob ? 'OB・池' : null, ['OB・池'], 'OB・池なし')}</div>`).join('')}${but('talkadd', '', '打を足す', 'btn')}<div class="tc"><div><b>パット</b></div>${sel('putts', d.putts == null ? null : d.putts + 'パット', [0, 1, 2, 3, 4, 5, 6, ...(d.putts > 6 ? [d.putts] : [])].map(x => x + 'パット'), 'パット数', 1)}${(d.puttLog || []).map((p, i) => (set.puttDist === false && d.puttD?.[i] == null ? '' : `<span class="dy m"><input type="number" inputmode="decimal" step="0.5" data-f="p.${i}.d" value="${d.puttD?.[i] ?? ''}" placeholder="${i + 1}回目？" aria-label="${i + 1}回目の距離" class="${d.puttD?.[i] == null ? 'mis' : ''}"></span>`) + sel('p.' + i, p, i === d.putts - 1 ? Voice.END : Voice.PUTT, (i + 1) + '回目', 1)).join('')}</div><p class="note">色の付いた所は、話の中になかった項目です。空のままでも保存できます。</p></div><div class="ft">${but('talksave', '', '保存する', 'sv')}${but('talkback', '', '話し直す')}</div>`;
  },
  ask: () => {
    const key = Store.get('aikey'), last = ai.talk.at(-1);
    const talk = ai.talk.map((t, i) => t.who === 'ai' ? '<div class="box ans">' + Ai.html(t.text, t.src, i) + '</div>' + (Array.isArray(t.sec) ? '<p class="note">書き始めまで' + +t.sec[0] + '秒、全部で' + +t.sec[1] + '秒</p>' : '') : '<p class="q"' + (i === ai.talk.length - 1 || i === ai.talk.length - 2 ? ' id="lastq"' : '') + '>' + esc(t.show) + '</p>').join('');
    const res = !(ai.talk.length || ai.busy || ai.err) ? '' : '<h3>' + (last?.by === 'in' ? '内蔵AIの答え' : 'AIの答え') + '</h3>' + talk
      + (ai.busy ? (ai.live ? '<div class="box ans" id="live">' + Ai.html(ai.live) + '</div><p class="note" role="status">続きを書いています</p>' : '<div class="box wait" role="status">送りました。書けた所から順に出ます。</div>') + but('aistop', '', 'やめる', 'btn') : '')
      + (ai.err ? '<div class="box bad" role="alert">' + esc(ai.err.message) + '</div>' + (ai.err.kind === 'key' ? but('go', 'key', '鍵を入れ直す', 'btn p') : ai.err.kind === 'brain' ? (newBrain ? but('brainup', '', '頭脳を ' + esc(newBrain.ver) + ' に更新', 'btn p') : but('braincheck', '', '新しい頭脳があるか確認', 'btn p')) : inner() ? '' : but('airetry', '', 'もう一度聞く', 'btn p')) + (!inner() && last?.who === 'me' ? but('ailocal', '', '内蔵AIで答える', 'btn') : '') : '')
      + (last?.who === 'ai' && !ai.busy ? '<h3><label for="askmore">続けて聞く</label></h3><textarea id="askmore" rows="2" maxlength="1000" placeholder="例：家でできる練習はある？">' + esc(ai.more) + '</textarea><div class="acts">' + but('aimore', '', '続けて聞く', 'btn p') + but('aicopy', '', '答えをコピーする', 'btn') + but('aiclear', '', 'この答えを消す', 'btn') + '</div>' : '');
    return head('AIに相談', 'ana') + `<div class="pg rd"><h3>だれに聞きますか${tip('ask')}</h3><div class="seg two">${[['in', '内蔵AI'], ['gemini', 'Gemini']].map(x => but('aimode', x[0], x[1], (x[0] === 'in') === inner() ? 'on' : '')).join('')}</div><p class="note" style="margin-top:8px">${inner() ? 'この端末の中だけで計算します。圏外でも使えます。' : 'Googleに集計を送って、答えをもらいます。'}</p><h3>何を聞きますか</h3><div class="seg two wide1">${Object.keys(Consult.ASK).map(k => but('askkind', k, k, k === ask.kind ? 'on' : '')).join('')}</div>${inner() && ask.kind !== '自由に聞く' ? '' : `<h3><label for="askfree">${ask.kind === '自由に聞く' ? '聞きたいこと' : '付け足したいこと（なくてもよい）'}</label></h3><textarea id="askfree" rows="3" maxlength="1000" placeholder="${inner() ? '例：7番アイアンのミスを減らしたい' : '例：練習は週に1回、1時間くらい'}">${esc(ask.free)}</textarea>`}<h3>使う記録</h3><div class="seg two">${['最新', '全部'].map(x => but('scope', x, x === '最新' ? '最新のラウンド' : 'これまで全部', ana.scope === x ? 'on' : '')).join('')}</div><div class="acts">${ai.busy ? '' : key || inner() ? but('aiask', '', inner() ? '内蔵AIに聞く' : 'Geminiに聞く', 'btn p') : but('go', 'key', 'Geminiの鍵を入れる', 'btn p')}</div>${res}<div class="ls"><details class="d"><summary><span>渡す文章・ほかのAIアプリ</span><em>見る</em></summary><div class="acts">${navigator.share ? but('asksend', '', 'ほかのAIアプリに渡す', 'btn') : ''}${but('askcopy', '', '文章をコピーする', 'btn')}</div><pre id="asktext">${esc(askText())}</pre></details></div>${key && !inner() ? but('go', 'key', 'AIの鍵の設定', 'btn') : ''}</div>`;
  },
  key: () => { const k = Store.get('aikey'); return head('AIの鍵', keyFrom) + `<div class="pg rd"><p class="note">鍵（APIキー）は、このアプリからGoogleのAI「Gemini」を使うための、自分専用の合言葉です。最初に1回だけ入れます。</p>${k ? '<div class="box">鍵は入っています（終わりの4文字 ' + esc(k.slice(-4)) + '）</div>' : ''}<h3>鍵の作り方</h3><div class="box"><ol><li>下のボタンでGoogleのページを開き、ログインします。</li><li>「APIキーを作成」（Create API key）を押します。</li><li>出てきた鍵をコピーして、この画面に戻ります。</li><li>下の欄に貼り付けて、「保存する」を押します。</li></ol></div><a class="btn a" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Googleの鍵のページを開く</a><h3><label for="aikey">鍵を貼り付ける</label></h3><input id="aikey" type="password" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="220"><div class="acts">${but('keysave', '', '保存する', 'btn p')}${k ? but('keydel', '', '鍵を消す', 'btn') : ''}</div><h3>知っておくこと</h3><div class="box"><ul><li>無料の範囲で使うには、Googleのページで支払いの設定をしないでください。</li><li>無料の範囲では、送った内容がGoogleのサービス改善に使われます。名前など、知られたくないことは書かないでください。</li><li>鍵は人に見せないでください。このiPhoneの中だけに保存し、バックアップにも入れません。</li></ul></div></div>`; },
  set: () => { const c = Brain.cur(), p = Brain.prev(); return head('設定') + `<div class="pg"><h3>バックアップ${tip('backup')}</h3><p class="note">${set.lastBackup ? '前回：' + new Date(set.lastBackup).toLocaleString('ja-JP') : 'まだ書き出していません。'}<br>アイコンを消すと、記録も消えます。</p>${but('backup', '', 'バックアップを書き出す', 'btn p')}${but('restore', '', 'バックアップから復元', 'btn')}${(x => x.length ? `<h3>消したラウンド（${x.length}）</h3><p class="note">消してから30日で、自動で完全に消えます。</p><div class="ls">${x.map(({ r }) => { const t = Stats.total(r.holes); return `<div class="tr"><span>${md(r.date)}<small>${esc(r.course)}　${t.n ? t.n + 'ホール ' + t.s + '打' : '途中'}</small></span>${but('untrash', r.id, '元に戻す')}</div>`; }).join('')}</div>${but('trashask', '', '今すぐ完全に消す', 'btn')}` : '')(Store.trash())}<h3>打ち方</h3><div class="seg two">${['左', '右'].map(v => but('hand', v, v + '打ち', set.hand === v ? 'on' : '')).join('')}</div><h3>パットの距離${tip('pdist')}</h3><div class="seg two">${[['1', '記録する'], ['', '記録しない']].map(v => but('puttdist', v[0], v[1], !!v[0] === (set.puttDist !== false) ? 'on' : '')).join('')}</div><h3>使うクラブ（${set.clubs.length}本）</h3><div class="clubs">${MASTER.map(x => but('clubt', x, x, set.clubs.includes(x) ? 'on' : '')).join('')}</div><h3>番手のキャリー${tip('carry')}</h3><div class="cy">${MASTER.filter(x => set.clubs.includes(x)).map((x, i) => `<label for="cy${i}"><span class="n">${x}</span><input type="number" inputmode="numeric" id="cy${i}" data-carry="${x}" value="${set.carry[x] ?? ''}" min="1" max="400"></label>`).join('')}</div><h3>頭脳${tip('brain')}</h3>${but('braincheck', '', '新しい頭脳があるか確認', 'btn')}${newBrain ? but('brainup', '', '頭脳を ' + esc(newBrain.ver) + ' に更新', 'btn p') : ''}${p ? but('brainroll', '', '1つ前（' + esc(p.ver) + '）に戻す', 'btn') : ''}${but('brainfile', '', 'ファイルから頭脳を入れる', 'btn')}<h3>見本データ${tip('demo')}</h3>${but('demo', 'data', '見本データで見てみる', 'btn')}<h3>版の番号</h3><div class="box"><dl><dt>アプリ</dt><dd>${APP_VERSION}</dd><dt>頭脳</dt><dd>${esc(c?.ver || 'なし')}</dd><dt>データ形式</dt><dd>${Store.FORMAT}</dd></dl></div></div>`; }
};

/* ---------- 目盛り ---------- */
function rule() {
  const r = document.getElementById('rule'); if (!r) return; const c = st().cur, h = hole(), l = h.shots.at(-1), f = document.getElementById('fl');
  const M = st().step === 'pdist', step = M ? .5 : 1, w = M ? 14 : 5, lo = step, hi = M ? 40 : 700; // パットは50cmきざみ
  const p = () => {
    const d = c.d ?? 0; let s = '';
    const n = Math.ceil(200 / w) * step; for (let v = Math.max(0, d - n); v <= d + n; v += step) { const x = 183 + (v - d) / step * w, m = M ? v % 1 === 0 : v % 10 === 0; s += `<path d="M${x} 14v${m ? 28 : !M && v % 5 ? 10 : 18}" stroke="#18210f" stroke-width="${m ? 2.5 : 1.3}"/>` + (m ? `<text x="${x}" y="68" text-anchor="middle" font-size="21" font-weight="700" font-family="DIN Condensed,Bahnschrift,sans-serif" fill="#18210f">${v}</text>` : ''); }
    r.innerHTML = s + '<path d="M183 4V50" stroke="#b04a28" stroke-width="4" stroke-linecap="round"/>';
    document.getElementById('dv').textContent = d; if (f) f.textContent = `いまの打 ${l.club || ''}　${l.res === 'オーバー' ? l.d + d : Math.abs(l.d - d)}y`;
  };
  p(); let x0 = null, d0;
  r.onpointerdown = e => { x0 = e.clientX; d0 = c.d ?? 0; r.setPointerCapture(e.pointerId); };
  r.onpointermove = e => { if (x0 == null) return; const dx = x0 - e.clientX, far = Math.max(0, Math.abs(dx) - 60); c.d = Math.max(lo, Math.min(hi, Math.round(d0 / step + (dx + Math.sign(dx) * far * 1.5) / w) * step)); p(); };
  r.onpointerup = r.onpointercancel = () => { if (x0 != null && live) persist(); x0 = null; };
}

/* ---------- 表示とボタン ---------- */
let shown = '';
function draw() {
  const c = app.querySelector('.chips'), sx = c ? c.scrollLeft : 0, pg = app.querySelector('.pg'), key = scr + tab + ana.scope + (ed ? ed.t : '') + !!voice?.d, sy = pg && key === shown ? pg.scrollTop : 0;
  app.innerHTML = (scr === 'top' && bar ? `<div class="bar" style="padding-top:max(8px,env(safe-area-inset-top))"><span>${esc(bar[0])}</span>${but(bar[1], '', '更新する')}</div>` : '') + S[scr]() + (sheet ? sheetHtml() : '');
  const n = app.querySelector('.chips'); if (n) { n.scrollLeft = sx; const o = n.querySelector('.on'); if (o.offsetLeft < sx + 50 || o.offsetLeft > sx + n.clientWidth - 90) n.scrollLeft = o.offsetLeft - n.clientWidth / 2 + 22; }
  const g = app.querySelector('.pg'); if (g) g.scrollTop = sy; shown = key; rule();
}
let lastStep = '', lastAt = 0;
app.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a, v = b.dataset.v; document.querySelector('.toast')?.remove();
  // 説明の出し入れでは画面を作り直さない（開いている行を閉じないため）
  if (a === 'tip') return showTip(v); if (a === 'untip') return hideTip(); if (a === 'src') return showSrc(v);
  // 画面が切りかわった直後の「二度押し」で、次の質問に答えてしまうのを防ぐ
  if (e.isTrusted && act[a] && lastStep !== '' && Date.now() - lastAt < 220 && a !== 'adj' && a !== 'al' && a !== 'ob' && a !== 'par') return;
  try {
    if (scr === 'round' && act[a]) { const s0 = U.h + st().step; remember(); act[a](v); persist(); lastStep = s0 === U.h + st().step && a !== 'res' && a !== 'putt' ? '' : a; lastAt = Date.now(); }
    else if (nav[a]) nav[a](v);
    else return;
  } catch (x) { console.error(x); toast('うまく動きませんでした。もう一度押してください。'); if (R && !U) { R = null; scr = 'top'; } }
  draw();
  if (a === 'talk' && scr === 'talk' && !hole().talk) document.getElementById('say')?.focus(); // 押した流れの中で、キーボードを出す
});
// 確認画面の直し。下書きだけを変える
app.addEventListener('change', e => {
  const f = e.target.dataset.f, d = voice?.d; if (!f || !d || scr !== 'talk') return; const x = e.target.value || null, [i, k, far] = f.split('.');
  if (far) { d.puttD[k] = Voice.meter(x); e.target.classList.toggle('mis', d.puttD[k] == null); return; }
  if (f === 'putts') { d.putts = x == null ? null : parseInt(x, 10); d.puttLog = d.putts == null ? null : Voice.fit(d.puttLog || [], d.putts); d.puttD = d.putts == null ? null : Voice.fitD(d.puttD, d.putts); }
  else if (i === 'p') d.puttLog[k] = x;
  else d.shots[i][k] = k === 'd' ? (Math.round(+x) >= 1 && Math.round(+x) <= 700 ? Math.round(+x) : null) : k === 'ob' ? !!x : k === 'al' ? x && x.slice(-1) : x;
  // 数字は画面を作り直さない（続けて押した「保存」が効かなくなるため）
  if (k === 'd') e.target.classList.toggle('mis', d.shots[i].d == null); else draw();
});
app.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'say') { const h = hole(); h.talk = t.value.trim() ? t.value.slice(0, 1000) : null; h.talkDone = false; persist(); return; }
  if (t.id === 'askfree') { ask.free = t.value; const p = document.getElementById('asktext'); if (p) p.textContent = askText(); return; }
  if (scr === 'set' && t.dataset.carry) { const n = Math.round(+t.value); set.carry[t.dataset.carry] = n >= 1 && n <= 400 ? n : null; if (!Store.saveSettings(set)) toast('保存できませんでした'); return; }
  if (t.id === 'askmore') { ai.more = t.value; return; }
  if (!ed || scr !== 'edit') return;
  if (t.dataset.y != null) { const n = Math.round(+t.value); ed.c.tees[ed.t].yd[+t.dataset.y] = n >= 1 && n <= 999 ? n : null; const f = ed.c.tees[ed.t].yd.filter(v => v); document.getElementById('esum').textContent = `${f.length}/18ホール　合計 ${f.reduce((a, b) => a + b, 0).toLocaleString()}y`; }
  else if (t.id === 'ename') ed.c.name = t.value.trim() || 'コース';
  else if (t.id === 'tname') { ed.c.tees[ed.t].name = t.value.trim() || 'ティー'; const b = app.querySelector('.tabs .on'); if (b) b.textContent = ed.c.tees[ed.t].name; }
  if (!Store.saveCourse(ed.c)) toast('保存できませんでした');
});

/* ---------- 起動・圏外・更新 ---------- */
draw();
Store.emptyTrash(30);
Brain.init().catch(() => {}).then(() => { if (!liveRound()) checkBrain(false); });
if ('serviceWorker' in navigator && !location.search.includes('nosw')) {
  const seen = w => { if (w && navigator.serviceWorker.controller) { swWait = w; notice(); if (scr === 'top') draw(); } };
  let had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js').then(r => {
    if (r.waiting) seen(r.waiting);
    r.addEventListener('updatefound', () => { const w = r.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed') seen(w); }); });
    let at = Date.now();
    document.addEventListener('visibilitychange', () => { if (document.hidden || liveRound() || Date.now() - at < 60000) return; at = Date.now(); r.update().catch(() => {}); checkBrain(false); });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); had = true; });
}
}

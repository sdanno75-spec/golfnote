// AI（Google の Gemini）に相談の文章を送り、答えを受け取る担当。
// ・鍵（APIキー）は、利用者が画面で入れる。このファイルには絶対に書かない（公開されるため）
// ・鍵は iPhone の中にだけ保存し、バックアップにも入れない
const Ai = (() => {
  // 使うモデル。上から順に試し、使えないときや混んでいるときは次へ進む。どれも無料枠があるもの
  // [モデル, 考える深さ, 最初の文字を待つ秒数]。minimal は、ほとんど考えずにすぐ書き始める
  const MODELS = [['gemini-helium', 'minimal', 12], ['gemini-3.5-flash-lite', 'minimal', 12], ['gemini-flash-latest', 'low', 30]];
  // 話した文章を記録の形に直すとき用。速いものから試す。[モデル, 考える深さ]
  const QUICK = [['gemini-3.5-flash-lite', 'minimal'], ['gemini-helium', 'minimal'], ['gemini-flash-latest', 'low']];
  const URL = 'https://generativelanguage.googleapis.com/v1beta/models/';
  const WAIT = 20; // 話して入れるときに、1つのモデルの返事を待つ秒数
  const GAP = 15; // 相談の答えを書いている途中で、次の文字を待つ秒数
  const RULE = 'スマートフォンの小さい画面で読みます。全体で500字くらいまでにし、最初の1行で結論を書き、大事なことから順に続けてください。見出しと短い箇条書きを使い、表・絵文字・数式の記号は使わないでください。前置きとあいさつはいりません。';
  const MSG = {
    off: 'インターネットにつながりませんでした。電波のよい所で、もう一度押してください。',
    key: '鍵が正しくないか、使えなくなっています。「鍵を入れ直す」から入れ直してください。',
    limit: '無料で使える回数を超えました。少し待つか、明日もう一度試してください。',
    busy: 'AIが混み合っています。少し待って、もう一度押してください。',
    stop: '止めました。',
    slow: '返事に時間がかかりすぎたので、止めました。もう一度押してください。',
    none: 'AIから答えが返りませんでした。聞き方を変えて、もう一度試してください。',
    other: 'AIとつながりましたが、うまく動きませんでした。'
  };
  const fail = (kind, more = '') => Object.assign(Error(MSG[kind] + more), { kind });

  // うまくいかなかった返事を、案内の種類に直す
  function bad(r, j) {
    const why = JSON.stringify(j?.error || '');
    if (r.status === 401 || r.status === 403 || /API_KEY|API key/.test(why)) return fail('key');
    if (r.status === 429) return fail('limit');
    if (r.status >= 500) return fail('busy');
    return fail('other', '（番号 ' + r.status + '）');
  }
  const post = (key, body, signal) => ({ method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': key }, body, signal, referrerPolicy: 'strict-origin-when-cross-origin', credentials: 'omit' });
  const words = j => (j?.candidates?.[0]?.content?.parts || []).filter(p => !p.thought && typeof p.text === 'string').map(p => p.text).join('');

  async function once(model, key, body, f, wait) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), wait * 1000);
    try {
      let r, j;
      try { r = await f(URL + model + ':generateContent', post(key, body, c.signal)); j = await r.json().catch(() => null); }
      catch { throw fail(c.signal.aborted ? 'slow' : 'off'); }
      if (!r.ok) throw bad(r, j);
      const a = j?.candidates?.[0], text = words(j).trim();
      if (!text) throw fail('none');
      return { text: text + (a.finishReason === 'MAX_TOKENS' ? '\n\n（長いため、途中で切れています）' : ''), model };
    } finally { clearTimeout(t); }
  }
  // 書けた所から順に受け取る。on(ここまでの文) を、文字が届くたびに呼ぶ。stop … 途中でやめるための合図
  async function flow(model, key, body, f, wait, on, stop) {
    const c = new AbortController(), quit = () => c.abort(); let t, late = false, all = '', end = '';
    const beat = s => { clearTimeout(t); t = setTimeout(() => { late = true; c.abort(); }, s * 1000); };
    const take = j => { const w = words(j); end = j?.candidates?.[0]?.finishReason || end; if (w) { all += w; beat(GAP); on?.(all); } };
    const row = l => { if (l.startsWith('data:')) { let j; try { j = JSON.parse(l.slice(5)); } catch { return; } take(j); } };
    if (stop?.aborted) throw fail('stop'); stop?.addEventListener('abort', quit); beat(wait);
    try {
      try {
        const r = await f(URL + model + ':streamGenerateContent?alt=sse', post(key, body, c.signal));
        if (!r.ok) throw bad(r, await r.json().catch(() => null));
        if (!r.body?.getReader) take(await r.json());
        else {
          const rd = r.body.getReader(), de = new TextDecoder(); let rest = '';
          for (;;) { const { done, value } = await rd.read(); if (done) break; const l = (rest + de.decode(value, { stream: true })).split(/\r?\n/); rest = l.pop(); l.forEach(row); }
          row(rest + de.decode());
        }
      } catch (e) {
        if (e.kind) throw e; if (stop?.aborted) throw fail('stop');
        if (!all.trim()) throw fail(late ? 'slow' : 'off'); end = 'CUT'; // 途中まで届いていれば、そこまでを答えにする
      }
      if (!all.trim()) throw fail('none');
      return { text: all.trim() + (end === 'MAX_TOKENS' ? '\n\n（長いため、途中で切れています）' : end === 'CUT' ? '\n\n（電波が切れたため、途中までです）' : ''), model };
    } finally { clearTimeout(t); stop?.removeEventListener('abort', quit); }
  }
  // talk … [{ who:'me'|'ai', text }]。最後は必ず me
  // opt.rule … 役目の文（決まった形＝JSONで返してもらうとき）。速いモデルを使う、opt.wait … 1つのモデルを待つ秒数
  // opt.on … 相談の答えを、書けた所から順に受け取る。opt.stop … 途中でやめる合図
  // 考える深さを指定しないと、標準の「深く考える」になり、返事がとても遅くなる
  async function send(key, talk, f = (...a) => fetch(...a), opt = {}) {
    const bodyOf = level => JSON.stringify({ systemInstruction: { parts: [{ text: opt.rule || RULE }] }, generationConfig: { thinkingConfig: { thinkingLevel: level }, ...(opt.rule ? { responseMimeType: 'application/json', temperature: 0 } : {}) }, contents: talk.map(t => ({ role: t.who === 'ai' ? 'model' : 'user', parts: [{ text: t.text }] })) });
    let first;
    for (const [m, level, wait] of opt.rule ? QUICK : MODELS) {
      try { return opt.rule ? await once(m, key, bodyOf(level), f, opt.wait || WAIT) : await flow(m, key, bodyOf(level), f, opt.wait || wait, opt.on, opt.stop); }
      catch (e) { first ??= e; if (e.kind === 'key' || e.kind === 'off' || e.kind === 'stop' || !e.kind) throw e; /* 鍵と電波のほかは、次のモデルで試す */ }
    }
    throw first;
  }
  // AI の答えを画面用にする。中身は必ず無害な文字に直してから、見出し・太字・箇条書きだけを付ける
  // src＝出どころの一覧、no＝何番目の答えか。文の中の [[?名前]] を「?」のボタンにする
  function html(t, src, no) {
    const E = s => s.replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';'), B = s => E(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*\*/g, '').replace(/\[\[\?(\w+)\]\]/g, (_, k) => src && Object.hasOwn(src, k) ? '<button type="button" class="tp" data-a="src" data-v="' + no + ':' + k + '" aria-label="この助言の出どころ"><i>?</i></button>' : '');
    return String(t).split(/\r?\n/).map(l => {
      let m;
      if (!l.trim() || /^\s*([-*_]\s*){3,}$/.test(l)) return '';
      if (m = /^\s*#{1,6}\s+(.*)/.exec(l)) return '<h4>' + B(m[1]) + '</h4>';
      if (m = /^(\s*)[-*・•]\s*(?!\*)(.*)/.exec(l)) return '<p class="li' + (m[1].length > 1 ? ' in' : '') + '"><span>・</span><span>' + B(m[2]) + '</span></p>';
      if (m = /^(\s*)(\d+)[.)．]\s+(.*)/.exec(l)) return '<p class="li"><span>' + m[2] + '.</span><span>' + B(m[3]) + '</span></p>';
      return '<p>' + B(l.trim()) + '</p>';
    }).join('');
  }
  const okKey = k => /^[\w.\-]{20,200}$/.test(k);
  return { send, html, okKey, MODELS };
})();
if (typeof module !== 'undefined') module.exports = Ai;

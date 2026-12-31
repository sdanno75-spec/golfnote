// 話した文章を、1ホール分の記録の形に直す担当。通信は ai.js にまかせ、返ってきた中身はここで1つずつ確かめる。
// AI の返事は信用しない：一覧にない言葉、変な数字は捨てて「未入力」にする。聞いていないことを勝手に埋めない。
const Voice = (() => {
  const LIES = ['ティー', '特設ティー', 'フェアウェイ', 'ラフ', 'バンカー', '傾斜', '林・悪いライ', '花道・カラー'];
  const RES = ['グッド', 'ダフリ', 'トップ', 'テンプラ', 'シャンク', 'スライス', 'フック', '押し出し', '引っかけ', 'その他ミス', 'チャックリ', 'だるま落とし', 'ショート', 'オーバー', '出なかった'];
  const PUTT = ['グッド', '読み間違い', '読みが甘い', '距離感ミス', 'インパクトミス', 'アライメントミス 左', 'アライメントミス 右'], END = ['カップイン', 'OK'];
  const RULE = 'あなたは、ゴルフの1ホール分の話し言葉を、決まった形のデータに直す係です。助言や感想は書かず、JSONだけを返してください。話していないことは推測せず、必ず null にしてください。';
  // ctx … { par, yd, hand, clubs, all, had: すでに入っている打（続きに足すとき） }
  function prompt(say, { par, yd, hand, clubs, all, had = [] }) {
    const L = hand === '左';
    return ['次の【話した文章】を、下の形のJSONに直してください。音声入力なので、聞きまちがいや変換まちがいが混ざっています。ゴルフの言葉として自然な意味に読みかえてください（例：「題名版アイアン」のような変換は、番手の聞きまちがいを疑う）。はっきりしないときは null にし、notes に短く書いてください。', '',
      '{"shots":[{"club":文字かnull,"d":数字かnull,"lie":文字かnull,"res":文字かnull,"al":"左"か"右"かnull,"ob":trueかfalse}],"putts":数字かnull,"puttD":[数字かnull],"puttLog":[文字かnull],"score":数字かnull,"notes":[文字]}', '',
      '【決まり】',
      '- shots は打った順。パットは入れない。1打も抜かさず、話していない打を足さない。',
      '- club は次のどれか：' + all.join('、') + '。この人が使うのは ' + clubs.join('、') + '。ドライバー＝1W、スプーン＝3W、クリーク＝5W、ユーティリティ＝U、ピッチング＝PW、アプローチウェッジ＝UW、サンド＝SW。「58度」＝58°。「さっきと同じクラブ」は前の打のclub。',
      '- d は、その打を打つ前の、グリーンまでの残り距離（ヤード）。「残り150」「150から」は150。「200飛んだ」のような飛んだ距離は d に入れない。',
      '- lie は、その打を打つ前のボールの場所。次のどれか：' + LIES.join('、') + '。1打目はティー。「右のラフに行った」は、次の打の lie がラフ。OBのあと前進4打の場所から打ったら、特設ティー。グリーン周りの短い芝は、花道・カラー。',
      '- res は、その打の結果。次のどれか：' + RES.join('、') + '。良い当たり、ナイスショット、ナイスアウト、うまく乗ったは、グッド。バンカーから出なかった打は、出なかった。結果を話していない打は null。',
      '- この人は' + hand + '打ち。曲がる向きだけ話したときは、' + (L ? '左へ曲がる＝スライス、右へ曲がる＝フック、左へまっすぐ＝押し出し、右へまっすぐ＝引っかけ' : '右へ曲がる＝スライス、左へ曲がる＝フック、右へまっすぐ＝押し出し、左へまっすぐ＝引っかけ') + '。',
      '- al は、構え（アライメント）が左・右にずれていたと話したときだけ。ob は、その打がOBか池に入ったときだけ true。',
      '- putts はパット数。OKの1打も数える。直接入ったら 0。パットの話がなければ null。',
      '- puttD は putts と同じ長さ。それぞれのパットを打つ前の、カップまでの距離（メートル。0.5きざみ）。「7メートルから」は7、「50センチ残った」は次のパットが0.5、「1メートルに寄せた」も次のパットが1。歩数で話したら、1歩を1メートルとする。話していない所は null。',
      '- puttLog は putts と同じ長さ。最後以外は次のどれか：' + PUTT.join('、') + '。最後は カップイン か OK。話していない所は null。強すぎた・弱すぎた・ショート・オーバーは、距離感ミス。曲がる向きが逆だったら読み間違い、思ったより曲がったら読みが甘い。',
      '- score は、このホールのスコアを話したときだけ。パー' + par + 'なので、パー＝' + par + '、ボギー＝' + (par + 1) + '、ダボ＝' + (par + 2) + '。話していなければ null。',
      '- notes は、聞き取れなかった所や迷った所だけを、30字以内の日本語で3つまで。なければ []。', '',
      '【ホール】パー' + par + (yd ? '、' + yd + 'ヤード' : ''),
      ...(had.length ? ['【入力ずみの打】' + had.map((s, i) => (i + 1) + '打目 ' + [s.d != null && '残り' + s.d, s.lie, s.club, s.res, s.ob && 'OB・池'].filter(Boolean).join(' ')).join('、') + '。shots には、これに続く打だけを入れる。1打目がティーという決まりは使わない。'] : []),
      '【話した文章】', String(say).slice(0, 1000)].join('\n');
  }
  const one = (list, v) => { if (typeof v !== 'string') return null; const t = v.normalize('NFKC').trim(); return list.find(x => x.normalize('NFKC') === t) ?? null; };
  const int = (v, lo, hi) => { const n = typeof v === 'string' && /^\d+$/.test(v.trim()) ? +v : v; return typeof n === 'number' && isFinite(n) && Math.round(n) >= lo && Math.round(n) <= hi ? Math.round(n) : null; };
  const clubOf = (all, v) => one(all, v) ?? one(all, String(v ?? '') + '°') ?? one(all, String(v ?? '').toUpperCase());
  function parse(text, { yd, all, had = [] }) {
    let j; try { const t = String(text); j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch { throw Error('形が違う'); }
    if (!j || typeof j !== 'object') throw Error('形が違う');
    const shots = (Array.isArray(j.shots) ? j.shots : []).slice(0, 20).filter(s => s && typeof s === 'object').map(s => ({ lie: one(LIES, s.lie), d: int(s.d, 1, 700), club: clubOf(all, s.club), res: one(RES, s.res), al: one(['左', '右'], s.al), ob: s.ob === true, by: 'voice' }));
    shots.forEach((s, i) => { // 決まりから必ず分かることだけを補う
      const p = i ? shots[i - 1] : had.at(-1);
      if (!p) { s.lie = 'ティー'; s.d ??= yd ?? null; }
      else if (p.ob && s.lie === 'ティー') s.d ??= p.d;
      else if (p.res === '出なかった' && !p.ob) { s.lie ??= p.lie; s.d ??= p.d; }
    });
    const putts = int(j.putts, 0, 12), log = Array.isArray(j.puttLog) ? j.puttLog : [];
    return { shots, putts, puttD: putts == null ? null : fitD(j.puttD, putts), puttLog: putts == null ? null : fit(log, putts), score: int(j.score, 1, 30), notes: (Array.isArray(j.notes) ? j.notes : []).filter(n => typeof n === 'string' && n.trim()).slice(0, 3).map(n => n.trim().slice(0, 60)) };
  }
  // パットの振り返りを、パット数の長さにそろえる（最後はカップインか OK だけ）
  const fit = (log, n) => Array.from({ length: n }, (_, i) => one(i === n - 1 ? END : PUTT, i === n - 1 ? (log.length <= n ? log[i] : log.at(-1)) : log[i]));
  const meter = v => { const n = typeof v === 'string' && /^\d+(\.\d+)?$/.test(v.trim()) ? +v : v; return typeof n === 'number' && n > 0 && n <= 60 ? Math.max(.5, Math.round(n * 2) / 2) : null; };
  const fitD = (D, n) => Array.from({ length: n }, (_, i) => meter(Array.isArray(D) ? D[i] : null));
  // 元のホールに当てはめた、新しいホールを返す（元は変えない）。redo＝最初から入れ直す
  function merge(h, d, redo) {
    const old = redo ? [] : h.shots, shots = [...old, ...d.shots.map(s => ({ ...s }))];
    // 前進4打は、OBの1打のほかにもう1打足す
    const fwd = d.shots.filter((s, i) => s.lie === '特設ティー' && (i ? d.shots[i - 1] : old.at(-1))?.ob).length;
    const keep = d.putts == null && !redo;
    return { ...h, shots, putts: keep ? h.putts : d.putts, puttLog: keep ? h.puttLog ?? null : d.puttLog, puttD: keep ? h.puttD ?? null : d.puttD ?? null, adj: (redo ? 0 : h.adj || 0) + fwd };
  }
  return { LIES, RES, PUTT, END, RULE, prompt, parse, fit, fitD, meter, merge };
})();
if (typeof module !== 'undefined') module.exports = Voice;

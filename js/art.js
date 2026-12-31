// 絵の部品（すべて線と面のデータ。画像ファイルは使わない）
const sv=(vb,p,a='')=>`<svg viewBox="${vb}" ${a} aria-hidden="true">${p}</svg>`;
const ball=(x,y,r=9)=>`<ellipse cx="${x+4}" cy="${y+r}" rx="${r+3}" ry="3" fill="#0004"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><path d="M${x-r*.7} ${y+r*.7}a${r} ${r} 0 0 0 ${r*1.6} -${r*.6}a${r*1.2} ${r*1.2} 0 0 1 -${r*1.6} ${r*.6}" fill="#b9c8c4"/>`;
const flag=(x,y,h)=>`<path d="M${x} ${y}V${y-h}" stroke="#fff" stroke-width="2.5"/><path d="M${x} ${y-h}l${h*.5} ${h*.17}l-${h*.5} ${h*.17}z" fill="#b04a28"/>`;
const sky='<rect width="160" height="90" fill="#cbd5de"/>';
const LIE=[
['フェアウェイ',sky+'<path d="M0 34Q80 22 160 34V90H0z" fill="#6f8c3a"/><path d="M20 90L58 29H78L62 90zM104 90L96 29H114L148 90z" fill="#8aa552"/>'+ball(82,64)],
['ラフ',sky+'<path d="M0 30Q80 40 160 26V90H0z" fill="#46632a"/>'+ball(80,62)+'<path d="'+[...Array(27)].map((_,i)=>`M${i*6} 92l${i%2?5:-2} -${26+i*7%16}l4 ${26+i*7%16}`).join('')+'" fill="#6d8c40"/>'],
['バンカー',sky+'<path d="M0 26Q80 14 160 26V90H0z" fill="#5d7b31"/><path d="M8 62C10 36 52 44 78 38S150 36 154 60S120 96 78 92S6 88 8 62z" fill="#d9b765"/><path d="M12 68C18 48 54 54 80 48S144 48 150 66S116 96 78 92S8 88 12 68z" fill="#f2dda3"/>'+ball(82,68)],
['傾斜',sky+'<path d="M0 82C50 76 90 48 160 14V90H0z" fill="#5d7b31"/><path d="M0 88C60 84 110 62 160 40V90H0z" fill="#46632a"/>'+ball(88,42)],
['林・悪いライ',sky+'<path d="M0 56Q80 48 160 56V90H0z" fill="#33471f"/><path d="M20 62V-4h12v66zM118 66V-4h15v70zM74 54V-4h7v58z" fill="#6b4a2f"/><path d="M28 62V-4h4v66zM127 66V-4h6v70z" fill="#4d331f"/><path d="M0 0H160V14Q140 30 120 16T78 18T34 18T0 16z" fill="#22301a"/>'+ball(94,63)],
['花道・カラー',sky+'<path d="M0 34Q80 24 160 34V90H0z" fill="#5d7b31"/><ellipse cx="98" cy="44" rx="56" ry="13" fill="#b3c477"/><path d="M44 90Q60 62 66 50L112 54Q92 66 96 90z" fill="#8aa552"/>'+flag(104,42,34)+ball(74,64)]];
const dash='<path d="M50 58V4" stroke="#c9bfae" stroke-width="2" stroke-dasharray="3 5" fill="none"/>',gnd='<path d="M6 54H94" stroke="#9fb06f" stroke-width="4"/>';
const line=d=>`<path d="${d}" stroke="#b04a28" stroke-width="4.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`,b=(x,y)=>`<circle cx="${x}" cy="${y}" r="5" fill="#18210f"/>`;
// 曲がりの絵は右打ちで描き、左打ちなら左右を反転する
const MISS=[['ダフリ',gnd+'<path d="M8 54q9 13 20 0z" fill="#7a5632"/>'+line('M30 48Q44 24 56 48')+b(56,48)],
['トップ',gnd+line('M16 47H34M44 47H56M66 47H78')+b(88,47)],
['テンプラ',gnd+line('M22 48C26 -8 48 -8 54 44')+b(54,48)],
['シャンク',dash+line('M50 58V46L88 34')+b(88,34),1],
['スライス',dash+line('M50 58C46 34 52 18 82 10')+b(82,10),1],
['フック',dash+line('M50 58C54 34 48 18 18 10')+b(18,10),1],
['押し出し',dash+line('M50 58L78 8')+b(78,8),1],
['引っかけ',dash+line('M50 58L22 8')+b(22,8),1],
['その他ミス',line('M40 20a10 10 0 1 1 14 10q-4 3 -4 8M50 49v.1')]];

// 残り80y以下で出すミス（アプローチ用）
const pin='<path d="M66 54V16" stroke="#565c48" stroke-width="2.5"/><path d="M66 16l15 5l-15 5z" fill="#565c48"/>';
const MISS_SHORT=[
['チャックリ',gnd+'<path d="M12 54q13 17 28 0z" fill="#7a5632"/>'+line('M42 48Q49 38 56 48')+b(56,48)],
['だるま落とし',gnd+[0,1,2,3,4,5].map(i=>`<path d="M${30+i*8} 54l${i%2?3:-3} -13" stroke="#6d8c40" stroke-width="3" stroke-linecap="round"/>`).join('')+'<path d="M14 47H74M66 41l8 6l-8 6" stroke="#18210f" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'+line('M50 34V22')+b(50,14)],
MISS[1],
['ショート',gnd+pin+line('M10 48Q24 14 40 47')+b(41,48)],
['オーバー',gnd+pin+line('M10 48Q46 -22 86 47')+b(88,48)],
MISS[3],MISS[6],MISS[7],MISS[8]];

// グリーン周りのバンカーで出すミス（「出なかった」は大きいボタンにする）
const MISS_SAND=[MISS_SHORT[2],MISS_SHORT[3],MISS_SHORT[4],MISS[3],MISS[6],MISS[7]];
const SAND_ICON=sv('0 0 46 46','<path d="M3 18H12Q16 40 30 38T43 18" fill="none" stroke="#f2dda3" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 27Q19 12 25 27" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 6"/><circle cx="27" cy="31" r="4.5" fill="#fff"/>');

// パットの反省（上から見た絵。[記録する名前, 絵, ボタンの文字]）。点線＝正しい道、赤＝実際
const cup='<circle cx="50" cy="11" r="7" fill="#18210f"/>',way=d=>'<path d="'+d+'" stroke="#9a9078" stroke-width="2.5" stroke-dasharray="3 5" fill="none"/>';
const face0=a=>'<g transform="rotate('+a+' 50 46)"><path d="M36 53H64" stroke="#565c48" stroke-width="6" stroke-linecap="round"/>'+line('M50 44V20M43 27L50 19L57 27')+'</g>';
const MIC=sv('0 0 20 20','<rect x="7" y="2" width="6" height="10" rx="3" fill="currentColor"/><path d="M4 9.5a6 6 0 0 0 12 0M10 15.5V18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>');
const PUTT_MISS=[
['読み間違い',cup+way('M50 54C76 42 74 20 57 13')+line('M50 54C58 40 74 28 90 20')+b(50,54)],
['読みが甘い',cup+way('M50 54C78 42 76 18 57 12')+line('M50 54C60 38 52 22 32 10')+b(50,54)],
['距離感ミス','<circle cx="54" cy="31" r="8" fill="#18210f"/>'+line('M8 31H34M27 24L35 31L27 38')+way('M64 31H86')+b(91,31)],
['インパクトミス','<path d="M22 44H66" stroke="#565c48" stroke-width="11" stroke-linecap="round"/><path d="M44 38V50" stroke="#fff" stroke-width="3"/>'+line('M72 20L80 10M79 27L91 22M62 17L63 5')+b(65,31)],
['アライメントミス 左',cup+way('M50 50V20')+face0(-24),'アライメント<br>← 左'],
['アライメントミス 右',cup+way('M50 50V20')+face0(24),'アライメント<br>右 →']];
const CUP_ICON=sv('0 0 46 46','<ellipse cx="29" cy="36" rx="13" ry="5" fill="#0006"/><path d="M29 36V6" stroke="#fff" stroke-width="2.5"/><path d="M29 6l13 5l-13 5z" fill="#f1cf9c"/><circle cx="9" cy="33" r="5" fill="#fff"/>');

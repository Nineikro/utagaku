const ROMAJI_MAP: Record<string, string> = {
  // Combinações de 4 e 3 letras
  xtsu: 'っ',
  ltsu: 'っ',
  kya: 'きゃ',
  kyu: 'きゅ',
  kyo: 'きょ',
  sha: 'しゃ',
  shu: 'しゅ',
  sho: 'しょ',
  she: 'しぇ',
  sya: 'しゃ',
  syu: 'しゅ',
  syo: 'しょ',
  sye: 'しぇ',
  cha: 'ちゃ',
  chu: 'ちゅ',
  cho: 'ちょ',
  che: 'ちぇ',
  tya: 'ちゃ',
  tyu: 'ちゅ',
  tyo: 'ちょ',
  tye: 'ちぇ',
  cya: 'ちゃ',
  cyu: 'ちゅ',
  cyo: 'ちょ',
  nya: 'にゃ',
  nyu: 'にゅ',
  nyo: 'にょ',
  hya: 'ひゃ',
  hyu: 'ひゅ',
  hyo: 'ひょ',
  mya: 'みゃ',
  myu: 'みゅ',
  myo: 'みょ',
  rya: 'りゃ',
  ryu: 'りゅ',
  ryo: 'りょ',
  gya: 'ぎゃ',
  gyu: 'ぎゅ',
  gyo: 'ぎょ',
  jya: 'じゃ',
  jyu: 'じゅ',
  jyo: 'じょ',
  jye: 'じぇ',
  zya: 'じゃ',
  zyu: 'じゅ',
  zyo: 'じょ',
  zye: 'じぇ',
  dya: 'ぢゃ',
  dyu: 'ぢゅ',
  dyo: 'ぢょ',
  bya: 'びゃ',
  byu: 'びゅ',
  byo: 'びょ',
  pya: 'ぴゃ',
  pyu: 'ぴゅ',
  pyo: 'ぴょ',
  fya: 'ふゃ',
  fyu: 'ふゅ',
  fyo: 'ふょ',
  shi: 'し',
  chi: 'ち',
  tsu: 'つ',
  xtu: 'っ',
  ltu: 'っ',
  xya: 'ゃ',
  xyu: 'ゅ',
  xyo: 'ょ',
  lya: 'ゃ',
  lyu: 'ゅ',
  lyo: 'ょ',
  xwa: 'ゎ',
  lwa: 'ゎ',
  // Combinações de 2 letras
  ka: 'か',
  ki: 'き',
  ku: 'く',
  ke: 'け',
  ko: 'こ',
  sa: 'さ',
  si: 'し',
  su: 'す',
  se: 'せ',
  so: 'そ',
  ta: 'た',
  ti: 'ち',
  tu: 'つ',
  te: 'て',
  to: 'と',
  na: 'な',
  ni: 'に',
  nu: 'ぬ',
  ne: 'ね',
  no: 'の',
  ha: 'は',
  hi: 'ひ',
  hu: 'ふ',
  fu: 'ふ',
  he: 'へ',
  ho: 'ほ',
  ma: 'ま',
  mi: 'み',
  mu: 'む',
  me: 'め',
  mo: 'も',
  ya: 'や',
  yu: 'ゆ',
  yo: 'よ',
  ra: 'ら',
  ri: 'り',
  ru: 'る',
  re: 'れ',
  ro: 'ろ',
  wa: 'わ',
  wi: 'ゐ',
  we: 'ゑ',
  wo: 'を',
  ga: 'が',
  gi: 'ぎ',
  gu: 'ぐ',
  ge: 'げ',
  go: 'ご',
  za: 'ざ',
  zi: 'じ',
  ji: 'じ',
  zu: 'ず',
  ze: 'ぜ',
  zo: 'ぞ',
  da: 'だ',
  di: 'ぢ',
  du: 'づ',
  de: 'で',
  do: 'ど',
  ba: 'ば',
  bi: 'び',
  bu: 'ぶ',
  be: 'べ',
  bo: 'ぼ',
  pa: 'ぱ',
  pi: 'ぴ',
  pu: 'ぷ',
  pe: 'ぺ',
  po: 'ぽ',
  ja: 'じゃ',
  ju: 'じゅ',
  jo: 'じょ',
  je: 'じぇ',
  fa: 'ふぁ',
  fi: 'ふぃ',
  fe: 'ふぇ',
  fo: 'ふぉ',
  va: 'ゔぁ',
  vi: 'ゔぃ',
  vu: 'ゔ',
  ve: 'ゔぇ',
  vo: 'ゔぉ',
  xa: 'ぁ',
  xi: 'ぃ',
  xu: 'ぅ',
  xe: 'ぇ',
  xo: 'ぉ',
  la: 'ぁ',
  li: 'ぃ',
  lu: 'ぅ',
  le: 'ぇ',
  lo: 'ぉ',
  nn: 'ん',
  "n'": 'ん',
  xn: 'ん',
  // Vogais e alongamento
  a: 'あ',
  i: 'い',
  u: 'う',
  e: 'え',
  o: 'お',
  '-': 'ー',
};

const CONSONANTS = new Set('bcdfghjklmnpqrstvwxz'.split(''));

/**
 * Converte romaji para hiragana em tempo real (estilo WaniKani/IME).
 * Quando finalize = true (ao enviar com Enter), um "n" isolado no final vira "ん".
 * Regra padrão de IME: use "nn" antes de vogal (ex.: konnna → こんな).
 */
export function romajiToHiragana(input: string, finalize = false): string {
  const lower = input.toLowerCase();
  let out = '';
  let i = 0;

  while (i < lower.length) {
    const ch = lower[i];

    if (ch === 'n') {
      if (i + 1 < lower.length) {
        const next = lower[i + 1];
        if (next === 'n' || next === "'") {
          out += 'ん';
          i += 2;
          continue;
        }
        if (CONSONANTS.has(next) && next !== 'y') {
          out += 'ん';
          i += 1;
          continue;
        }
      } else if (finalize) {
        out += 'ん';
        i += 1;
        continue;
      } else {
        out += 'n';
        i += 1;
        continue;
      }
    }

    // Consoante dobrada gera っ (ex.: itta → いった, shippai → しっぱい)
    if (i + 1 < lower.length && CONSONANTS.has(ch) && lower[i + 1] === ch) {
      out += 'っ';
      i += 1;
      continue;
    }

    // "tch" gera っ antes de "ch" (ex.: matcha → まっちゃ)
    if (i + 2 < lower.length && lower.slice(i, i + 3) === 'tch') {
      out += 'っ';
      i += 1;
      continue;
    }

    let matched = false;
    for (const len of [4, 3, 2, 1]) {
      if (i + len <= lower.length) {
        const chunk = lower.slice(i, i + len);
        const kana = ROMAJI_MAP[chunk];
        if (kana) {
          out += kana;
          i += len;
          matched = true;
          break;
        }
      }
    }

    if (!matched) {
      out += input[i];
      i += 1;
    }
  }

  return out;
}

/**
 * Converte katakana básico para hiragana (caso o usuário cole katakana).
 */
export function katakanaToHiragana(text: string): string {
  return text.replace(/[ァ-ヶ]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60)
  );
}

/**
 * Normaliza uma leitura para comparação (remove espaços e traços 〜).
 */
export function normalizeReading(text: string): string {
  const converted = katakanaToHiragana(romajiToHiragana(text, true));
  return converted.replace(/[\s　・〜～~。、.,!?'"「」『』()]/g, '');
}

export function hasRemainingLatinLetters(text: string): boolean {
  return /[a-zA-Z]/.test(text);
}

export function hasJapaneseChars(text: string): boolean {
  return /[぀-ヿ㐀-䶿一-龯]/.test(text);
}
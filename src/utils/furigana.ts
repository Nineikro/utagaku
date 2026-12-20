export interface RubySegment {
  text: string;
  furigana?: string;
}

const KANJI_TEST = /[\u4e00-\u9faf\u3400-\u4dbf\u3005]/;
const KANJI_SPLIT = /([\u4e00-\u9faf\u3400-\u4dbf\u3005]+)/;

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toHiragana(str: string): string {
  return str.replace(/[\u30a1-\u30f6]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0x60)
  );
}

export function buildFuriganaSegments(
  surface: string,
  reading?: string
): RubySegment[] {
  const cleanReading = reading?.trim();
  if (!cleanReading || cleanReading === surface) {
    return [{ text: surface }];
  }

  // Sem kanji na palavra (ex.: leitura poética sobre katakana)
  if (!KANJI_TEST.test(surface)) {
    return [{ text: surface, furigana: cleanReading }];
  }

  const parts = surface
    .split(KANJI_SPLIT)
    .filter(Boolean)
    .map((text) => ({
      text,
      isKanji: KANJI_TEST.test(text),
    }));

  const kanjiIndexes = parts
    .map((part, idx) => (part.isKanji ? idx : -1))
    .filter((idx) => idx !== -1);

  // Caso 1: leitura completa (ex.: "届かない" + "とどかない" ou "思い出す" + "おもいだす")
  const pattern =
    '^' +
    parts
      .map((part) =>
        part.isKanji ? '(.+?)' : escapeRegex(toHiragana(part.text))
      )
      .join('') +
    '$';

  const fullMatch = toHiragana(cleanReading).match(new RegExp(pattern));
  if (fullMatch) {
    let groupIdx = 1;
    return parts.map((part) =>
      part.isKanji
        ? { text: part.text, furigana: fullMatch[groupIdx++] }
        : { text: part.text }
    );
  }

  // Caso 2: só a leitura do kanji (ex.: "届かない" + "とど", "見て" + "み", "騒ぐ" + "さわ")
  if (kanjiIndexes.length === 1) {
    return parts.map((part) =>
      part.isKanji
        ? { text: part.text, furigana: cleanReading }
        : { text: part.text }
    );
  }

  // Caso 3: 2+ blocos de kanji com leituras separadas por espaço (ex.: "思い出す" + "おも だ")
  const splitReadings = cleanReading.split(/\s+/);
  if (splitReadings.length === kanjiIndexes.length) {
    let readingIdx = 0;
    return parts.map((part) =>
      part.isKanji
        ? { text: part.text, furigana: splitReadings[readingIdx++] }
        : { text: part.text }
    );
  }

  // Fallback para leituras poéticas que cobrem a expressão inteira
  return [{ text: surface, furigana: cleanReading }];
}
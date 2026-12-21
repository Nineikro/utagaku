import { catalog } from '../../data/catalog';
import type { ReviewAspect } from '../../services/srsService';
import type {
  EnrichedSong,
  JlptLevel,
  LexiconEntry,
  Playlist,
  SrsStage,
} from '../../types';

export type QuizSource =
  | 'catalogo'
  | 'caderno'
  | 'musica'
  | 'playlist'
  | 'nivel';

export type PracticeTab = 'srs' | 'livre' | 'kana';
export type SessionKind = 'srs' | 'livre';
export type QuizMode = 'misto' | 'significado' | 'leitura' | 'verso';
export type FreeQuizMode = 'duplo' | QuizMode;
export type SrsStyle = 'duplo' | QuizMode;
export type ConcreteMode = Exclude<QuizMode, 'misto'>;
export type AnswerInputMode = 'digitar' | 'multipla';

export interface QuizOption {
  id: string;
  label: string;
  sub?: string;
}

export interface VerseContext {
  fullLine: string;
  blankedLine: string;
  superficie: string;
  traducao: string;
  songTitle: string;
}

export interface QuizQuestion {
  id: string;
  mode: ConcreteMode;
  entry: LexiconEntry;
  promptMain: string;
  promptHint?: string;
  translationHint?: string;
  songTitle?: string;
  verseContext?: VerseContext;
  options: QuizOption[];
  correctOptionId: string;
  isRetry?: boolean;
}

export interface AnsweredItem {
  question: QuizQuestion;
  chosenOptionId: string;
  typedValue?: string;
  isCorrect: boolean;
  wasFuzzy?: boolean;
}

export interface EntrySessionTrack {
  entry: LexiconEntry;
  requiredAspects: Array<ReviewAspect | 'verso'>;
  doneAspects: Partial<Record<ReviewAspect | 'verso', boolean>>;
  meaningMistakes: number;
  readingMistakes: number;
  verseMistakes: number;
  fromStage: SrsStage;
  usedHint: boolean;
  finalized: boolean;
}

export interface SrsTransitionFeedback {
  entryId: string;
  aspect: ReviewAspect | 'verso';
  fromStage: SrsStage;
  toStage: SrsStage;
  nextReviewAt: string | null;
  hadMistake: boolean;
  usedHint?: boolean;
  requeued: boolean;
  pendingPartnerAspect?: ReviewAspect;
  retryQuestionId?: string;
}

export interface SrsSessionResultItem {
  entry: LexiconEntry;
  fromStage: SrsStage;
  toStage: SrsStage;
  nextReviewAt: string | null;
  meaningMistakes: number;
  readingMistakes: number;
  verseMistakes: number;
  testedMeaning: boolean;
  testedReading: boolean;
  usedHint?: boolean;
}

export const HAS_KANJI = /[\u4e00-\u9faf\u3400-\u4dbf\u3005]/;
export const ALL_JLPT_LEVELS: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1', 'N?'];
export const QUESTION_COUNTS = [5, 10, 15, 0] as const; // 0 = todas
export const NEW_SRS_BATCH_COUNTS = [5, 10, 15] as const;

export function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function spaceOutSameEntry(questions: QuizQuestion[]): QuizQuestion[] {
  const shuffled = shuffle(questions);
  for (let i = 1; i < shuffled.length; i++) {
    if (shuffled[i].entry.id === shuffled[i - 1].entry.id) {
      const swapIdx = shuffled.findIndex(
        (q, idx) =>
          idx > i &&
          q.entry.id !== shuffled[i - 1].entry.id &&
          (idx + 1 >= shuffled.length ||
            shuffled[idx + 1].entry.id !== shuffled[i].entry.id)
      );
      if (swapIdx !== -1) {
        [shuffled[i], shuffled[swapIdx]] = [shuffled[swapIdx], shuffled[i]];
      }
    }
  }
  return shuffled;
}

export function hasKanjiReading(entry: LexiconEntry): boolean {
  const cleanLema = entry.lema.replace(/[〜～~]/g, '');
  const cleanKana = entry.kana.replace(/[〜～~]/g, '');
  return HAS_KANJI.test(cleanLema) && cleanKana !== cleanLema;
}

export function getEffectiveAnswerMode(
  q: QuizQuestion,
  desired: AnswerInputMode
): AnswerInputMode {
  if (q.mode === 'verso') return 'multipla';
  if (q.mode === 'significado' && q.entry.tipo !== 'vocab') return 'multipla';
  return desired;
}

export function getQuizKeyLabel(key: string, playlists: Playlist[]): string {
  const [mode, source, detail] = key.split(':');
  const modeMap: Record<string, string> = {
    duplo: 'Duplo',
    misto: 'Misto',
    significado: 'Significado',
    leitura: 'Leitura',
    verso: 'Completar Verso',
  };
  const sourceMap: Record<string, string> = {
    catalogo: 'Catálogo',
    caderno: 'Meu Caderno',
    musica: detail ? catalog.songsById[detail]?.titulo ?? 'Música' : 'Música',
    playlist: detail
      ? playlists.find((p) => p.id === detail)?.nome ?? 'Playlist'
      : 'Playlist',
    nivel: detail ? `Nível ${detail}` : 'Nível',
  };

  return `${modeMap[mode] ?? mode} · ${sourceMap[source] ?? source}`;
}

export function buildSongContextIndex(
  songs: EnrichedSong[],
  lexicon: Record<string, LexiconEntry>
): {
  globalVerseContextByEntry: Map<string, VerseContext[]>;
  altReadingsByEntry: Map<string, string[]>;
} {
  const verseMap = new Map<string, VerseContext[]>();
  const altMap = new Map<string, string[]>();

  for (const song of songs) {
    for (const linha of song.linhas) {
      const fullLine = linha.tokens.map((t) => t.superficie).join('');
      for (let idx = 0; idx < linha.tokens.length; idx++) {
        const tok = linha.tokens[idx];
        if (!tok.entryId || !lexicon[tok.entryId]) continue;
        const entry = lexicon[tok.entryId];

        if (
          tok.kanaOverride &&
          tok.superficie === entry.lema &&
          tok.kanaOverride !== entry.kana
        ) {
          const alts = altMap.get(tok.entryId) ?? [];
          if (!alts.includes(tok.kanaOverride)) {
            alts.push(tok.kanaOverride);
            altMap.set(tok.entryId, alts);
          }
        }

        const blankedLine = linha.tokens
          .map((t, i) => (i === idx ? '＿＿＿' : t.superficie))
          .join('');
        const list = verseMap.get(tok.entryId) ?? [];
        list.push({
          fullLine,
          blankedLine,
          superficie: tok.superficie,
          traducao: linha.traducao,
          songTitle: song.titulo,
        });
        verseMap.set(tok.entryId, list);
      }
    }
  }

  return {
    globalVerseContextByEntry: verseMap,
    altReadingsByEntry: altMap,
  };
}

export interface CreateQuestionDeps {
  allEntries: LexiconEntry[];
  includeExtras: boolean;
  relevantSongs: EnrichedSong[];
  globalVerseContextByEntry: Map<string, VerseContext[]>;
}

export function createQuestionForEntry(
  entry: LexiconEntry,
  chosenMode: QuizMode,
  deps: CreateQuestionDeps,
  options?: {
    allowFallbackToMeaning?: boolean;
    useOnlyRelevantSongs?: boolean;
    isRetry?: boolean;
  }
): QuizQuestion | null {
  const { allEntries, includeExtras, relevantSongs, globalVerseContextByEntry } =
    deps;
  const allowFallback = options?.allowFallbackToMeaning ?? false;
  const distractorSource =
    includeExtras || entry.tipo !== 'vocab'
      ? allEntries
      : allEntries.filter((e) => e.tipo === 'vocab');

  let examples: VerseContext[] = [];
  if (options?.useOnlyRelevantSongs) {
    const relevantTitles = new Set(relevantSongs.map((s) => s.titulo));
    examples = (globalVerseContextByEntry.get(entry.id) ?? []).filter((ex) =>
      relevantTitles.has(ex.songTitle)
    );
  }
  if (examples.length === 0) {
    examples = globalVerseContextByEntry.get(entry.id) ?? [];
  }

  const pickedContext =
    examples.length > 0
      ? examples[Math.floor(Math.random() * examples.length)]
      : undefined;

  const makeMeaning = (): QuizQuestion => {
    const distractors = shuffle(
      distractorSource.filter(
        (other) =>
          other.id !== entry.id &&
          other.significado.toLowerCase() !== entry.significado.toLowerCase()
      )
    )
      .filter(
        (item, index, arr) =>
          arr.findIndex(
            (x) =>
              x.significado.toLowerCase() === item.significado.toLowerCase()
          ) === index
      )
      .slice(0, 3);

    const opts: QuizOption[] = shuffle([
      { id: entry.id, label: entry.significado },
      ...distractors.map((d) => ({ id: d.id, label: d.significado })),
    ]);

    return {
      id: `sig-${entry.id}-${Math.random().toString(36).slice(2, 7)}`,
      mode: 'significado',
      entry,
      promptMain: entry.lema,
      promptHint: entry.romaji,
      songTitle: pickedContext?.songTitle,
      verseContext: pickedContext,
      options: opts,
      correctOptionId: entry.id,
      isRetry: options?.isRetry,
    };
  };

  const makeReading = (): QuizQuestion | null => {
    if (!hasKanjiReading(entry)) return null;

    const distractors = shuffle(
      distractorSource.filter(
        (other) =>
          other.id !== entry.id &&
          other.kana !== entry.kana &&
          HAS_KANJI.test(other.lema)
      )
    )
      .filter(
        (item, index, arr) =>
          arr.findIndex((x) => x.kana === item.kana) === index
      )
      .slice(0, 3);

    const opts: QuizOption[] = shuffle([
      { id: entry.id, label: entry.kana, sub: entry.romaji },
      ...distractors.map((d) => ({
        id: d.id,
        label: d.kana,
        sub: d.romaji,
      })),
    ]);

    return {
      id: `lei-${entry.id}-${Math.random().toString(36).slice(2, 7)}`,
      mode: 'leitura',
      entry,
      promptMain: entry.lema,
      promptHint: entry.romaji,
      songTitle: pickedContext?.songTitle,
      verseContext: pickedContext,
      options: opts,
      correctOptionId: entry.id,
      isRetry: options?.isRetry,
    };
  };

  const makeVerse = (): QuizQuestion | null => {
    if (!pickedContext) return null;

    const distractors = shuffle(
      distractorSource.filter(
        (other) =>
          other.id !== entry.id &&
          other.lema !== pickedContext.superficie &&
          other.tipo === entry.tipo
      )
    )
      .filter(
        (item, index, arr) =>
          arr.findIndex((x) => x.lema === item.lema) === index
      )
      .slice(0, 3);

    const opts: QuizOption[] = shuffle([
      { id: entry.id, label: pickedContext.superficie },
      ...distractors.map((d) => ({ id: d.id, label: d.lema })),
    ]);

    return {
      id: `ver-${entry.id}-${Math.random().toString(36).slice(2, 7)}`,
      mode: 'verso',
      entry,
      promptMain: pickedContext.blankedLine,
      translationHint: pickedContext.traducao,
      promptHint: `${entry.romaji} · ${entry.significado}`,
      songTitle: pickedContext.songTitle,
      verseContext: pickedContext,
      options: opts,
      correctOptionId: entry.id,
      isRetry: options?.isRetry,
    };
  };

  let q: QuizQuestion | null = null;
  if (chosenMode === 'significado') {
    q = makeMeaning();
  } else if (chosenMode === 'leitura') {
    q = makeReading() ?? (allowFallback ? makeMeaning() : null);
  } else if (chosenMode === 'verso') {
    q = makeVerse() ?? (allowFallback ? makeMeaning() : null);
  } else {
    const candidates: ConcreteMode[] = ['significado'];
    if (hasKanjiReading(entry)) candidates.push('leitura');
    if (pickedContext) candidates.push('verso');
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    if (pick === 'leitura') q = makeReading();
    else if (pick === 'verso') q = makeVerse();
    else q = makeMeaning();
  }

  if (!q || q.options.length < 2) return null;
  return q;
}
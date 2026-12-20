import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bookmark,
  BookmarkCheck,
  Brain,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Compass,
  Eye,
  Flame,
  Gamepad2,
  Keyboard,
  Layers,
  ListChecks,
  Music2,
  NotebookPen,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { catalog } from '../data/catalog';
import { JLPT_STYLES } from '../utils/jlptColors';
import { romajiToHiragana } from '../utils/romajiToHiragana';
import { PlacementTestView } from '../components/PlacementTestView';
import { isJlptAtOrBelow } from '../services/placementService';
import {
  SRS_STAGE_META,
  applyDoubleSrsReviewResult,
  checkMeaningAnswer,
  checkReadingAnswer,
  formatRelativeReviewTime,
  getDueSrsItems,
  getLeechItems,
  getReviewForecast,
  getSrsTierCounts,
  speakJapanese,
  type AnswerCheckStatus,
  type ReviewAspect,
} from '../services/srsService';
import type {
  ClassifiedJlptLevel,
  LexiconEntry,
  PlacementAttempt,
  PlacementState,
  Playlist,
  QuizScore,
  SrsItem,
  SrsStage,
} from '../types';

export type QuizSource =
  | 'catalogo'
  | 'caderno'
  | 'musica'
  | 'playlist'
  | 'nivel';

type PracticeTab = 'srs' | 'livre';
type SessionKind = 'srs' | 'livre';
type QuizMode = 'misto' | 'significado' | 'leitura' | 'verso';
type SrsStyle = 'duplo' | QuizMode;
type ConcreteMode = Exclude<QuizMode, 'misto'>;
type AnswerInputMode = 'digitar' | 'multipla';
type LevelFilterMode = 'todos' | 'meu_nivel' | 'ate_meu_nivel';

interface QuizOption {
  id: string;
  label: string;
  sub?: string;
}

interface VerseContext {
  fullLine: string;
  blankedLine: string;
  superficie: string;
  traducao: string;
  songTitle: string;
}

interface QuizQuestion {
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

interface AnsweredItem {
  question: QuizQuestion;
  chosenOptionId: string;
  typedValue?: string;
  isCorrect: boolean;
  wasFuzzy?: boolean;
}

interface EntrySessionTrack {
  entry: LexiconEntry;
  requiredAspects: Array<ReviewAspect | 'verso'>;
  doneAspects: Partial<Record<ReviewAspect | 'verso', boolean>>;
  meaningMistakes: number;
  readingMistakes: number;
  verseMistakes: number;
  fromStage: SrsStage;
  finalized: boolean;
}

interface SrsTransitionFeedback {
  entryId: string;
  aspect: ReviewAspect | 'verso';
  fromStage: SrsStage;
  toStage: SrsStage;
  nextReviewAt: string | null;
  hadMistake: boolean;
  requeued: boolean;
  pendingPartnerAspect?: ReviewAspect;
  retryQuestionId?: string;
}

interface SrsSessionResultItem {
  entry: LexiconEntry;
  fromStage: SrsStage;
  toStage: SrsStage;
  nextReviewAt: string | null;
  meaningMistakes: number;
  readingMistakes: number;
  verseMistakes: number;
  testedMeaning: boolean;
  testedReading: boolean;
}

interface PracticePageProps {
  cadernoIds: string[];
  playlists: Playlist[];
  notasSimulados: Record<string, QuizScore>;
  srs: Record<string, SrsItem>;
  userLevel: ClassifiedJlptLevel;
  placement?: PlacementState;
  initialSource?: QuizSource;
  initialPlaylistId?: string | null;
  onToggleCaderno: (entryId: string) => void;
  onSaveQuizScore: (quizKey: string, scorePercent: number) => void;
  onRecordSrsResult: (item: SrsItem, markAsKnown: boolean) => void;
  onResurrectSrsItem: (entryId: string) => void;
  onUpdateSrsExtras: (
    entryId: string,
    patch: { synonyms?: string[]; note?: string }
  ) => void;
  onCompletePlacement: (attempt: PlacementAttempt) => void;
  onSelectSong?: (songId: string) => void;
}

const HAS_KANJI = /[\u4e00-\u9faf\u3400-\u4dbf\u3005]/;
const JLPT_LEVELS: ClassifiedJlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
const QUESTION_COUNTS = [5, 10, 15, 0] as const; // 0 = todas
const NEW_SRS_BATCH_COUNTS = [5, 10, 15] as const;

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function spaceOutSameEntry(questions: QuizQuestion[]): QuizQuestion[] {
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

function hasKanjiReading(entry: LexiconEntry): boolean {
  const cleanLema = entry.lema.replace(/[〜～~]/g, '');
  const cleanKana = entry.kana.replace(/[〜～~]/g, '');
  return HAS_KANJI.test(cleanLema) && cleanKana !== cleanLema;
}

function getEffectiveAnswerMode(
  q: QuizQuestion,
  desired: AnswerInputMode
): AnswerInputMode {
  if (q.mode === 'verso') return 'multipla';
  if (q.mode === 'significado' && q.entry.tipo !== 'vocab') return 'multipla';
  return desired;
}

function getQuizKeyLabel(key: string, playlists: Playlist[]): string {
  const [mode, source, detail] = key.split(':');
  const modeMap: Record<string, string> = {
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

export function PracticePage({
  cadernoIds,
  playlists,
  notasSimulados,
  srs,
  userLevel,
  placement,
  initialSource = 'catalogo',
  initialPlaylistId = null,
  onToggleCaderno,
  onSaveQuizScore,
  onRecordSrsResult,
  onResurrectSrsItem,
  onUpdateSrsExtras,
  onCompletePlacement,
  onSelectSong,
}: PracticePageProps) {
  const [practiceTab, setPracticeTab] = useState<PracticeTab>(
    initialSource === 'catalogo' ? 'srs' : 'livre'
  );

  // Configurações compartilhadas
  const [source, setSource] = useState<QuizSource>(initialSource);
  const [selectedSongId, setSelectedSongId] = useState<string>(
    catalog.songs[0]?.id ?? ''
  );
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>(
    initialPlaylistId ?? playlists[0]?.id ?? ''
  );
  const [selectedLevel, setSelectedLevel] =
    useState<ClassifiedJlptLevel>(userLevel);
  const [levelFilterMode, setLevelFilterMode] = useState<LevelFilterMode>(
    placement ? 'meu_nivel' : 'todos'
  );
  const [dismissedPlacementBanner, setDismissedPlacementBanner] =
    useState(false);
  const [srsStyle, setSrsStyle] = useState<SrsStyle>('duplo');
  const [srsInputMode, setSrsInputMode] = useState<AnswerInputMode>('digitar');
  const [freeMode, setFreeMode] = useState<QuizMode>('misto');
  const [freeInputMode, setFreeInputMode] =
    useState<AnswerInputMode>('multipla');
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [newBatchCount, setNewBatchCount] = useState<number>(10);
  const [includeExtras, setIncludeExtras] = useState(false);
  const [autoAudio, setAutoAudio] = useState(true);
  const [showBurnedList, setShowBurnedList] = useState(false);

  // Estado da partida ativa
  const [sessionKind, setSessionKind] = useState<SessionKind>('srs');
  const [activeSrsStyle, setActiveSrsStyle] = useState<SrsStyle>('duplo');
  const [activeInputMode, setActiveInputMode] =
    useState<AnswerInputMode>('digitar');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answered, setAnswered] = useState(false);
  const [chosenOptionId, setChosenOptionId] = useState<string | null>(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [typedStatus, setTypedStatus] = useState<AnswerCheckStatus | null>(
    null
  );
  const [typedWarning, setTypedWarning] = useState<string | null>(null);
  const [lastWrongMeaningRaw, setLastWrongMeaningRaw] = useState<string | null>(
    null
  );
  const [showHint, setShowHint] = useState(false);
  const [answers, setAnswers] = useState<AnsweredItem[]>([]);
  const [phase, setPhase] = useState<'setup' | 'playing' | 'result' | 'placement'>('setup');
  const [activeQuizKey, setActiveQuizKey] = useState('');

  // Estado de teste duplo / progresso por palavra no SRS
  const [sessionUniqueTotal, setSessionUniqueTotal] = useState(0);
  const [entryTracks, setEntryTracks] = useState<
    Record<string, EntrySessionTrack>
  >({});
  const [lastSrsFeedback, setLastSrsFeedback] =
    useState<SrsTransitionFeedback | null>(null);
  const [srsSessionResults, setSrsSessionResults] = useState<
    SrsSessionResultItem[]
  >([]);

  // Editor de sinônimos e nota pessoal no feedback
  const [showExtrasEditor, setShowExtrasEditor] = useState(false);
  const [newSynonymInput, setNewSynonymInput] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [noteSavedFlash, setNoteSavedFlash] = useState(false);

  const answerInputRef = useRef<HTMLInputElement | null>(null);
  const isComposingRef = useRef(false);

  useEffect(() => {
    setSource(initialSource);
    if (initialPlaylistId) {
      setSelectedPlaylistId(initialPlaylistId);
    }
    if (initialSource !== 'catalogo') {
      setPracticeTab('livre');
    }
    setPhase('setup');
  }, [initialSource, initialPlaylistId]);

  useEffect(() => {
    setSelectedLevel(userLevel);
  }, [userLevel]);

  // Foca automaticamente no campo de digitação ao trocar de questão
  const activeQuestion = phase === 'playing' ? questions[currentIndex] : null;
  const currentEffectiveMode: AnswerInputMode = activeQuestion
    ? getEffectiveAnswerMode(activeQuestion, activeInputMode)
    : 'multipla';

  useEffect(() => {
    if (
      phase === 'playing' &&
      !answered &&
      currentEffectiveMode === 'digitar'
    ) {
      answerInputRef.current?.focus();
    }
  }, [phase, currentIndex, answered, currentEffectiveMode]);

  // Sincroniza rascunho da nota pessoal ao mudar de questão
  useEffect(() => {
    if (!activeQuestion) return;
    setNoteDraft(srs[activeQuestion.entry.id]?.note ?? '');
    setNewSynonymInput('');
    setShowExtrasEditor(false);
    setNoteSavedFlash(false);
  }, [activeQuestion?.id]);

  const cadernoSet = useMemo(() => new Set(cadernoIds), [cadernoIds]);
  const allEntries = useMemo(() => Object.values(catalog.lexicon), []);

  // Índice global de versos de exemplo e leituras alternativas (ex.: 良い → いい)
  const { globalVerseContextByEntry, altReadingsByEntry } = useMemo(() => {
    const verseMap = new Map<string, VerseContext[]>();
    const altMap = new Map<string, string[]>();

    for (const song of catalog.songs) {
      for (const linha of song.linhas) {
        const fullLine = linha.tokens.map((t) => t.superficie).join('');
        for (let idx = 0; idx < linha.tokens.length; idx++) {
          const tok = linha.tokens[idx];
          if (!tok.entryId || !catalog.lexicon[tok.entryId]) continue;
          const entry = catalog.lexicon[tok.entryId];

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
  }, []);

  // Estatísticas SRS
  const dueSrsItems = useMemo(() => getDueSrsItems(srs), [srs]);
  const tierCounts = useMemo(() => getSrsTierCounts(srs), [srs]);
  const forecast = useMemo(() => getReviewForecast(srs), [srs]);
  const leeches = useMemo(() => getLeechItems(srs, catalog.lexicon), [srs]);
  const burnedItems = useMemo(
    () =>
      Object.values(srs)
        .filter((item) => item.stage >= 9 && catalog.lexicon[item.entryId])
        .sort((a, b) =>
          (b.lastReviewedAt ?? '').localeCompare(a.lastReviewedAt ?? '')
        ),
    [srs]
  );
  const totalTrackedSrs = useMemo(
    () => Object.values(srs).filter((item) => item.stage > 0).length,
    [srs]
  );

  // Conjunto de músicas relevantes para a fonte escolhida
  const relevantSongs = useMemo(() => {
    if (source === 'musica') {
      const song = catalog.songsById[selectedSongId];
      return song ? [song] : [];
    }
    if (source === 'playlist') {
      const pl = playlists.find((p) => p.id === selectedPlaylistId);
      if (!pl) return [];
      return pl.songIds
        .map((id) => catalog.songsById[id])
        .filter((s): s is NonNullable<typeof s> => Boolean(s));
    }
    return catalog.songs;
  }, [source, selectedSongId, selectedPlaylistId, playlists]);

  // Pool de entradas elegíveis pela fonte selecionada
  const poolEntries = useMemo<LexiconEntry[]>(() => {
    let base: LexiconEntry[] = [];

    if (source === 'catalogo') {
      base = allEntries;
    } else if (source === 'caderno') {
      base = cadernoIds
        .map((id) => catalog.lexicon[id])
        .filter((e): e is LexiconEntry => Boolean(e));
    } else if (source === 'nivel') {
      base = allEntries.filter((e) => e.jlpt === selectedLevel);
    } else if (source === 'musica' || source === 'playlist') {
      const ids = new Set<string>();
      for (const song of relevantSongs) {
        for (const linha of song.linhas) {
          for (const token of linha.tokens) {
            if (token.entryId && catalog.lexicon[token.entryId]) {
              ids.add(token.entryId);
            }
          }
        }
      }
      base = Array.from(ids).map((id) => catalog.lexicon[id]);
    }

    if (!includeExtras) {
      base = base.filter((e) => e.tipo === 'vocab');
    }

    if (source !== 'nivel') {
      if (levelFilterMode === 'meu_nivel') {
        base = base.filter((e) => e.jlpt === userLevel);
      } else if (levelFilterMode === 'ate_meu_nivel') {
        base = base.filter((e) => isJlptAtOrBelow(e.jlpt, userLevel));
      }
    }

    return base;
  }, [
    source,
    allEntries,
    cadernoIds,
    selectedLevel,
    relevantSongs,
    includeExtras,
    levelFilterMode,
    userLevel,
  ]);

  // Palavras ainda não iniciadas no SRS (ausentes ou estágio 0)
  const newSrsCandidates = useMemo(
    () =>
      poolEntries.filter((entry) => !srs[entry.id] || srs[entry.id].stage === 0),
    [poolEntries, srs]
  );

  const kanjiPoolCount = useMemo(
    () => poolEntries.filter((e) => hasKanjiReading(e)).length,
    [poolEntries]
  );

  // Cria uma questão individual para um verbete e modo
  function createQuestionForEntry(
    entry: LexiconEntry,
    chosenMode: QuizMode,
    options?: {
      allowFallbackToMeaning?: boolean;
      useOnlyRelevantSongs?: boolean;
      isRetry?: boolean;
    }
  ): QuizQuestion | null {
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
        promptHint: `${entry.kana} · ${entry.romaji}`,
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
        promptHint: entry.significado,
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
        promptHint: `${entry.significado} (${entry.kana})`,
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

  function resetQuestionUiState() {
    setAnswered(false);
    setChosenOptionId(null);
    setTypedAnswer('');
    setTypedStatus(null);
    setTypedWarning(null);
    setLastWrongMeaningRaw(null);
    setShowHint(false);
    setLastSrsFeedback(null);
  }

  function startFreeQuiz(customEntries?: LexiconEntry[], forceMode?: QuizMode) {
    const entriesToUse = shuffle(customEntries ?? poolEntries);
    const chosenMode = forceMode ?? freeMode;
    const limit = customEntries ? 0 : questionCount;
    const built: QuizQuestion[] = [];

    for (const entry of entriesToUse) {
      const q = createQuestionForEntry(entry, chosenMode, {
        allowFallbackToMeaning: Boolean(customEntries),
        useOnlyRelevantSongs: !customEntries,
      });
      if (q) built.push(q);
      if (limit > 0 && built.length >= limit) break;
    }

    if (built.length === 0) return;

    const detail =
      source === 'musica'
        ? `:${selectedSongId}`
        : source === 'playlist'
          ? `:${selectedPlaylistId}`
          : source === 'nivel'
            ? `:${selectedLevel}`
            : '';

    setSessionKind('livre');
    setActiveInputMode(freeInputMode);
    setActiveQuizKey(customEntries ? '' : `${chosenMode}:${source}${detail}`);
    setQuestions(built);
    setSessionUniqueTotal(built.length);
    setEntryTracks({});
    setCurrentIndex(0);
    setAnswers([]);
    setSrsSessionResults([]);
    resetQuestionUiState();
    setPhase('playing');
  }

  function startSrsSession(entries: LexiconEntry[]) {
    const built: QuizQuestion[] = [];
    const tracks: Record<string, EntrySessionTrack> = {};

    for (const entry of entries) {
      const fromStage: SrsStage = srs[entry.id]?.stage ?? 0;

      if (srsStyle === 'duplo') {
        const meaningQ = createQuestionForEntry(entry, 'significado', {
          allowFallbackToMeaning: true,
        });
        const readingQ = hasKanjiReading(entry)
          ? createQuestionForEntry(entry, 'leitura')
          : null;

        const required: Array<ReviewAspect | 'verso'> = [];
        if (meaningQ) {
          built.push(meaningQ);
          required.push('significado');
        }
        if (readingQ) {
          built.push(readingQ);
          required.push('leitura');
        }
        if (required.length > 0) {
          tracks[entry.id] = {
            entry,
            requiredAspects: required,
            doneAspects: {},
            meaningMistakes: 0,
            readingMistakes: 0,
            verseMistakes: 0,
            fromStage,
            finalized: false,
          };
        }
      } else {
        const q = createQuestionForEntry(entry, srsStyle, {
          allowFallbackToMeaning: true,
        });
        if (q) {
          built.push(q);
          tracks[entry.id] = {
            entry,
            requiredAspects: [q.mode],
            doneAspects: {},
            meaningMistakes: 0,
            readingMistakes: 0,
            verseMistakes: 0,
            fromStage,
            finalized: false,
          };
        }
      }
    }

    if (built.length === 0) return;

    const orderedQuestions =
      srsStyle === 'duplo' ? spaceOutSameEntry(built) : shuffle(built);

    setSessionKind('srs');
    setActiveSrsStyle(srsStyle);
    setActiveInputMode(srsInputMode);
    setActiveQuizKey('');
    setQuestions(orderedQuestions);
    setEntryTracks(tracks);
    setSessionUniqueTotal(Object.keys(tracks).length);
    setCurrentIndex(0);
    setAnswers([]);
    setSrsSessionResults([]);
    resetQuestionUiState();
    setPhase('playing');
  }

  function startDueSrsReviews() {
    const entries = dueSrsItems
      .map((item) => catalog.lexicon[item.entryId])
      .filter((e): e is LexiconEntry => Boolean(e));
    startSrsSession(entries);
  }

  function startNewSrsBatch() {
    const batch = shuffle(newSrsCandidates).slice(0, newBatchCount);
    startSrsSession(batch);
  }

  function recordAspectResult(
    currentQ: QuizQuestion,
    isCorrect: boolean,
    payload: {
      chosenOptionId: string;
      typedValue?: string;
      wasFuzzy?: boolean;
    }
  ) {
    setAnswered(true);
    setChosenOptionId(payload.chosenOptionId);
    setAnswers((prev) => [
      ...prev,
      {
        question: currentQ,
        chosenOptionId: payload.chosenOptionId,
        typedValue: payload.typedValue,
        isCorrect,
        wasFuzzy: payload.wasFuzzy,
      },
    ]);

    if (sessionKind !== 'srs') {
      if (autoAudio) {
        speakJapanese(currentQ.entry.kana || currentQ.entry.lema);
      }
      return;
    }

    const entryId = currentQ.entry.id;
    const prevTrack = entryTracks[entryId];
    if (!prevTrack) return;

    const aspect = currentQ.mode;

    if (!isCorrect) {
      const nextTrack: EntrySessionTrack = {
        ...prevTrack,
        meaningMistakes:
          prevTrack.meaningMistakes + (aspect === 'significado' ? 1 : 0),
        readingMistakes:
          prevTrack.readingMistakes + (aspect === 'leitura' ? 1 : 0),
        verseMistakes: prevTrack.verseMistakes + (aspect === 'verso' ? 1 : 0),
      };
      setEntryTracks((prev) => ({ ...prev, [entryId]: nextTrack }));

      const retryQ = createQuestionForEntry(currentQ.entry, aspect, {
        allowFallbackToMeaning: true,
        isRetry: true,
      });

      if (retryQ) {
        setQuestions((prev) => {
          const copy = [...prev];
          const insertAt = Math.min(copy.length, currentIndex + 3);
          copy.splice(insertAt, 0, retryQ);
          return copy;
        });
      }

      setLastSrsFeedback({
        entryId,
        aspect,
        fromStage: prevTrack.fromStage,
        toStage: prevTrack.fromStage,
        nextReviewAt: srs[entryId]?.nextReviewAt ?? null,
        hadMistake: true,
        requeued: true,
        retryQuestionId: retryQ?.id,
      });

      // Em erro, toca áudio só se não for estragar o lado de leitura ainda pendente
      const readingStillPending =
        nextTrack.requiredAspects.includes('leitura') &&
        !nextTrack.doneAspects.leitura &&
        aspect !== 'leitura';
      if (autoAudio && !readingStillPending) {
        speakJapanese(currentQ.entry.kana || currentQ.entry.lema);
      }
      return;
    }

    // Acerto!
    const nextDone = { ...prevTrack.doneAspects, [aspect]: true };
    const remaining = prevTrack.requiredAspects.filter((a) => !nextDone[a]);
    const allDone = remaining.length === 0;

    if (!allDone) {
      const pendingPartner =
        remaining[0] === 'leitura' || remaining[0] === 'significado'
          ? remaining[0]
          : undefined;
      const nextTrack: EntrySessionTrack = {
        ...prevTrack,
        doneAspects: nextDone,
      };
      setEntryTracks((prev) => ({ ...prev, [entryId]: nextTrack }));

      setLastSrsFeedback({
        entryId,
        aspect,
        fromStage: prevTrack.fromStage,
        toStage: prevTrack.fromStage,
        nextReviewAt: srs[entryId]?.nextReviewAt ?? null,
        hadMistake:
          prevTrack.meaningMistakes +
            prevTrack.readingMistakes +
            prevTrack.verseMistakes >
          0,
        requeued: false,
        pendingPartnerAspect: pendingPartner,
      });

      // Só toca áudio quando Leitura já foi respondida (evita spoiler!)
      if (autoAudio && pendingPartner !== 'leitura') {
        speakJapanese(currentQ.entry.kana || currentQ.entry.lema);
      }
      return;
    }

    // Concluiu todos os lados exigidos do card! Agora atualiza o SRS.
    const nextTrack: EntrySessionTrack = {
      ...prevTrack,
      doneAspects: nextDone,
      finalized: true,
    };
    setEntryTracks((prev) => ({ ...prev, [entryId]: nextTrack }));

    const testedMeaning = nextTrack.requiredAspects.includes('significado');
    const testedReading = nextTrack.requiredAspects.includes('leitura');
    const totalMistakes =
      nextTrack.meaningMistakes +
      nextTrack.readingMistakes +
      nextTrack.verseMistakes;

    const updated = applyDoubleSrsReviewResult(srs[entryId], entryId, {
      meaningMistakes: nextTrack.meaningMistakes + nextTrack.verseMistakes,
      readingMistakes: nextTrack.readingMistakes,
      testedMeaning,
      testedReading,
    });
    onRecordSrsResult(updated, updated.stage >= 9);

    setLastSrsFeedback({
      entryId,
      aspect,
      fromStage: nextTrack.fromStage,
      toStage: updated.stage,
      nextReviewAt: updated.nextReviewAt,
      hadMistake: totalMistakes > 0,
      requeued: false,
    });

    setSrsSessionResults((prev) => [
      ...prev,
      {
        entry: currentQ.entry,
        fromStage: nextTrack.fromStage,
        toStage: updated.stage,
        nextReviewAt: updated.nextReviewAt,
        meaningMistakes: nextTrack.meaningMistakes,
        readingMistakes: nextTrack.readingMistakes,
        verseMistakes: nextTrack.verseMistakes,
        testedMeaning,
        testedReading,
      },
    ]);

    if (autoAudio) {
      speakJapanese(currentQ.entry.kana || currentQ.entry.lema);
    }
  }

  function handleAnswerOption(optionId: string) {
    if (answered || !activeQuestion) return;
    const isCorrect = optionId === activeQuestion.correctOptionId;
    recordAspectResult(activeQuestion, isCorrect, { chosenOptionId: optionId });
  }

  function handleTypedSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    if (answered || !activeQuestion) return;

    const entry = activeQuestion.entry;
    const raw = typedAnswer.trim();

    if (activeQuestion.mode === 'leitura') {
      const altReadings = altReadingsByEntry.get(entry.id) ?? [];
      const result = checkReadingAnswer(raw, entry, altReadings);

      if (result.status === 'empty') {
        setTypedWarning('Digite a leitura em romaji ou hiragana antes de enviar.');
        return;
      }
      if (result.status === 'invalid_reading') {
        setTypedWarning(
          'Use apenas hiragana/romaji para a leitura (ex.: yume → ゆめ).'
        );
        return;
      }

      setTypedWarning(null);
      setTypedAnswer(result.normalizedInput);
      setTypedStatus(result.status);
      const isCorrect = result.status === 'correct';
      recordAspectResult(activeQuestion, isCorrect, {
        chosenOptionId: isCorrect ? activeQuestion.correctOptionId : 'typed_wrong',
        typedValue: result.normalizedInput,
      });
      return;
    }

    // Significado
    const synonyms = srs[entry.id]?.synonyms ?? [];
    const result = checkMeaningAnswer(raw, entry, synonyms);

    if (result.status === 'empty') {
      setTypedWarning('Digite o significado antes de enviar.');
      return;
    }
    if (result.status === 'invalid_meaning') {
      setTypedWarning(
        'Aqui é o significado — responda em inglês ou um sinônimo seu em português.'
      );
      return;
    }

    setTypedWarning(null);
    setTypedStatus(result.status);
    const isCorrect =
      result.status === 'correct' || result.status === 'fuzzy';
    if (!isCorrect) {
      setLastWrongMeaningRaw(raw);
    } else {
      setLastWrongMeaningRaw(null);
    }
    recordAspectResult(activeQuestion, isCorrect, {
      chosenOptionId: isCorrect ? activeQuestion.correctOptionId : 'typed_wrong',
      typedValue: raw,
      wasFuzzy: result.status === 'fuzzy',
    });
  }

  // Aceita uma resposta de significado errada como sinônimo pessoal e desfaz o erro na hora
  function handleAcceptAsSynonym() {
    if (!activeQuestion || !lastWrongMeaningRaw) return;
    const entry = activeQuestion.entry;
    const cleanSyn = lastWrongMeaningRaw.trim();
    if (!cleanSyn) return;

    const currentSyns = srs[entry.id]?.synonyms ?? [];
    const exists = currentSyns.some(
      (s) => s.toLowerCase() === cleanSyn.toLowerCase()
    );
    const updatedSyns = exists ? currentSyns : [...currentSyns, cleanSyn];
    onUpdateSrsExtras(entry.id, { synonyms: updatedSyns });

    // Atualiza o registro da resposta exibida
    setTypedStatus('correct');
    setLastWrongMeaningRaw(null);
    setAnswers((prev) => {
      if (prev.length === 0) return prev;
      const copy = [...prev];
      copy[copy.length - 1] = {
        ...copy[copy.length - 1],
        isCorrect: true,
        chosenOptionId: activeQuestion.correctOptionId,
      };
      return copy;
    });

    if (sessionKind !== 'srs') return;

    const prevTrack = entryTracks[entry.id];
    const retryId = lastSrsFeedback?.retryQuestionId;
    if (retryId) {
      setQuestions((prev) => prev.filter((q) => q.id !== retryId));
    }
    if (!prevTrack) return;

    const revertedMistakes = Math.max(0, prevTrack.meaningMistakes - 1);
    const nextDone = { ...prevTrack.doneAspects, significado: true };
    const remaining = prevTrack.requiredAspects.filter((a) => !nextDone[a]);

    if (remaining.length > 0) {
      const pendingPartner =
        remaining[0] === 'leitura' || remaining[0] === 'significado'
          ? remaining[0]
          : undefined;
      setEntryTracks((prev) => ({
        ...prev,
        [entry.id]: {
          ...prevTrack,
          meaningMistakes: revertedMistakes,
          doneAspects: nextDone,
        },
      }));
      setLastSrsFeedback({
        entryId: entry.id,
        aspect: 'significado',
        fromStage: prevTrack.fromStage,
        toStage: prevTrack.fromStage,
        nextReviewAt: srs[entry.id]?.nextReviewAt ?? null,
        hadMistake: revertedMistakes + prevTrack.readingMistakes > 0,
        requeued: false,
        pendingPartnerAspect: pendingPartner,
      });
      return;
    }

    const totalMistakes =
      revertedMistakes + prevTrack.readingMistakes + prevTrack.verseMistakes;
    const testedMeaning = prevTrack.requiredAspects.includes('significado');
    const testedReading = prevTrack.requiredAspects.includes('leitura');

    // Passa os novos sinônimos explicitamente para garantir que não se percam
    const baseItem: SrsItem = {
      ...(srs[entry.id] ?? {
        entryId: entry.id,
        stage: prevTrack.fromStage,
        nextReviewAt: null,
        correct: 0,
        wrong: 0,
        streak: 0,
        lastReviewedAt: null,
      }),
      synonyms: updatedSyns,
    };

    const updated = applyDoubleSrsReviewResult(baseItem, entry.id, {
      meaningMistakes: revertedMistakes + prevTrack.verseMistakes,
      readingMistakes: prevTrack.readingMistakes,
      testedMeaning,
      testedReading,
    });
    onRecordSrsResult(updated, updated.stage >= 9);

    setEntryTracks((prev) => ({
      ...prev,
      [entry.id]: {
        ...prevTrack,
        meaningMistakes: revertedMistakes,
        doneAspects: nextDone,
        finalized: true,
      },
    }));
    setLastSrsFeedback({
      entryId: entry.id,
      aspect: 'significado',
      fromStage: prevTrack.fromStage,
      toStage: updated.stage,
      nextReviewAt: updated.nextReviewAt,
      hadMistake: totalMistakes > 0,
      requeued: false,
    });
    setSrsSessionResults((prev) => [
      ...prev,
      {
        entry,
        fromStage: prevTrack.fromStage,
        toStage: updated.stage,
        nextReviewAt: updated.nextReviewAt,
        meaningMistakes: revertedMistakes,
        readingMistakes: prevTrack.readingMistakes,
        verseMistakes: prevTrack.verseMistakes,
        testedMeaning,
        testedReading,
      },
    ]);
    if (autoAudio) {
      speakJapanese(entry.kana || entry.lema);
    }
  }

  function handleAddManualSynonym(entryId: string) {
    const clean = newSynonymInput.trim();
    if (!clean) return;
    const current = srs[entryId]?.synonyms ?? [];
    if (current.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setNewSynonymInput('');
      return;
    }
    onUpdateSrsExtras(entryId, { synonyms: [...current, clean] });
    setNewSynonymInput('');
  }

  function handleRemoveSynonym(entryId: string, target: string) {
    const current = srs[entryId]?.synonyms ?? [];
    onUpdateSrsExtras(entryId, {
      synonyms: current.filter((s) => s !== target),
    });
  }

  function handleSaveNote(entryId: string) {
    onUpdateSrsExtras(entryId, { note: noteDraft.trim() });
    setNoteSavedFlash(true);
    window.setTimeout(() => setNoteSavedFlash(false), 1800);
  }

  function handleNext() {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((prev) => prev + 1);
      resetQuestionUiState();
      return;
    }

    if (sessionKind === 'livre' && activeQuizKey) {
      const correctTotal = answers.filter((a) => a.isCorrect).length;
      const percent = Math.round((correctTotal / questions.length) * 100);
      onSaveQuizScore(activeQuizKey, percent);
    }
    setPhase('result');
  }

  // Atalhos de teclado (1-4 na múltipla escolha, Enter para avançar quando fora de inputs)
  useEffect(() => {
    if (phase !== 'playing' || !activeQuestion) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const inEditable =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement;

      if (!answered) {
        if (currentEffectiveMode === 'multipla' && !inEditable) {
          const idx = Number(e.key) - 1;
          if (idx >= 0 && idx < activeQuestion!.options.length) {
            e.preventDefault();
            handleAnswerOption(activeQuestion!.options[idx].id);
          }
        }
      } else if (e.key === 'Enter' && !inEditable) {
        e.preventDefault();
        handleNext();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const availableCount =
    freeMode === 'leitura' ? kanjiPoolCount : poolEntries.length;

  const recentScores = useMemo(() => {
    return Object.entries(notasSimulados)
      .sort(([, a], [, b]) => b.atualizadoEm.localeCompare(a.atualizadoEm))
      .slice(0, 6);
  }, [notasSimulados]);

  // --- TESTE DE NIVELAMENTO ADAPTATIVO ---
  if (phase === 'placement') {
    return (
      <PlacementTestView
        previousPlacement={placement}
        onComplete={(attempt) => {
          onCompletePlacement(attempt);
          setSelectedLevel(attempt.level);
        }}
        onExit={(applyLevelFocus) => {
          if (applyLevelFocus) {
            setLevelFilterMode('meu_nivel');
          }
          setPhase('setup');
        }}
        onSelectSong={onSelectSong}
      />
    );
  }

  // --- TELA DE CONFIGURAÇÃO ---
  if (phase === 'setup') {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-6 py-6 lg:px-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-300">
              <Gamepad2 className="h-3.5 w-3.5" />
              Prática, SRS &amp; Digitação Ativa
            </span>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-zinc-50 sm:text-3xl">
              Praticar Japonês
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              Teste duplo (Leitura + Significado) com digitação em hiragana e
              sinônimos pessoais, ou simulados livres com as letras.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setAutoAudio((v) => !v)}
            title="Reproduzir pronúncia japonesa após responder"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
              autoAudio
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            {autoAudio ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            Áudio {autoAudio ? 'ON' : 'OFF'}
          </button>
        </header>

        {/* Card de Teste de Nivelamento Adaptativo */}
        {!placement && !dismissedPlacementBanner ? (
          <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-rose-500/30 bg-gradient-to-r from-rose-500/15 via-zinc-900 to-zinc-900 p-5">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-rose-500/35 bg-rose-500/15 text-rose-300">
                <Compass className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-extrabold text-zinc-50">
                  Descubra seu nível JLPT em 2 minutos
                </p>
                <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-zinc-300">
                  Um teste adaptativo de 14 questões que calibra seu nível
                  automaticamente (de N5 a N1), organiza os simulados para você
                  e recomenda músicas da Home no seu ritmo.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPhase('placement')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-rose-600"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Fazer Teste Agora
              </button>
              <button
                type="button"
                onClick={() => setDismissedPlacementBanner(true)}
                className="rounded-xl border border-zinc-800 bg-zinc-950/70 px-3 py-2.5 text-xs font-semibold text-zinc-400 hover:text-zinc-200"
              >
                Pular por agora
              </button>
            </div>
          </section>
        ) : (
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/90 px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <Award className="h-4 w-4 text-rose-400" />
              <div className="flex items-center gap-2 text-xs">
                <span className="text-zinc-400">Nível atual:</span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${JLPT_STYLES[userLevel].badge}`}
                >
                  {userLevel}
                </span>
                {placement && (
                  <span className="text-zinc-500">
                    ({placement.currentScore}/100 pts)
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setPhase('placement')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-1.5 text-xs font-bold text-rose-200 transition-colors hover:bg-rose-500/20"
            >
              <Compass className="h-3.5 w-3.5" />
              {placement ? 'Testar subida de nível' : 'Fazer teste de nível'}
            </button>
          </section>
        )}

        {/* Filtro rápido de nível nos simulados e novos lotes SRS */}
        {source !== 'nivel' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800/80 bg-zinc-900/60 px-4 py-2.5">
            <span className="text-xs font-semibold text-zinc-400">
              Escopo de kanjis/vocabulário:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['meu_nivel', `Só meu nível (${userLevel})`],
                  ...(userLevel !== 'N5'
                    ? ([['ate_meu_nivel', `Até ${userLevel}`]] as const)
                    : []),
                  ['todos', 'Todos os níveis'],
                ] as Array<readonly [LevelFilterMode, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setLevelFilterMode(key)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    levelFilterMode === key
                      ? 'border-rose-500 bg-rose-500/15 text-rose-200'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Alternador principal: Revisão SRS vs Treino Livre */}
        <div className="inline-flex rounded-2xl border border-zinc-800 bg-zinc-900 p-1">
          <button
            type="button"
            onClick={() => setPracticeTab('srs')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              practiceTab === 'srs'
                ? 'bg-rose-500 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Brain className="h-4 w-4" />
            Revisão SRS
            {dueSrsItems.length > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                  practiceTab === 'srs'
                    ? 'bg-white/20 text-white'
                    : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {dueSrsItems.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setPracticeTab('livre')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
              practiceTab === 'livre'
                ? 'bg-rose-500 text-white shadow-sm'
                : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            Treino Livre
          </button>
        </div>

        {/* === ABA 1: REVISÃO SRS === */}
        {practiceTab === 'srs' ? (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              <section className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-rose-300">
                      Fila de Revisões
                    </p>
                    <h2 className="mt-1 text-2xl font-extrabold text-zinc-50">
                      {dueSrsItems.length > 0
                        ? `${dueSrsItems.length} ${
                            dueSrsItems.length === 1
                              ? 'palavra pronta'
                              : 'palavras prontas'
                          } para revisar`
                        : totalTrackedSrs === 0
                          ? 'Comece sua fila de SRS abaixo'
                          : 'Tudo em dia por enquanto!'}
                    </h2>
                    <p className="mt-1 text-xs text-zinc-400">
                      {dueSrsItems.length > 0
                        ? srsStyle === 'duplo'
                          ? 'Modo duplo: só sobe de estágio ao acertar Leitura e Significado.'
                          : 'Acertou: sobe de estágio. Errou: volta na mesma sessão até fixar.'
                        : forecast.nextReviewAt
                          ? `Próxima revisão agendada ${formatRelativeReviewTime(
                              forecast.nextReviewAt
                            )}.`
                          : 'Adicione um lote de palavras novas das suas músicas ou do Caderno para iniciar.'}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={dueSrsItems.length === 0}
                    onClick={startDueSrsReviews}
                    className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Flame className="h-4 w-4" />
                    Revisar Agora ({dueSrsItems.length})
                  </button>
                </div>

                {/* Controles de estilo e resposta */}
                <div className="mt-5 space-y-3 border-t border-zinc-800/80 pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-zinc-400">
                      Formato:
                    </span>
                    {(
                      [
                        ['duplo', 'Duplo (WaniKani)'],
                        ['misto', 'Misto'],
                        ['significado', 'Significado'],
                        ['leitura', 'Leitura'],
                        ['verso', 'Verso'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSrsStyle(key)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                          srsStyle === key
                            ? 'border-rose-500 bg-rose-500/15 text-rose-200'
                            : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-zinc-400">
                      Resposta:
                    </span>
                    <button
                      type="button"
                      onClick={() => setSrsInputMode('digitar')}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                        srsInputMode === 'digitar'
                          ? 'border-indigo-400/60 bg-indigo-500/15 text-indigo-200'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      <Keyboard className="h-3.5 w-3.5" />
                      Digitar (romaji → あ)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSrsInputMode('multipla')}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                        srsInputMode === 'multipla'
                          ? 'border-rose-500 bg-rose-500/15 text-rose-200'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      <ListChecks className="h-3.5 w-3.5" />
                      Múltipla escolha
                    </button>
                  </div>
                </div>

                {/* Estágios estilo WaniKani */}
                <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                  {(
                    [
                      [
                        'Aprendiz',
                        tierCounts.aprendiz,
                        'text-rose-300 border-rose-500/25 bg-rose-500/5',
                      ],
                      [
                        'Guru',
                        tierCounts.guru,
                        'text-purple-300 border-purple-500/25 bg-purple-500/5',
                      ],
                      [
                        'Mestre',
                        tierCounts.mestre,
                        'text-sky-300 border-sky-500/25 bg-sky-500/5',
                      ],
                      [
                        'Iluminado',
                        tierCounts.iluminado,
                        'text-amber-300 border-amber-500/25 bg-amber-500/5',
                      ],
                      [
                        'Dominado',
                        tierCounts.dominado,
                        'text-emerald-300 border-emerald-500/25 bg-emerald-500/5',
                      ],
                    ] as const
                  ).map(([label, count, colorClass]) => (
                    <div
                      key={label}
                      className={`rounded-2xl border px-3 py-2.5 text-center ${colorClass}`}
                    >
                      <p className="text-lg font-extrabold">{count}</p>
                      <p className="text-[11px] font-semibold opacity-85">
                        {label}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Card: Adicionar lote de novas palavras ao SRS */}
              <section className="space-y-4 rounded-3xl border border-zinc-800 bg-zinc-900 p-6">
                <div className="flex items-center gap-2">
                  <Layers className="h-4 w-4 text-rose-400" />
                  <h2 className="text-sm font-bold text-zinc-100">
                    Adicionar Palavras Novas ao SRS
                  </h2>
                </div>
                <p className="text-xs text-zinc-400">
                  Escolha de onde puxar palavras que você ainda não revisou. Ao
                  concluir o lote, elas entram automaticamente na escada de
                  revisões (4h → 8h → 1d → 2d → 1sem...).
                </p>

                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ['musica', 'Por Música'],
                      ['caderno', `Meu Caderno (${cadernoIds.length})`],
                      ['nivel', 'Por Nível JLPT'],
                      ['playlist', `Por Playlist (${playlists.length})`],
                      ['catalogo', 'Catálogo inteiro'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSource(key)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        source === key
                          ? 'border-rose-500 bg-rose-500/15 text-rose-200'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-100'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {source === 'musica' && (
                  <select
                    value={selectedSongId}
                    onChange={(e) => setSelectedSongId(e.target.value)}
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-rose-500/60 focus:outline-none"
                  >
                    {catalog.songs.map((song) => (
                      <option key={song.id} value={song.id}>
                        {song.titulo} — {song.artista} ({song.stats.nivel})
                      </option>
                    ))}
                  </select>
                )}

                {source === 'playlist' &&
                  (playlists.length === 0 ? (
                    <p className="text-xs text-amber-300">
                      Você ainda não criou nenhuma playlist.
                    </p>
                  ) : (
                    <select
                      value={selectedPlaylistId}
                      onChange={(e) => setSelectedPlaylistId(e.target.value)}
                      className="w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-rose-500/60 focus:outline-none"
                    >
                      {playlists.map((pl) => (
                        <option key={pl.id} value={pl.id}>
                          {pl.nome} ({pl.songIds.length} músicas)
                        </option>
                      ))}
                    </select>
                  ))}

                {source === 'nivel' && (
                  <div className="flex flex-wrap gap-2">
                    {JLPT_LEVELS.map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setSelectedLevel(lvl)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                          selectedLevel === lvl
                            ? JLPT_STYLES[lvl].badge
                            : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/80 pt-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-zinc-400">Lote:</span>
                      {NEW_SRS_BATCH_COUNTS.map((qty) => (
                        <button
                          key={qty}
                          type="button"
                          onClick={() => setNewBatchCount(qty)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                            newBatchCount === qty
                              ? 'border-rose-500 bg-rose-500/15 text-rose-200'
                              : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
                          }`}
                        >
                          {qty}
                        </button>
                      ))}
                    </div>

                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-300">
                      <input
                        type="checkbox"
                        checked={includeExtras}
                        onChange={(e) => setIncludeExtras(e.target.checked)}
                        className="h-3.5 w-3.5 accent-rose-500"
                      />
                      Gramática &amp; partículas
                    </label>
                  </div>

                  <button
                    type="button"
                    disabled={newSrsCandidates.length === 0}
                    onClick={startNewSrsBatch}
                    className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-xs font-bold text-rose-200 transition-colors hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Estudar {Math.min(newBatchCount, newSrsCandidates.length)}{' '}
                    novas ({newSrsCandidates.length} disponíveis)
                  </button>
                </div>
              </section>

              {/* Dominadas (Burned) */}
              {burnedItems.length > 0 && (
                <section className="rounded-3xl border border-zinc-800 bg-zinc-900 p-5">
                  <button
                    type="button"
                    onClick={() => setShowBurnedList((v) => !v)}
                    className="flex w-full items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-2">
                      <Trophy className="h-4 w-4 text-emerald-400" />
                      <span className="text-sm font-bold text-zinc-100">
                        Palavras Dominadas ({burnedItems.length})
                      </span>
                    </div>
                    {showBurnedList ? (
                      <ChevronUp className="h-4 w-4 text-zinc-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-zinc-400" />
                    )}
                  </button>

                  {showBurnedList && (
                    <div className="mt-4 divide-y divide-zinc-800/70">
                      {burnedItems.map((item) => {
                        const entry = catalog.lexicon[item.entryId];
                        if (!entry) return null;
                        return (
                          <div
                            key={item.entryId}
                            className="flex items-center justify-between gap-3 py-2.5"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-zinc-100">
                                {entry.lema}{' '}
                                <span className="font-normal text-zinc-400">
                                  ({entry.kana})
                                </span>
                              </p>
                              <p className="truncate text-xs text-zinc-400">
                                {entry.significado}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onResurrectSrsItem(item.entryId)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-200 hover:border-rose-500/40 hover:text-rose-200"
                            >
                              <RefreshCw className="h-3 w-3" />
                              Ressuscitar
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}
            </div>

            {/* Coluna lateral: Forecast + Críticos (Leeches) */}
            <aside className="space-y-5 lg:col-span-4">
              <div className="rounded-3xl border border-zinc-800 bg-zinc-900 p-5">
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-rose-400" />
                  <h2 className="text-sm font-bold text-zinc-100">
                    Previsão de Revisões
                  </h2>
                </div>
                <div className="mt-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-950/70 px-3 py-2">
                    <span className="text-zinc-400">Disponíveis agora</span>
                    <strong className="text-rose-300">
                      {forecast.dueNow}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-950/70 px-3 py-2">
                    <span className="text-zinc-400">Resto de hoje</span>
                    <strong className="text-zinc-200">
                      +{forecast.restOfToday}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-950/70 px-3 py-2">
                    <span className="text-zinc-400">Amanhã</span>
                    <strong className="text-zinc-200">
                      +{forecast.tomorrow}
                    </strong>
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-950/70 px-3 py-2">
                    <span className="text-zinc-400">Próximos 7 dias</span>
                    <strong className="text-zinc-200">
                      +{forecast.next7Days}
                    </strong>
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-zinc-800 bg-zinc-900 p-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-400" />
                    <h2 className="text-sm font-bold text-zinc-100">
                      Itens Críticos
                    </h2>
                  </div>
                  {leeches.length > 0 && (
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                      {leeches.length}
                    </span>
                  )}
                </div>

                {leeches.length === 0 ? (
                  <p className="mt-3 text-xs leading-relaxed text-zinc-400">
                    Palavras que você errar com frequência vão aparecer aqui
                    (mostrando se o ponto fraco é leitura ou significado).
                  </p>
                ) : (
                  <>
                    <div className="mt-3 space-y-2">
                      {leeches.slice(0, 6).map(({ item, entry, accuracy }) => {
                        const mw = item.meaningWrong ?? 0;
                        const rw = item.readingWrong ?? 0;
                        return (
                          <div
                            key={item.entryId}
                            className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800/80 bg-zinc-950/70 px-3 py-2"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-zinc-100">
                                {entry.lema}{' '}
                                <span className="font-normal text-zinc-400">
                                  ({entry.kana})
                                </span>
                              </p>
                              <p className="truncate text-[11px] text-zinc-400">
                                {entry.significado}
                              </p>
                              {(mw > 0 || rw > 0) && (
                                <p className="mt-0.5 text-[10px] text-amber-300/85">
                                  Sig: {mw} erro{mw === 1 ? '' : 's'} · Lei:{' '}
                                  {rw} erro{rw === 1 ? '' : 's'}
                                </p>
                              )}
                            </div>
                            <span className="shrink-0 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[11px] font-bold text-amber-300">
                              {accuracy}%
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        startFreeQuiz(
                          leeches.map((l) => l.entry),
                          'misto'
                        )
                      }
                      className="mt-3 w-full rounded-xl border border-amber-500/35 bg-amber-500/10 py-2 text-xs font-bold text-amber-200 transition-colors hover:bg-amber-500/20"
                    >
                      Treinar críticos (modo livre)
                    </button>
                  </>
                )}
              </div>
            </aside>
          </div>
        ) : (
          /* === ABA 2: TREINO LIVRE === */
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <section className="space-y-5 rounded-3xl border border-zinc-800 bg-zinc-900 p-5 sm:p-6 lg:col-span-8">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  1. De onde vêm as palavras?
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {(
                    [
                      ['catalogo', 'Catálogo inteiro'],
                      ['caderno', `Meu Caderno (${cadernoIds.length})`],
                      ['musica', 'Por Música'],
                      ['playlist', `Por Playlist (${playlists.length})`],
                      ['nivel', 'Por Nível JLPT'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSource(key)}
                      className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                        source === key
                          ? 'border-rose-500 bg-rose-500/15 text-rose-200'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-100'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {source === 'musica' && (
                  <select
                    value={selectedSongId}
                    onChange={(e) => setSelectedSongId(e.target.value)}
                    className="mt-3 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-rose-500/60 focus:outline-none"
                  >
                    {catalog.songs.map((song) => (
                      <option key={song.id} value={song.id}>
                        {song.titulo} — {song.artista} ({song.stats.nivel})
                      </option>
                    ))}
                  </select>
                )}

                {source === 'playlist' &&
                  (playlists.length === 0 ? (
                    <p className="mt-3 text-xs text-amber-300">
                      Você ainda não criou nenhuma playlist. Crie uma na aba
                      Playlists primeiro.
                    </p>
                  ) : (
                    <select
                      value={selectedPlaylistId}
                      onChange={(e) => setSelectedPlaylistId(e.target.value)}
                      className="mt-3 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-rose-500/60 focus:outline-none"
                    >
                      {playlists.map((pl) => (
                        <option key={pl.id} value={pl.id}>
                          {pl.nome} ({pl.songIds.length} músicas)
                        </option>
                      ))}
                    </select>
                  ))}

                {source === 'nivel' && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {JLPT_LEVELS.map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setSelectedLevel(lvl)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                          selectedLevel === lvl
                            ? JLPT_STYLES[lvl].badge
                            : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="border-t border-zinc-800/80 pt-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  2. Tipo de desafio
                </p>
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(
                    [
                      [
                        'misto',
                        'Simulado Misto',
                        'Combina significado, leitura e versos',
                      ],
                      [
                        'significado',
                        'Significado',
                        'Veja o termo em japonês e diga o sentido',
                      ],
                      [
                        'leitura',
                        'Leitura de Kanji',
                        'Acerte o hiragana e romaji dos kanjis',
                      ],
                      [
                        'verso',
                        'Completar o Verso',
                        'Encaixe a palavra certa numa frase real',
                      ],
                    ] as const
                  ).map(([key, title, desc]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFreeMode(key)}
                      className={`rounded-2xl border p-3.5 text-left transition-colors ${
                        freeMode === key
                          ? 'border-rose-500 bg-rose-500/10'
                          : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-700'
                      }`}
                    >
                      <p
                        className={`text-sm font-bold ${
                          freeMode === key ? 'text-rose-200' : 'text-zinc-100'
                        }`}
                      >
                        {title}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-400">{desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-end justify-between gap-4 border-t border-zinc-800/80 pt-5">
                <div className="space-y-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                      3. Quantidade
                    </p>
                    <div className="mt-2 flex gap-1.5">
                      {QUESTION_COUNTS.map((qty) => (
                        <button
                          key={qty}
                          type="button"
                          onClick={() => setQuestionCount(qty)}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                            questionCount === qty
                              ? 'border-rose-500 bg-rose-500/15 text-rose-200'
                              : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
                          }`}
                        >
                          {qty === 0 ? 'Todas' : qty}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setFreeInputMode('multipla')}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        freeInputMode === 'multipla'
                          ? 'border-rose-500 bg-rose-500/15 text-rose-200'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      <ListChecks className="h-3.5 w-3.5" />
                      Múltipla escolha
                    </button>
                    <button
                      type="button"
                      onClick={() => setFreeInputMode('digitar')}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        freeInputMode === 'digitar'
                          ? 'border-indigo-400/60 bg-indigo-500/15 text-indigo-200'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      <Keyboard className="h-3.5 w-3.5" />
                      Digitar
                    </button>
                  </div>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-300">
                  <input
                    type="checkbox"
                    checked={includeExtras}
                    onChange={(e) => setIncludeExtras(e.target.checked)}
                    className="h-3.5 w-3.5 accent-rose-500"
                  />
                  Incluir gramática &amp; partículas
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/80 pt-5">
                <p className="text-xs text-zinc-400">
                  <strong className="text-zinc-200">{availableCount}</strong>{' '}
                  {availableCount === 1
                    ? 'termo disponível'
                    : 'termos disponíveis'}{' '}
                  (não altera as datas do SRS).
                </p>

                <button
                  type="button"
                  disabled={availableCount === 0}
                  onClick={() => startFreeQuiz()}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Sparkles className="h-4 w-4" />
                  Começar Simulado
                </button>
              </div>
            </section>

            <aside className="rounded-3xl border border-zinc-800 bg-zinc-900 p-5 lg:col-span-4">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-amber-400" />
                <h2 className="text-sm font-bold text-zinc-100">
                  Histórico de Simulados
                </h2>
              </div>

              {recentScores.length === 0 ? (
                <p className="mt-4 text-xs leading-relaxed text-zinc-400">
                  Suas melhores notas e tentativas do modo livre vão aparecer
                  aqui assim que você concluir o primeiro simulado.
                </p>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {recentScores.map(([key, score]) => (
                    <div
                      key={key}
                      className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3"
                    >
                      <p className="truncate text-xs font-semibold text-zinc-200">
                        {getQuizKeyLabel(key, playlists)}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-zinc-400">
                        <span>
                          Melhor:{' '}
                          <strong className="text-emerald-400">
                            {score.melhorNota}%
                          </strong>
                        </span>
                        <span>Última: {score.ultimaNota}%</span>
                        <span>{score.tentativas}x</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </aside>
          </div>
        )}
      </div>
    );
  }

  // --- TELA DO SIMULADO / REVISÃO EM ANDAMENTO ---
  if (phase === 'playing' && activeQuestion) {
    const q = activeQuestion;
    const entrySrs = srs[q.entry.id];
    const track = sessionKind === 'srs' ? entryTracks[q.entry.id] : undefined;
    const isDoubleCard =
      sessionKind === 'srs' &&
      activeSrsStyle === 'duplo' &&
      (track?.requiredAspects.length ?? 0) === 2;

    const remainingSides = questions.length - (currentIndex + (answered ? 1 : 0));
    const completedCount =
      sessionKind === 'srs'
        ? srsSessionResults.length
        : currentIndex + (answered ? 1 : 0);
    const totalGoal =
      sessionKind === 'srs' ? Math.max(1, sessionUniqueTotal) : questions.length;
    const progressPercent = Math.min(
      100,
      Math.round((completedCount / totalGoal) * 100)
    );

    const isSaved = cadernoSet.has(q.entry.id);
    const currentStage: SrsStage = entrySrs?.stage ?? 0;
    const stageMeta = SRS_STAGE_META[currentStage];
    const lastAnswer = answered ? answers[answers.length - 1] : null;
    const isCurrentCorrect = lastAnswer?.isCorrect ?? false;

    // Anti-spoiler no teste duplo: não revela o lado que ainda falta responder!
    const partnerAspect = lastSrsFeedback?.pendingPartnerAspect;
    const readingStillUnanswered =
      isDoubleCard &&
      !track?.finalized &&
      q.mode === 'significado' &&
      !track?.doneAspects.leitura;
    const meaningStillUnanswered =
      isDoubleCard &&
      !track?.finalized &&
      q.mode === 'leitura' &&
      !track?.doneAspects.significado;

    const showReadingInFeedback = !readingStillUnanswered;
    const showMeaningInFeedback = !meaningStillUnanswered;
    const showVerseInFeedback =
      Boolean(q.verseContext) &&
      (!isDoubleCard || Boolean(track?.finalized));

    const isReadingQuestion = q.mode === 'leitura';
    const modeLabel =
      q.mode === 'significado'
        ? 'Significado'
        : q.mode === 'leitura'
          ? 'Leitura (hiragana)'
          : 'Completar o verso';

    const modeBadgeClass =
      q.mode === 'leitura'
        ? 'border-indigo-400/40 bg-indigo-500/15 text-indigo-200'
        : q.mode === 'verso'
          ? 'border-amber-500/35 bg-amber-500/15 text-amber-200'
          : 'border-rose-500/40 bg-rose-500/15 text-rose-200';

    const inputBorderClass = !answered
      ? isReadingQuestion
        ? 'border-indigo-500/50 bg-zinc-950 text-zinc-50 focus:border-indigo-400'
        : 'border-rose-500/40 bg-zinc-950 text-zinc-50 focus:border-rose-400'
      : typedStatus === 'correct'
        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-100'
        : typedStatus === 'fuzzy'
          ? 'border-amber-500 bg-amber-500/15 text-amber-100'
          : 'border-red-500 bg-red-500/15 text-red-100';

    const savedSynonyms = entrySrs?.synonyms ?? [];

    return (
      <div className="mx-auto max-w-3xl space-y-5 px-6 py-6 lg:px-8">
        {/* Topo com progresso */}
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800"
          >
            Sair
          </button>

          <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
            <span>
              {sessionKind === 'srs'
                ? `Palavras ${srsSessionResults.length} de ${sessionUniqueTotal}`
                : `Questão ${currentIndex + 1} de ${questions.length}`}
            </span>
            {sessionKind === 'srs' && (
              <span className="rounded-md bg-zinc-800/80 px-2 py-0.5 text-[11px] text-zinc-300">
                Fila: {remainingSides}
              </span>
            )}
          </div>

          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-300">
            {answers.filter((a) => a.isCorrect).length} acerto(s)
          </span>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-rose-500 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Cartão da questão */}
        <section className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${modeBadgeClass}`}
              >
                {modeLabel}
              </span>

              {isDoubleCard && track && (
                <div className="inline-flex items-center gap-1 rounded-full border border-zinc-800 bg-zinc-950 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-400">
                  <span
                    className={
                      track.doneAspects.significado
                        ? 'text-emerald-400'
                        : q.mode === 'significado'
                          ? 'text-rose-300'
                          : 'text-zinc-500'
                    }
                  >
                    Sig {track.doneAspects.significado ? '✓' : '○'}
                  </span>
                  <span>·</span>
                  <span
                    className={
                      track.doneAspects.leitura
                        ? 'text-emerald-400'
                        : q.mode === 'leitura'
                          ? 'text-indigo-300'
                          : 'text-zinc-500'
                    }
                  >
                    Lei {track.doneAspects.leitura ? '✓' : '○'}
                  </span>
                </div>
              )}

              {q.isRetry && (
                <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                  Refixando erro
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {sessionKind === 'srs' && (
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${stageMeta.badgeClass}`}
                >
                  {stageMeta.label}
                </span>
              )}
              {q.songTitle && !isDoubleCard && (
                <span className="rounded-lg bg-zinc-800 px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
                  {q.songTitle}
                </span>
              )}
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${JLPT_STYLES[q.entry.jlpt].badge}`}
              >
                {q.entry.jlpt}
              </span>
            </div>
          </div>

          <div className="my-6 text-center">
            <p
              className={`font-extrabold tracking-wide text-zinc-50 ${
                q.mode === 'verso'
                  ? 'text-2xl sm:text-3xl'
                  : 'text-4xl sm:text-5xl'
              }`}
            >
              {q.promptMain}
            </p>

            {q.translationHint && (
              <p className="mt-2.5 text-sm text-zinc-400">
                {q.translationHint}
              </p>
            )}

            {!answered && (
              <div className="mt-3">
                {showHint ? (
                  <p className="text-xs font-medium text-zinc-300">
                    Dica:{' '}
                    {readingStillUnanswered || meaningStillUnanswered
                      ? q.entry.classe
                      : q.promptHint}
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowHint(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800/80 px-3 py-1 text-xs font-medium text-zinc-400 transition-colors hover:text-zinc-200"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    {readingStillUnanswered || meaningStillUnanswered
                      ? 'Mostrar classe gramatical'
                      : 'Mostrar dica'}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Entrada: Digitar OU Múltipla escolha */}
          {currentEffectiveMode === 'digitar' ? (
            <form onSubmit={handleTypedSubmit} className="space-y-2.5">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  ref={answerInputRef}
                  type="text"
                  disabled={answered}
                  value={typedAnswer}
                  onCompositionStart={() => {
                    isComposingRef.current = true;
                  }}
                  onCompositionEnd={(e) => {
                    isComposingRef.current = false;
                    if (isReadingQuestion) {
                      setTypedAnswer(
                        romajiToHiragana(e.currentTarget.value, false)
                      );
                    }
                  }}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTypedWarning(null);
                    if (isReadingQuestion && !isComposingRef.current) {
                      setTypedAnswer(romajiToHiragana(val, false));
                    } else {
                      setTypedAnswer(val);
                    }
                  }}
                  placeholder={
                    isReadingQuestion
                      ? 'Digite em romaji ou hiragana (ex.: yume)'
                      : 'Digite o significado (inglês ou sinônimo)'
                  }
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  className={`flex-1 rounded-2xl border-2 px-4 py-3.5 text-center text-lg font-bold outline-none transition-colors ${inputBorderClass}`}
                />

                {!answered && (
                  <button
                    type="submit"
                    className={`rounded-2xl px-6 py-3.5 text-sm font-bold text-white transition-colors ${
                      isReadingQuestion
                        ? 'bg-indigo-500 hover:bg-indigo-600'
                        : 'bg-rose-500 hover:bg-rose-600'
                    }`}
                  >
                    Verificar
                  </button>
                )}
              </div>

              {typedWarning && (
                <p className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-center text-xs font-semibold text-amber-200">
                  {typedWarning}
                </p>
              )}

              {!answered && !typedWarning && (
                <p className="text-center text-[11px] text-zinc-500">
                  {isReadingQuestion
                    ? 'Ex.: konnna → こんな · kitte → きって · Enter converte o "n" final para ん.'
                    : `Aceita sinônimos do dicionário (sem "to")${
                        savedSynonyms.length > 0
                          ? ` e seus ${savedSynonyms.length} sinônimo(s) salvos.`
                          : ' ou adicione os seus em português.'
                      }`}
                </p>
              )}

              {answered && typedStatus === 'fuzzy' && (
                <p className="text-center text-xs font-semibold text-amber-300">
                  Aceito com pequeno erro de digitação!
                </p>
              )}
            </form>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {q.options.map((opt, idx) => {
                const isSelected = chosenOptionId === opt.id;
                const isCorrectOption = opt.id === q.correctOptionId;

                let buttonStyle =
                  'border-zinc-800 bg-zinc-950 text-zinc-100 hover:border-rose-500/50 hover:bg-zinc-800/70';

                if (answered) {
                  if (isCorrectOption) {
                    buttonStyle =
                      'border-emerald-500 bg-emerald-500/15 text-emerald-200';
                  } else if (isSelected) {
                    buttonStyle = 'border-red-500 bg-red-500/15 text-red-200';
                  } else {
                    buttonStyle =
                      'border-zinc-800/60 bg-zinc-950/40 text-zinc-500';
                  }
                }

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={answered}
                    onClick={() => handleAnswerOption(opt.id)}
                    className={`flex items-center justify-between gap-2 rounded-2xl border px-4 py-3.5 text-left transition-all ${buttonStyle}`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-zinc-800/80 text-[10px] font-bold text-zinc-400">
                        {idx + 1}
                      </span>
                      <div>
                        <p className="text-sm font-bold">{opt.label}</p>
                        {opt.sub && (
                          <p className="mt-0.5 text-xs italic opacity-75">
                            {opt.sub}
                          </p>
                        )}
                      </div>
                    </div>

                    {answered && isCorrectOption && (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                    )}
                    {answered && isSelected && !isCorrectOption && (
                      <XCircle className="h-5 w-5 shrink-0 text-red-400" />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Feedback após responder */}
          {answered && (
            <div className="mt-6 space-y-3">
              {/* Botão rápido para transformar erro de significado digitado em sinônimo */}
              {!isCurrentCorrect &&
                q.mode === 'significado' &&
                currentEffectiveMode === 'digitar' &&
                lastWrongMeaningRaw && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs">
                    <span className="text-amber-100">
                      Respondeu <strong>&ldquo;{lastWrongMeaningRaw}&rdquo;</strong> — é um
                      sinônimo válido (ex.: em português)?
                    </span>
                    <button
                      type="button"
                      onClick={handleAcceptAsSynonym}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-zinc-950 transition-colors hover:bg-amber-400"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Salvar como sinônimo e acertar
                    </button>
                  </div>
                )}

              {/* Pill de transição SRS */}
              {sessionKind === 'srs' && lastSrsFeedback && (
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-xs font-semibold ${
                    lastSrsFeedback.requeued
                      ? 'border-red-500/35 bg-red-500/10 text-red-200'
                      : partnerAspect
                        ? 'border-indigo-400/40 bg-indigo-500/10 text-indigo-200'
                        : lastSrsFeedback.toStage >= 9
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                          : lastSrsFeedback.hadMistake
                            ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                            : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                  }`}
                >
                  {lastSrsFeedback.requeued ? (
                    <span>
                      Errou — este lado volta daqui a poucos turnos nesta sessão
                      para você fixar.
                    </span>
                  ) : partnerAspect ? (
                    <span>
                      {q.mode === 'significado' ? 'Significado ✓' : 'Leitura ✓'}{' '}
                      — falta acertar{' '}
                      {partnerAspect === 'leitura'
                        ? 'a Leitura'
                        : 'o Significado'}{' '}
                      nesta sessão para atualizar o estágio.
                    </span>
                  ) : lastSrsFeedback.toStage >= 9 ? (
                    <span>
                      {SRS_STAGE_META[lastSrsFeedback.fromStage].label} →{' '}
                      Dominado! Palavra marcada como conhecida.
                    </span>
                  ) : (
                    <span>
                      {SRS_STAGE_META[lastSrsFeedback.fromStage].label} →{' '}
                      {SRS_STAGE_META[lastSrsFeedback.toStage].label}
                    </span>
                  )}

                  {!lastSrsFeedback.requeued && !partnerAspect && (
                    <span className="opacity-85">
                      Próxima:{' '}
                      {formatRelativeReviewTime(lastSrsFeedback.nextReviewAt)}
                    </span>
                  )}
                </div>
              )}

              {/* Card da palavra (anti-spoiler enquanto o outro lado estiver pendente) */}
              <div className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold text-zinc-100">
                      {q.entry.lema}{' '}
                      {showReadingInFeedback ? (
                        <span className="font-normal text-zinc-400">
                          ({q.entry.kana} · {q.entry.romaji})
                        </span>
                      ) : (
                        <span className="font-normal italic text-zinc-500">
                          (leitura oculta até você responder)
                        </span>
                      )}
                    </p>
                    {showReadingInFeedback && (
                      <button
                        type="button"
                        onClick={() =>
                          speakJapanese(q.entry.kana || q.entry.lema)
                        }
                        title="Ouvir pronúncia"
                        className="rounded-lg bg-zinc-800 p-1.5 text-zinc-300 transition-colors hover:bg-zinc-700 hover:text-white"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-300">
                    {q.entry.classe} —{' '}
                    {showMeaningInFeedback ? (
                      q.entry.significado
                    ) : (
                      <span className="italic text-zinc-500">
                        significado oculto até você responder
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowExtrasEditor((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      showExtrasEditor
                        ? 'border-indigo-400/50 bg-indigo-500/15 text-indigo-200'
                        : 'border-zinc-700 bg-zinc-800 text-zinc-200 hover:border-indigo-400/40'
                    }`}
                  >
                    <NotebookPen className="h-3.5 w-3.5" />
                    Sinônimos/Nota
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleCaderno(q.entry.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                      isSaved
                        ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                        : 'border-zinc-700 bg-zinc-800 text-zinc-200 hover:border-rose-500/40 hover:text-rose-200'
                    }`}
                  >
                    {isSaved ? (
                      <>
                        <BookmarkCheck className="h-3.5 w-3.5" />
                        No Caderno
                      </>
                    ) : (
                      <>
                        <Bookmark className="h-3.5 w-3.5" />
                        Salvar
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-600"
                  >
                    {currentIndex + 1 < questions.length
                      ? 'Próxima'
                      : 'Ver resultado'}
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Editor de Sinônimos & Nota pessoal */}
              {showExtrasEditor && (
                <div className="space-y-3 rounded-2xl border border-indigo-500/25 bg-zinc-950/70 p-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                      Seus sinônimos aceitos (ex.: traduções em português)
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {savedSynonyms.length === 0 ? (
                        <span className="text-xs text-zinc-500">
                          Nenhum sinônimo extra ainda.
                        </span>
                      ) : (
                        savedSynonyms.map((syn) => (
                          <span
                            key={syn}
                            className="inline-flex items-center gap-1 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-medium text-indigo-200"
                          >
                            {syn}
                            <button
                              type="button"
                              onClick={() =>
                                handleRemoveSynonym(q.entry.id, syn)
                              }
                              className="text-indigo-300/70 hover:text-white"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))
                      )}
                    </div>
                    <div className="mt-2 flex gap-2">
                      <input
                        type="text"
                        value={newSynonymInput}
                        onChange={(e) => setNewSynonymInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddManualSynonym(q.entry.id);
                          }
                        }}
                        placeholder="Ex.: sonho, sonhar..."
                        className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleAddManualSynonym(q.entry.id)}
                        className="rounded-xl bg-indigo-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-600"
                      >
                        Adicionar
                      </button>
                    </div>
                  </div>

                  <div className="border-t border-zinc-800/80 pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                      Nota / macete pessoal
                    </p>
                    <textarea
                      rows={2}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Ex.: lembra 'yume' de Charles — esta cidade observa os nossos sonhos"
                      className="mt-2 w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-100 focus:border-indigo-400 focus:outline-none"
                    />
                    <div className="mt-1.5 flex items-center justify-end gap-2">
                      {noteSavedFlash && (
                        <span className="text-[11px] font-semibold text-emerald-400">
                          Nota salva!
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleSaveNote(q.entry.id)}
                        className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1 text-xs font-semibold text-zinc-100 hover:bg-zinc-700"
                      >
                        Salvar nota
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Contexto real do verso da música */}
              {showVerseInFeedback && q.verseContext && (
                <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/50 px-4 py-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-300">
                    <Music2 className="h-3.5 w-3.5" />
                    Na música: {q.verseContext.songTitle}
                  </div>
                  <p className="mt-1 text-sm font-semibold text-zinc-100">
                    {q.verseContext.fullLine}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {q.verseContext.traducao}
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    );
  }

  // --- TELA DE RESULTADO ---
  if (sessionKind === 'srs') {
    const cleanCount = srsSessionResults.filter(
      (r) => r.meaningMistakes + r.readingMistakes + r.verseMistakes === 0
    ).length;
    const totalReviewed = srsSessionResults.length;
    const accuracyPercent =
      totalReviewed > 0 ? Math.round((cleanCount / totalReviewed) * 100) : 0;

    const meaningTested = srsSessionResults.filter((r) => r.testedMeaning);
    const meaningClean = meaningTested.filter(
      (r) => r.meaningMistakes === 0
    ).length;
    const readingTested = srsSessionResults.filter((r) => r.testedReading);
    const readingClean = readingTested.filter(
      (r) => r.readingMistakes === 0
    ).length;

    return (
      <div className="mx-auto max-w-4xl space-y-6 px-6 py-6 lg:px-8">
        <section className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6 text-center sm:p-8">
          <Brain className="mx-auto h-12 w-12 text-rose-400" />
          <h1 className="mt-3 text-3xl font-extrabold text-zinc-50">
            Revisão SRS concluída!
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Você fechou{' '}
            <strong className="text-zinc-100">{totalReviewed}</strong>{' '}
            {totalReviewed === 1 ? 'palavra' : 'palavras'} —{' '}
            <strong className="text-emerald-400">{accuracyPercent}%</strong> sem
            errar nenhum lado.
          </p>

          {(meaningTested.length > 0 || readingTested.length > 0) && (
            <div className="mx-auto mt-5 flex max-w-md flex-wrap justify-center gap-3 text-xs">
              {meaningTested.length > 0 && (
                <div className="rounded-xl border border-rose-500/25 bg-rose-500/5 px-4 py-2">
                  <span className="text-zinc-400">Significado: </span>
                  <strong className="text-rose-200">
                    {meaningClean}/{meaningTested.length}
                  </strong>
                </div>
              )}
              {readingTested.length > 0 && (
                <div className="rounded-xl border border-indigo-400/25 bg-indigo-500/5 px-4 py-2">
                  <span className="text-zinc-400">Leitura: </span>
                  <strong className="text-indigo-200">
                    {readingClean}/{readingTested.length}
                  </strong>
                </div>
              )}
            </div>
          )}

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {dueSrsItems.length > 0 && (
              <button
                type="button"
                onClick={startDueSrsReviews}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-600"
              >
                <Flame className="h-4 w-4" />
                Continuar revisões ({dueSrsItems.length})
              </button>
            )}

            {dueSrsItems.length === 0 && newSrsCandidates.length > 0 && (
              <button
                type="button"
                onClick={startNewSrsBatch}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
              >
                <Sparkles className="h-4 w-4" />
                Estudar mais {Math.min(newBatchCount, newSrsCandidates.length)}{' '}
                novas
              </button>
            )}

            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-700"
            >
              Voltar ao painel SRS
            </button>
          </div>
        </section>

        <section className="space-y-3 rounded-3xl border border-zinc-800 bg-zinc-900 p-5">
          <h2 className="text-sm font-bold text-zinc-100">
            Resumo dos estágios atualizados
          </h2>
          <div className="divide-y divide-zinc-800/70">
            {srsSessionResults.map((item) => {
              const isSaved = cadernoSet.has(item.entry.id);
              const fromMeta = SRS_STAGE_META[item.fromStage];
              const toMeta = SRS_STAGE_META[item.toStage];
              const totalMistakes =
                item.meaningMistakes +
                item.readingMistakes +
                item.verseMistakes;

              return (
                <div
                  key={item.entry.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                >
                  <div className="flex items-start gap-3">
                    {totalMistakes === 0 ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    )}
                    <div>
                      <p className="text-sm font-bold text-zinc-100">
                        {item.entry.lema}{' '}
                        <span className="font-normal text-zinc-400">
                          ({item.entry.kana} · {item.entry.romaji})
                        </span>
                      </p>
                      <p className="text-xs text-zinc-400">
                        {item.entry.significado}
                      </p>
                      <p className="mt-1 text-[11px] text-zinc-400">
                        {fromMeta.label} →{' '}
                        <strong className="text-zinc-200">
                          {toMeta.label}
                        </strong>{' '}
                        · Próxima: {formatRelativeReviewTime(item.nextReviewAt)}
                        {totalMistakes > 0 && (
                          <span className="text-amber-300">
                            {' '}
                            (Sig: {item.meaningMistakes} erro(s)
                            {item.testedReading
                              ? ` · Lei: ${item.readingMistakes} erro(s)`
                              : ''}
                            )
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleCaderno(item.entry.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      isSaved
                        ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                        : 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:border-rose-500/40 hover:text-rose-200'
                    }`}
                  >
                    {isSaved ? (
                      <>
                        <BookmarkCheck className="h-3.5 w-3.5" />
                        Salvo
                      </>
                    ) : (
                      <>
                        <Bookmark className="h-3.5 w-3.5" />
                        Caderno
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // Resultado do Treino Livre
  const correctCount = answers.filter((a) => a.isCorrect).length;
  const percent =
    questions.length > 0
      ? Math.round((correctCount / questions.length) * 100)
      : 0;
  const missedEntries = answers
    .filter((a) => !a.isCorrect)
    .map((a) => a.question.entry)
    .filter(
      (entry, index, arr) => arr.findIndex((e) => e.id === entry.id) === index
    );

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-6 py-6 lg:px-8">
      <section className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6 text-center sm:p-8">
        <Trophy className="mx-auto h-12 w-12 text-amber-400" />
        <h1 className="mt-3 text-3xl font-extrabold text-zinc-50">
          {percent}% de acertos
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Você acertou <strong className="text-zinc-100">{correctCount}</strong>{' '}
          de <strong className="text-zinc-100">{questions.length}</strong>{' '}
          questões.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => startFreeQuiz()}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-600"
          >
            <RotateCcw className="h-4 w-4" />
            Refazer simulado
          </button>

          {missedEntries.length > 0 && (
            <button
              type="button"
              onClick={() => startFreeQuiz(missedEntries)}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
            >
              <Sparkles className="h-4 w-4" />
              Praticar só os erros ({missedEntries.length})
            </button>
          )}

          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-700"
          >
            Voltar às opções
          </button>
        </div>
      </section>

      <section className="space-y-3 rounded-3xl border border-zinc-800 bg-zinc-900 p-5">
        <h2 className="text-sm font-bold text-zinc-100">
          Revisão das questões
        </h2>
        <div className="divide-y divide-zinc-800/70">
          {answers.map((item, idx) => {
            const { entry } = item.question;
            const isSaved = cadernoSet.has(entry.id);

            return (
              <div
                key={`${item.question.id}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
              >
                <div className="flex items-start gap-3">
                  {item.isCorrect ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  )}
                  <div>
                    <p className="text-sm font-bold text-zinc-100">
                      {entry.lema}{' '}
                      <span className="font-normal text-zinc-400">
                        ({entry.kana} · {entry.romaji})
                      </span>
                    </p>
                    <p className="text-xs text-zinc-400">{entry.significado}</p>
                    {item.typedValue && !item.isCorrect && (
                      <p className="text-[11px] text-red-300/90">
                        Você digitou: &ldquo;{item.typedValue}&rdquo;
                      </p>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleCaderno(entry.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    isSaved
                      ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                      : 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:border-rose-500/40 hover:text-rose-200'
                  }`}
                >
                  {isSaved ? (
                    <>
                      <BookmarkCheck className="h-3.5 w-3.5" />
                      Salvo
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-3.5 w-3.5" />
                      Caderno
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

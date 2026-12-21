import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Brain,
  Compass,
  Gamepad2,
  Languages,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { catalog } from '../data/catalog';
import { JLPT_STYLES } from '../utils/jlptColors';
import { PlacementTestView } from '../components/PlacementTestView';
import { KanaPracticeView } from '../components/KanaPracticeView';
import { SrsSetupPanel } from '../components/practice/SrsSetupPanel';
import { FreeQuizSetupPanel } from '../components/practice/FreeQuizSetupPanel';
import { PracticeSessionView } from '../components/practice/PracticeSessionView';
import { PracticeResultView } from '../components/practice/PracticeResultView';
import {
  ALL_JLPT_LEVELS,
  buildSongContextIndex,
  createQuestionForEntry,
  getEffectiveAnswerMode,
  hasKanjiReading,
  shuffle,
  spaceOutSameEntry,
  type AnswerInputMode,
  type AnsweredItem,
  type EntrySessionTrack,
  type FreeQuizMode,
  type PracticeTab,
  type QuizQuestion,
  type QuizSource,
  type SessionKind,
  type SrsSessionResultItem,
  type SrsStyle,
  type SrsTransitionFeedback,
} from '../components/practice/practiceQuestions';
import { isJlptAtOrBelow } from '../services/placementService';
import {
  applyDoubleSrsReviewResult,
  checkMeaningAnswer,
  checkReadingAnswer,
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
  JlptLevel,
  LexiconEntry,
  PlacementAttempt,
  PlacementState,
  Playlist,
  QuizScore,
  SrsItem,
  SrsStage,
} from '../types';

export type { QuizSource };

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
  const [selectedLevels, setSelectedLevels] = useState<JlptLevel[]>(() =>
    placement ? [userLevel, 'N?'] : [...ALL_JLPT_LEVELS]
  );
  const [filterDueByLevels, setFilterDueByLevels] = useState(false);
  const [dismissedPlacementBanner, setDismissedPlacementBanner] =
    useState(false);
  const [srsStyle, setSrsStyle] = useState<SrsStyle>('duplo');
  const [srsInputMode, setSrsInputMode] = useState<AnswerInputMode>('digitar');
  const [freeMode, setFreeMode] = useState<FreeQuizMode>('misto');
  const [freeInputMode, setFreeInputMode] =
    useState<AnswerInputMode>('multipla');
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [newBatchCount, setNewBatchCount] = useState<number>(10);
  const [includeExtras, setIncludeExtras] = useState(false);
  const [autoAudio, setAutoAudio] = useState(true);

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
  const [phase, setPhase] = useState<
    'setup' | 'playing' | 'result' | 'placement'
  >('setup');
  const [activeQuizKey, setActiveQuizKey] = useState('');

  // Estado SRS por palavra
  const [sessionUniqueTotal, setSessionUniqueTotal] = useState(0);
  const [entryTracks, setEntryTracks] = useState<
    Record<string, EntrySessionTrack>
  >({});
  const [lastSrsFeedback, setLastSrsFeedback] =
    useState<SrsTransitionFeedback | null>(null);
  const [srsSessionResults, setSrsSessionResults] = useState<
    SrsSessionResultItem[]
  >([]);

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

  function toggleLevelSelection(lvl: JlptLevel) {
    setSelectedLevels((prev) => {
      if (prev.includes(lvl)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== lvl);
      }
      return ALL_JLPT_LEVELS.filter((item) => item === lvl || prev.includes(item));
    });
  }

  const cadernoSet = useMemo(() => new Set(cadernoIds), [cadernoIds]);
  const allEntries = useMemo(() => Object.values(catalog.lexicon), []);

  const { globalVerseContextByEntry, altReadingsByEntry } = useMemo(
    () => buildSongContextIndex(catalog.songs, catalog.lexicon),
    []
  );

  // Estatísticas SRS
  const dueSrsItems = useMemo(() => getDueSrsItems(srs), [srs]);
  const selectedLevelsSet = useMemo(
    () => new Set<JlptLevel>(selectedLevels),
    [selectedLevels]
  );
  const filteredDueSrsItems = useMemo(() => {
    if (!filterDueByLevels) return dueSrsItems;
    return dueSrsItems.filter((item) => {
      const entry = catalog.lexicon[item.entryId];
      return entry ? selectedLevelsSet.has(entry.jlpt) : false;
    });
  }, [dueSrsItems, filterDueByLevels, selectedLevelsSet]);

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

  const poolEntries = useMemo<LexiconEntry[]>(() => {
    let base: LexiconEntry[] = [];

    if (source === 'catalogo') {
      base = allEntries;
    } else if (source === 'caderno') {
      base = cadernoIds
        .map((id) => catalog.lexicon[id])
        .filter((e): e is LexiconEntry => Boolean(e));
    } else if (source === 'nivel') {
      base = allEntries.filter((e) => selectedLevelsSet.has(e.jlpt));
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
      base = base.filter((e) => selectedLevelsSet.has(e.jlpt));
    }

    return base;
  }, [
    source,
    allEntries,
    cadernoIds,
    selectedLevelsSet,
    relevantSongs,
    includeExtras,
  ]);

  const newSrsCandidates = useMemo(
    () =>
      poolEntries.filter((entry) => !srs[entry.id] || srs[entry.id].stage === 0),
    [poolEntries, srs]
  );

  const kanjiPoolCount = useMemo(
    () => poolEntries.filter((e) => hasKanjiReading(e)).length,
    [poolEntries]
  );

  const recentScores = useMemo(
    () =>
      Object.entries(notasSimulados)
        .sort(([, a], [, b]) => b.atualizadoEm.localeCompare(a.atualizadoEm))
        .slice(0, 6),
    [notasSimulados]
  );

  const questionDeps = {
    allEntries,
    includeExtras,
    relevantSongs,
    globalVerseContextByEntry,
  };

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

  function startFreeQuiz(
    customEntries?: LexiconEntry[],
    forceMode?: FreeQuizMode
  ) {
    const sourceEntries = customEntries
      ? Array.from(new Map(customEntries.map((e) => [e.id, e])).values())
      : poolEntries;
    const entriesToUse = shuffle(sourceEntries);
    const chosenMode = forceMode ?? freeMode;
    const limit = customEntries ? 0 : questionCount;
    let built: QuizQuestion[] = [];
    let uniqueWordsCount = 0;

    if (chosenMode === 'duplo') {
      for (const entry of entriesToUse) {
        const meaningQ = createQuestionForEntry(
          entry,
          'significado',
          questionDeps,
          {
            allowFallbackToMeaning: true,
            useOnlyRelevantSongs: !customEntries,
          }
        );
        const readingQ = hasKanjiReading(entry)
          ? createQuestionForEntry(entry, 'leitura', questionDeps, {
              useOnlyRelevantSongs: !customEntries,
            })
          : null;

        if (!meaningQ && !readingQ) continue;

        if (meaningQ) built.push(meaningQ);
        if (readingQ) built.push(readingQ);
        uniqueWordsCount += 1;

        if (limit > 0 && uniqueWordsCount >= limit) break;
      }
      built = spaceOutSameEntry(built);
    } else {
      for (const entry of entriesToUse) {
        const q = createQuestionForEntry(entry, chosenMode, questionDeps, {
          allowFallbackToMeaning: Boolean(customEntries),
          useOnlyRelevantSongs: !customEntries,
        });
        if (q) {
          built.push(q);
          uniqueWordsCount += 1;
        }
        if (limit > 0 && built.length >= limit) break;
      }
    }

    if (built.length === 0) return;

    const detail =
      source === 'musica'
        ? `:${selectedSongId}`
        : source === 'playlist'
          ? `:${selectedPlaylistId}`
          : source === 'nivel'
            ? `:${selectedLevels.join('+')}`
            : '';

    setSessionKind('livre');
    setActiveInputMode(freeInputMode);
    setActiveQuizKey(customEntries ? '' : `${chosenMode}:${source}${detail}`);
    setQuestions(built);
    setSessionUniqueTotal(uniqueWordsCount);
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
        const meaningQ = createQuestionForEntry(
          entry,
          'significado',
          questionDeps,
          { allowFallbackToMeaning: true }
        );
        const readingQ = hasKanjiReading(entry)
          ? createQuestionForEntry(entry, 'leitura', questionDeps)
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
            usedHint: false,
            finalized: false,
          };
        }
      } else {
        const q = createQuestionForEntry(entry, srsStyle, questionDeps, {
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
            usedHint: false,
            finalized: false,
          };
        }
      }
    }

    if (built.length === 0) return;

    setSessionKind('srs');
    setActiveSrsStyle(srsStyle);
    setActiveInputMode(srsInputMode);
    setActiveQuizKey('');
    setQuestions(srsStyle === 'duplo' ? spaceOutSameEntry(built) : shuffle(built));
    setEntryTracks(tracks);
    setSessionUniqueTotal(Object.keys(tracks).length);
    setCurrentIndex(0);
    setAnswers([]);
    setSrsSessionResults([]);
    resetQuestionUiState();
    setPhase('playing');
  }

  function startDueSrsReviews() {
    const entries = filteredDueSrsItems
      .map((item) => catalog.lexicon[item.entryId])
      .filter((e): e is LexiconEntry => Boolean(e));
    startSrsSession(entries);
  }

  function startNewSrsBatch() {
    startSrsSession(shuffle(newSrsCandidates).slice(0, newBatchCount));
  }

  const activeQuestion = phase === 'playing' ? questions[currentIndex] : null;
  const currentEffectiveMode: AnswerInputMode = activeQuestion
    ? getEffectiveAnswerMode(activeQuestion, activeInputMode)
    : 'multipla';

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
      const readingStillPending = questions
        .slice(currentIndex + 1)
        .some(
          (q) => q.entry.id === currentQ.entry.id && q.mode === 'leitura'
        );
      if (autoAudio && !readingStillPending) {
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

      const retryQ = createQuestionForEntry(currentQ.entry, aspect, questionDeps, {
        allowFallbackToMeaning: true,
        isRetry: true,
      });

      if (retryQ) {
        setQuestions((prev) => {
          const copy = [...prev];
          copy.splice(Math.min(copy.length, currentIndex + 3), 0, retryQ);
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

      const readingStillPending =
        nextTrack.requiredAspects.includes('leitura') &&
        !nextTrack.doneAspects.leitura &&
        aspect !== 'leitura';
      if (autoAudio && !readingStillPending) {
        speakJapanese(currentQ.entry.kana || currentQ.entry.lema);
      }
      return;
    }

    const nextDone = { ...prevTrack.doneAspects, [aspect]: true };
    const remaining = prevTrack.requiredAspects.filter((a) => !nextDone[a]);

    if (remaining.length > 0) {
      const pendingPartner =
        remaining[0] === 'leitura' || remaining[0] === 'significado'
          ? remaining[0]
          : undefined;
      setEntryTracks((prev) => ({
        ...prev,
        [entryId]: { ...prevTrack, doneAspects: nextDone },
      }));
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
      if (autoAudio && pendingPartner !== 'leitura') {
        speakJapanese(currentQ.entry.kana || currentQ.entry.lema);
      }
      return;
    }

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
      usedHint: nextTrack.usedHint,
    });
    onRecordSrsResult(updated, updated.stage >= 9);

    setLastSrsFeedback({
      entryId,
      aspect,
      fromStage: nextTrack.fromStage,
      toStage: updated.stage,
      nextReviewAt: updated.nextReviewAt,
      hadMistake: totalMistakes > 0,
      usedHint: nextTrack.usedHint,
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
        usedHint: nextTrack.usedHint,
      },
    ]);

    if (autoAudio) {
      speakJapanese(currentQ.entry.kana || currentQ.entry.lema);
    }
  }

  function handleAnswerOption(optionId: string) {
    if (answered || !activeQuestion) return;
    recordAspectResult(
      activeQuestion,
      optionId === activeQuestion.correctOptionId,
      { chosenOptionId: optionId }
    );
  }

  function handleTypedSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    if (answered || !activeQuestion) return;

    const entry = activeQuestion.entry;
    const raw = typedAnswer.trim();

    if (activeQuestion.mode === 'leitura') {
      const result = checkReadingAnswer(
        raw,
        entry,
        altReadingsByEntry.get(entry.id) ?? []
      );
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
      const ok = result.status === 'correct';
      recordAspectResult(activeQuestion, ok, {
        chosenOptionId: ok ? activeQuestion.correctOptionId : 'typed_wrong',
        typedValue: result.normalizedInput,
      });
      return;
    }

    const result = checkMeaningAnswer(raw, entry, srs[entry.id]?.synonyms ?? []);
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
    const ok = result.status === 'correct' || result.status === 'fuzzy';
    setLastWrongMeaningRaw(ok ? null : raw);
    recordAspectResult(activeQuestion, ok, {
      chosenOptionId: ok ? activeQuestion.correctOptionId : 'typed_wrong',
      typedValue: raw,
      wasFuzzy: result.status === 'fuzzy',
    });
  }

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
      usedHint: prevTrack.usedHint,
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
      usedHint: prevTrack.usedHint,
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
        usedHint: prevTrack.usedHint,
      },
    ]);
    if (autoAudio) speakJapanese(entry.kana || entry.lema);
  }

  function handleShowHint() {
    setShowHint(true);
    if (sessionKind === 'srs' && activeQuestion) {
      setEntryTracks((prev) => {
        const cur = prev[activeQuestion.entry.id];
        if (!cur || cur.usedHint) return prev;
        return {
          ...prev,
          [activeQuestion.entry.id]: { ...cur, usedHint: true },
        };
      });
    }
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

  // --- TESTE DE NIVELAMENTO ADAPTATIVO ---
  if (phase === 'placement') {
    return (
      <PlacementTestView
        previousPlacement={placement}
        onComplete={(attempt) => {
          onCompletePlacement(attempt);
          setSelectedLevels([attempt.level, 'N?']);
        }}
        onExit={(applyLevelFocus) => {
          if (applyLevelFocus) {
            setSelectedLevels([userLevel, 'N?']);
          }
          setPhase('setup');
        }}
        onSelectSong={onSelectSong}
      />
    );
  }

  // --- PARTIDA EM ANDAMENTO ---
  if (phase === 'playing' && activeQuestion) {
    const lastAnswer = answered ? answers[answers.length - 1] : null;
    return (
      <PracticeSessionView
        sessionKind={sessionKind}
        activeSrsStyle={activeSrsStyle}
        question={activeQuestion}
        currentIndex={currentIndex}
        totalQuestions={questions.length}
        sessionUniqueTotal={sessionUniqueTotal}
        srsCompletedCount={srsSessionResults.length}
        correctAnswersCount={answers.filter((a) => a.isCorrect).length}
        answered={answered}
        isCurrentCorrect={lastAnswer?.isCorrect ?? false}
        chosenOptionId={chosenOptionId}
        effectiveInputMode={currentEffectiveMode}
        typedAnswer={typedAnswer}
        onChangeTypedAnswer={(val) => {
          setTypedWarning(null);
          setTypedAnswer(val);
        }}
        typedStatus={typedStatus}
        typedWarning={typedWarning}
        lastWrongMeaningRaw={lastWrongMeaningRaw}
        showHint={showHint}
        onShowHint={handleShowHint}
        entrySrs={srs[activeQuestion.entry.id]}
        track={
          sessionKind === 'srs'
            ? entryTracks[activeQuestion.entry.id]
            : undefined
        }
        lastSrsFeedback={lastSrsFeedback}
        isSavedInCaderno={cadernoSet.has(activeQuestion.entry.id)}
        onExit={() => setPhase('setup')}
        onAnswerOption={handleAnswerOption}
        onSubmitTyped={handleTypedSubmit}
        onAcceptAsSynonym={handleAcceptAsSynonym}
        onToggleCaderno={onToggleCaderno}
        onUpdateSrsExtras={onUpdateSrsExtras}
        onNext={handleNext}
      />
    );
  }

  // --- RESULTADO ---
  if (phase === 'result') {
    return (
      <PracticeResultView
        sessionKind={sessionKind}
        srsSessionResults={srsSessionResults}
        answers={answers}
        totalQuestions={questions.length}
        dueSrsCount={dueSrsItems.length}
        newCandidatesCount={newSrsCandidates.length}
        newBatchCount={newBatchCount}
        cadernoSet={cadernoSet}
        onToggleCaderno={onToggleCaderno}
        onStartDueSrsReviews={startDueSrsReviews}
        onStartNewSrsBatch={startNewSrsBatch}
        onRestartFreeQuiz={(entries) => startFreeQuiz(entries)}
        onBackToSetup={() => setPhase('setup')}
      />
    );
  }

  // --- CONFIGURAÇÃO (SETUP) ---
  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-4 sm:space-y-6 sm:px-6 sm:py-6 lg:px-8">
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

      {/* Banner do Teste de Nivelamento */}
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
                automaticamente (de N5 a N1), organiza os simulados para você e
                recomenda músicas da Home no seu ritmo.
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

      {/* Filtro multi-seleção de níveis JLPT */}
      {practiceTab !== 'kana' && (
        <div className="space-y-2.5 rounded-2xl border border-zinc-800/80 bg-zinc-900/60 px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-zinc-400">
              Níveis JLPT ativos no treino ({selectedLevels.length}/6):
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedLevels([userLevel])}
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 hover:border-rose-500/40 hover:text-rose-200"
              >
                Só {userLevel}
              </button>
              <button
                type="button"
                onClick={() =>
                  setSelectedLevels([
                    ...ALL_JLPT_LEVELS.filter(
                      (lvl) => lvl !== 'N?' && isJlptAtOrBelow(lvl, userLevel)
                    ),
                    'N?',
                  ])
                }
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 hover:border-rose-500/40 hover:text-rose-200"
              >
                Até {userLevel} + N?
              </button>
              <button
                type="button"
                onClick={() => setSelectedLevels([...ALL_JLPT_LEVELS])}
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 hover:border-rose-500/40 hover:text-rose-200"
              >
                Todos
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {ALL_JLPT_LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => toggleLevelSelection(lvl)}
                className={`rounded-lg border px-3 py-1 text-xs font-bold transition-colors ${
                  selectedLevelsSet.has(lvl)
                    ? JLPT_STYLES[lvl].badge
                    : 'border-zinc-800 bg-zinc-950 text-zinc-500 hover:text-zinc-200'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Abas */}
      <div className="flex w-full overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-900 p-1 sm:inline-flex sm:w-auto">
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

        <button
          type="button"
          onClick={() => setPracticeTab('kana')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
            practiceTab === 'kana'
              ? 'bg-rose-500 text-white shadow-sm'
              : 'text-zinc-400 hover:text-zinc-100'
          }`}
        >
          <Languages className="h-4 w-4" />
          Treino de Kana
        </button>
      </div>

      {practiceTab === 'kana' ? (
        <KanaPracticeView
          autoAudio={autoAudio}
          onToggleAudio={() => setAutoAudio((v) => !v)}
        />
      ) : practiceTab === 'srs' ? (
        <SrsSetupPanel
          dueCount={dueSrsItems.length}
          filteredDueCount={filteredDueSrsItems.length}
          totalTrackedSrs={totalTrackedSrs}
          filterDueByLevels={filterDueByLevels}
          onChangeFilterDueByLevels={setFilterDueByLevels}
          srsStyle={srsStyle}
          onChangeSrsStyle={setSrsStyle}
          srsInputMode={srsInputMode}
          onChangeSrsInputMode={setSrsInputMode}
          tierCounts={tierCounts}
          forecast={forecast}
          leeches={leeches}
          burnedItems={burnedItems}
          source={source}
          onChangeSource={setSource}
          selectedSongId={selectedSongId}
          onChangeSongId={setSelectedSongId}
          selectedPlaylistId={selectedPlaylistId}
          onChangePlaylistId={setSelectedPlaylistId}
          selectedLevelsSet={selectedLevelsSet}
          onToggleLevel={toggleLevelSelection}
          cadernoCount={cadernoIds.length}
          playlists={playlists}
          newBatchCount={newBatchCount}
          onChangeNewBatchCount={setNewBatchCount}
          includeExtras={includeExtras}
          onChangeIncludeExtras={setIncludeExtras}
          newCandidatesCount={newSrsCandidates.length}
          onStartDueReviews={startDueSrsReviews}
          onStartNewBatch={startNewSrsBatch}
          onStartLeechesPractice={(entries, mode) =>
            startFreeQuiz(entries, mode)
          }
          onResurrectSrsItem={onResurrectSrsItem}
        />
      ) : (
        <FreeQuizSetupPanel
          source={source}
          onChangeSource={setSource}
          selectedSongId={selectedSongId}
          onChangeSongId={setSelectedSongId}
          selectedPlaylistId={selectedPlaylistId}
          onChangePlaylistId={setSelectedPlaylistId}
          selectedLevelsSet={selectedLevelsSet}
          onToggleLevel={toggleLevelSelection}
          cadernoCount={cadernoIds.length}
          playlists={playlists}
          freeMode={freeMode}
          onChangeFreeMode={setFreeMode}
          freeInputMode={freeInputMode}
          onChangeFreeInputMode={setFreeInputMode}
          questionCount={questionCount}
          onChangeQuestionCount={setQuestionCount}
          includeExtras={includeExtras}
          onChangeIncludeExtras={setIncludeExtras}
          availableCount={
            freeMode === 'leitura' ? kanjiPoolCount : poolEntries.length
          }
          recentScores={recentScores}
          onStartQuiz={() => startFreeQuiz()}
        />
      )}
    </div>
  );
}
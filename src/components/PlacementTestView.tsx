import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ChevronRight,
  Compass,
  Flame,
  Music2,
  RotateCcw,
  Sparkles,
  TrendingDown,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { catalog } from '../data/catalog';
import { JLPT_STYLES } from '../utils/jlptColors';
import {
  JLPT_ORDER,
  PLACEMENT_LEVEL_DESCRIPTIONS,
  PLACEMENT_START_SCORE,
  PLACEMENT_TOTAL_QUESTIONS,
  buildPlacementAttempt,
  compareJlptLevels,
  computeNextPlacementScore,
  getRecommendedSongsForLevel,
  pickNextPlacementQuestion,
  type PreparedPlacementQuestion,
} from '../services/placementService';
import type {
  ClassifiedJlptLevel,
  PlacementAttempt,
  PlacementSkill,
  PlacementState,
} from '../types';

interface PlacementTestViewProps {
  previousPlacement?: PlacementState;
  onComplete: (attempt: PlacementAttempt) => void;
  onExit: (applyLevelFocus?: boolean) => void;
  onSelectSong?: (songId: string) => void;
}

interface RecordedAnswer {
  question: PreparedPlacementQuestion;
  chosenIndex: number;
  isCorrect: boolean;
}

const SKILL_LABELS: Record<PlacementSkill, string> = {
  vocab: 'Vocabulário',
  leitura: 'Leitura de Kanji',
  gramatica: 'Gramática',
};

function createInitialSession() {
  const usedIds = new Set<string>();
  const skillCounts: Record<PlacementSkill, number> = {
    vocab: 0,
    leitura: 0,
    gramatica: 0,
  };
  const firstQuestion = pickNextPlacementQuestion(
    PLACEMENT_START_SCORE,
    usedIds,
    skillCounts
  );
  if (firstQuestion) {
    usedIds.add(firstQuestion.id);
    skillCounts[firstQuestion.skill] += 1;
  }
  return {
    score: PLACEMENT_START_SCORE,
    usedIds,
    skillCounts,
    currentQuestion: firstQuestion,
  };
}

export function PlacementTestView({
  previousPlacement,
  onComplete,
  onExit,
  onSelectSong,
}: PlacementTestViewProps) {
  const initial = useMemo(() => createInitialSession(), []);

  const [stepIndex, setStepIndex] = useState(0);
  const [hiddenScore, setHiddenScore] = useState(initial.score);
  const [usedIds, setUsedIds] = useState<Set<string>>(initial.usedIds);
  const [skillCounts, setSkillCounts] = useState<
    Record<PlacementSkill, number>
  >(initial.skillCounts);
  const [currentQuestion, setCurrentQuestion] =
    useState<PreparedPlacementQuestion | null>(initial.currentQuestion);
  const [chosenIndex, setChosenIndex] = useState<number | null>(null);
  const [streak, setStreak] = useState(0);
  const [answers, setAnswers] = useState<RecordedAnswer[]>([]);
  const [resultAttempt, setResultAttempt] = useState<PlacementAttempt | null>(
    null
  );

  // Snapshot do histórico anterior à tentativa atual (para comparar evolução)
  const [previousAttemptSnapshot, setPreviousAttemptSnapshot] =
    useState<PlacementAttempt | null>(
      () =>
        previousPlacement?.history[previousPlacement.history.length - 1] ?? null
    );

  function restartTest() {
    const fresh = createInitialSession();
    setPreviousAttemptSnapshot(
      resultAttempt ??
        previousPlacement?.history[previousPlacement.history.length - 1] ??
        null
    );
    setStepIndex(0);
    setHiddenScore(fresh.score);
    setUsedIds(fresh.usedIds);
    setSkillCounts(fresh.skillCounts);
    setCurrentQuestion(fresh.currentQuestion);
    setChosenIndex(null);
    setStreak(0);
    setAnswers([]);
    setResultAttempt(null);
  }

  function handleSelectOption(idx: number) {
    if (chosenIndex !== null || !currentQuestion) return;

    const isCorrect = idx === currentQuestion.shuffledCorrectIndex;
    const nextScore = computeNextPlacementScore(
      hiddenScore,
      stepIndex,
      isCorrect
    );

    setChosenIndex(idx);
    setHiddenScore(nextScore);
    setStreak((prev) => (isCorrect ? prev + 1 : 0));
    setAnswers((prev) => [
      ...prev,
      { question: currentQuestion, chosenIndex: idx, isCorrect },
    ]);
  }

  function handleNext() {
    if (chosenIndex === null) return;

    const nextIndex = stepIndex + 1;
    if (nextIndex >= PLACEMENT_TOTAL_QUESTIONS) {
      const attempt = buildPlacementAttempt(
        hiddenScore,
        answers.map((a) => ({
          skill: a.question.skill,
          isCorrect: a.isCorrect,
        }))
      );
      setResultAttempt(attempt);
      onComplete(attempt);
      return;
    }

    const nextQ = pickNextPlacementQuestion(hiddenScore, usedIds, skillCounts);
    if (!nextQ) {
      const attempt = buildPlacementAttempt(
        hiddenScore,
        answers.map((a) => ({
          skill: a.question.skill,
          isCorrect: a.isCorrect,
        }))
      );
      setResultAttempt(attempt);
      onComplete(attempt);
      return;
    }

    const nextUsed = new Set(usedIds);
    nextUsed.add(nextQ.id);
    const nextSkills: Record<PlacementSkill, number> = {
      ...skillCounts,
      [nextQ.skill]: skillCounts[nextQ.skill] + 1,
    };

    setStepIndex(nextIndex);
    setUsedIds(nextUsed);
    setSkillCounts(nextSkills);
    setCurrentQuestion(nextQ);
    setChosenIndex(null);
  }

  // Atalhos de teclado: 1-4 para responder, Enter para avançar
  useEffect(() => {
    if (resultAttempt || !currentQuestion) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (chosenIndex === null) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < currentQuestion!.shuffledOptions.length) {
          e.preventDefault();
          handleSelectOption(idx);
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // === TELA DE RESULTADO GAMIFICADO ===
  if (resultAttempt) {
    const levelInfo = PLACEMENT_LEVEL_DESCRIPTIONS[resultAttempt.level];
    const recommendations = getRecommendedSongsForLevel(
      resultAttempt.level,
      catalog.songs
    );

    const prevLevel = previousAttemptSnapshot?.level ?? null;
    const deltaScore = previousAttemptSnapshot
      ? resultAttempt.score - previousAttemptSnapshot.score
      : null;
    const levelDiff = prevLevel
      ? compareJlptLevels(resultAttempt.level, prevLevel)
      : null;

    const historyTimeline = [
      ...(previousPlacement?.history ?? []).slice(-4),
    ];
    // Garante que a tentativa atual apareça no fim caso o estado pai já tenha sido atualizado ou ainda não
    const lastInTimeline = historyTimeline[historyTimeline.length - 1];
    if (!lastInTimeline || lastInTimeline.takenAt !== resultAttempt.takenAt) {
      historyTimeline.push(resultAttempt);
    }

    return (
      <div className="mx-auto max-w-4xl space-y-6 px-6 py-6 lg:px-8">
        <section className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6 sm:p-8">
          <div className="text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/15 text-rose-300">
              <Award className="h-7 w-7" />
            </div>

            <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-rose-300">
              Diagnóstico Adaptativo Concluído
            </p>

            <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
              <h1 className="text-3xl font-extrabold text-zinc-50 sm:text-4xl">
                Seu nível atual:
              </h1>
              <span
                className={`rounded-2xl border px-4 py-1 text-2xl font-black sm:text-3xl ${JLPT_STYLES[resultAttempt.level].badge}`}
              >
                {resultAttempt.level}
              </span>
            </div>

            <p className="mt-2 text-sm font-semibold text-zinc-200">
              {levelInfo.title}
            </p>
            <p className="mx-auto mt-1 max-w-xl text-xs leading-relaxed text-zinc-400">
              {levelInfo.summary}
            </p>

            {/* Badge de comparação com teste anterior */}
            <div className="mt-4 flex justify-center">
              {levelDiff === null ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/10 px-3.5 py-1 text-xs font-bold text-rose-200">
                  <Sparkles className="h-3.5 w-3.5" />
                  Primeiro diagnóstico registrado ({resultAttempt.score}/100
                  pts)
                </span>
              ) : levelDiff > 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-1 text-xs font-bold text-emerald-200">
                  <TrendingUp className="h-3.5 w-3.5" />
                  Subiu de {prevLevel} → {resultAttempt.level}! (
                  {deltaScore !== null && deltaScore >= 0 ? '+' : ''}
                  {deltaScore} pts)
                </span>
              ) : levelDiff < 0 ? (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-3.5 py-1 text-xs font-bold text-amber-200">
                  <TrendingDown className="h-3.5 w-3.5" />
                  Recalibrado: {prevLevel} → {resultAttempt.level} ({deltaScore}{' '}
                  pts)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/35 bg-sky-500/10 px-3.5 py-1 text-xs font-bold text-sky-200">
                  <Compass className="h-3.5 w-3.5" />
                  Nível {resultAttempt.level} confirmado (
                  {deltaScore !== null && deltaScore >= 0 ? '+' : ''}
                  {deltaScore} pts)
                </span>
              )}
            </div>
          </div>

          {/* Barra visual de N5 até N1 com marcador da nota */}
          <div className="mt-8 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="font-semibold text-zinc-400">
                Escala de proficiência estimada
              </span>
              <span className="font-extrabold text-zinc-100">
                {resultAttempt.score} / 100 pts
              </span>
            </div>

            <div className="relative pt-2 pb-1">
              <div className="grid h-3.5 grid-cols-5 overflow-hidden rounded-full border border-zinc-800 bg-zinc-900">
                <div className="bg-sky-500/70" />
                <div className="bg-emerald-500/70" />
                <div className="bg-amber-400/75" />
                <div className="bg-orange-500/75" />
                <div className="bg-rose-500/80" />
              </div>

              {/* Marcador */}
              <div
                className="absolute top-0.5 -translate-x-1/2 transition-all duration-500"
                style={{
                  left: `${Math.max(2, Math.min(98, resultAttempt.score))}%`,
                }}
              >
                <div className="h-6 w-2 rounded-full border-2 border-zinc-950 bg-white shadow-md shadow-rose-500/40" />
              </div>
            </div>

            <div className="mt-2 grid grid-cols-5 text-center text-[11px] font-bold">
              {JLPT_ORDER.map((lvl: ClassifiedJlptLevel) => (
                <span
                  key={lvl}
                  className={
                    lvl === resultAttempt.level
                      ? 'text-white'
                      : 'text-zinc-500'
                  }
                >
                  {lvl}
                </span>
              ))}
            </div>
          </div>

          {/* Desempenho por habilidade */}
          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(['vocab', 'leitura', 'gramatica'] as const).map((skill) => {
              const stat = resultAttempt.bySkill[skill];
              const pct =
                stat.total > 0
                  ? Math.round((stat.correct / stat.total) * 100)
                  : 0;
              return (
                <div
                  key={skill}
                  className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-3.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-zinc-300">
                      {SKILL_LABELS[skill]}
                    </span>
                    <span className="font-bold text-zinc-100">
                      {stat.correct}/{stat.total}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-rose-500"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Linha do tempo de evolução se já fez mais de 1 vez */}
          {historyTimeline.length > 1 && (
            <div className="mt-5 rounded-2xl border border-zinc-800/80 bg-zinc-950/50 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Sua evolução nos testes
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                {historyTimeline.map((item, idx) => (
                  <div
                    key={`${item.takenAt}-${idx}`}
                    className="flex items-center gap-2"
                  >
                    <span
                      className={`rounded-lg border px-2 py-0.5 font-bold ${JLPT_STYLES[item.level].badge}`}
                    >
                      {item.level} · {item.score}pts
                    </span>
                    {idx < historyTimeline.length - 1 && (
                      <span className="text-zinc-600">→</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Músicas recomendadas */}
          {recommendations.songs.length > 0 && (
            <div className="mt-5 rounded-2xl border border-zinc-800/80 bg-zinc-950/50 p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-zinc-200">
                <Music2 className="h-4 w-4 text-rose-400" />
                {recommendations.exact
                  ? `Músicas do catálogo no seu nível (${resultAttempt.level})`
                  : `Músicas mais próximas do seu nível (${resultAttempt.level})`}
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {recommendations.songs.map((song) => (
                  <button
                    key={song.id}
                    type="button"
                    disabled={!onSelectSong}
                    onClick={() => onSelectSong?.(song.id)}
                    className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-left transition-colors hover:border-rose-500/40 disabled:cursor-default"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-zinc-100">
                        {song.titulo}
                      </p>
                      <p className="truncate text-[11px] text-zinc-400">
                        {song.artista}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${JLPT_STYLES[song.stats.nivel].badge}`}
                    >
                      {song.stats.nivel}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Ações finais */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onExit(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-rose-600"
            >
              <Sparkles className="h-4 w-4" />
              Praticar com foco em {resultAttempt.level}
            </button>

            <button
              type="button"
              onClick={restartTest}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-xs font-semibold text-zinc-200 transition-colors hover:bg-zinc-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Refazer teste
            </button>
          </div>
        </section>
      </div>
    );
  }

  if (!currentQuestion) return null;

  const progressPercent = Math.round(
    ((stepIndex + (chosenIndex !== null ? 1 : 0)) / PLACEMENT_TOTAL_QUESTIONS) *
      100
  );

  // === TELA DO TESTE EM ANDAMENTO (nível oculto!) ===
  return (
    <div className="mx-auto max-w-3xl space-y-5 px-6 py-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onExit(false)}
          className="rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800"
        >
          Sair do teste
        </button>

        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
          <Compass className="h-3.5 w-3.5 text-rose-400" />
          <span>
            Questão {stepIndex + 1} de {PLACEMENT_TOTAL_QUESTIONS}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {streak >= 2 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold text-amber-300">
              <Flame className="h-3 w-3" />
              {streak} seguidas
            </span>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-900 px-3 py-1 text-[11px] font-semibold text-zinc-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-400" />
            Calibrando...
          </span>
        </div>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-300"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <section className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full border border-rose-500/35 bg-rose-500/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-rose-200">
            {currentQuestion.questionLabel}
          </span>
          <span className="text-[11px] font-medium text-zinc-500">
            {SKILL_LABELS[currentQuestion.skill]}
          </span>
        </div>

        <div className="my-7 text-center">
          <p
            className={`font-extrabold tracking-wide text-zinc-50 ${
              currentQuestion.skill === 'gramatica'
                ? 'text-xl leading-relaxed sm:text-2xl'
                : 'text-4xl sm:text-5xl'
            }`}
          >
            {currentQuestion.prompt}
          </p>

          {currentQuestion.promptSub && (
            <p className="mt-2.5 text-sm text-zinc-400">
              {currentQuestion.promptSub}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {currentQuestion.shuffledOptions.map((opt, idx) => {
            const isSelected = chosenIndex === idx;
            const isCorrectOption =
              idx === currentQuestion.shuffledCorrectIndex;

            let buttonStyle =
              'border-zinc-800 bg-zinc-950 text-zinc-100 hover:border-rose-500/50 hover:bg-zinc-800/70';

            if (chosenIndex !== null) {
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
                key={`${currentQuestion.id}-${idx}`}
                type="button"
                disabled={chosenIndex !== null}
                onClick={() => handleSelectOption(idx)}
                className={`flex items-center justify-between gap-2 rounded-2xl border px-4 py-3.5 text-left transition-all ${buttonStyle}`}
              >
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-zinc-800/80 text-[10px] font-bold text-zinc-400">
                    {idx + 1}
                  </span>
                  <span className="text-sm font-bold">{opt}</span>
                </div>

                {chosenIndex !== null && isCorrectOption && (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                )}
                {chosenIndex !== null && isSelected && !isCorrectOption && (
                  <XCircle className="h-5 w-5 shrink-0 text-red-400" />
                )}
              </button>
            );
          })}
        </div>

        {chosenIndex !== null && (
          <div className="mt-6 flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4 sm:flex-row sm:items-center">
            <p className="text-xs leading-relaxed text-zinc-300">
              {currentQuestion.explanation}
            </p>
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-600"
            >
              {stepIndex + 1 < PLACEMENT_TOTAL_QUESTIONS
                ? 'Próxima'
                : 'Ver meu nível'}
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}

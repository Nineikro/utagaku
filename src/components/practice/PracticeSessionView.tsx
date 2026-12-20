import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronRight,
  Eye,
  Music2,
  NotebookPen,
  Plus,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { JLPT_STYLES } from '../../utils/jlptColors';
import { romajiToHiragana } from '../../utils/romajiToHiragana';
import {
  SRS_STAGE_META,
  formatRelativeReviewTime,
  speakJapanese,
  type AnswerCheckStatus,
} from '../../services/srsService';
import type {
  AnswerInputMode,
  EntrySessionTrack,
  QuizQuestion,
  SessionKind,
  SrsStyle,
  SrsTransitionFeedback,
} from './practiceQuestions';
import type { SrsItem, SrsStage } from '../../types';

interface PracticeSessionViewProps {
  sessionKind: SessionKind;
  activeSrsStyle: SrsStyle;
  question: QuizQuestion;
  currentIndex: number;
  totalQuestions: number;
  sessionUniqueTotal: number;
  srsCompletedCount: number;
  correctAnswersCount: number;
  answered: boolean;
  isCurrentCorrect: boolean;
  chosenOptionId: string | null;
  effectiveInputMode: AnswerInputMode;
  typedAnswer: string;
  onChangeTypedAnswer: (val: string) => void;
  typedStatus: AnswerCheckStatus | null;
  typedWarning: string | null;
  lastWrongMeaningRaw: string | null;
  showHint: boolean;
  onShowHint: () => void;
  entrySrs?: SrsItem;
  track?: EntrySessionTrack;
  lastSrsFeedback: SrsTransitionFeedback | null;
  isSavedInCaderno: boolean;
  onExit: () => void;
  onAnswerOption: (optionId: string) => void;
  onSubmitTyped: (e?: React.FormEvent) => void;
  onAcceptAsSynonym: () => void;
  onToggleCaderno: (entryId: string) => void;
  onUpdateSrsExtras: (
    entryId: string,
    patch: { synonyms?: string[]; note?: string }
  ) => void;
  onNext: () => void;
}

export function PracticeSessionView({
  sessionKind,
  activeSrsStyle,
  question: q,
  currentIndex,
  totalQuestions,
  sessionUniqueTotal,
  srsCompletedCount,
  correctAnswersCount,
  answered,
  isCurrentCorrect,
  chosenOptionId,
  effectiveInputMode,
  typedAnswer,
  onChangeTypedAnswer,
  typedStatus,
  typedWarning,
  lastWrongMeaningRaw,
  showHint,
  onShowHint,
  entrySrs,
  track,
  lastSrsFeedback,
  isSavedInCaderno,
  onExit,
  onAnswerOption,
  onSubmitTyped,
  onAcceptAsSynonym,
  onToggleCaderno,
  onUpdateSrsExtras,
  onNext,
}: PracticeSessionViewProps) {
  const [showExtrasEditor, setShowExtrasEditor] = useState(false);
  const [newSynonymInput, setNewSynonymInput] = useState('');
  const [noteDraft, setNoteDraft] = useState(entrySrs?.note ?? '');
  const [noteSavedFlash, setNoteSavedFlash] = useState(false);

  const answerInputRef = useRef<HTMLInputElement | null>(null);
  const isComposingRef = useRef(false);

  useEffect(() => {
    if (!answered && effectiveInputMode === 'digitar') {
      answerInputRef.current?.focus();
    }
  }, [q.id, answered, effectiveInputMode]);

  useEffect(() => {
    setNoteDraft(entrySrs?.note ?? '');
    setNewSynonymInput('');
    setShowExtrasEditor(false);
    setNoteSavedFlash(false);
  }, [q.id, entrySrs?.note]);

  // Atalhos de teclado (1-4 na múltipla escolha, Enter para avançar quando fora de inputs)
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const inEditable =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement;

      if (!answered) {
        if (effectiveInputMode === 'multipla' && !inEditable) {
          const idx = Number(e.key) - 1;
          if (idx >= 0 && idx < q.options.length) {
            e.preventDefault();
            onAnswerOption(q.options[idx].id);
          }
        }
      } else if (e.key === 'Enter' && !inEditable) {
        e.preventDefault();
        onNext();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function handleAddManualSynonym() {
    const clean = newSynonymInput.trim();
    if (!clean) return;
    const current = entrySrs?.synonyms ?? [];
    if (current.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setNewSynonymInput('');
      return;
    }
    onUpdateSrsExtras(q.entry.id, { synonyms: [...current, clean] });
    setNewSynonymInput('');
  }

  function handleRemoveSynonym(target: string) {
    const current = entrySrs?.synonyms ?? [];
    onUpdateSrsExtras(q.entry.id, {
      synonyms: current.filter((s) => s !== target),
    });
  }

  function handleSaveNote() {
    onUpdateSrsExtras(q.entry.id, { note: noteDraft.trim() });
    setNoteSavedFlash(true);
    window.setTimeout(() => setNoteSavedFlash(false), 1800);
  }

  const isDoubleCard =
    sessionKind === 'srs' &&
    activeSrsStyle === 'duplo' &&
    (track?.requiredAspects.length ?? 0) === 2;

  const remainingSides = totalQuestions - (currentIndex + (answered ? 1 : 0));
  const completedCount =
    sessionKind === 'srs'
      ? srsCompletedCount
      : currentIndex + (answered ? 1 : 0);
  const totalGoal =
    sessionKind === 'srs' ? Math.max(1, sessionUniqueTotal) : totalQuestions;
  const progressPercent = Math.min(
    100,
    Math.round((completedCount / totalGoal) * 100)
  );

  const currentStage: SrsStage = entrySrs?.stage ?? 0;
  const stageMeta = SRS_STAGE_META[currentStage];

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
    Boolean(q.verseContext) && (!isDoubleCard || Boolean(track?.finalized));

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
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-4 sm:space-y-5 sm:px-6 sm:py-6 lg:px-8">
      {/* Topo com progresso */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onExit}
          className="rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800"
        >
          Sair
        </button>

        <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
          <span>
            {sessionKind === 'srs'
              ? `Palavras ${srsCompletedCount} de ${sessionUniqueTotal}`
              : `Questão ${currentIndex + 1} de ${totalQuestions}`}
          </span>
          {sessionKind === 'srs' && (
            <span className="rounded-md bg-zinc-800/80 px-2 py-0.5 text-[11px] text-zinc-300">
              Fila: {remainingSides}
            </span>
          )}
        </div>

        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-300">
          {correctAnswersCount} acerto(s)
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
            <p className="mt-2.5 text-sm text-zinc-400">{q.translationHint}</p>
          )}

          {!answered && (
            <div className="mt-3">
              {showHint ? (
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-rose-300">
                    Dica (romaji): {q.entry.romaji}
                  </p>
                  {sessionKind === 'srs' && (
                    <p className="text-[11px] text-amber-300/85">
                      Dica usada — não contará como concluída nem subirá de
                      estágio.
                    </p>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={onShowHint}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800/80 px-3 py-1 text-xs font-medium text-zinc-400 transition-colors hover:text-zinc-200"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Mostrar dica em romaji
                </button>
              )}
            </div>
          )}
        </div>

        {/* Entrada: Digitar OU Múltipla escolha */}
        {effectiveInputMode === 'digitar' ? (
          <form onSubmit={onSubmitTyped} className="space-y-2.5">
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
                    onChangeTypedAnswer(
                      romajiToHiragana(e.currentTarget.value, false)
                    );
                  }
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  if (isReadingQuestion && !isComposingRef.current) {
                    onChangeTypedAnswer(romajiToHiragana(val, false));
                  } else {
                    onChangeTypedAnswer(val);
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
                  onClick={() => onAnswerOption(opt.id)}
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
            {!isCurrentCorrect &&
              q.mode === 'significado' &&
              effectiveInputMode === 'digitar' &&
              lastWrongMeaningRaw && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-2.5 text-xs">
                  <span className="text-amber-100">
                    Respondeu{' '}
                    <strong>&ldquo;{lastWrongMeaningRaw}&rdquo;</strong> — é um
                    sinônimo válido (ex.: em português)?
                  </span>
                  <button
                    type="button"
                    onClick={onAcceptAsSynonym}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-zinc-950 transition-colors hover:bg-amber-400"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Salvar como sinônimo e acertar
                  </button>
                </div>
              )}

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
                    {q.mode === 'significado' ? 'Significado ✓' : 'Leitura ✓'} —
                    falta acertar{' '}
                    {partnerAspect === 'leitura'
                      ? 'a Leitura'
                      : 'o Significado'}{' '}
                    nesta sessão para atualizar o estágio.
                  </span>
                ) : lastSrsFeedback.usedHint && !lastSrsFeedback.hadMistake ? (
                  <span>
                    Não concluída — estágio mantido em{' '}
                    {SRS_STAGE_META[lastSrsFeedback.toStage].label} (usou dica
                    de romaji).
                  </span>
                ) : lastSrsFeedback.toStage >= 9 ? (
                  <span>
                    {SRS_STAGE_META[lastSrsFeedback.fromStage].label} →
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

            {/* Card da palavra (anti-spoiler) */}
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
                      onClick={() => speakJapanese(q.entry.kana || q.entry.lema)}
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
                    isSavedInCaderno
                      ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                      : 'border-zinc-700 bg-zinc-800 text-zinc-200 hover:border-rose-500/40 hover:text-rose-200'
                  }`}
                >
                  {isSavedInCaderno ? (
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
                  onClick={onNext}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-600"
                >
                  {currentIndex + 1 < totalQuestions
                    ? 'Próxima'
                    : 'Ver resultado'}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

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
                            onClick={() => handleRemoveSynonym(syn)}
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
                          handleAddManualSynonym();
                        }
                      }}
                      placeholder="Ex.: sonho, sonhar..."
                      className="flex-1 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-100 focus:border-indigo-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddManualSynonym}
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
                      onClick={handleSaveNote}
                      className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1 text-xs font-semibold text-zinc-100 hover:bg-zinc-700"
                    >
                      Salvar nota
                    </button>
                  </div>
                </div>
              </div>
            )}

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
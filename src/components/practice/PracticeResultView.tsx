import {
  Bookmark,
  BookmarkCheck,
  Brain,
  CheckCircle2,
  Flame,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  SRS_STAGE_META,
  formatRelativeReviewTime,
} from '../../services/srsService';
import type {
  AnsweredItem,
  SessionKind,
  SrsSessionResultItem,
} from './practiceQuestions';
import type { LexiconEntry } from '../../types';

interface PracticeResultViewProps {
  sessionKind: SessionKind;
  srsSessionResults: SrsSessionResultItem[];
  answers: AnsweredItem[];
  totalQuestions: number;
  dueSrsCount: number;
  newCandidatesCount: number;
  newBatchCount: number;
  cadernoSet: Set<string>;
  onToggleCaderno: (entryId: string) => void;
  onStartDueSrsReviews: () => void;
  onStartNewSrsBatch: () => void;
  onRestartFreeQuiz: (customEntries?: LexiconEntry[]) => void;
  onBackToSetup: () => void;
}

export function PracticeResultView({
  sessionKind,
  srsSessionResults,
  answers,
  totalQuestions,
  dueSrsCount,
  newCandidatesCount,
  newBatchCount,
  cadernoSet,
  onToggleCaderno,
  onStartDueSrsReviews,
  onStartNewSrsBatch,
  onRestartFreeQuiz,
  onBackToSetup,
}: PracticeResultViewProps) {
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
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-4 sm:space-y-6 sm:px-6 sm:py-6 lg:px-8">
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
            {dueSrsCount > 0 && (
              <button
                type="button"
                onClick={onStartDueSrsReviews}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-600"
              >
                <Flame className="h-4 w-4" />
                Continuar revisões ({dueSrsCount})
              </button>
            )}

            {dueSrsCount === 0 && newCandidatesCount > 0 && (
              <button
                type="button"
                onClick={onStartNewSrsBatch}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
              >
                <Sparkles className="h-4 w-4" />
                Estudar mais {Math.min(newBatchCount, newCandidatesCount)} novas
              </button>
            )}

            <button
              type="button"
              onClick={onBackToSetup}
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
    totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;
  const missedEntries = answers
    .filter((a) => !a.isCorrect)
    .map((a) => a.question.entry)
    .filter(
      (entry, index, arr) => arr.findIndex((e) => e.id === entry.id) === index
    );

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-4 sm:space-y-6 sm:px-6 sm:py-6 lg:px-8">
      <section className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6 text-center sm:p-8">
        <Trophy className="mx-auto h-12 w-12 text-amber-400" />
        <h1 className="mt-3 text-3xl font-extrabold text-zinc-50">
          {percent}% de acertos
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Você acertou <strong className="text-zinc-100">{correctCount}</strong>{' '}
          de <strong className="text-zinc-100">{totalQuestions}</strong>{' '}
          questões.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => onRestartFreeQuiz()}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-600"
          >
            <RotateCcw className="h-4 w-4" />
            Refazer simulado
          </button>

          {missedEntries.length > 0 && (
            <button
              type="button"
              onClick={() => onRestartFreeQuiz(missedEntries)}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
            >
              <Sparkles className="h-4 w-4" />
              Praticar só os erros ({missedEntries.length})
            </button>
          )}

          <button
            type="button"
            onClick={onBackToSetup}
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
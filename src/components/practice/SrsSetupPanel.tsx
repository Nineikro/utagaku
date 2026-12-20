import { useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Flame,
  Keyboard,
  Layers,
  ListChecks,
  RefreshCw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { catalog } from '../../data/catalog';
import { JLPT_STYLES } from '../../utils/jlptColors';
import {
  formatRelativeReviewTime,
  type LeechInfo,
  type ReviewForecast,
} from '../../services/srsService';
import {
  ALL_JLPT_LEVELS,
  NEW_SRS_BATCH_COUNTS,
  type AnswerInputMode,
  type QuizMode,
  type QuizSource,
  type SrsStyle,
} from './practiceQuestions';
import type { JlptLevel, LexiconEntry, Playlist, SrsItem } from '../../types';

interface SrsSetupPanelProps {
  dueCount: number;
  filteredDueCount: number;
  totalTrackedSrs: number;
  filterDueByLevels: boolean;
  onChangeFilterDueByLevels: (val: boolean) => void;
  srsStyle: SrsStyle;
  onChangeSrsStyle: (val: SrsStyle) => void;
  srsInputMode: AnswerInputMode;
  onChangeSrsInputMode: (val: AnswerInputMode) => void;
  tierCounts: {
    aprendiz: number;
    guru: number;
    mestre: number;
    iluminado: number;
    dominado: number;
  };
  forecast: ReviewForecast;
  leeches: LeechInfo[];
  burnedItems: SrsItem[];
  source: QuizSource;
  onChangeSource: (val: QuizSource) => void;
  selectedSongId: string;
  onChangeSongId: (val: string) => void;
  selectedPlaylistId: string;
  onChangePlaylistId: (val: string) => void;
  selectedLevelsSet: Set<JlptLevel>;
  onToggleLevel: (lvl: JlptLevel) => void;
  cadernoCount: number;
  playlists: Playlist[];
  newBatchCount: number;
  onChangeNewBatchCount: (val: number) => void;
  includeExtras: boolean;
  onChangeIncludeExtras: (val: boolean) => void;
  newCandidatesCount: number;
  onStartDueReviews: () => void;
  onStartNewBatch: () => void;
  onStartLeechesPractice: (entries: LexiconEntry[], mode: QuizMode) => void;
  onResurrectSrsItem: (entryId: string) => void;
}

export function SrsSetupPanel({
  dueCount,
  filteredDueCount,
  totalTrackedSrs,
  filterDueByLevels,
  onChangeFilterDueByLevels,
  srsStyle,
  onChangeSrsStyle,
  srsInputMode,
  onChangeSrsInputMode,
  tierCounts,
  forecast,
  leeches,
  burnedItems,
  source,
  onChangeSource,
  selectedSongId,
  onChangeSongId,
  selectedPlaylistId,
  onChangePlaylistId,
  selectedLevelsSet,
  onToggleLevel,
  cadernoCount,
  playlists,
  newBatchCount,
  onChangeNewBatchCount,
  includeExtras,
  onChangeIncludeExtras,
  newCandidatesCount,
  onStartDueReviews,
  onStartNewBatch,
  onStartLeechesPractice,
  onResurrectSrsItem,
}: SrsSetupPanelProps) {
  const [showBurnedList, setShowBurnedList] = useState(false);

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      <div className="space-y-6 lg:col-span-8">
        <section className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-300">
                Fila de Revisões
              </p>
              <h2 className="mt-1 text-2xl font-extrabold text-zinc-50">
                {dueCount > 0
                  ? `${dueCount} ${
                      dueCount === 1 ? 'palavra pronta' : 'palavras prontas'
                    } para revisar`
                  : totalTrackedSrs === 0
                    ? 'Comece sua fila de SRS abaixo'
                    : 'Tudo em dia por enquanto!'}
              </h2>
              <p className="mt-1 text-xs text-zinc-400">
                {dueCount > 0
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

            <div className="flex flex-col items-end gap-2">
              <button
                type="button"
                disabled={filteredDueCount === 0}
                onClick={onStartDueReviews}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Flame className="h-4 w-4" />
                Revisar Agora ({filteredDueCount})
              </button>
              {dueCount > 0 && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-zinc-400">
                  <input
                    type="checkbox"
                    checked={filterDueByLevels}
                    onChange={(e) =>
                      onChangeFilterDueByLevels(e.target.checked)
                    }
                    className="h-3 w-3 accent-rose-500"
                  />
                  Filtrar fila pelos níveis marcados
                </label>
              )}
            </div>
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
                  onClick={() => onChangeSrsStyle(key)}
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
                onClick={() => onChangeSrsInputMode('digitar')}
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
                onClick={() => onChangeSrsInputMode('multipla')}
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
                <p className="text-[11px] font-semibold opacity-85">{label}</p>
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
            concluir o lote, elas entram automaticamente na escada de revisões
            (4h → 8h → 1d → 2d → 1sem...).
          </p>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ['musica', 'Por Música'],
                ['caderno', `Meu Caderno (${cadernoCount})`],
                ['nivel', 'Por Nível JLPT'],
                ['playlist', `Por Playlist (${playlists.length})`],
                ['catalogo', 'Catálogo inteiro'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => onChangeSource(key)}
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
              onChange={(e) => onChangeSongId(e.target.value)}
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
                onChange={(e) => onChangePlaylistId(e.target.value)}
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
              {ALL_JLPT_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => onToggleLevel(lvl)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                    selectedLevelsSet.has(lvl)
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
                    onClick={() => onChangeNewBatchCount(qty)}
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
                  onChange={(e) => onChangeIncludeExtras(e.target.checked)}
                  className="h-3.5 w-3.5 accent-rose-500"
                />
                Gramática &amp; partículas
              </label>
            </div>

            <button
              type="button"
              disabled={newCandidatesCount === 0}
              onClick={onStartNewBatch}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-xs font-bold text-rose-200 transition-colors hover:bg-rose-500/25 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Estudar {Math.min(newBatchCount, newCandidatesCount)} novas (
              {newCandidatesCount} disponíveis)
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
              <strong className="text-rose-300">{forecast.dueNow}</strong>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-950/70 px-3 py-2">
              <span className="text-zinc-400">Resto de hoje</span>
              <strong className="text-zinc-200">+{forecast.restOfToday}</strong>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-950/70 px-3 py-2">
              <span className="text-zinc-400">Amanhã</span>
              <strong className="text-zinc-200">+{forecast.tomorrow}</strong>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-950/70 px-3 py-2">
              <span className="text-zinc-400">Próximos 7 dias</span>
              <strong className="text-zinc-200">+{forecast.next7Days}</strong>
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
              Palavras que você errar com frequência vão aparecer aqui (mostrando
              se o ponto fraco é leitura ou significado).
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
                            Sig: {mw} erro{mw === 1 ? '' : 's'} · Lei: {rw} erro
                            {rw === 1 ? '' : 's'}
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
                  onStartLeechesPractice(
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
  );
}
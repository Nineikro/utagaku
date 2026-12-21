import { Keyboard, ListChecks, Sparkles, Trophy } from 'lucide-react';
import { catalog } from '../../data/catalog';
import { JLPT_STYLES } from '../../utils/jlptColors';
import {
  ALL_JLPT_LEVELS,
  QUESTION_COUNTS,
  getQuizKeyLabel,
  type AnswerInputMode,
  type FreeQuizMode,
  type QuizSource,
} from './practiceQuestions';
import type { JlptLevel, Playlist, QuizScore } from '../../types';

interface FreeQuizSetupPanelProps {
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
  freeMode: FreeQuizMode;
  onChangeFreeMode: (val: FreeQuizMode) => void;
  freeInputMode: AnswerInputMode;
  onChangeFreeInputMode: (val: AnswerInputMode) => void;
  questionCount: number;
  onChangeQuestionCount: (val: number) => void;
  includeExtras: boolean;
  onChangeIncludeExtras: (val: boolean) => void;
  availableCount: number;
  recentScores: Array<[string, QuizScore]>;
  onStartQuiz: () => void;
}

export function FreeQuizSetupPanel({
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
  freeMode,
  onChangeFreeMode,
  freeInputMode,
  onChangeFreeInputMode,
  questionCount,
  onChangeQuestionCount,
  includeExtras,
  onChangeIncludeExtras,
  availableCount,
  recentScores,
  onStartQuiz,
}: FreeQuizSetupPanelProps) {
  return (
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
                ['caderno', `Meu Caderno (${cadernoCount})`],
                ['musica', 'Por Música'],
                ['playlist', `Por Playlist (${playlists.length})`],
                ['nivel', 'Por Nível JLPT'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => onChangeSource(key)}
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
              onChange={(e) => onChangeSongId(e.target.value)}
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
                Você ainda não criou nenhuma playlist. Crie uma na aba Playlists
                primeiro.
              </p>
            ) : (
              <select
                value={selectedPlaylistId}
                onChange={(e) => onChangePlaylistId(e.target.value)}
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
        </div>

        <div className="border-t border-zinc-800/80 pt-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            2. Tipo de desafio
          </p>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(
              [
                [
                  'duplo',
                  'Duplo (Leitura + Significado)',
                  'Testa leitura e significado de cada palavra separadamente, no estilo WaniKani',
                ],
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
                onClick={() => onChangeFreeMode(key)}
                className={`rounded-2xl border p-3.5 text-left transition-colors ${
                  key === 'duplo' ? 'sm:col-span-2' : ''
                } ${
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
                {freeMode === 'duplo'
                  ? '3. Quantidade de palavras (até 2 questões por kanji)'
                  : '3. Quantidade'}
              </p>
              <div className="mt-2 flex gap-1.5">
                {QUESTION_COUNTS.map((qty) => (
                  <button
                    key={qty}
                    type="button"
                    onClick={() => onChangeQuestionCount(qty)}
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
                onClick={() => onChangeFreeInputMode('multipla')}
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
                onClick={() => onChangeFreeInputMode('digitar')}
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
              onChange={(e) => onChangeIncludeExtras(e.target.checked)}
              className="h-3.5 w-3.5 accent-rose-500"
            />
            Incluir gramática &amp; partículas
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/80 pt-5">
          <p className="text-xs text-zinc-400">
            <strong className="text-zinc-200">{availableCount}</strong>{' '}
            {availableCount === 1 ? 'termo disponível' : 'termos disponíveis'}{' '}
            (não altera as datas do SRS).
          </p>

          <button
            type="button"
            disabled={availableCount === 0}
            onClick={onStartQuiz}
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
            Suas melhores notas e tentativas do modo livre vão aparecer aqui
            assim que você concluir o primeiro simulado.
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
  );
}
import { useMemo, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Music,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { catalog } from '../data/catalog';
import { JLPT_STYLES } from '../utils/jlptColors';
import type { JlptLevel, LexiconEntry, LexiconType } from '../types';

interface CadernoPageProps {
  cadernoIds: string[];
  onToggleCaderno: (entryId: string) => void;
  onSelectSong: (songId: string) => void;
  onOpenDictionary?: () => void;
  onStartPractice?: () => void;
}

type TypeFilter = 'todos' | LexiconType;

const EXTRA_BADGE_STYLES: Record<
  Exclude<LexiconType, 'vocab'>,
  { label: string; badge: string }
> = {
  grammar: {
    label: 'Gramática',
    badge: 'border-purple-500/40 bg-purple-500/15 text-purple-300',
  },
  particle: {
    label: 'Partícula',
    badge: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
  },
  expression: {
    label: 'Expressão',
    badge: 'border-pink-500/40 bg-pink-500/15 text-pink-300',
  },
};

const LEVELS_ORDER: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1', 'N?'];

export function CadernoPage({
  cadernoIds,
  onToggleCaderno,
  onSelectSong,
  onOpenDictionary,
  onStartPractice,
}: CadernoPageProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('todos');
  const [levelFilter, setLevelFilter] = useState<'todos' | JlptLevel>('todos');

  const savedEntries = useMemo<LexiconEntry[]>(() => {
    return cadernoIds
      .map((id) => catalog.lexicon[id])
      .filter((entry): entry is LexiconEntry => Boolean(entry));
  }, [cadernoIds]);

  const countsByLevel = useMemo(() => {
    const map: Record<JlptLevel, number> = {
      N5: 0,
      N4: 0,
      N3: 0,
      N2: 0,
      N1: 0,
      'N?': 0,
    };
    for (const entry of savedEntries) {
      map[entry.jlpt] += 1;
    }
    return map;
  }, [savedEntries]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredEntries = useMemo(() => {
    return savedEntries.filter((entry) => {
      if (typeFilter !== 'todos' && entry.tipo !== typeFilter) return false;
      if (levelFilter !== 'todos' && entry.jlpt !== levelFilter) return false;
      if (!normalizedQuery) return true;
      return (
        entry.lema.toLowerCase().includes(normalizedQuery) ||
        entry.kana.toLowerCase().includes(normalizedQuery) ||
        entry.romaji.toLowerCase().includes(normalizedQuery) ||
        entry.significado.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [savedEntries, typeFilter, levelFilter, normalizedQuery]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-6 py-6 lg:px-8">
      {/* Cabeçalho */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-300">
            <BookMarked className="h-3.5 w-3.5" />
            Caderno Pessoal
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-zinc-50 sm:text-3xl">
            Meu Caderno ({savedEntries.length})
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Palavras, gramáticas e expressões que você salvou enquanto estudava
            as letras.
          </p>
        </div>

        {savedEntries.length > 0 && onStartPractice && (
          <button
            type="button"
            onClick={onStartPractice}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-600"
          >
            <Sparkles className="h-4 w-4" />
            Praticar meu Caderno
          </button>
        )}
      </header>

      {/* Estado vazio */}
      {savedEntries.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-zinc-800 bg-zinc-900/60 p-10 text-center">
          <BookMarked className="mx-auto h-10 w-10 text-zinc-600" />
          <h2 className="mt-3 text-lg font-bold text-zinc-100">
            Seu caderno ainda está vazio
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-zinc-400">
            Passe o mouse sobre qualquer palavra sublinhada nas músicas e clique
            em <strong className="text-zinc-200">Caderno</strong>, ou salve
            direto pelo Dicionário.
          </p>
          {onOpenDictionary && (
            <button
              type="button"
              onClick={onOpenDictionary}
              className="mt-5 inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2 text-sm font-semibold text-rose-200 transition-colors hover:bg-rose-500/25"
            >
              <BookOpen className="h-4 w-4" />
              Explorar Dicionário
            </button>
          )}
        </section>
      ) : (
        <>
          {/* Resumo por nível + busca e filtros */}
          <section className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setLevelFilter('todos')}
                className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                  levelFilter === 'todos'
                    ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Todos ({savedEntries.length})
              </button>
              {LEVELS_ORDER.map((lvl) =>
                countsByLevel[lvl] > 0 ? (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() =>
                      setLevelFilter((prev) => (prev === lvl ? 'todos' : lvl))
                    }
                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                      levelFilter === lvl
                        ? JLPT_STYLES[lvl].badge
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    {lvl} · {countsByLevel[lvl]}
                  </button>
                ) : null
              )}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filtrar termos salvos..."
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2 pr-4 pl-10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-rose-500/60 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['todos', 'Tudo'],
                    ['vocab', 'Vocabulário'],
                    ['grammar', 'Gramática'],
                    ['particle', 'Partículas'],
                    ['expression', 'Expressões'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTypeFilter(key)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      typeFilter === key
                        ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Lista de termos salvos */}
          {filteredEntries.length === 0 ? (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-8 text-center text-sm text-zinc-400">
              Nenhum item do seu caderno combina com esse filtro.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredEntries.map((entry) => {
                const usage = catalog.termUsage[entry.id];
                const songList = (usage?.songIds ?? [])
                  .map((id) => catalog.songsById[id])
                  .filter(Boolean);
                const extraBadge =
                  entry.tipo === 'vocab'
                    ? null
                    : EXTRA_BADGE_STYLES[entry.tipo];

                return (
                  <article
                    key={entry.id}
                    className="flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-900 p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-xl font-bold text-zinc-50">
                              {entry.lema}
                            </h2>
                            {extraBadge && (
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${extraBadge.badge}`}
                              >
                                {extraBadge.label}
                              </span>
                            )}
                            {(entry.tipo === 'vocab' ||
                              entry.jlpt !== 'N?') && (
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${JLPT_STYLES[entry.jlpt].badge}`}
                              >
                                {entry.jlpt}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-xs text-zinc-400">
                            {entry.kana} ·{' '}
                            <span className="italic">{entry.romaji}</span>
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => onToggleCaderno(entry.id)}
                          title="Remover do caderno"
                          className="rounded-lg border border-zinc-800 bg-zinc-950 p-2 text-zinc-400 transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-3 space-y-1.5">
                        <span className="inline-block rounded-md bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
                          {entry.classe}
                        </span>
                        <p className="text-sm font-medium text-zinc-100">
                          {entry.significado}
                        </p>
                      </div>
                    </div>

                    {songList.length > 0 && (
                      <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-zinc-800/80 pt-3">
                        {songList.map((song) => (
                          <button
                            key={song.id}
                            type="button"
                            onClick={() => onSelectSong(song.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-zinc-800/80 px-2 py-1 text-[11px] font-medium text-zinc-300 transition-colors hover:bg-rose-500/20 hover:text-rose-200"
                          >
                            <Music className="h-3 w-3 text-rose-400" />
                            {song.titulo}
                          </button>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
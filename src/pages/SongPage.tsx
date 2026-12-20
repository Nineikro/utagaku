import { useMemo, useState } from 'react';
import { ArrowLeft, BookMarked, CheckCircle2, Heart } from 'lucide-react';
import { catalog } from '../data/catalog';
import { JLPT_STYLES } from '../utils/jlptColors';
import { LyricTokenItem } from '../components/LyricTokenItem';
import { DifficultyBar } from '../components/DifficultyBar';
import type { EnrichedSong, JlptLevel, LyricLine } from '../types';

interface SongPageProps {
  song: EnrichedSong;
  isFavorite: boolean;
  cadernoIds: string[];
  knownIds: string[];
  onBack: () => void;
  onToggleFavorite: (songId: string) => void;
  onToggleCaderno: (entryId: string) => void;
  onToggleKnown: (entryId: string) => void;
}

const ALL_JLPT_LEVELS: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1', 'N?'];

const INITIAL_VISIBLE_LEVELS: Record<JlptLevel, boolean> = {
  N5: true,
  N4: true,
  N3: true,
  N2: true,
  N1: true,
  'N?': true,
};

function buildRomajiLine(line: LyricLine): string {
  return line.tokens
    .map((token) => {
      if (token.romajiOverride) return token.romajiOverride;
      if (token.entryId && catalog.lexicon[token.entryId]) {
        return catalog.lexicon[token.entryId].romaji;
      }
      return '';
    })
    .filter(Boolean)
    .join(' ');
}

export function SongPage({
  song,
  isFavorite,
  cadernoIds,
  knownIds,
  onBack,
  onToggleFavorite,
  onToggleCaderno,
  onToggleKnown,
}: SongPageProps) {
  const [showFurigana, setShowFurigana] = useState(true);
  const [showRomaji, setShowRomaji] = useState(true);
  const [showTranslation, setShowTranslation] = useState(true);
  const [showVocabUnderline, setShowVocabUnderline] = useState(true);
  const [showExtraUnderline, setShowExtraUnderline] = useState(false);
  const [visibleJlptLevels, setVisibleJlptLevels] = useState<
    Record<JlptLevel, boolean>
  >(INITIAL_VISIBLE_LEVELS);

  const cadernoSet = useMemo(() => new Set(cadernoIds), [cadernoIds]);
  const knownSet = useMemo(() => new Set(knownIds), [knownIds]);

  const savedFromThisSong = useMemo(
    () => song.stats.entryIdsUnicos.filter((id) => cadernoSet.has(id)).length,
    [song.stats.entryIdsUnicos, cadernoSet]
  );

  const knownFromThisSong = useMemo(
    () => song.stats.entryIdsUnicos.filter((id) => knownSet.has(id)).length,
    [song.stats.entryIdsUnicos, knownSet]
  );

  const vocabCountsByLevel = useMemo(() => {
    const seen = new Set<string>();
    const counts: Record<JlptLevel, number> = {
      N5: 0,
      N4: 0,
      N3: 0,
      N2: 0,
      N1: 0,
      'N?': 0,
    };

    for (const line of song.linhas) {
      for (const token of line.tokens) {
        if (!token.entryId || seen.has(token.entryId)) continue;
        const entry = catalog.lexicon[token.entryId];
        if (entry && entry.tipo === 'vocab') {
          seen.add(token.entryId);
          counts[entry.jlpt] += 1;
        }
      }
    }

    return counts;
  }, [song]);

  const hasHiddenJlpt = ALL_JLPT_LEVELS.some((lvl) => !visibleJlptLevels[lvl]);

  function toggleJlptLevel(level: JlptLevel) {
    setVisibleJlptLevels((prev) => ({ ...prev, [level]: !prev[level] }));
  }

  const levelStyle = JLPT_STYLES[song.stats.nivel];

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-4 py-4 sm:space-y-5 sm:px-6 sm:py-6 lg:px-8">
      {/* Banner */}
      <header className="relative overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900 shadow-lg">
        <img
          src={song.bannerUrl}
          alt={song.titulo}
          className="absolute inset-0 h-full w-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/55 to-zinc-950/35" />

        <div className="relative flex min-h-36 flex-col justify-between p-4 text-white sm:min-h-44 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 rounded-xl bg-black/45 px-3.5 py-2 text-sm font-medium text-zinc-100 backdrop-blur-md transition-colors hover:bg-black/70"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </button>

            <button
              type="button"
              onClick={() => onToggleFavorite(song.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold backdrop-blur-md transition-colors ${
                isFavorite
                  ? 'bg-rose-500 text-white hover:bg-rose-600'
                  : 'bg-black/45 text-zinc-100 hover:bg-black/70'
              }`}
            >
              <Heart
                className="h-4 w-4"
                fill={isFavorite ? 'currentColor' : 'none'}
              />
              {isFavorite ? 'Favoritada' : 'Favoritar'}
            </button>
          </div>

          <div className="mt-6">
            <span
              className={`inline-block rounded-full border px-3 py-0.5 text-xs font-bold backdrop-blur-md ${levelStyle.badge}`}
            >
              Nível {song.stats.nivel}
            </span>
            <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {song.titulo}
            </h1>
            <p className="mt-0.5 text-sm font-medium text-zinc-300">
              {song.artista}
            </p>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12 lg:gap-6">
        <div className="order-2 space-y-4 sm:space-y-5 lg:order-1 lg:col-span-7">
          {/* Controles */}
          <div className="space-y-2.5 rounded-2xl border border-zinc-800 bg-zinc-900 px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowFurigana((v) => !v)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    showFurigana
                      ? 'bg-rose-500 text-white'
                      : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  Furigana
                </button>
                <button
                  type="button"
                  onClick={() => setShowRomaji((v) => !v)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    showRomaji
                      ? 'bg-rose-500 text-white'
                      : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  Romaji
                </button>
                <button
                  type="button"
                  onClick={() => setShowTranslation((v) => !v)}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    showTranslation
                      ? 'bg-rose-500 text-white'
                      : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  Tradução
                </button>
              </div>

              <span className="text-xs text-zinc-500">
                Toque ou passe o mouse nas palavras
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-zinc-800/80 pt-2.5">
              <span className="text-xs font-medium text-zinc-500">
                Sublinhados:
              </span>
              <button
                type="button"
                onClick={() => setShowVocabUnderline((v) => !v)}
                className={`rounded-xl border px-3 py-1 text-xs font-semibold transition-colors ${
                  showVocabUnderline
                    ? 'border-blue-500/50 bg-blue-500/15 text-blue-200'
                    : 'border-zinc-700 bg-zinc-800/70 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Vocabulário (JLPT)
              </button>
              <button
                type="button"
                onClick={() => setShowExtraUnderline((v) => !v)}
                className={`rounded-xl border px-3 py-1 text-xs font-semibold transition-colors ${
                  showExtraUnderline
                    ? 'border-purple-500/50 bg-purple-500/15 text-purple-200'
                    : 'border-zinc-700 bg-zinc-800/70 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Gramática &amp; Partículas
              </button>
            </div>

            {/* Filtro fino por nível JLPT */}
            {showVocabUnderline && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-zinc-800/60 pt-2.5">
                <span className="mr-0.5 text-xs font-medium text-zinc-500">
                  Níveis:
                </span>
                {ALL_JLPT_LEVELS.map((lvl) => {
                  const isActive = visibleJlptLevels[lvl];
                  const count = vocabCountsByLevel[lvl];
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => toggleJlptLevel(lvl)}
                      title={
                        isActive
                          ? `Ocultar sublinhados ${lvl}`
                          : `Mostrar sublinhados ${lvl}`
                      }
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold transition-all ${
                        isActive
                          ? JLPT_STYLES[lvl].badge
                          : 'border-zinc-800 bg-zinc-950 text-zinc-500 line-through opacity-60 hover:opacity-100'
                      }`}
                    >
                      <span>{lvl}</span>
                      {count > 0 && (
                        <span className="font-normal opacity-75">{count}</span>
                      )}
                    </button>
                  );
                })}

                {hasHiddenJlpt && (
                  <button
                    type="button"
                    onClick={() => setVisibleJlptLevels(INITIAL_VISIBLE_LEVELS)}
                    className="ml-1 text-[11px] font-semibold text-rose-400 hover:text-rose-300"
                  >
                    Mostrar todos
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Bloco das Letras */}
          <section className="rounded-2xl border border-zinc-800 bg-zinc-900 px-4 py-3 sm:px-6 sm:py-4">
            <div className="divide-y divide-zinc-800/60">
              {song.linhas.map((line) => {
                const romajiLine = buildRomajiLine(line);

                return (
                  <div key={line.id} className="py-3 first:pt-1 last:pb-1">
                    <p
                      className={`flex flex-wrap items-end gap-y-1 text-lg leading-normal font-medium tracking-wide text-zinc-100 sm:text-xl ${
                        showFurigana ? 'pt-1' : ''
                      }`}
                    >
                      {line.tokens.map((token, index) => {
                        const tokenEntry = token.entryId
                          ? catalog.lexicon[token.entryId]
                          : undefined;
                        const isJlptVisible = tokenEntry
                          ? visibleJlptLevels[tokenEntry.jlpt]
                          : true;

                        return (
                          <LyricTokenItem
                            key={`${line.id}-${index}`}
                            token={token}
                            showFurigana={showFurigana}
                            showVocabUnderline={showVocabUnderline}
                            showExtraUnderline={showExtraUnderline}
                            isJlptVisible={isJlptVisible}
                            isSavedInCaderno={
                              token.entryId
                                ? cadernoSet.has(token.entryId)
                                : false
                            }
                            isKnown={
                              token.entryId
                                ? knownSet.has(token.entryId)
                                : false
                            }
                            onToggleCaderno={onToggleCaderno}
                            onToggleKnown={onToggleKnown}
                          />
                        );
                      })}
                    </p>

                    {showRomaji && romajiLine && (
                      <p className="mt-1 text-xs tracking-wide text-zinc-500">
                        {romajiLine}
                      </p>
                    )}

                    {showTranslation && line.traducao && (
                      <p className="mt-0.5 text-sm text-zinc-300">
                        {line.traducao}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <DifficultyBar stats={song.stats} />
        </div>

        {/* Player fixo à direita */}
        <aside className="order-1 space-y-4 lg:sticky lg:top-6 lg:order-2 lg:col-span-5">
          <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-md">
            <div className="aspect-video w-full bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${song.youtubeId}`}
                title={`${song.titulo} - ${song.artista}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            </div>

            <div className="space-y-1.5 px-4 py-3 text-xs text-zinc-400">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-medium text-zinc-200">
                  <BookMarked className="h-4 w-4 text-rose-400" />
                  {savedFromThisSong} de {song.stats.totalUnicos} no caderno
                </span>
                <span>{song.linhas.length} versos</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-medium text-zinc-200">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  {knownFromThisSong} de {song.stats.totalUnicos} já aprendidos
                </span>
                {song.stats.totalUnicos > 0 && (
                  <span className="font-semibold text-emerald-400">
                    {Math.round(
                      (knownFromThisSong / song.stats.totalUnicos) * 100
                    )}
                    %
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Guia de sublinhados
            </p>

            <div className={showVocabUnderline ? '' : 'opacity-45'}>
              <p className="mb-1.5 text-[11px] font-medium text-zinc-500">
                Vocabulário (clique para filtrar)
              </p>
              <div className="flex flex-wrap gap-2">
                {ALL_JLPT_LEVELS.map((lvl) => {
                  const isActive = visibleJlptLevels[lvl];
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => {
                        if (!showVocabUnderline) setShowVocabUnderline(true);
                        toggleJlptLevel(lvl);
                      }}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-opacity ${
                        isActive
                          ? JLPT_STYLES[lvl].badge
                          : 'border-zinc-800 bg-zinc-950 text-zinc-500 line-through opacity-55 hover:opacity-100'
                      }`}
                    >
                      {lvl}
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              className={`border-t border-zinc-800 pt-3 ${
                showExtraUnderline ? '' : 'opacity-45'
              }`}
            >
              <p className="mb-2 text-[11px] font-medium text-zinc-500">
                Gramática, Partículas &amp; Expressões
              </p>
              <div className="flex flex-wrap gap-3 text-xs font-medium text-zinc-200">
                <span className="underline decoration-purple-400 decoration-dashed decoration-2 underline-offset-4">
                  Gramática
                </span>
                <span className="underline decoration-cyan-400 decoration-dotted decoration-2 underline-offset-4">
                  Partícula
                </span>
                <span className="underline decoration-pink-400 decoration-wavy decoration-2 underline-offset-4">
                  Expressão
                </span>
              </div>
            </div>

            <p className="border-t border-zinc-800 pt-2.5 text-[11px] leading-relaxed text-zinc-500">
              Palavras marcadas como <strong className="text-emerald-400">Já sei</strong>{' '}
              perdem o sublinhado em todas as músicas. Clique nelas na letra caso
              queira consultar ou desmarcar.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Lightbulb,
  Music,
  Search,
  Sparkles,
} from 'lucide-react';
import { catalog } from '../data/catalog';
import guidesJson from '../data/guides.json';
import articlesJson from '../data/articles.json';
import { JLPT_STYLES } from '../utils/jlptColors';
import type { JlptLevel, LexiconEntry, LexiconType } from '../types';

interface GuideExample {
  jp: string;
  romaji: string;
  traducao: string;
}

interface GuideCard {
  id: string;
  categoria: 'particula' | 'contracao' | 'expressao';
  titulo: string;
  leitura: string;
  resumo: string;
  comoIdentificar: string;
  dica: string;
  exemplos: GuideExample[];
}

interface ArticleSection {
  subtitulo: string;
  conteudo: string;
  destaques?: string[];
  exemplos?: GuideExample[];
}

interface ArticleItem {
  id: string;
  categoria: 'verbos' | 'gramatica' | 'kanji' | 'musica';
  titulo: string;
  subtitulo: string;
  tempoLeitura: string;
  tags: string[];
  resumo: string;
  secoes: ArticleSection[];
  dicaFinal: string;
}

interface DictionaryPageProps {
  cadernoIds: string[];
  knownIds: string[];
  onToggleCaderno: (entryId: string) => void;
  onToggleKnown: (entryId: string) => void;
  onSelectSong: (songId: string) => void;
}

type DictTab = 'vocab' | 'estruturas' | 'guia' | 'artigos';
type StructureFilter = 'todos' | Exclude<LexiconType, 'vocab'>;
type GuideCategoryFilter = 'todos' | GuideCard['categoria'];
type ArticleCategoryFilter = 'todos' | ArticleItem['categoria'];
type KnownFilter = 'todos' | 'aprender' | 'aprendidas';
type SortMode = 'frequencia' | 'alfabetica';

const JLPT_FILTERS: Array<'todos' | JlptLevel> = [
  'todos',
  'N5',
  'N4',
  'N3',
  'N2',
  'N1',
  'N?',
];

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

const GUIDE_CATEGORY_STYLES: Record<
  GuideCard['categoria'],
  { label: string; badge: string }
> = {
  particula: {
    label: 'Partícula',
    badge: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
  },
  contracao: {
    label: 'Contração falada',
    badge: 'border-purple-500/40 bg-purple-500/15 text-purple-300',
  },
  expressao: {
    label: 'Expressão popular',
    badge: 'border-pink-500/40 bg-pink-500/15 text-pink-300',
  },
};

const ARTICLE_CATEGORY_STYLES: Record<
  ArticleItem['categoria'],
  { label: string; badge: string }
> = {
  verbos: {
    label: 'Verbos',
    badge: 'border-blue-500/40 bg-blue-500/15 text-blue-300',
  },
  gramatica: {
    label: 'Gramática',
    badge: 'border-purple-500/40 bg-purple-500/15 text-purple-300',
  },
  kanji: {
    label: 'Kanji & JLPT',
    badge: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  musica: {
    label: 'Japonês em Músicas',
    badge: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
};

const guides = guidesJson as GuideCard[];
const articles = articlesJson as ArticleItem[];

export function DictionaryPage({
  cadernoIds,
  knownIds,
  onToggleCaderno,
  onToggleKnown,
  onSelectSong,
}: DictionaryPageProps) {
  const [activeTab, setActiveTab] = useState<DictTab>('vocab');
  const [query, setQuery] = useState('');
  const [jlptFilter, setJlptFilter] = useState<'todos' | JlptLevel>('todos');
  const [structureFilter, setStructureFilter] =
    useState<StructureFilter>('todos');
  const [guideFilter, setGuideFilter] = useState<GuideCategoryFilter>('todos');
  const [articleFilter, setArticleFilter] =
    useState<ArticleCategoryFilter>('todos');
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(
    null
  );
  const [knownFilter, setKnownFilter] = useState<KnownFilter>('todos');
  const [sortMode, setSortMode] = useState<SortMode>('frequencia');

  const cadernoSet = useMemo(() => new Set(cadernoIds), [cadernoIds]);
  const knownSet = useMemo(() => new Set(knownIds), [knownIds]);
  const allEntries = useMemo(() => Object.values(catalog.lexicon), []);

  const counts = useMemo(() => {
    let vocab = 0;
    let estruturas = 0;
    for (const entry of allEntries) {
      if (entry.tipo === 'vocab') vocab += 1;
      else estruturas += 1;
    }
    return {
      vocab,
      estruturas,
      guia: guides.length,
      artigos: articles.length,
    };
  }, [allEntries]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredLexicon = useMemo(() => {
    const matchesSearch = (entry: LexiconEntry) => {
      if (!normalizedQuery) return true;
      return (
        entry.lema.toLowerCase().includes(normalizedQuery) ||
        entry.kana.toLowerCase().includes(normalizedQuery) ||
        entry.romaji.toLowerCase().includes(normalizedQuery) ||
        entry.significado.toLowerCase().includes(normalizedQuery) ||
        entry.classe.toLowerCase().includes(normalizedQuery)
      );
    };

    const list = allEntries.filter((entry) => {
      if (activeTab === 'vocab') {
        if (entry.tipo !== 'vocab') return false;
        if (jlptFilter !== 'todos' && entry.jlpt !== jlptFilter) return false;
      } else if (activeTab === 'estruturas') {
        if (entry.tipo === 'vocab') return false;
        if (structureFilter !== 'todos' && entry.tipo !== structureFilter) {
          return false;
        }
      } else {
        return false;
      }

      const isKnown = knownSet.has(entry.id);
      if (knownFilter === 'aprender' && isKnown) return false;
      if (knownFilter === 'aprendidas' && !isKnown) return false;

      return matchesSearch(entry);
    });

    return list.sort((a, b) => {
      if (sortMode === 'frequencia') {
        const countA = catalog.termUsage[a.id]?.count ?? 0;
        const countB = catalog.termUsage[b.id]?.count ?? 0;
        if (countB !== countA) return countB - countA;
      }
      return a.romaji.localeCompare(b.romaji);
    });
  }, [
    allEntries,
    activeTab,
    jlptFilter,
    structureFilter,
    knownFilter,
    knownSet,
    normalizedQuery,
    sortMode,
  ]);

  const filteredGuides = useMemo(() => {
    return guides.filter((card) => {
      if (guideFilter !== 'todos' && card.categoria !== guideFilter) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        card.titulo.toLowerCase().includes(normalizedQuery) ||
        card.leitura.toLowerCase().includes(normalizedQuery) ||
        card.resumo.toLowerCase().includes(normalizedQuery) ||
        card.comoIdentificar.toLowerCase().includes(normalizedQuery) ||
        card.dica.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [guideFilter, normalizedQuery]);

  const filteredArticles = useMemo(() => {
    return articles.filter((art) => {
      if (articleFilter !== 'todos' && art.categoria !== articleFilter) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        art.titulo.toLowerCase().includes(normalizedQuery) ||
        art.subtitulo.toLowerCase().includes(normalizedQuery) ||
        art.resumo.toLowerCase().includes(normalizedQuery) ||
        art.tags.some((tag) => tag.toLowerCase().includes(normalizedQuery)) ||
        art.secoes.some(
          (sec) =>
            sec.subtitulo.toLowerCase().includes(normalizedQuery) ||
            sec.conteudo.toLowerCase().includes(normalizedQuery)
        )
      );
    });
  }, [articleFilter, normalizedQuery]);

  const selectedArticle = useMemo(
    () => articles.find((a) => a.id === selectedArticleId) ?? null,
    [selectedArticleId]
  );

  function handleSwitchTab(tab: DictTab) {
    setActiveTab(tab);
    setSelectedArticleId(null);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-6 py-6 lg:px-8">
      {/* Cabeçalho */}
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-300">
            <BookOpen className="h-3.5 w-3.5" />
            Dicionário &amp; Referência
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-zinc-50 sm:text-3xl">
            Dicionário do Catálogo
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Consulte vocabulário, identifique partículas no Guia Rápido ou leia
            artigos curtos sobre como o japonês funciona na prática.
          </p>
        </div>

        {/* Sub-abas */}
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-zinc-800 bg-zinc-900 p-1.5">
          <button
            type="button"
            onClick={() => handleSwitchTab('vocab')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'vocab'
                ? 'bg-rose-500 text-white'
                : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
            }`}
          >
            Vocabulário ({counts.vocab})
          </button>
          <button
            type="button"
            onClick={() => handleSwitchTab('estruturas')}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'estruturas'
                ? 'bg-rose-500 text-white'
                : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
            }`}
          >
            Gramática &amp; Partículas ({counts.estruturas})
          </button>
          <button
            type="button"
            onClick={() => handleSwitchTab('guia')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'guia'
                ? 'bg-rose-500 text-white'
                : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Guia Rápido ({counts.guia})
          </button>
          <button
            type="button"
            onClick={() => handleSwitchTab('artigos')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === 'artigos'
                ? 'bg-rose-500 text-white'
                : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Artigos ({counts.artigos})
          </button>
        </div>
      </header>

      {/* Barra de busca + filtros (oculta apenas durante a leitura de um artigo aberto) */}
      {!(activeTab === 'artigos' && selectedArticle) && (
        <section className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  activeTab === 'guia'
                    ? 'Buscar partícula, contração ou expressão (ex: だって, ちゃう, は)...'
                    : activeTab === 'artigos'
                      ? 'Buscar artigo por tema (ex: ichidan, kunyomi, jlpt, adjetivo)...'
                      : 'Buscar por kanji, kana, romaji ou significado...'
                }
                className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2.5 pr-4 pl-10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-rose-500/60 focus:outline-none"
              />
            </div>

            {(activeTab === 'vocab' || activeTab === 'estruturas') && (
              <button
                type="button"
                onClick={() =>
                  setSortMode((prev) =>
                    prev === 'frequencia' ? 'alfabetica' : 'frequencia'
                  )
                }
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-xs font-semibold text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100"
              >
                <ArrowUpDown className="h-3.5 w-3.5 text-rose-400" />
                {sortMode === 'frequencia' ? 'Mais frequentes' : 'Ordem A–Z'}
              </button>
            )}
          </div>

          {/* Filtros: Vocabulário */}
          {activeTab === 'vocab' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {JLPT_FILTERS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setJlptFilter(lvl)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition-colors ${
                      jlptFilter === lvl
                        ? lvl === 'todos'
                          ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                          : JLPT_STYLES[lvl].badge
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    {lvl === 'todos' ? 'Todos os níveis' : lvl}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['todos', 'Todas'],
                    ['aprender', 'A aprender'],
                    ['aprendidas', `Aprendidas (${knownIds.length})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setKnownFilter(key)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      knownFilter === key
                        ? key === 'aprendidas'
                          ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                          : 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Filtros: Estruturas */}
          {activeTab === 'estruturas' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['todos', 'Todas'],
                    ['grammar', 'Gramática'],
                    ['particle', 'Partículas'],
                    ['expression', 'Expressões coloquiais'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStructureFilter(key)}
                    className={`rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                      structureFilter === key
                        ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['todos', 'Todas'],
                    ['aprender', 'A aprender'],
                    ['aprendidas', 'Aprendidas'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setKnownFilter(key)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      knownFilter === key
                        ? key === 'aprendidas'
                          ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                          : 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Filtros: Guia Rápido */}
          {activeTab === 'guia' && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['todos', 'Todos os cards'],
                  ['particula', 'Partículas'],
                  ['contracao', 'Contrações faladas'],
                  ['expressao', 'Expressões populares'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setGuideFilter(key)}
                  className={`rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                    guideFilter === key
                      ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* Filtros: Artigos */}
          {activeTab === 'artigos' && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['todos', 'Todos os artigos'],
                  ['verbos', 'Verbos'],
                  ['gramatica', 'Gramática'],
                  ['kanji', 'Kanji & JLPT'],
                  ['musica', 'Japonês em Músicas'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setArticleFilter(key)}
                  className={`rounded-lg border px-3 py-1 text-xs font-semibold transition-colors ${
                    articleFilter === key
                      ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ABA 1 & 2: Vocabulário e Estruturas */}
      {(activeTab === 'vocab' || activeTab === 'estruturas') &&
        (filteredLexicon.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-10 text-center">
            <p className="text-sm font-medium text-zinc-300">
              Nenhum termo encontrado para esse filtro.
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Tente limpar a busca ou escolher outro nível.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredLexicon.map((entry) => {
              const isSaved = cadernoSet.has(entry.id);
              const isKnown = knownSet.has(entry.id);
              const usage = catalog.termUsage[entry.id];
              const songList = (usage?.songIds ?? [])
                .map((id) => catalog.songsById[id])
                .filter(Boolean);
              const extraBadge =
                entry.tipo === 'vocab' ? null : EXTRA_BADGE_STYLES[entry.tipo];

              return (
                <article
                  key={entry.id}
                  className={`flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                    isKnown
                      ? 'border-emerald-500/30 bg-zinc-900/80'
                      : 'border-zinc-800 bg-zinc-900 hover:border-zinc-700'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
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

                          {(entry.tipo === 'vocab' || entry.jlpt !== 'N?') && (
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

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onToggleKnown(entry.id)}
                          title={
                            isKnown
                              ? 'Desmarcar como aprendida'
                              : 'Marcar como aprendida'
                          }
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                            isKnown
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                              : 'border-zinc-700 bg-zinc-800 text-zinc-200 hover:border-emerald-500/40 hover:bg-emerald-500/15 hover:text-emerald-300'
                          }`}
                        >
                          {isKnown ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Aprendida
                            </>
                          ) : (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Já sei
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleCaderno(entry.id)}
                          title={
                            isSaved
                              ? 'Remover do caderno'
                              : 'Adicionar ao caderno'
                          }
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                            isSaved
                              ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                              : 'border-zinc-700 bg-zinc-800 text-zinc-200 hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-300'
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

                  {/* Músicas onde aparece */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 pt-3">
                    <div className="flex flex-wrap items-center gap-1.5">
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
                    <span className="text-[11px] text-zinc-500">
                      {usage?.count ?? 0}/{catalog.totalSongs} música(s)
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        ))}

      {/* ABA 3: Cards do Guia Rápido */}
      {activeTab === 'guia' &&
        (filteredGuides.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-10 text-center">
            <p className="text-sm font-medium text-zinc-300">
              Nenhum card do guia encontrado para essa busca.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filteredGuides.map((card) => {
              const catStyle = GUIDE_CATEGORY_STYLES[card.categoria];
              return (
                <article
                  key={card.id}
                  className="flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-900 p-5"
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="text-xl font-extrabold text-zinc-50">
                          {card.titulo}
                        </h2>
                        <p className="text-xs italic text-zinc-400">
                          {card.leitura}
                        </p>
                      </div>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${catStyle.badge}`}
                      >
                        {catStyle.label}
                      </span>
                    </div>

                    <p className="text-sm font-medium text-zinc-100">
                      {card.resumo}
                    </p>

                    <div className="rounded-xl bg-zinc-950/80 p-3 text-xs leading-relaxed text-zinc-300">
                      <p className="font-semibold text-zinc-200">
                        Como identificar na letra:
                      </p>
                      <p className="mt-0.5 text-zinc-400">
                        {card.comoIdentificar}
                      </p>
                    </div>

                    <div className="flex items-start gap-2 rounded-xl border border-rose-500/20 bg-rose-500/5 p-3 text-xs leading-relaxed text-rose-200/90">
                      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      <p>{card.dica}</p>
                    </div>
                  </div>

                  {/* Exemplos */}
                  <div className="mt-4 space-y-2 border-t border-zinc-800 pt-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                      Exemplos
                    </p>
                    {card.exemplos.map((ex, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl bg-zinc-800/50 px-3 py-2 text-xs"
                      >
                        <p className="font-semibold text-zinc-100">{ex.jp}</p>
                        <p className="text-[11px] text-zinc-500">{ex.romaji}</p>
                        <p className="mt-0.5 text-zinc-300">{ex.traducao}</p>
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        ))}

      {/* ABA 4: Artigos Explicativos */}
      {activeTab === 'artigos' &&
        (selectedArticle ? (
          <article className="mx-auto max-w-4xl space-y-6">
            <button
              type="button"
              onClick={() => setSelectedArticleId(null)}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-zinc-200 transition-colors hover:border-zinc-700 hover:bg-zinc-800"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar aos artigos
            </button>

            <div className="space-y-6 rounded-3xl border border-zinc-800 bg-zinc-900 p-6 sm:p-8">
              {/* Cabeçalho do artigo */}
              <div className="space-y-3 border-b border-zinc-800 pb-6">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${
                      ARTICLE_CATEGORY_STYLES[selectedArticle.categoria].badge
                    }`}
                  >
                    {ARTICLE_CATEGORY_STYLES[selectedArticle.categoria].label}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
                    <Clock className="h-3.5 w-3.5" />
                    {selectedArticle.tempoLeitura} de leitura
                  </span>
                </div>

                <h2 className="text-2xl font-extrabold tracking-tight text-zinc-50 sm:text-3xl">
                  {selectedArticle.titulo}
                </h2>
                <p className="text-sm font-medium text-zinc-300">
                  {selectedArticle.subtitulo}
                </p>
                <p className="rounded-2xl bg-zinc-950/70 p-4 text-sm leading-relaxed text-zinc-300">
                  {selectedArticle.resumo}
                </p>
              </div>

              {/* Seções do artigo */}
              <div className="space-y-7">
                {selectedArticle.secoes.map((secao, idx) => (
                  <section key={idx} className="space-y-3">
                    <h3 className="text-lg font-bold text-zinc-100">
                      {secao.subtitulo}
                    </h3>
                    <p className="text-sm leading-relaxed text-zinc-300">
                      {secao.conteudo}
                    </p>

                    {secao.destaques && secao.destaques.length > 0 && (
                      <ul className="space-y-2 rounded-2xl border border-zinc-800/80 bg-zinc-950/60 p-4 text-sm text-zinc-300">
                        {secao.destaques.map((item, i) => (
                          <li key={i} className="flex items-start gap-2.5">
                            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                            <span className="leading-relaxed">{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {secao.exemplos && secao.exemplos.length > 0 && (
                      <div className="space-y-2">
                        {secao.exemplos.map((ex, i) => (
                          <div
                            key={i}
                            className="rounded-xl border border-zinc-800/70 bg-zinc-800/45 px-4 py-3 text-sm"
                          >
                            <p className="font-bold text-zinc-100">{ex.jp}</p>
                            <p className="text-xs italic text-zinc-400">
                              {ex.romaji}
                            </p>
                            <p className="mt-1 text-xs text-zinc-300">
                              {ex.traducao}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                ))}
              </div>

              {/* Dica final */}
              <div className="flex items-start gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/10 p-4 text-sm leading-relaxed text-rose-100">
                <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-rose-300">
                    Para levar na prática
                  </p>
                  <p className="mt-1 text-rose-100/90">
                    {selectedArticle.dicaFinal}
                  </p>
                </div>
              </div>

              {/* Tags + voltar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 pt-5">
                <div className="flex flex-wrap gap-1.5">
                  {selectedArticle.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-400"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedArticleId(null)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-400 hover:text-rose-300"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Ver outros artigos
                </button>
              </div>
            </div>
          </article>
        ) : filteredArticles.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-10 text-center">
            <p className="text-sm font-medium text-zinc-300">
              Nenhum artigo encontrado para essa busca.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredArticles.map((art) => {
              const catStyle = ARTICLE_CATEGORY_STYLES[art.categoria];
              return (
                <button
                  key={art.id}
                  type="button"
                  onClick={() => setSelectedArticleId(art.id)}
                  className="group flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-900 p-5 text-left transition-all hover:border-rose-500/50 hover:bg-zinc-900/90"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${catStyle.badge}`}
                      >
                        {catStyle.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
                        <Clock className="h-3 w-3" />
                        {art.tempoLeitura}
                      </span>
                    </div>

                    <h2 className="mt-3 text-lg font-extrabold text-zinc-50 transition-colors group-hover:text-rose-300">
                      {art.titulo}
                    </h2>
                    <p className="mt-1 text-xs font-medium text-zinc-400">
                      {art.subtitulo}
                    </p>
                    <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-zinc-500">
                      {art.resumo}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-zinc-800/80 pt-3">
                    <div className="flex flex-wrap gap-1.5">
                      {art.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-zinc-800/80 px-2 py-0.5 text-[10px] text-zinc-400"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-rose-400 transition-transform group-hover:translate-x-0.5">
                      Ler artigo
                      <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ))}
    </div>
  );
}
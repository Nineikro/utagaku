import { useMemo, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  BookmarkPlus,
  Check,
  Music,
  Pencil,
  Plus,
  Search,
  Sparkles,
  StickyNote,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { catalog } from '../data/catalog';
import { JLPT_STYLES } from '../utils/jlptColors';
import { SRS_STAGE_META } from '../services/srsService';
import type { JlptLevel, LexiconEntry, LexiconType, SrsItem } from '../types';

interface CadernoPageProps {
  cadernoIds: string[];
  srs: Record<string, SrsItem>;
  onToggleCaderno: (entryId: string) => void;
  onUpdateSrsExtras: (
    entryId: string,
    patch: { synonyms?: string[]; note?: string }
  ) => void;
  onSelectSong: (songId: string) => void;
  onOpenDictionary?: () => void;
  onStartPractice?: () => void;
}

type CadernoTab = 'caderno' | 'anotacoes';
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

function hasPersonalExtras(item?: SrsItem): boolean {
  if (!item) return false;
  const hasNote = Boolean(item.note?.trim());
  const hasSynonyms = Boolean(item.synonyms && item.synonyms.length > 0);
  return hasNote || hasSynonyms;
}

interface CadernoCardProps {
  entry: LexiconEntry;
  entrySrs?: SrsItem;
  isInCaderno: boolean;
  onToggleCaderno: (entryId: string) => void;
  onUpdateSrsExtras: (
    entryId: string,
    patch: { synonyms?: string[]; note?: string }
  ) => void;
  onSelectSong: (songId: string) => void;
}

function CadernoCard({
  entry,
  entrySrs,
  isInCaderno,
  onToggleCaderno,
  onUpdateSrsExtras,
  onSelectSong,
}: CadernoCardProps) {
  const savedSynonyms = entrySrs?.synonyms ?? [];
  const savedNote = entrySrs?.note?.trim() ?? '';

  const [isAddingSynonym, setIsAddingSynonym] = useState(false);
  const [synonymDraft, setSynonymDraft] = useState('');

  const [isEditingNote, setIsEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState(savedNote);

  const usage = catalog.termUsage[entry.id];
  const songList = (usage?.songIds ?? [])
    .map((id) => catalog.songsById[id])
    .filter(Boolean);
  const extraBadge =
    entry.tipo === 'vocab' ? null : EXTRA_BADGE_STYLES[entry.tipo];
  const stageMeta =
    entrySrs && entrySrs.stage > 0 ? SRS_STAGE_META[entrySrs.stage] : null;

  function handleAddSynonym(e?: React.FormEvent) {
    e?.preventDefault();
    const clean = synonymDraft.trim();
    if (!clean) return;
    const exists = savedSynonyms.some(
      (s) => s.toLowerCase() === clean.toLowerCase()
    );
    if (!exists) {
      onUpdateSrsExtras(entry.id, { synonyms: [...savedSynonyms, clean] });
    }
    setSynonymDraft('');
  }

  function handleRemoveSynonym(index: number) {
    const next = savedSynonyms.filter((_, i) => i !== index);
    onUpdateSrsExtras(entry.id, { synonyms: next });
  }

  function handleStartEditNote() {
    setNoteDraft(savedNote);
    setIsEditingNote(true);
  }

  function handleSaveNote() {
    onUpdateSrsExtras(entry.id, { note: noteDraft.trim() });
    setIsEditingNote(false);
  }

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold text-zinc-50">{entry.lema}</h2>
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
              {stageMeta && (
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${stageMeta.badgeClass}`}
                >
                  {stageMeta.label}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-zinc-400">
              {entry.kana} · <span className="italic">{entry.romaji}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => onToggleCaderno(entry.id)}
            title={isInCaderno ? 'Remover do caderno' : 'Salvar no caderno'}
            className={`rounded-lg border p-2 transition-colors ${
              isInCaderno
                ? 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
            }`}
          >
            {isInCaderno ? (
              <Trash2 className="h-4 w-4" />
            ) : (
              <BookmarkPlus className="h-4 w-4" />
            )}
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

        {/* Sinônimos pessoais */}
        <div className="mt-3.5 space-y-2 border-t border-zinc-800/70 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <Tag className="h-3 w-3 text-rose-400" />
              Sinônimos ({savedSynonyms.length})
            </span>

            {!isAddingSynonym && (
              <button
                type="button"
                onClick={() => setIsAddingSynonym(true)}
                className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[11px] font-semibold text-zinc-300 transition-colors hover:border-rose-500/40 hover:text-rose-200"
              >
                <Plus className="h-3 w-3" />
                Sinônimo
              </button>
            )}
          </div>

          {savedSynonyms.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {savedSynonyms.map((syn, idx) => (
                <span
                  key={`${syn}-${idx}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-xs font-medium text-rose-200"
                >
                  {syn}
                  <button
                    type="button"
                    onClick={() => handleRemoveSynonym(idx)}
                    title="Remover sinônimo"
                    className="rounded p-0.5 text-rose-300/70 transition-colors hover:bg-rose-500/20 hover:text-rose-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {isAddingSynonym && (
            <form
              onSubmit={handleAddSynonym}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                autoFocus
                value={synonymDraft}
                onChange={(e) => setSynonymDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setSynonymDraft('');
                    setIsAddingSynonym(false);
                  }
                }}
                placeholder="Ex.: traduzir em PT ou sinônimo..."
                className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-rose-500/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!synonymDraft.trim()}
                title="Adicionar sinônimo"
                className="rounded-lg bg-rose-500 p-1.5 text-white transition-colors hover:bg-rose-600 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSynonymDraft('');
                  setIsAddingSynonym(false);
                }}
                title="Fechar"
                className="rounded-lg border border-zinc-800 bg-zinc-950 p-1.5 text-zinc-400 hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </form>
          )}
        </div>

        {/* Anotação pessoal / macete */}
        <div className="mt-3 space-y-2 border-t border-zinc-800/70 pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              <StickyNote className="h-3 w-3 text-amber-400" />
              Anotação pessoal
            </span>

            {!isEditingNote && (
              <button
                type="button"
                onClick={handleStartEditNote}
                className="inline-flex items-center gap-1 rounded-md border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[11px] font-semibold text-zinc-300 transition-colors hover:border-amber-500/40 hover:text-amber-200"
              >
                {savedNote ? (
                  <>
                    <Pencil className="h-3 w-3" />
                    Editar
                  </>
                ) : (
                  <>
                    <Plus className="h-3 w-3" />
                    Anotação
                  </>
                )}
              </button>
            )}
          </div>

          {isEditingNote ? (
            <div className="space-y-2">
              <textarea
                rows={3}
                autoFocus
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Escreva um macete, contexto ou nuance de uso..."
                className="w-full resize-none rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/60 focus:outline-none"
              />
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsEditingNote(false)}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-xs font-semibold text-zinc-400 hover:text-zinc-200"
                >
                  <X className="h-3.5 w-3.5" />
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveNote}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-600"
                >
                  <Check className="h-3.5 w-3.5" />
                  Salvar
                </button>
              </div>
            </div>
          ) : savedNote ? (
            <p className="whitespace-pre-wrap rounded-xl border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs leading-relaxed text-zinc-200">
              {savedNote}
            </p>
          ) : null}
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
}

export function CadernoPage({
  cadernoIds,
  srs,
  onToggleCaderno,
  onUpdateSrsExtras,
  onSelectSong,
  onOpenDictionary,
  onStartPractice,
}: CadernoPageProps) {
  const [activeTab, setActiveTab] = useState<CadernoTab>('caderno');
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('todos');
  const [levelFilter, setLevelFilter] = useState<'todos' | JlptLevel>('todos');
  const [onlyWithExtras, setOnlyWithExtras] = useState(false);

  const cadernoSet = useMemo(() => new Set(cadernoIds), [cadernoIds]);

  const savedEntries = useMemo<LexiconEntry[]>(() => {
    return cadernoIds
      .map((id) => catalog.lexicon[id])
      .filter((entry): entry is LexiconEntry => Boolean(entry));
  }, [cadernoIds]);

  const annotatedEntries = useMemo<LexiconEntry[]>(() => {
    return Object.values(srs)
      .filter((item) => hasPersonalExtras(item))
      .map((item) => catalog.lexicon[item.entryId])
      .filter((entry): entry is LexiconEntry => Boolean(entry));
  }, [srs]);

  const baseEntries = activeTab === 'caderno' ? savedEntries : annotatedEntries;

  const countsByLevel = useMemo(() => {
    const map: Record<JlptLevel, number> = {
      N5: 0,
      N4: 0,
      N3: 0,
      N2: 0,
      N1: 0,
      'N?': 0,
    };
    for (const entry of baseEntries) {
      map[entry.jlpt] += 1;
    }
    return map;
  }, [baseEntries]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredEntries = useMemo(() => {
    return baseEntries.filter((entry) => {
      const item = srs[entry.id];
      if (typeFilter !== 'todos' && entry.tipo !== typeFilter) return false;
      if (levelFilter !== 'todos' && entry.jlpt !== levelFilter) return false;
      if (activeTab === 'caderno' && onlyWithExtras && !hasPersonalExtras(item)) {
        return false;
      }
      if (!normalizedQuery) return true;

      const noteMatch = (item?.note ?? '')
        .toLowerCase()
        .includes(normalizedQuery);
      const synMatch = (item?.synonyms ?? []).some((syn) =>
        syn.toLowerCase().includes(normalizedQuery)
      );

      return (
        entry.lema.toLowerCase().includes(normalizedQuery) ||
        entry.kana.toLowerCase().includes(normalizedQuery) ||
        entry.romaji.toLowerCase().includes(normalizedQuery) ||
        entry.significado.toLowerCase().includes(normalizedQuery) ||
        noteMatch ||
        synMatch
      );
    });
  }, [
    baseEntries,
    srs,
    typeFilter,
    levelFilter,
    activeTab,
    onlyWithExtras,
    normalizedQuery,
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-6 py-6 lg:px-8">
      {/* Cabeçalho */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-300">
            <BookMarked className="h-3.5 w-3.5" />
            Caderno &amp; Anotações
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-zinc-50 sm:text-3xl">
            Meu Caderno ({savedEntries.length})
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Termos salvos, sinônimos aceitos na digitação e macetes pessoais
            sincronizados com o SRS.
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

      {/* Abas: Caderno x Todas as Anotações */}
      <div className="inline-flex rounded-2xl border border-zinc-800 bg-zinc-900 p-1">
        <button
          type="button"
          onClick={() => {
            setActiveTab('caderno');
            setLevelFilter('todos');
          }}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
            activeTab === 'caderno'
              ? 'bg-rose-500 text-white shadow-sm'
              : 'text-zinc-400 hover:text-zinc-100'
          }`}
        >
          <BookMarked className="h-4 w-4" />
          Meu Caderno ({savedEntries.length})
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('anotacoes');
            setLevelFilter('todos');
          }}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
            activeTab === 'anotacoes'
              ? 'bg-rose-500 text-white shadow-sm'
              : 'text-zinc-400 hover:text-zinc-100'
          }`}
        >
          <StickyNote className="h-4 w-4" />
          Minhas Anotações ({annotatedEntries.length})
        </button>
      </div>

      {/* Estado vazio */}
      {baseEntries.length === 0 ? (
        activeTab === 'caderno' ? (
          <section className="rounded-3xl border border-dashed border-zinc-800 bg-zinc-900/60 p-10 text-center">
            <BookMarked className="mx-auto h-10 w-10 text-zinc-600" />
            <h2 className="mt-3 text-lg font-bold text-zinc-100">
              Seu caderno ainda está vazio
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-zinc-400">
              Passe o mouse sobre qualquer palavra sublinhada nas músicas e
              clique em <strong className="text-zinc-200">Caderno</strong>, ou
              salve direto pelo Dicionário.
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
          <section className="rounded-3xl border border-dashed border-zinc-800 bg-zinc-900/60 p-10 text-center">
            <StickyNote className="mx-auto h-10 w-10 text-zinc-600" />
            <h2 className="mt-3 text-lg font-bold text-zinc-100">
              Nenhuma anotação ou sinônimo salvo ainda
            </h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-zinc-400">
              Qualquer sinônimo ou macete que você criar durante o SRS ou nos
              cards do seu Caderno vai aparecer aqui automaticamente para edição
              rápida.
            </p>
          </section>
        )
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
                Todos ({baseEntries.length})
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

              {activeTab === 'caderno' && (
                <button
                  type="button"
                  onClick={() => setOnlyWithExtras((v) => !v)}
                  className={`ml-auto inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    onlyWithExtras
                      ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <StickyNote className="h-3.5 w-3.5" />
                  Só com anotações
                </button>
              )}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filtrar por termo, significado, sinônimo ou anotação..."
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

          {/* Lista de cards */}
          {filteredEntries.length === 0 ? (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-8 text-center text-sm text-zinc-400">
              Nenhum item combina com esse filtro.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredEntries.map((entry) => (
                <CadernoCard
                  key={entry.id}
                  entry={entry}
                  entrySrs={srs[entry.id]}
                  isInCaderno={cadernoSet.has(entry.id)}
                  onToggleCaderno={onToggleCaderno}
                  onUpdateSrsExtras={onUpdateSrsExtras}
                  onSelectSong={onSelectSong}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
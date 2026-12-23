import { useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Gamepad2,
  Heart,
  ListMusic,
  Music,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { catalog } from '../data/catalog';
import { JLPT_STYLES } from '../utils/jlptColors';
import type { EnrichedSong, Playlist } from '../types';

export const FAVORITES_PLAYLIST_ID = '__favorites__';

interface PlaylistsPageProps {
  playlists: Playlist[];
  favoritos: string[];
  onCreatePlaylist: (nome: string) => string;
  onRenamePlaylist: (playlistId: string, novoNome: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onToggleSongInPlaylist: (playlistId: string, songId: string) => void;
  onSelectSong: (songId: string) => void;
  onToggleFavorite: (songId: string) => void;
  onPracticePlaylist: (playlistId: string) => void;
}

export function PlaylistsPage({
  playlists,
  favoritos,
  onCreatePlaylist,
  onRenamePlaylist,
  onDeletePlaylist,
  onToggleSongInPlaylist,
  onSelectSong,
  onToggleFavorite,
  onPracticePlaylist,
}: PlaylistsPageProps) {
  const [newName, setNewName] = useState('');
  const [selectedId, setSelectedId] = useState<string>(FAVORITES_PLAYLIST_ID);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [songQuery, setSongQuery] = useState('');

  const favSet = useMemo(() => new Set(favoritos), [favoritos]);

  const validFavoritesCount = useMemo(
    () => favoritos.filter((id) => Boolean(catalog.songsById[id])).length,
    [favoritos]
  );

  const favoritesVirtualPlaylist = useMemo<Playlist>(
    () => ({
      id: FAVORITES_PLAYLIST_ID,
      nome: 'Músicas Favoritas',
      songIds: favoritos,
    }),
    [favoritos]
  );

  const isFavoritesSelected = selectedId === FAVORITES_PLAYLIST_ID;

  const activePlaylist = useMemo<Playlist>(() => {
    if (selectedId === FAVORITES_PLAYLIST_ID) {
      return favoritesVirtualPlaylist;
    }
    return (
      playlists.find((p) => p.id === selectedId) ?? favoritesVirtualPlaylist
    );
  }, [playlists, selectedId, favoritesVirtualPlaylist]);

  const isActiveFavorites = activePlaylist.id === FAVORITES_PLAYLIST_ID;

  const playlistSongs = useMemo<EnrichedSong[]>(() => {
    return activePlaylist.songIds
      .map((id) => catalog.songsById[id])
      .filter((song): song is EnrichedSong => Boolean(song));
  }, [activePlaylist]);

  const playlistUniqueTerms = useMemo(() => {
    const ids = new Set<string>();
    for (const song of playlistSongs) {
      for (const entryId of song.stats.entryIdsUnicos) {
        ids.add(entryId);
      }
    }
    return ids.size;
  }, [playlistSongs]);

  const normalizedQuery = songQuery.trim().toLowerCase();

  const filteredCatalogSongs = useMemo(() => {
    if (!normalizedQuery) return catalog.songs;
    return catalog.songs.filter(
      (song) =>
        song.titulo.toLowerCase().includes(normalizedQuery) ||
        song.artista.toLowerCase().includes(normalizedQuery) ||
        (song.cantores ?? []).some((singer) =>
          singer.toLowerCase().includes(normalizedQuery)
        ) ||
        song.stats.nivel.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const createdId = onCreatePlaylist(trimmed);
    setSelectedId(createdId);
    setNewName('');
  }

  function startEditing(playlist: Playlist) {
    if (playlist.id === FAVORITES_PLAYLIST_ID) return;
    setEditingId(playlist.id);
    setEditingName(playlist.nome);
  }

  function confirmEditing() {
    if (!editingId) return;
    const trimmed = editingName.trim();
    if (trimmed) {
      onRenamePlaylist(editingId, trimmed);
    }
    setEditingId(null);
    setEditingName('');
  }

  function handleDelete(playlistId: string) {
    if (playlistId === FAVORITES_PLAYLIST_ID) return;
    onDeletePlaylist(playlistId);
    if (selectedId === playlistId) {
      const remaining = playlists.filter((p) => p.id !== playlistId);
      setSelectedId(remaining[0]?.id ?? FAVORITES_PLAYLIST_ID);
    }
  }

  function handleToggleSongInActive(songId: string) {
    if (isActiveFavorites) {
      onToggleFavorite(songId);
    } else {
      onToggleSongInPlaylist(activePlaylist.id, songId);
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
      {/* Cabeçalho */}
      <header>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-300">
          <ListMusic className="h-3.5 w-3.5" />
          Coleções de Estudo
        </span>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-zinc-50 sm:text-3xl">
          Minhas Playlists
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Suas músicas favoritas ficam reunidas automaticamente aqui, junto com
          suas playlists personalizadas para revisar e praticar.
        </p>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Coluna esquerda: criar e listar playlists */}
        <section className="space-y-4 lg:col-span-4">
          <form
            onSubmit={handleCreate}
            className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4"
          >
            <label
              htmlFor="new-playlist-name"
              className="block text-xs font-semibold uppercase tracking-wider text-zinc-400"
            >
              Nova playlist
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="new-playlist-name"
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ex: Vocaloid N4, Revisão..."
                className="min-w-0 flex-1 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-rose-500/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!newName.trim()}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Plus className="h-4 w-4" />
                Criar
              </button>
            </div>
          </form>

          <div className="space-y-2">
            {/* Playlist fixa automática de Favoritas */}
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setSelectedId(FAVORITES_PLAYLIST_ID);
              }}
              className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition-colors ${
                isFavoritesSelected || isActiveFavorites
                  ? 'border-rose-500/50 bg-rose-500/15 text-zinc-50'
                  : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-800/70'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="truncate text-sm font-bold">
                    Músicas Favoritas
                  </p>
                  <span className="shrink-0 rounded-full border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                    Automática
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {validFavoritesCount}{' '}
                  {validFavoritesCount === 1 ? 'música' : 'músicas'}
                </p>
              </div>
              <Heart
                className="h-4 w-4 shrink-0 text-rose-400"
                fill="currentColor"
              />
            </button>

            {playlists.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/50 p-5 text-center text-xs text-zinc-400">
                Crie playlists personalizadas acima para organizar músicas por
                tema, cantor ou nível JLPT.
              </div>
            ) : (
              playlists.map((playlist) => {
                const isSelected = activePlaylist.id === playlist.id;
                const validCount = playlist.songIds.filter((id) =>
                  Boolean(catalog.songsById[id])
                ).length;

                return (
                  <button
                    key={playlist.id}
                    type="button"
                    onClick={() => {
                      setEditingId(null);
                      setSelectedId(playlist.id);
                    }}
                    className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-left transition-colors ${
                      isSelected
                        ? 'border-rose-500/50 bg-rose-500/10 text-zinc-50'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-800/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">
                        {playlist.nome}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {validCount}{' '}
                        {validCount === 1 ? 'música' : 'músicas'}
                      </p>
                    </div>
                    <ListMusic
                      className={`h-4 w-4 shrink-0 ${
                        isSelected ? 'text-rose-400' : 'text-zinc-500'
                      }`}
                    />
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Coluna direita: detalhes da playlist ativa */}
        <section className="space-y-5 lg:col-span-8">
          {/* Card cabeçalho da playlist */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                {editingId === activePlaylist.id && !isActiveFavorites ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') confirmEditing();
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      autoFocus
                      className="w-full max-w-xs rounded-xl border border-rose-500/60 bg-zinc-950 px-3 py-1.5 text-base font-bold text-zinc-100 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={confirmEditing}
                      className="rounded-lg bg-rose-500 p-2 text-white hover:bg-rose-600"
                      title="Salvar nome"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="rounded-lg bg-zinc-800 p-2 text-zinc-300 hover:bg-zinc-700"
                      title="Cancelar"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    {isActiveFavorites && (
                      <Heart
                        className="h-5 w-5 shrink-0 text-rose-400"
                        fill="currentColor"
                      />
                    )}
                    <h2 className="truncate text-xl font-extrabold text-zinc-50">
                      {activePlaylist.nome}
                    </h2>
                    {!isActiveFavorites && (
                      <button
                        type="button"
                        onClick={() => startEditing(activePlaylist)}
                        className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
                        title="Renomear playlist"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                )}

                <p className="mt-1 text-xs text-zinc-400">
                  {playlistSongs.length}{' '}
                  {playlistSongs.length === 1 ? 'música' : 'músicas'} ·{' '}
                  {playlistUniqueTerms} termos únicos de estudo
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {playlistSongs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onPracticePlaylist(activePlaylist.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-600"
                  >
                    <Gamepad2 className="h-4 w-4" />
                    {isActiveFavorites
                      ? 'Praticar favoritas'
                      : 'Praticar playlist'}
                  </button>
                )}
                {!isActiveFavorites && (
                  <button
                    type="button"
                    onClick={() => handleDelete(activePlaylist.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-semibold text-zinc-400 transition-colors hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Excluir
                  </button>
                )}
              </div>
            </div>

            {/* Lista de músicas da playlist */}
            <div className="mt-5 space-y-2">
              {playlistSongs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-950/60 p-6 text-center text-xs text-zinc-400">
                  {isActiveFavorites
                    ? 'Você ainda não favoritou nenhuma música. Clique no coração em qualquer música ou adicione pelo catálogo abaixo.'
                    : 'Esta playlist ainda não tem músicas. Adicione faixas pelo catálogo logo abaixo.'}
                </div>
              ) : (
                playlistSongs.map((song) => {
                  const isFav = favSet.has(song.id);
                  const subtitle =
                    song.cantores && song.cantores.length > 0
                      ? `${song.artista} • ${song.cantores.join(', ')}`
                      : song.artista;

                  return (
                    <div
                      key={song.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-2.5 transition-colors hover:border-zinc-700"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectSong(song.id)}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <img
                          src={song.bannerUrl}
                          alt={song.titulo}
                          className="h-12 w-20 shrink-0 rounded-lg object-cover"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-bold text-zinc-100">
                              {song.titulo}
                            </span>
                            <span
                              className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${JLPT_STYLES[song.stats.nivel].badge}`}
                            >
                              {song.stats.nivel}
                            </span>
                          </div>
                          <p className="truncate text-xs text-zinc-400">
                            {subtitle}
                          </p>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectSong(song.id)}
                          title="Abrir música"
                          className="rounded-lg bg-rose-500/15 p-2 text-rose-300 transition-colors hover:bg-rose-500 hover:text-white"
                        >
                          <Play className="h-3.5 w-3.5" />
                        </button>
                        {!isActiveFavorites && (
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(song.id)}
                            title={
                              isFav
                                ? 'Remover dos favoritos'
                                : 'Favoritar música'
                            }
                            className={`rounded-lg p-2 transition-colors ${
                              isFav
                                ? 'text-rose-400 hover:bg-zinc-800'
                                : 'text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200'
                            }`}
                          >
                            <Heart
                              className="h-3.5 w-3.5"
                              fill={isFav ? 'currentColor' : 'none'}
                            />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleSongInActive(song.id)}
                          title={
                            isActiveFavorites
                              ? 'Remover dos favoritos'
                              : 'Remover da playlist'
                          }
                          className="rounded-lg p-2 text-zinc-500 transition-colors hover:bg-red-500/10 hover:text-red-300"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Catálogo para adicionar/remover músicas */}
          <div className="space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                <Music className="h-4 w-4 text-rose-400" />
                <h3 className="text-sm font-bold text-zinc-100">
                  {isActiveFavorites
                    ? 'Favoritar músicas do catálogo'
                    : 'Adicionar músicas do catálogo'}
                </h3>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={songQuery}
                  onChange={(e) => setSongQuery(e.target.value)}
                  placeholder="Buscar música, produtor ou cantor..."
                  className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-1.5 pr-3 pl-9 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-rose-500/60 focus:outline-none"
                />
              </div>
            </div>

            <div className="divide-y divide-zinc-800/70">
              {filteredCatalogSongs.map((song) => {
                const isInPlaylist = activePlaylist.songIds.includes(song.id);
                const subtitle =
                  song.cantores && song.cantores.length > 0
                    ? `${song.artista} • ${song.cantores.join(', ')}`
                    : song.artista;

                return (
                  <div
                    key={song.id}
                    className="flex items-center justify-between gap-3 py-2.5 first:pt-1 last:pb-0"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium text-zinc-100">
                          {song.titulo}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${JLPT_STYLES[song.stats.nivel].badge}`}
                        >
                          {song.stats.nivel}
                        </span>
                      </div>
                      <p className="truncate text-xs text-zinc-500">
                        {subtitle}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleSongInActive(song.id)}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        isInPlaylist
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300'
                          : 'border-zinc-700 bg-zinc-800 text-zinc-200 hover:border-rose-500/50 hover:bg-rose-500/15 hover:text-rose-200'
                      }`}
                    >
                      {isInPlaylist ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          {isActiveFavorites ? 'Favoritada' : 'Na playlist'}
                        </>
                      ) : (
                        <>
                          {isActiveFavorites ? (
                            <Heart className="h-3.5 w-3.5" />
                          ) : (
                            <Plus className="h-3.5 w-3.5" />
                          )}
                          {isActiveFavorites ? 'Favoritar' : 'Adicionar'}
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

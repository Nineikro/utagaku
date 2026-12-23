import { useMemo, useState } from 'react';
import { AlertCircle, Search, Sparkles, X } from 'lucide-react';
import { catalog } from '../data/catalog';
import { SongCard } from '../components/SongCard';
import { JLPT_STYLES } from '../utils/jlptColors';
import {
  getFavoritesAndMostPlayed,
  getLowScoreSongs,
  getRecommendedSongs,
} from '../utils/recommendations';
import type { ArtistSummary, ClassifiedJlptLevel, UserState } from '../types';

interface HomePageProps {
  userState: UserState;
  onSelectSong: (songId: string) => void;
  onToggleFavorite: (songId: string) => void;
}

const LEVELS: ClassifiedJlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

interface AvatarRowSectionProps {
  title: string;
  items: ArtistSummary[];
  onSelectName: (name: string) => void;
}

function AvatarRowSection({
  title,
  items,
  onSelectName,
}: AvatarRowSectionProps) {
  if (items.length === 0) return null;

  return (
    <section>
      <h2 className="mb-4 text-lg font-bold text-zinc-100">{title}</h2>
      <div className="-mx-4 flex gap-5 overflow-x-auto px-4 pb-2 sm:mx-0 sm:gap-6 sm:px-0">
        {items.map((item) => (
          <button
            key={item.nome}
            type="button"
            onClick={() => onSelectName(item.nome)}
            className="group flex w-28 shrink-0 flex-col items-center text-center"
          >
            <div className="h-24 w-24 overflow-hidden rounded-full border-2 border-zinc-800 ring-1 ring-zinc-700 transition-transform group-hover:scale-105 group-hover:ring-rose-400">
              <img
                src={item.bannerUrl}
                alt={item.nome}
                className="h-full w-full object-cover"
              />
            </div>
            <span className="mt-2.5 line-clamp-2 text-xs font-semibold text-zinc-200">
              {item.nome}
            </span>
            <span className="text-[11px] text-zinc-500">
              {item.songCount} {item.songCount === 1 ? 'música' : 'músicas'}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

export function HomePage({
  userState,
  onSelectSong,
  onToggleFavorite,
}: HomePageProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const favSet = useMemo(
    () => new Set(userState.favoritos),
    [userState.favoritos]
  );

  const filteredSongs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return catalog.songs.filter(
      (song) =>
        song.titulo.toLowerCase().includes(q) ||
        song.artista.toLowerCase().includes(q) ||
        (song.cantores ?? []).some((singer) =>
          singer.toLowerCase().includes(q)
        )
    );
  }, [searchQuery]);

  const favoritesAndPlayed = useMemo(
    () => getFavoritesAndMostPlayed(catalog.songs, userState),
    [userState]
  );

  const lowScoreSongs = useMemo(
    () => getLowScoreSongs(catalog.songs, userState),
    [userState]
  );

  const recommendedSongs = useMemo(
    () => getRecommendedSongs(catalog.songs, catalog.lexicon, userState),
    [userState]
  );

  const isSearching = searchQuery.trim().length > 0;

  return (
    <div className="mx-auto max-w-6xl space-y-7 px-4 py-5 sm:space-y-10 sm:px-8 sm:py-7">
      <div className="relative max-w-xl">
        <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Buscar por produtor, cantor ou título da música..."
          className="w-full rounded-2xl border border-zinc-800 bg-zinc-900 py-3 pr-10 pl-11 text-sm text-zinc-100 outline-none transition-colors placeholder:text-zinc-500 focus:border-rose-500/60 focus:ring-2 focus:ring-rose-500/20"
        />
        {isSearching && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="Limpar busca"
            className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {isSearching ? (
        <section>
          <h2 className="mb-4 text-lg font-bold text-zinc-100">
            Resultados para “{searchQuery}” ({filteredSongs.length})
          </h2>

          {filteredSongs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/60 p-10 text-center text-sm text-zinc-400">
              Nenhuma música, produtor ou cantor encontrado com esse termo.
            </div>
          ) : (
            <div className="flex flex-wrap gap-5">
              {filteredSongs.map((song) => (
                <SongCard
                  key={song.id}
                  song={song}
                  isFavorite={favSet.has(song.id)}
                  onSelect={onSelectSong}
                  onToggleFavorite={onToggleFavorite}
                />
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          <section>
            <h2 className="mb-4 text-lg font-bold text-zinc-100">
              Favoritas &amp; Mais Escutadas
            </h2>
            {favoritesAndPlayed.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/50 p-6 text-sm text-zinc-400">
                Clique em uma música ou no coração para montar sua lista de
                favoritas e mais escutadas.
              </div>
            ) : (
              <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:gap-5 sm:px-0">
                {favoritesAndPlayed.map((song) => {
                  const plays = userState.historicoReproducoes[song.id] ?? 0;
                  return (
                    <SongCard
                      key={song.id}
                      song={song}
                      isFavorite={favSet.has(song.id)}
                      onSelect={onSelectSong}
                      onToggleFavorite={onToggleFavorite}
                      extraTag={
                        plays > 0
                          ? `${plays} ${plays === 1 ? 'vez ouvida' : 'vezes ouvidas'}`
                          : undefined
                      }
                    />
                  );
                })}
              </div>
            )}
          </section>

          {lowScoreSongs.length > 0 && (
            <section>
              <div className="mb-4 flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-amber-400" />
                <h2 className="text-lg font-bold text-zinc-100">
                  Para revisar (nota baixa nos simulados)
                </h2>
              </div>
              <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:gap-5 sm:px-0">
                {lowScoreSongs.map(({ song, score }) => (
                  <SongCard
                    key={song.id}
                    song={song}
                    isFavorite={favSet.has(song.id)}
                    onSelect={onSelectSong}
                    onToggleFavorite={onToggleFavorite}
                    extraTag={`Último simulado: ${score}%`}
                  />
                ))}
              </div>
            </section>
          )}

          <section>
            <div className="mb-4 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-rose-400" />
              <h2 className="text-lg font-bold text-zinc-100">
                Recomendadas para seu nível ({userState.nivelAtual})
              </h2>
            </div>

            {recommendedSongs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/50 p-6 text-sm text-zinc-400">
                Ainda não há músicas recomendadas para {userState.nivelAtual}.
                Experimente trocar seu nível no menu lateral ou cadastrar mais
                faixas.
              </div>
            ) : (
              <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:gap-5 sm:px-0">
                {recommendedSongs.map(({ song, reason }) => (
                  <SongCard
                    key={song.id}
                    song={song}
                    isFavorite={favSet.has(song.id)}
                    onSelect={onSelectSong}
                    onToggleFavorite={onToggleFavorite}
                    extraTag={reason}
                  />
                ))}
              </div>
            )}
          </section>

          <AvatarRowSection
            title="Cantores"
            items={catalog.singers}
            onSelectName={setSearchQuery}
          />

          <AvatarRowSection
            title="Produtores"
            items={catalog.artists}
            onSelectName={setSearchQuery}
          />

          <div className="space-y-8">
            {LEVELS.map((level) => {
              const songsInLevel = catalog.songsByLevel[level];
              if (songsInLevel.length === 0) return null;

              return (
                <section key={level}>
                  <div className="mb-4 flex items-center gap-2.5">
                    <span
                      className={`h-3 w-3 rounded-full ${JLPT_STYLES[level].dot}`}
                    />
                    <h2 className="text-lg font-bold text-zinc-100">
                      Nível {level}
                    </h2>
                    <span className="text-xs font-medium text-zinc-500">
                      ({songsInLevel.length})
                    </span>
                  </div>
                  <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:gap-5 sm:px-0">
                    {songsInLevel.map((song) => (
                      <SongCard
                        key={song.id}
                        song={song}
                        isFavorite={favSet.has(song.id)}
                        onSelect={onSelectSong}
                        onToggleFavorite={onToggleFavorite}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

import { Heart, Play } from 'lucide-react';
import { JLPT_STYLES } from '../utils/jlptColors';
import type { EnrichedSong } from '../types';

interface SongCardProps {
  song: EnrichedSong;
  isFavorite: boolean;
  onSelect: (songId: string) => void;
  onToggleFavorite: (songId: string) => void;
  extraTag?: string;
}

export function SongCard({
  song,
  isFavorite,
  onSelect,
  onToggleFavorite,
  extraTag,
}: SongCardProps) {
  const levelStyle = JLPT_STYLES[song.stats.nivel];
  const subtitle =
    song.cantores && song.cantores.length > 0
      ? `${song.artista} • ${song.cantores.join(', ')}`
      : song.artista;

  return (
    <div
      onClick={() => onSelect(song.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(song.id);
        }
      }}
      className="group relative flex w-56 shrink-0 cursor-pointer flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 transition-all hover:-translate-y-0.5 hover:border-zinc-700 hover:bg-zinc-800/80 hover:shadow-lg hover:shadow-black/40"
    >
      <div className="relative aspect-video w-full overflow-hidden bg-zinc-950">
        <img
          src={song.bannerUrl}
          alt={song.titulo}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />

        <span
          className={`absolute top-2.5 left-2.5 rounded-full border px-2.5 py-0.5 text-xs font-bold backdrop-blur-md ${levelStyle.badge}`}
        >
          {song.stats.nivel}
        </span>

        <button
          type="button"
          aria-label={isFavorite ? 'Remover dos favoritos' : 'Favoritar música'}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(song.id);
          }}
          className={`absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full backdrop-blur-sm transition-colors ${
            isFavorite
              ? 'bg-rose-500 text-white'
              : 'bg-black/50 text-zinc-200 hover:bg-black/75'
          }`}
        >
          <Heart
            className="h-4 w-4"
            fill={isFavorite ? 'currentColor' : 'none'}
          />
        </button>

        <div className="absolute right-2.5 bottom-2.5 flex h-9 w-9 translate-y-1 items-center justify-center rounded-full bg-rose-500 text-white opacity-0 shadow-md transition-all group-hover:translate-y-0 group-hover:opacity-100">
          <Play className="ml-0.5 h-4 w-4" fill="currentColor" />
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div>
          <h3 className="truncate text-sm font-bold text-zinc-100">
            {song.titulo}
          </h3>
          <p className="mt-0.5 truncate text-xs text-zinc-400" title={subtitle}>
            {subtitle}
          </p>
        </div>

        {extraTag && (
          <span className="mt-2.5 inline-block w-fit rounded-md bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-300">
            {extraTag}
          </span>
        )}
      </div>
    </div>
  );
}

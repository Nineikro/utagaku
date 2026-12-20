import { analisarMusica } from '../utils/songAnalyzer';
import type {
  ArtistSummary,
  CatalogData,
  ClassifiedJlptLevel,
  EnrichedSong,
  LexiconEntry,
  Song,
  TermUsage,
} from '../types';

const lexiconModules = import.meta.glob<Record<string, LexiconEntry>>(
  './lexicon/*.json',
  { eager: true, import: 'default' }
);

const songModules = import.meta.glob<Song | Song[]>(
  './songs/*.json',
  { eager: true, import: 'default' }
);

function loadLexicon(warnings: string[]): Record<string, LexiconEntry> {
  const lexicon: Record<string, LexiconEntry> = {};

  for (const [path, entries] of Object.entries(lexiconModules).sort(([a], [b]) =>
    a.localeCompare(b)
  )) {
    for (const [key, entry] of Object.entries(entries)) {
      if (lexicon[key]) {
        warnings.push(
          `[lexicon] ID duplicado "${key}" encontrado em "${path}". A entrada anterior foi sobrescrita.`
        );
      }
      if (entry.id !== key) {
        warnings.push(
          `[lexicon] Em "${path}", a chave "${key}" não bate com entry.id ("${entry.id}").`
        );
      }
      lexicon[key] = entry;
    }
  }

  return lexicon;
}

function loadSongs(warnings: string[]): Song[] {
  const rawSongs: Song[] = [];
  const seenIds = new Set<string>();

  for (const [path, mod] of Object.entries(songModules).sort(([a], [b]) =>
    a.localeCompare(b)
  )) {
    const list = Array.isArray(mod) ? mod : [mod];

    for (const song of list) {
      if (seenIds.has(song.id)) {
        warnings.push(
          `[songs] ID de música duplicado "${song.id}" encontrado em "${path}".`
        );
      }
      seenIds.add(song.id);
      rawSongs.push(song);
    }
  }

  return rawSongs;
}

function buildCatalog(): CatalogData {
  const warnings: string[] = [];
  const lexicon = loadLexicon(warnings);
  const rawSongs = loadSongs(warnings);

  const songs: EnrichedSong[] = [];
  const songsById: Record<string, EnrichedSong> = {};
  const songsByLevel: Record<ClassifiedJlptLevel, EnrichedSong[]> = {
    N5: [],
    N4: [],
    N3: [],
    N2: [],
    N1: [],
  };
  const termUsage: Record<string, TermUsage> = {};
  const artistsMap: Record<string, ArtistSummary> = {};

  for (const song of rawSongs) {
    const allSongEntryIds = new Set<string>();

    for (const linha of song.linhas) {
      for (const token of linha.tokens) {
        if (!token.entryId) continue;

        if (!lexicon[token.entryId]) {
          warnings.push(
            `[songs] Música "${song.titulo}" (linha ${linha.id}): token "${token.superficie}" aponta para "${token.entryId}", que não existe em src/data/lexicon/*.json.`
          );
        } else {
          allSongEntryIds.add(token.entryId);
        }
      }
    }

    const stats = analisarMusica(song, lexicon);
    const enrichedSong: EnrichedSong = { ...song, stats };

    songs.push(enrichedSong);
    songsById[song.id] = enrichedSong;
    songsByLevel[stats.nivel].push(enrichedSong);

    for (const entryId of allSongEntryIds) {
      if (!termUsage[entryId]) {
        termUsage[entryId] = { count: 0, songIds: [] };
      }
      termUsage[entryId].count += 1;
      termUsage[entryId].songIds.push(song.id);
    }

    if (!artistsMap[song.artista]) {
      artistsMap[song.artista] = {
        nome: song.artista,
        songCount: 0,
        bannerUrl: song.bannerUrl,
      };
    }
    artistsMap[song.artista].songCount += 1;
  }

  if (import.meta.env.DEV && warnings.length > 0) {
    console.warn(`⚠️ Encontrados ${warnings.length} aviso(s) nos JSONs do catálogo:`);
    warnings.forEach((msg) => console.warn(msg));
  }

  return {
    songs,
    songsById,
    songsByLevel,
    lexicon,
    termUsage,
    artists: Object.values(artistsMap).sort((a, b) => b.songCount - a.songCount),
    totalSongs: songs.length,
  };
}

export const catalog = buildCatalog();

export function getFrequencyText(entryId: string): string {
  const count = catalog.termUsage[entryId]?.count ?? 0;
  const total = catalog.totalSongs;

  if (count === 0) {
    return 'Ainda não aparece em nenhuma música cadastrada';
  }

  if (total === 1) {
    return 'Esse termo aparece em 1 de 1 música cadastrada';
  }

  return `Esse termo aparece em ${count} das ${total} músicas cadastradas`;
}
import { analisarMusica } from '../utils/songAnalyzer';
import type {
  ArtistSummary,
  AvatarConfig,
  CatalogData,
  ClassifiedJlptLevel,
  EnrichedSong,
  GrammarLesson,
  LessonModuleId,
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

const avatarModules = import.meta.glob<AvatarConfig>(
  './avatars.json',
  { eager: true, import: 'default' }
);

const lessonModules = import.meta.glob<GrammarLesson | GrammarLesson[]>(
  './lessons/*.json',
  { eager: true, import: 'default' }
);

const MODULE_ORDER: Record<LessonModuleId, number> = {
  basica: 1,
  essencial: 2,
  especial: 3,
  avancada: 4,
};

function loadAvatars(): Required<AvatarConfig> {
  const mod = Object.values(avatarModules)[0];
  return {
    cantores: mod?.cantores ?? {},
    produtores: mod?.produtores ?? {},
  };
}

function resolveAvatarUrl(
  customUrl: string | undefined,
  fallbackUrl: string
): string {
  const trimmed = customUrl?.trim();
  if (!trimmed) return fallbackUrl;

  if (
    /^https?:\/\//i.test(trimmed) ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }

  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = trimmed.replace(/^\/+/, '');
  return `${normalizedBase}${cleanPath}`;
}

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

function loadLessons(
  lexicon: Record<string, LexiconEntry>,
  warnings: string[]
): GrammarLesson[] {
  const rawLessons: GrammarLesson[] = [];
  const seenIds = new Set<string>();

  for (const [path, mod] of Object.entries(lessonModules).sort(([a], [b]) =>
    a.localeCompare(b)
  )) {
    const list = Array.isArray(mod) ? mod : [mod];

    for (const lesson of list) {
      if (seenIds.has(lesson.id)) {
        warnings.push(
          `[lessons] ID de lição duplicado "${lesson.id}" encontrado em "${path}".`
        );
      }
      seenIds.add(lesson.id);

      for (const entryId of lesson.relatedEntryIds ?? []) {
        if (!lexicon[entryId]) {
          warnings.push(
            `[lessons] Lição "${lesson.id}" referencia relatedEntryId "${entryId}", que não existe em src/data/lexicon/*.json.`
          );
        }
      }

      rawLessons.push(lesson);
    }
  }

  return rawLessons.sort((a, b) => {
    const modDiff =
      (MODULE_ORDER[a.moduleId] ?? 99) - (MODULE_ORDER[b.moduleId] ?? 99);
    if (modDiff !== 0) return modDiff;
    return a.order - b.order;
  });
}

function sortByCountThenName(a: ArtistSummary, b: ArtistSummary): number {
  if (b.songCount !== a.songCount) return b.songCount - a.songCount;
  return a.nome.localeCompare(b.nome);
}

function buildCatalog(): CatalogData {
  const warnings: string[] = [];
  const lexicon = loadLexicon(warnings);
  const rawSongs = loadSongs(warnings);
  const avatars = loadAvatars();
  const lessons = loadLessons(lexicon, warnings);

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
  const singersMap: Record<string, ArtistSummary> = {};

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
        bannerUrl: resolveAvatarUrl(
          avatars.produtores[song.artista],
          song.bannerUrl
        ),
      };
    }
    artistsMap[song.artista].songCount += 1;

    for (const rawSinger of song.cantores ?? []) {
      const singer = rawSinger.trim();
      if (!singer) continue;

      if (!singersMap[singer]) {
        singersMap[singer] = {
          nome: singer,
          songCount: 0,
          bannerUrl: resolveAvatarUrl(avatars.cantores[singer], song.bannerUrl),
        };
      }
      singersMap[singer].songCount += 1;
    }
  }

  const lessonsById: Record<string, GrammarLesson> = {};
  const lessonsByModule: Record<LessonModuleId, GrammarLesson[]> = {
    basica: [],
    essencial: [],
    especial: [],
    avancada: [],
  };

  for (const lesson of lessons) {
    lessonsById[lesson.id] = lesson;
    if (lessonsByModule[lesson.moduleId]) {
      lessonsByModule[lesson.moduleId].push(lesson);
    }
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
    artists: Object.values(artistsMap).sort(sortByCountThenName),
    singers: Object.values(singersMap).sort(sortByCountThenName),
    lessons,
    lessonsById,
    lessonsByModule,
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

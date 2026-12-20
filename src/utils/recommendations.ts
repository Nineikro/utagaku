import type {
  ClassifiedJlptLevel,
  EnrichedSong,
  LexiconEntry,
  UserState,
} from '../types';

const LEVEL_ORDER: Record<ClassifiedJlptLevel, number> = {
  N5: 0,
  N4: 1,
  N3: 2,
  N2: 3,
  N1: 4,
};

export interface RecommendedSong {
  song: EnrichedSong;
  reason: string;
  priority: number;
}

function getFamiliarityRate(
  song: EnrichedSong,
  lexicon: Record<string, LexiconEntry>,
  userLevelIndex: number,
  cadernoSet: Set<string>
): number {
  let classifiedTotal = 0;
  let knownCount = 0;

  for (const entryId of song.stats.entryIdsUnicos) {
    const entry = lexicon[entryId];
    if (!entry || entry.jlpt === 'N?') continue;

    classifiedTotal += 1;
    const entryLevelIndex = LEVEL_ORDER[entry.jlpt];

    if (entryLevelIndex <= userLevelIndex || cadernoSet.has(entryId)) {
      knownCount += 1;
    }
  }

  if (classifiedTotal === 0) return 0;
  return knownCount / classifiedTotal;
}

export function getRecommendedSongs(
  songs: EnrichedSong[],
  lexicon: Record<string, LexiconEntry>,
  userState: UserState,
  minFamiliarity = 0.65
): RecommendedSong[] {
  const userLevelIndex = LEVEL_ORDER[userState.nivelAtual];
  const cadernoSet = new Set(userState.caderno);
  const recommendations: RecommendedSong[] = [];

  for (const song of songs) {
    const songLevelIndex = LEVEL_ORDER[song.stats.nivel];
    const plays = userState.historicoReproducoes[song.id] ?? 0;

    // 1. Músicas do mesmo nível do usuário
    if (songLevelIndex === userLevelIndex) {
      recommendations.push({
        song,
        reason: `Seu nível (${song.stats.nivel})`,
        priority: 100 - Math.min(plays, 20),
      });
      continue;
    }

    // 2. Desafio inteligente: 1 nível acima com vocabulário conhecido >= 65%
    if (songLevelIndex === userLevelIndex + 1) {
      const familiarity = getFamiliarityRate(
        song,
        lexicon,
        userLevelIndex,
        cadernoSet
      );

      if (familiarity >= minFamiliarity) {
        const percent = Math.round(familiarity * 100);
        recommendations.push({
          song,
          reason: `Desafio ${song.stats.nivel} · ${percent}% conhecido`,
          priority: 80 + percent * 0.1,
        });
      }
      continue;
    }

    // 3. Reforço: 1 nível abaixo (priorizando as menos escutadas)
    if (songLevelIndex === userLevelIndex - 1) {
      recommendations.push({
        song,
        reason: `Reforço ${song.stats.nivel}`,
        priority: 60 - Math.min(plays, 20),
      });
    }
  }

  return recommendations.sort((a, b) => b.priority - a.priority);
}

export function getLowScoreSongs(
  songs: EnrichedSong[],
  userState: UserState,
  passingScore = 70
): Array<{ song: EnrichedSong; score: number }> {
  return songs
    .filter((song) => {
      const record = userState.notasSimulados[song.id];
      return record !== undefined && record.ultimaNota < passingScore;
    })
    .map((song) => ({
      song,
      score: userState.notasSimulados[song.id].ultimaNota,
    }))
    .sort((a, b) => a.score - b.score);
}

export function getFavoritesAndMostPlayed(
  songs: EnrichedSong[],
  userState: UserState
): EnrichedSong[] {
  const favSet = new Set(userState.favoritos);

  return songs
    .filter(
      (song) =>
        favSet.has(song.id) || (userState.historicoReproducoes[song.id] ?? 0) > 0
    )
    .sort((a, b) => {
      const aFav = favSet.has(a.id) ? 1 : 0;
      const bFav = favSet.has(b.id) ? 1 : 0;
      if (aFav !== bFav) return bFav - aFav;

      const aPlays = userState.historicoReproducoes[a.id] ?? 0;
      const bPlays = userState.historicoReproducoes[b.id] ?? 0;
      return bPlays - aPlays;
    });
}
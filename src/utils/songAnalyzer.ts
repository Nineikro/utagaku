import type {
  ClassifiedJlptLevel,
  JlptLevel,
  LexiconEntry,
  Song,
  SongStats,
} from '../types';

const PESOS: Record<ClassifiedJlptLevel, number> = {
  N5: 1,
  N4: 2,
  N3: 3,
  N2: 4,
  N1: 5,
};

const ORDEM_NIVEIS: ClassifiedJlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

function countsForSongStats(entry: LexiconEntry): boolean {
  return entry.tipo === 'vocab' || entry.jlpt !== 'N?';
}

export function analisarMusica(
  song: Song,
  lexicon: Record<string, LexiconEntry>
): SongStats {
  const entryIdsUnicos = new Set<string>();

  for (const linha of song.linhas) {
    for (const token of linha.tokens) {
      if (!token.entryId) continue;
      const entry = lexicon[token.entryId];
      if (entry && countsForSongStats(entry)) {
        entryIdsUnicos.add(token.entryId);
      }
    }
  }

  const distribuicao: Record<JlptLevel, number> = {
    N5: 0,
    N4: 0,
    N3: 0,
    N2: 0,
    N1: 0,
    'N?': 0,
  };

  for (const id of entryIdsUnicos) {
    const level = lexicon[id].jlpt;
    distribuicao[level] += 1;
  }

  const totalClassificados =
    distribuicao.N5 +
    distribuicao.N4 +
    distribuicao.N3 +
    distribuicao.N2 +
    distribuicao.N1;

  if (totalClassificados === 0) {
    return {
      nivel: 'N5',
      mediaPonderada: 1,
      distribuicao,
      totalUnicos: entryIdsUnicos.size,
      entryIdsUnicos: Array.from(entryIdsUnicos),
    };
  }

  const somaPonderada =
    PESOS.N5 * distribuicao.N5 +
    PESOS.N4 * distribuicao.N4 +
    PESOS.N3 * distribuicao.N3 +
    PESOS.N2 * distribuicao.N2 +
    PESOS.N1 * distribuicao.N1;

  const mediaPonderada = somaPonderada / totalClassificados;

  let nivel: ClassifiedJlptLevel;
  if (mediaPonderada < 1.5) nivel = 'N5';
  else if (mediaPonderada < 2.0) nivel = 'N4';
  else if (mediaPonderada < 2.55) nivel = 'N3';
  else if (mediaPonderada < 3.1) nivel = 'N2';
  else nivel = 'N1';

  // Ajuste contra "músicas armadilha": se >20% dos termos classificados são N2+N1, sobe 1 nível
  const taxaAvancada = (distribuicao.N2 + distribuicao.N1) / totalClassificados;
  if (taxaAvancada > 0.2 && nivel !== 'N1') {
    const idx = ORDEM_NIVEIS.indexOf(nivel);
    nivel = ORDEM_NIVEIS[idx + 1];
  }

  return {
    nivel,
    mediaPonderada: Number(mediaPonderada.toFixed(2)),
    distribuicao,
    totalUnicos: entryIdsUnicos.size,
    entryIdsUnicos: Array.from(entryIdsUnicos),
  };
}

export function calcularFrequenciaCatalogo(
  songs: Song[],
  lexicon: Record<string, LexiconEntry>
): Record<string, number> {
  const frequencia: Record<string, number> = {};

  for (const song of songs) {
    const vistos = new Set<string>();
    for (const linha of song.linhas) {
      for (const token of linha.tokens) {
        if (token.entryId && lexicon[token.entryId]) {
          vistos.add(token.entryId);
        }
      }
    }

    for (const id of vistos) {
      frequencia[id] = (frequencia[id] ?? 0) + 1;
    }
  }

  return frequencia;
}
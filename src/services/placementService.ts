import placementBankRaw from '../data/placementBank.json';
import type {
  ClassifiedJlptLevel,
  EnrichedSong,
  PlacementAttempt,
  PlacementSkill,
  PlacementSkillStats,
} from '../types';

export interface PlacementQuestion {
  id: string;
  level: ClassifiedJlptLevel;
  tier: 1 | 2;
  skill: PlacementSkill;
  questionLabel: string;
  prompt: string;
  promptSub?: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface PreparedPlacementQuestion extends PlacementQuestion {
  shuffledOptions: string[];
  shuffledCorrectIndex: number;
}

export const PLACEMENT_BANK: PlacementQuestion[] =
  placementBankRaw as PlacementQuestion[];

export const JLPT_ORDER: ClassifiedJlptLevel[] = [
  'N5',
  'N4',
  'N3',
  'N2',
  'N1',
];

export const PLACEMENT_TOTAL_QUESTIONS = 14;
export const PLACEMENT_START_SCORE = 38;

// Passo adaptativo decrescente: converge rápido no início e refina no final
const ADAPTIVE_STEPS = [15, 14, 13, 12, 11, 10, 9, 8, 8, 7, 7, 6, 6, 6];

export function compareJlptLevels(
  a: ClassifiedJlptLevel,
  b: ClassifiedJlptLevel
): number {
  return JLPT_ORDER.indexOf(a) - JLPT_ORDER.indexOf(b);
}

export function isJlptAtOrBelow(
  entryLevel: string,
  maxLevel: ClassifiedJlptLevel
): boolean {
  const idx = JLPT_ORDER.indexOf(entryLevel as ClassifiedJlptLevel);
  if (idx === -1) return false;
  return idx <= JLPT_ORDER.indexOf(maxLevel);
}

export function scoreToJlptLevel(score: number): ClassifiedJlptLevel {
  if (score < 20) return 'N5';
  if (score < 40) return 'N4';
  if (score < 60) return 'N3';
  if (score < 80) return 'N2';
  return 'N1';
}

export function scoreToTargetBucket(score: number): {
  level: ClassifiedJlptLevel;
  tier: 1 | 2;
} {
  const clamped = Math.max(0, Math.min(99.9, score));
  const bucket = Math.floor(clamped / 10); // 0..9
  const level = JLPT_ORDER[Math.floor(bucket / 2)] ?? 'N5';
  const tier: 1 | 2 = bucket % 2 === 0 ? 1 : 2;
  return { level, tier };
}

export function computeNextPlacementScore(
  currentScore: number,
  questionIndex: number,
  isCorrect: boolean
): number {
  const step =
    ADAPTIVE_STEPS[Math.min(questionIndex, ADAPTIVE_STEPS.length - 1)] ?? 6;
  // Assimetria leve (0.78 / 1.22) compensa o piso de 25% de chute em 4 opções
  const next = isCorrect
    ? currentScore + step * 0.78
    : currentScore - step * 1.22;
  return Math.max(0, Math.min(100, Math.round(next * 10) / 10));
}

function prepareQuestion(q: PlacementQuestion): PreparedPlacementQuestion {
  const indexed = q.options.map((text, idx) => ({
    text,
    isCorrect: idx === q.correctIndex,
  }));

  for (let i = indexed.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indexed[i], indexed[j]] = [indexed[j], indexed[i]];
  }

  return {
    ...q,
    shuffledOptions: indexed.map((o) => o.text),
    shuffledCorrectIndex: indexed.findIndex((o) => o.isCorrect),
  };
}

function getBucketIndex(level: ClassifiedJlptLevel, tier: 1 | 2): number {
  return JLPT_ORDER.indexOf(level) * 2 + (tier - 1);
}

/**
 * Seleciona a próxima questão mais adequada à nota oculta atual,
 * equilibrando vocabulário, leitura e gramática sem repetir perguntas.
 */
export function pickNextPlacementQuestion(
  currentScore: number,
  usedIds: Set<string>,
  skillCounts: Record<PlacementSkill, number>
): PreparedPlacementQuestion | null {
  const available = PLACEMENT_BANK.filter((q) => !usedIds.has(q.id));
  if (available.length === 0) return null;

  const { level, tier } = scoreToTargetBucket(currentScore);
  const targetBucket = getBucketIndex(level, tier);

  // Ordena por distância ao bucket ideal
  const sortedByDistance = available.map((q) => ({
    q,
    dist: Math.abs(getBucketIndex(q.level, q.tier) - targetBucket),
  }));
  const minDist = Math.min(...sortedByDistance.map((x) => x.dist));
  const closest = sortedByDistance
    .filter((x) => x.dist === minDist)
    .map((x) => x.q);

  // Dentro do bucket mais próximo, prioriza a habilidade menos testada até agora
  const minSkillCount = Math.min(...closest.map((q) => skillCounts[q.skill]));
  const balancedPool = closest.filter(
    (q) => skillCounts[q.skill] === minSkillCount
  );

  const chosen =
    balancedPool[Math.floor(Math.random() * balancedPool.length)] ?? closest[0];
  return prepareQuestion(chosen);
}

export function buildPlacementAttempt(
  finalScore: number,
  answers: Array<{ skill: PlacementSkill; isCorrect: boolean }>,
  now: number = Date.now()
): PlacementAttempt {
  const roundedScore = Math.max(0, Math.min(100, Math.round(finalScore)));
  const bySkill: Record<PlacementSkill, PlacementSkillStats> = {
    vocab: { correct: 0, total: 0 },
    leitura: { correct: 0, total: 0 },
    gramatica: { correct: 0, total: 0 },
  };

  let correctCount = 0;
  for (const ans of answers) {
    bySkill[ans.skill].total += 1;
    if (ans.isCorrect) {
      bySkill[ans.skill].correct += 1;
      correctCount += 1;
    }
  }

  return {
    level: scoreToJlptLevel(roundedScore),
    score: roundedScore,
    correctCount,
    totalQuestions: answers.length,
    takenAt: new Date(now).toISOString(),
    bySkill,
  };
}

export function getRecommendedSongsForLevel(
  level: ClassifiedJlptLevel,
  songs: EnrichedSong[]
): { exact: boolean; songs: EnrichedSong[] } {
  const exactMatches = songs.filter((s) => s.stats.nivel === level);
  if (exactMatches.length > 0) {
    return { exact: true, songs: exactMatches.slice(0, 3) };
  }

  const targetIdx = JLPT_ORDER.indexOf(level);
  const sorted = [...songs].sort(
    (a, b) =>
      Math.abs(JLPT_ORDER.indexOf(a.stats.nivel) - targetIdx) -
      Math.abs(JLPT_ORDER.indexOf(b.stats.nivel) - targetIdx)
  );
  return { exact: false, songs: sorted.slice(0, 2) };
}

export const PLACEMENT_LEVEL_DESCRIPTIONS: Record<
  ClassifiedJlptLevel,
  { title: string; summary: string }
> = {
  N5: {
    title: 'Iniciante (Base)',
    summary:
      'Ótimo ponto de partida! Foque em fixar hiragana, partículas básicas e vocabulário cotidiano nas músicas.',
  },
  N4: {
    title: 'Básico Consolidado',
    summary:
      'Você já reconhece kanjis do dia a dia e conjugações essenciais. Hora de destravar conectores e versos completos.',
  },
  N3: {
    title: 'Intermediário (Ponte para Letras)',
    summary:
      'Você já lê bastante kanji sem furigana e pega nuances como 〜せいで, 〜としても e verbos auxiliares.',
  },
  N2: {
    title: 'Intermediário Avançado',
    summary:
      'Boa leitura de compostos abstratos e gramática mais densa. Músicas poéticas e rápidas já ficam muito acessíveis.',
  },
  N1: {
    title: 'Avançado',
    summary:
      'Domínio alto de leitura e estruturas literárias! Explore todos os níveis e foque em expressões poéticas e gikun.',
  },
};

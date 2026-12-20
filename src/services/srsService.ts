import type { LexiconEntry, SrsItem, SrsStage } from '../types';
import {
  hasJapaneseChars,
  hasRemainingLatinLetters,
  normalizeReading,
} from '../utils/romajiToHiragana';

export type SrsTier =
  | 'novo'
  | 'aprendiz'
  | 'guru'
  | 'mestre'
  | 'iluminado'
  | 'dominado';

export type ReviewAspect = 'significado' | 'leitura';

export interface SrsStageMeta {
  stage: SrsStage;
  label: string;
  tier: SrsTier;
  intervalMs: number | null;
  intervalLabel: string;
  badgeClass: string;
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const SRS_STAGE_META: Record<SrsStage, SrsStageMeta> = {
  0: {
    stage: 0,
    label: 'Novo',
    tier: 'novo',
    intervalMs: 0,
    intervalLabel: 'Agora',
    badgeClass: 'border-zinc-700 bg-zinc-800/80 text-zinc-300',
  },
  1: {
    stage: 1,
    label: 'Aprendiz 1',
    tier: 'aprendiz',
    intervalMs: 4 * HOUR,
    intervalLabel: '4 horas',
    badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
  2: {
    stage: 2,
    label: 'Aprendiz 2',
    tier: 'aprendiz',
    intervalMs: 8 * HOUR,
    intervalLabel: '8 horas',
    badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
  3: {
    stage: 3,
    label: 'Aprendiz 3',
    tier: 'aprendiz',
    intervalMs: 1 * DAY,
    intervalLabel: '1 dia',
    badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
  4: {
    stage: 4,
    label: 'Aprendiz 4',
    tier: 'aprendiz',
    intervalMs: 2 * DAY,
    intervalLabel: '2 dias',
    badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
  5: {
    stage: 5,
    label: 'Guru 1',
    tier: 'guru',
    intervalMs: 7 * DAY,
    intervalLabel: '1 semana',
    badgeClass: 'border-purple-500/40 bg-purple-500/15 text-purple-300',
  },
  6: {
    stage: 6,
    label: 'Guru 2',
    tier: 'guru',
    intervalMs: 14 * DAY,
    intervalLabel: '2 semanas',
    badgeClass: 'border-purple-500/40 bg-purple-500/15 text-purple-300',
  },
  7: {
    stage: 7,
    label: 'Mestre',
    tier: 'mestre',
    intervalMs: 30 * DAY,
    intervalLabel: '1 mês',
    badgeClass: 'border-sky-500/40 bg-sky-500/15 text-sky-300',
  },
  8: {
    stage: 8,
    label: 'Iluminado',
    tier: 'iluminado',
    intervalMs: 120 * DAY,
    intervalLabel: '4 meses',
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  9: {
    stage: 9,
    label: 'Dominado',
    tier: 'dominado',
    intervalMs: null,
    intervalLabel: 'Concluído',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
};

export function isItemDue(item: SrsItem, now: number = Date.now()): boolean {
  // Estágio 0 = ainda não iniciado no SRS (ex.: só tem nota/sinônimo pessoal salvo)
  if (item.stage <= 0 || item.stage >= 9) return false;
  if (!item.nextReviewAt) return true;
  return new Date(item.nextReviewAt).getTime() <= now;
}

export function getDueSrsItems(
  srs: Record<string, SrsItem>,
  now: number = Date.now()
): SrsItem[] {
  return Object.values(srs)
    .filter((item) => isItemDue(item, now))
    .sort((a, b) => {
      const timeA = a.nextReviewAt ? new Date(a.nextReviewAt).getTime() : 0;
      const timeB = b.nextReviewAt ? new Date(b.nextReviewAt).getTime() : 0;
      return timeA - timeB;
    });
}

export function applySrsReviewResult(
  prev: SrsItem | undefined,
  entryId: string,
  sessionMistakes: number,
  now: number = Date.now()
): SrsItem {
  return applyDoubleSrsReviewResult(
    prev,
    entryId,
    {
      meaningMistakes: sessionMistakes,
      readingMistakes: 0,
      testedMeaning: false,
      testedReading: false,
    },
    now
  );
}

export interface DoubleReviewOutcome {
  meaningMistakes: number;
  readingMistakes: number;
  testedMeaning: boolean;
  testedReading: boolean;
  usedHint?: boolean;
}

/**
 * Atualiza o estágio SRS somente após concluir os lados exigidos do card.
 * Mantém sinônimos e nota pessoal intactos.
 */
export function applyDoubleSrsReviewResult(
  prev: SrsItem | undefined,
  entryId: string,
  outcome: DoubleReviewOutcome,
  now: number = Date.now()
): SrsItem {
  const currentStage: SrsStage = prev?.stage ?? 0;
  const totalMistakes = outcome.meaningMistakes + outcome.readingMistakes;
  let nextStage: SrsStage;

  if (totalMistakes === 0 && outcome.usedHint) {
    // Usou dica de romaji: não conclui nem sobe de estágio (mantém o estágio atual)
    nextStage = currentStage;
  } else if (totalMistakes === 0) {
    nextStage = Math.min(9, currentStage + 1) as SrsStage;
  } else if (currentStage === 0) {
    nextStage = 1;
  } else {
    const drop = currentStage >= 5 ? 2 : 1;
    nextStage = Math.max(1, currentStage - drop) as SrsStage;
  }

  const meta = SRS_STAGE_META[nextStage];
  const nextReviewAt =
    nextStage === 0 || meta.intervalMs === null
      ? null
      : new Date(now + meta.intervalMs).toISOString();

  return {
    entryId,
    stage: nextStage,
    nextReviewAt,
    correct: (prev?.correct ?? 0) + 1,
    wrong: (prev?.wrong ?? 0) + totalMistakes,
    streak: totalMistakes === 0 ? (prev?.streak ?? 0) + 1 : 0,
    lastReviewedAt: new Date(now).toISOString(),
    meaningCorrect:
      (prev?.meaningCorrect ?? 0) + (outcome.testedMeaning ? 1 : 0),
    meaningWrong: (prev?.meaningWrong ?? 0) + outcome.meaningMistakes,
    readingCorrect:
      (prev?.readingCorrect ?? 0) + (outcome.testedReading ? 1 : 0),
    readingWrong: (prev?.readingWrong ?? 0) + outcome.readingMistakes,
    synonyms: prev?.synonyms,
    note: prev?.note,
  };
}

/**
 * Atualiza sinônimos e/ou nota pessoal sem alterar estágio nem datas do SRS.
 */
export function updateSrsItemExtras(
  prev: SrsItem | undefined,
  entryId: string,
  patch: { synonyms?: string[]; note?: string }
): SrsItem {
  return {
    entryId,
    stage: prev?.stage ?? 0,
    nextReviewAt: prev?.nextReviewAt ?? null,
    correct: prev?.correct ?? 0,
    wrong: prev?.wrong ?? 0,
    streak: prev?.streak ?? 0,
    lastReviewedAt: prev?.lastReviewedAt ?? null,
    meaningCorrect: prev?.meaningCorrect ?? 0,
    meaningWrong: prev?.meaningWrong ?? 0,
    readingCorrect: prev?.readingCorrect ?? 0,
    readingWrong: prev?.readingWrong ?? 0,
    synonyms: patch.synonyms !== undefined ? patch.synonyms : prev?.synonyms,
    note: patch.note !== undefined ? patch.note : prev?.note,
  };
}

export function resurrectSrsItem(
  item: SrsItem,
  now: number = Date.now()
): SrsItem {
  return {
    ...item,
    stage: 1,
    nextReviewAt: new Date(now).toISOString(),
    streak: 0,
  };
}

export function getSrsTierCounts(
  srs: Record<string, SrsItem>
): Record<Exclude<SrsTier, 'novo'>, number> {
  const counts = {
    aprendiz: 0,
    guru: 0,
    mestre: 0,
    iluminado: 0,
    dominado: 0,
  };

  for (const item of Object.values(srs)) {
    const tier = SRS_STAGE_META[item.stage]?.tier;
    if (tier && tier !== 'novo') {
      counts[tier] += 1;
    }
  }

  return counts;
}

export interface ReviewForecast {
  dueNow: number;
  restOfToday: number;
  tomorrow: number;
  next7Days: number;
  nextReviewAt: string | null;
}

export function getReviewForecast(
  srs: Record<string, SrsItem>,
  now: number = Date.now()
): ReviewForecast {
  const startOfTomorrow = new Date(now);
  startOfTomorrow.setHours(24, 0, 0, 0);
  const endOfTodayMs = startOfTomorrow.getTime();
  const endOfTomorrowMs = endOfTodayMs + DAY;
  const endOfWeekMs = now + 7 * DAY;

  let dueNow = 0;
  let restOfToday = 0;
  let tomorrow = 0;
  let next7Days = 0;
  let earliestFutureMs: number | null = null;

  for (const item of Object.values(srs)) {
    if (item.stage <= 0 || item.stage >= 9 || !item.nextReviewAt) continue;
    const t = new Date(item.nextReviewAt).getTime();

    if (t <= now) {
      dueNow += 1;
    } else {
      if (earliestFutureMs === null || t < earliestFutureMs) {
        earliestFutureMs = t;
      }
      if (t < endOfTodayMs) {
        restOfToday += 1;
      } else if (t < endOfTomorrowMs) {
        tomorrow += 1;
      }
      if (t <= endOfWeekMs) {
        next7Days += 1;
      }
    }
  }

  return {
    dueNow,
    restOfToday,
    tomorrow,
    next7Days,
    nextReviewAt:
      earliestFutureMs !== null ? new Date(earliestFutureMs).toISOString() : null,
  };
}

export interface LeechInfo {
  item: SrsItem;
  entry: LexiconEntry;
  accuracy: number;
}

export function getLeechItems(
  srs: Record<string, SrsItem>,
  lexicon: Record<string, LexiconEntry>,
  limit = 12
): LeechInfo[] {
  const results: LeechInfo[] = [];

  for (const item of Object.values(srs)) {
    if (item.stage <= 0 || item.stage >= 9 || item.wrong < 2) continue;
    const entry = lexicon[item.entryId];
    if (!entry) continue;

    const total = item.correct + item.wrong;
    const accuracy = total > 0 ? Math.round((item.correct / total) * 100) : 0;
    if (accuracy < 75) {
      results.push({ item, entry, accuracy });
    }
  }

  return results
    .sort((a, b) => a.accuracy - b.accuracy || b.item.wrong - a.item.wrong)
    .slice(0, limit);
}

// === CHECAGEM DE RESPOSTAS DIGITADAS (ESTILO WANIKANI) ===

export type AnswerCheckStatus =
  | 'correct'
  | 'fuzzy'
  | 'wrong'
  | 'invalid_reading'
  | 'invalid_meaning'
  | 'empty';

export interface AnswerCheckResult {
  status: AnswerCheckStatus;
  normalizedInput: string;
  matchedTarget?: string;
}

function normalizeMeaningText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['’]/g, '')
    .replace(/[.,!?"]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const curr = [i];
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    prev = curr;
  }
  return prev[n];
}

function maxAllowedTypos(len: number): number {
  if (len <= 3) return 0;
  if (len <= 8) return 1;
  return 2;
}

export function extractAcceptedMeanings(
  significado: string,
  customSynonyms: string[] = []
): string[] {
  const candidates = new Set<string>();
  const rawParts = significado.split(/[;/]|,\s*(?![^()]*\))/);

  const pushCandidate = (raw: string) => {
    const clean = normalizeMeaningText(raw);
    if (!clean) return;
    candidates.add(clean);
    if (clean.startsWith('to ') && clean.length > 3) {
      candidates.add(clean.slice(3).trim());
    }
  };

  for (const part of rawParts) {
    const trimmed = part.trim();
    if (!trimmed) continue;

    // Versão sem explicações entre parênteses: ex. "to stop (breath)" -> "to stop"
    const withoutParens = trimmed.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
    pushCandidate(withoutParens);

    // Versão com parênteses curtos desembrulhados: ex. "(romantic) love" -> "romantic love"
    const parens = trimmed.match(/\(([^)]*)\)/g) ?? [];
    const onlyShortEnParens = parens.every(
      (p) => p.length <= 18 && !hasJapaneseChars(p)
    );
    if (parens.length > 0 && onlyShortEnParens) {
      pushCandidate(trimmed.replace(/[()]/g, ' '));
    }
  }

  for (const syn of customSynonyms) {
    pushCandidate(syn);
  }

  return Array.from(candidates);
}

export function checkMeaningAnswer(
  rawInput: string,
  entry: LexiconEntry,
  customSynonyms: string[] = []
): AnswerCheckResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { status: 'empty', normalizedInput: '' };
  }

  if (hasJapaneseChars(trimmed)) {
    return { status: 'invalid_meaning', normalizedInput: trimmed };
  }

  const normalized = normalizeMeaningText(trimmed);
  const withoutTo =
    normalized.startsWith('to ') && normalized.length > 3
      ? normalized.slice(3).trim()
      : normalized;

  const targets = extractAcceptedMeanings(entry.significado, customSynonyms);

  for (const target of targets) {
    if (normalized === target || withoutTo === target) {
      return {
        status: 'correct',
        normalizedInput: normalized,
        matchedTarget: target,
      };
    }
  }

  for (const target of targets) {
    const allowed = maxAllowedTypos(target.length);
    if (allowed === 0) continue;
    if (
      Math.abs(normalized.length - target.length) <= allowed &&
      levenshtein(normalized, target) <= allowed
    ) {
      return {
        status: 'fuzzy',
        normalizedInput: normalized,
        matchedTarget: target,
      };
    }
    if (
      withoutTo !== normalized &&
      Math.abs(withoutTo.length - target.length) <= allowed &&
      levenshtein(withoutTo, target) <= allowed
    ) {
      return {
        status: 'fuzzy',
        normalizedInput: withoutTo,
        matchedTarget: target,
      };
    }
  }

  return { status: 'wrong', normalizedInput: normalized };
}

export function checkReadingAnswer(
  rawInput: string,
  entry: LexiconEntry,
  altReadings: string[] = []
): AnswerCheckResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { status: 'empty', normalizedInput: '' };
  }

  const normalized = normalizeReading(trimmed);
  if (hasRemainingLatinLetters(normalized)) {
    return { status: 'invalid_reading', normalizedInput: normalized };
  }

  const accepted = new Set<string>([normalizeReading(entry.kana)]);
  for (const alt of altReadings) {
    if (alt) accepted.add(normalizeReading(alt));
  }

  // Aceita leitura fonética para partículas irregulares (は→わ, へ→え, を→お)
  if (entry.tipo === 'particle') {
    if (entry.kana === 'は' && entry.romaji === 'wa') accepted.add('わ');
    if (entry.kana === 'へ' && entry.romaji === 'e') accepted.add('え');
    if (entry.kana === 'を' && entry.romaji === 'wo') accepted.add('お');
  }

  if (accepted.has(normalized)) {
    return {
      status: 'correct',
      normalizedInput: normalized,
      matchedTarget: normalized,
    };
  }

  return { status: 'wrong', normalizedInput: normalized };
}

export function formatRelativeReviewTime(
  isoDate: string | null,
  now: number = Date.now()
): string {
  if (!isoDate) return 'Dominado';
  const diffMs = new Date(isoDate).getTime() - now;
  if (diffMs <= 0) return 'Agora';

  const mins = Math.round(diffMs / 60_000);
  if (mins < 60) return `em ${Math.max(1, mins)} min`;

  const hours = Math.round(diffMs / HOUR);
  if (hours < 24) return `em ${hours}h`;

  const days = Math.round(diffMs / DAY);
  if (days < 30) return `em ${days} ${days === 1 ? 'dia' : 'dias'}`;

  const months = Math.round(days / 30);
  return `em ${months} ${months === 1 ? 'mês' : 'meses'}`;
}

export function speakJapanese(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ja-JP';
    utterance.rate = 0.92;
    const jpVoice = window.speechSynthesis
      .getVoices()
      .find((v) => v.lang.toLowerCase().startsWith('ja'));
    if (jpVoice) utterance.voice = jpVoice;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignora caso o navegador bloqueie síntese de fala
  }
}

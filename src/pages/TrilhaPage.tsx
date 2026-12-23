import { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  GraduationCap,
  HelpCircle,
  Lightbulb,
  Music2,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { catalog } from '../data/catalog';
import type {
  EnrichedSong,
  GrammarLesson,
  LessonExercise,
  LessonModuleId,
  LessonProgress,
  LexiconEntry,
  LyricLine,
} from '../types';

interface TrilhaPageProps {
  lessonsProgress: Record<string, LessonProgress>;
  cadernoIds: string[];
  selectedLessonId: string | null;
  lessonTab: 'conteudo' | 'quiz';
  onOpenLesson: (lessonId: string, initialTab?: 'conteudo' | 'quiz') => void;
  onCloseLesson: () => void;
  onChangeLessonTab: (tab: 'conteudo' | 'quiz') => void;
  onCompleteLesson: (lessonId: string, scorePercent: number) => void;
  onToggleCaderno: (entryId: string) => void;
  onSelectSong: (songId: string) => void;
}

interface ModuleMeta {
  id: LessonModuleId;
  orderLabel: string;
  title: string;
  description: string;
  taeKimChapter: string;
}

const MODULES: ModuleMeta[] = [
  {
    id: 'basica',
    orderLabel: 'Módulo 1',
    title: 'Gramática Básica',
    description:
      'Cópula だ, partículas centrais, adjetivos, verbos, negativo, passado, transitividade, orações relativas e advérbios.',
    taeKimChapter: 'Cap. 3',
  },
  {
    id: 'essencial',
    orderLabel: 'Módulo 2',
    title: 'Gramática Essencial',
    description:
      'Forma polida (です/ます), perguntas, forma -te e auxiliares, potencial, condicionais, obrigação, volitivo, citações e pedidos.',
    taeKimChapter: 'Cap. 4',
  },
  {
    id: 'especial',
    orderLabel: 'Módulo 3',
    title: 'Expressões Especiais',
    description:
      'Causativa e passiva, keigo, 〜てしまう, graus de certeza, quantidades, aparência/boatos, comparações, 〜ず e ながら.',
    taeKimChapter: 'Cap. 5',
  },
  {
    id: 'avancada',
    orderLabel: 'Módulo 4',
    title: 'Tópicos Avançados',
    description:
      'Estruturas formais (である), expectativa (はず/べき), さえ/すら, ざるを得ない, 〜がち/つつ e volitivo avançado.',
    taeKimChapter: 'Cap. 6',
  },
];

// ==========================================================
// CONVERSOR ROMAJI → HIRAGANA (IME EM TEMPO REAL)
// ==========================================================
const ROMAJI_TO_HIRAGANA: Record<string, string> = {
  ltsu: 'っ',
  xtsu: 'っ',
  kya: 'きゃ',
  kyu: 'きゅ',
  kyo: 'きょ',
  sha: 'しゃ',
  shu: 'しゅ',
  sho: 'しょ',
  sya: 'しゃ',
  syu: 'しゅ',
  syo: 'しょ',
  cha: 'ちゃ',
  chu: 'ちゅ',
  cho: 'ちょ',
  tya: 'ちゃ',
  tyu: 'ちゅ',
  tyo: 'ちょ',
  cya: 'ちゃ',
  cyu: 'ちゅ',
  cyo: 'ちょ',
  nya: 'にゃ',
  nyu: 'にゅ',
  nyo: 'にょ',
  hya: 'ひゃ',
  hyu: 'ひゅ',
  hyo: 'ひょ',
  mya: 'みゃ',
  myu: 'みゅ',
  myo: 'みょ',
  rya: 'りゃ',
  ryu: 'りゅ',
  ryo: 'りょ',
  gya: 'ぎゃ',
  gyu: 'ぎゅ',
  gyo: 'ぎょ',
  jya: 'じゃ',
  jyu: 'じゅ',
  jyo: 'じょ',
  zya: 'じゃ',
  zyu: 'じゅ',
  zyo: 'じょ',
  bya: 'びゃ',
  byu: 'びゅ',
  byo: 'びょ',
  pya: 'ぴゃ',
  pyu: 'ぴゅ',
  pyo: 'ぴょ',
  dya: 'ぢゃ',
  dyu: 'ぢゅ',
  dyo: 'ぢょ',
  shi: 'し',
  chi: 'ち',
  tsu: 'つ',
  dzu: 'づ',
  lya: 'ゃ',
  lyu: 'ゅ',
  lyo: 'ょ',
  ltu: 'っ',
  xya: 'ゃ',
  xyu: 'ゅ',
  xyo: 'ょ',
  xtu: 'っ',
  ka: 'か',
  ki: 'き',
  ku: 'く',
  ke: 'け',
  ko: 'こ',
  sa: 'さ',
  si: 'し',
  su: 'す',
  se: 'せ',
  so: 'そ',
  ta: 'た',
  ti: 'ち',
  tu: 'つ',
  te: 'て',
  to: 'と',
  na: 'な',
  ni: 'に',
  nu: 'ぬ',
  ne: 'ね',
  no: 'の',
  ha: 'は',
  hi: 'ひ',
  fu: 'ふ',
  hu: 'ふ',
  he: 'へ',
  ho: 'ほ',
  ma: 'ま',
  mi: 'み',
  mu: 'む',
  me: 'め',
  mo: 'も',
  ya: 'や',
  yu: 'ゆ',
  yo: 'よ',
  ra: 'ら',
  ri: 'り',
  ru: 'る',
  re: 'れ',
  ro: 'ろ',
  wa: 'わ',
  wo: 'を',
  ga: 'が',
  gi: 'ぎ',
  gu: 'ぐ',
  ge: 'げ',
  go: 'ご',
  za: 'ざ',
  zi: 'じ',
  ji: 'じ',
  zu: 'ず',
  ze: 'ぜ',
  zo: 'ぞ',
  da: 'だ',
  di: 'ぢ',
  du: 'づ',
  de: 'で',
  do: 'ど',
  ba: 'ば',
  bi: 'び',
  bu: 'ぶ',
  be: 'べ',
  bo: 'ぼ',
  pa: 'ぱ',
  pi: 'ぴ',
  pu: 'ぷ',
  pe: 'ぺ',
  po: 'ぽ',
  ja: 'じゃ',
  ju: 'じゅ',
  jo: 'じょ',
  la: 'ぁ',
  li: 'ぃ',
  lu: 'ぅ',
  le: 'ぇ',
  lo: 'ぉ',
  xa: 'ぁ',
  xi: 'ぃ',
  xu: 'ぅ',
  xe: 'ぇ',
  xo: 'ぉ',
  nn: 'ん',
  "n'": 'ん',
  a: 'あ',
  i: 'い',
  u: 'う',
  e: 'え',
  o: 'お',
};

const VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);
const SOKUON_CONSONANTS = new Set([
  'b',
  'c',
  'd',
  'f',
  'g',
  'h',
  'j',
  'k',
  'l',
  'm',
  'p',
  'q',
  'r',
  's',
  't',
  'v',
  'w',
  'x',
  'z',
]);
const KANJI_RE = /[\u4e00-\u9faf\u3400-\u4dbf\u3005]/;

function convertLatinChunk(chunk: string, isFinal: boolean): string {
  const s = chunk.toLowerCase();
  let out = '';
  let i = 0;

  while (i < s.length) {
    let matched = false;
    for (const len of [4, 3, 2]) {
      if (i + len <= s.length) {
        const sub = s.slice(i, i + len);
        if (ROMAJI_TO_HIRAGANA[sub]) {
          out += ROMAJI_TO_HIRAGANA[sub];
          i += len;
          matched = true;
          break;
        }
      }
    }
    if (matched) continue;

    const ch = s[i];
    if (ROMAJI_TO_HIRAGANA[ch]) {
      out += ROMAJI_TO_HIRAGANA[ch];
      i += 1;
      continue;
    }

    if (ch === 'n') {
      if (i + 1 < s.length) {
        const nxt = s[i + 1];
        if (!VOWELS.has(nxt) && nxt !== 'y' && nxt !== 'n') {
          out += 'ん';
          i += 1;
          continue;
        }
      } else if (isFinal) {
        out += 'ん';
        i += 1;
        continue;
      }
    }

    if (i + 1 < s.length) {
      const nxt = s[i + 1];
      if (
        (ch === nxt && SOKUON_CONSONANTS.has(ch)) ||
        (ch === 't' && s.slice(i, i + 3) === 'tch')
      ) {
        out += 'っ';
        i += 1;
        continue;
      }
    }

    out += chunk[i];
    i += 1;
  }

  return out;
}

function romajiToHiragana(text: string, isFinal = false): string {
  return text.replace(/[A-Za-z']+/g, (chunk) =>
    convertLatinChunk(chunk, isFinal)
  );
}

// ==========================================================
// SUGESTÕES DE KANJI (ESTILO IME, SEM DAR SPOILER DA RESPOSTA)
// ==========================================================
interface KanjiCandidate {
  kanji: string;
  kana: string;
  alwaysVisible: boolean;
}

function extractKanjiStem(
  word: string,
  reading: string
): { kanji: string; kana: string } | null {
  if (!KANJI_RE.test(word)) return null;
  let wEnd = word.length;
  let rEnd = reading.length;
  while (wEnd > 0 && rEnd > 0 && word[wEnd - 1] === reading[rEnd - 1]) {
    wEnd -= 1;
    rEnd -= 1;
  }
  const kanji = word.slice(0, wEnd);
  const kana = reading.slice(0, rEnd);
  if (!kanji || !kana || !KANJI_RE.test(kanji)) return null;
  return { kanji, kana };
}

function getKanjiCandidatesForExercise(
  exercise: Extract<LessonExercise, { type: 'conjugation' }>,
  lesson: GrammarLesson,
  currentInput: string
): KanjiCandidate[] {
  const result: KanjiCandidate[] = [];
  const seen = new Set<string>();

  function pushCandidate(
    kanji: string,
    kana: string,
    alwaysVisible: boolean
  ) {
    const key = `${kanji}|${kana}`;
    if (seen.has(key)) return;
    seen.add(key);
    result.push({ kanji, kana, alwaysVisible });
  }

  // 1. Radical da própria palavra-base (sempre visível, pois já está no enunciado)
  const baseStem = extractKanjiStem(exercise.baseWord, exercise.reading);
  if (baseStem) {
    pushCandidate(baseStem.kanji, baseStem.kana, true);
  }

  // 2. Radicais alternativos nas respostas aceitas (ex.: いい → 良/よ),
  // revelados APENAS quando o usuário já digitou o kana correspondente (sem spoiler)
  const kanjiAnswers = exercise.acceptedAnswers.filter((a) => KANJI_RE.test(a));
  const kanaAnswers = exercise.acceptedAnswers.filter((a) => !KANJI_RE.test(a));
  for (const ka of kanjiAnswers) {
    for (const na of kanaAnswers) {
      const stem = extractKanjiStem(ka, na);
      if (stem) {
        pushCandidate(stem.kanji, stem.kana, false);
      }
    }
  }

  // 3. Vocabulário da lição e léxico do catálogo (aparecem se o kana digitado bater)
  if (currentInput.length >= 2) {
    for (const item of lesson.vocabPreview ?? []) {
      const stem = extractKanjiStem(item.jp, item.kana);
      if (stem && stem.kana.length >= 2) {
        pushCandidate(stem.kanji, stem.kana, false);
      }
    }
    for (const entry of Object.values(catalog.lexicon)) {
      if (entry.tipo !== 'vocab') continue;
      const stem = extractKanjiStem(entry.lema, entry.kana);
      if (stem && stem.kana.length >= 2) {
        pushCandidate(stem.kanji, stem.kana, false);
      }
    }
  }

  return result
    .filter(
      (cand) =>
        cand.alwaysVisible ||
        currentInput.includes(cand.kana) ||
        currentInput.includes(cand.kanji)
    )
    .slice(0, 5);
}

interface SongOccurrence {
  song: EnrichedSong;
  line: LyricLine;
  matchedEntryIds: Set<string>;
}

function normalizeAnswer(value: string): string {
  return value
    .trim()
    .replace(/[\s　。、.!?！？「」『』]/g, '')
    .toLowerCase();
}

function findSongOccurrences(
  relatedEntryIds: string[],
  limit = 5
): SongOccurrence[] {
  if (relatedEntryIds.length === 0) return [];
  const targetSet = new Set(relatedEntryIds);
  const results: SongOccurrence[] = [];
  const perSongCount: Record<string, number> = {};

  for (const song of catalog.songs) {
    for (const line of song.linhas) {
      const matched = new Set<string>();
      for (const token of line.tokens) {
        if (token.entryId && targetSet.has(token.entryId)) {
          matched.add(token.entryId);
        }
      }
      if (matched.size > 0) {
        const countForSong = perSongCount[song.id] ?? 0;
        if (countForSong >= 2) continue;
        perSongCount[song.id] = countForSong + 1;
        results.push({ song, line, matchedEntryIds: matched });
        if (results.length >= limit) return results;
      }
    }
  }

  return results;
}

interface LessonQuizViewProps {
  lesson: GrammarLesson;
  bestScore?: number;
  hasNextLesson: boolean;
  onFinish: (scorePercent: number) => void;
  onBackToLesson: () => void;
  onNextLesson: () => void;
  onBackToTrack: () => void;
}

function LessonQuizView({
  lesson,
  bestScore,
  hasNextLesson,
  onFinish,
  onBackToLesson,
  onNextLesson,
  onBackToTrack,
}: LessonQuizViewProps) {
  const exercises = lesson.exercises;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [finishedScore, setFinishedScore] = useState<number | null>(null);

  // Estados específicos por tipo de questão
  const [selectedOptionIndex, setSelectedOptionIndex] = useState<number | null>(
    null
  );
  const [selectedBlank, setSelectedBlank] = useState<string | null>(null);
  const [typedAnswer, setTypedAnswer] = useState('');
  const [builtIndices, setBuiltIndices] = useState<number[]>([]);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const isComposingRef = useRef(false);

  const exercise: LessonExercise | undefined = exercises[currentIndex];

  const kanjiCandidates = useMemo(() => {
    if (!exercise || exercise.type !== 'conjugation') return [];
    return getKanjiCandidatesForExercise(exercise, lesson, typedAnswer);
  }, [exercise, lesson, typedAnswer]);

  function resetQuestionInputs() {
    setIsSubmitted(false);
    setIsCorrect(false);
    setSelectedOptionIndex(null);
    setSelectedBlank(null);
    setTypedAnswer('');
    setBuiltIndices([]);
  }

  function restartQuiz() {
    setCurrentIndex(0);
    setCorrectCount(0);
    setFinishedScore(null);
    resetQuestionInputs();
  }

  function submitResult(correct: boolean) {
    setIsSubmitted(true);
    setIsCorrect(correct);
    if (correct) {
      setCorrectCount((prev) => prev + 1);
    }
  }

  function handleCheckMultipleChoice(idx: number) {
    if (isSubmitted || !exercise || exercise.type !== 'multiple-choice') return;
    setSelectedOptionIndex(idx);
    submitResult(idx === exercise.correctIndex);
  }

  function handleCheckFillBlank(option: string) {
    if (isSubmitted || !exercise || exercise.type !== 'fill-blank') return;
    setSelectedBlank(option);
    submitResult(option === exercise.correctAnswer);
  }

  function handleTypingChange(rawValue: string) {
    if (isComposingRef.current) {
      setTypedAnswer(rawValue);
      return;
    }
    setTypedAnswer(romajiToHiragana(rawValue, false));
  }

  function handleApplyKanjiCandidate(cand: KanjiCandidate) {
    if (isSubmitted) return;
    setTypedAnswer((prev) => {
      const converted = romajiToHiragana(prev, false);
      if (converted.includes(cand.kanji)) {
        return converted.replace(cand.kanji, cand.kana);
      }
      const idx = converted.indexOf(cand.kana);
      if (idx !== -1) {
        return (
          converted.slice(0, idx) +
          cand.kanji +
          converted.slice(idx + cand.kana.length)
        );
      }
      return converted + cand.kanji;
    });
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function handleCheckConjugation(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitted || !exercise || exercise.type !== 'conjugation') return;
    const finalized = romajiToHiragana(typedAnswer, true);
    if (!finalized.trim()) return;
    setTypedAnswer(finalized);
    const normalized = normalizeAnswer(finalized);
    const ok = exercise.acceptedAnswers.some(
      (ans) => normalizeAnswer(ans) === normalized
    );
    submitResult(ok);
  }

  function handleTogglePiece(pieceIndex: number) {
    if (isSubmitted) return;
    setBuiltIndices((prev) =>
      prev.includes(pieceIndex)
        ? prev.filter((i) => i !== pieceIndex)
        : [...prev, pieceIndex]
    );
  }

  function handleCheckSentenceBuild() {
    if (isSubmitted || !exercise || exercise.type !== 'sentence-build') return;
    if (builtIndices.length !== exercise.pieces.length) return;
    const built = builtIndices.map((idx) => exercise.pieces[idx]).join('');
    const expected = exercise.correctOrder.join('');
    submitResult(built === expected);
  }

  function handleNextQuestion() {
    if (currentIndex + 1 < exercises.length) {
      setCurrentIndex((prev) => prev + 1);
      resetQuestionInputs();
      return;
    }

    const scorePercent =
      exercises.length > 0
        ? Math.round((correctCount / exercises.length) * 100)
        : 100;
    setFinishedScore(scorePercent);
    onFinish(scorePercent);
  }

  if (exercises.length === 0) {
    return (
      <div className="w-full rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/60 p-8 text-center text-sm text-zinc-400">
        Esta lição ainda não possui exercícios cadastrados.
      </div>
    );
  }

  if (finishedScore !== null) {
    const passed = finishedScore >= 70;
    const finalBest = Math.max(bestScore ?? 0, finishedScore);

    return (
      <div className="w-full rounded-3xl border border-zinc-800 bg-zinc-900 p-6 text-center sm:p-8">
        <div
          className={`mx-auto flex h-16 w-16 items-center justify-center rounded-2xl ${
            passed
              ? 'bg-emerald-500/15 text-emerald-400'
              : 'bg-amber-500/15 text-amber-400'
          }`}
        >
          <Trophy className="h-8 w-8" />
        </div>

        <h2 className="mt-4 text-2xl font-extrabold text-zinc-50">
          {passed ? 'Lição concluída!' : 'Quase lá — vale tentar de novo'}
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          Você acertou <strong className="text-zinc-100">{correctCount}</strong>{' '}
          de <strong className="text-zinc-100">{exercises.length}</strong>{' '}
          questões ({finishedScore}%).
          {passed
            ? ' Progresso salvo na sua trilha!'
            : ' Acerte pelo menos 70% para marcar a lição como concluída.'}
        </p>

        <div className="mx-auto mt-5 flex max-w-xs items-center justify-center gap-4 rounded-2xl border border-zinc-800 bg-zinc-950/70 px-4 py-3 text-xs">
          <div>
            <span className="block text-zinc-500">Nota atual</span>
            <span className="text-base font-extrabold text-zinc-100">
              {finishedScore}%
            </span>
          </div>
          <div className="h-7 w-px bg-zinc-800" />
          <div>
            <span className="block text-zinc-500">Melhor nota</span>
            <span className="text-base font-extrabold text-rose-400">
              {finalBest}%
            </span>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={restartQuiz}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-xs font-semibold text-zinc-200 transition-colors hover:bg-zinc-700"
          >
            <RotateCcw className="h-4 w-4" />
            Refazer quiz
          </button>

          <button
            type="button"
            onClick={onBackToLesson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-xs font-semibold text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100"
          >
            <BookOpen className="h-4 w-4" />
            Revisar lição
          </button>

          {hasNextLesson ? (
            <button
              type="button"
              onClick={onNextLesson}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-rose-600"
            >
              Próxima lição
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onBackToTrack}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-rose-600"
            >
              Voltar para a trilha
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!exercise) return null;

  const progressPercent = Math.round(
    ((currentIndex + (isSubmitted ? 1 : 0)) / exercises.length) * 100
  );

  const typeLabel: Record<LessonExercise['type'], string> = {
    'multiple-choice': 'Múltipla escolha',
    'fill-blank': 'Complete a lacuna',
    conjugation: 'Conjugação',
    'sentence-build': 'Monte a frase',
  };

  return (
    <div className="w-full space-y-3">
      {/* Barra de progresso do quiz */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-zinc-400">
          <span>
            Questão <strong className="text-zinc-100">{currentIndex + 1}</strong>{' '}
            de {exercises.length} · {typeLabel[exercise.type]}
          </span>
          <span>
            Acertos:{' '}
            <strong className="text-emerald-400">{correctCount}</strong>
          </span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-rose-500 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Card da questão */}
      <div className="rounded-3xl border border-zinc-800 bg-zinc-900 p-4 sm:p-5">
        <h3 className="text-center text-base font-bold text-zinc-100 sm:text-[17px]">
          {exercise.prompt}
        </h3>

        {/* === MULTIPLE CHOICE === */}
        {exercise.type === 'multiple-choice' && (
          <div className="mt-4 space-y-2">
            {exercise.sentenceJp && (
              <div className="mb-3 rounded-2xl border border-zinc-800 bg-zinc-950 p-3 text-center text-lg font-bold text-zinc-100 sm:text-xl">
                {exercise.sentenceJp}
              </div>
            )}
            {exercise.options.map((opt, idx) => {
              const isSelected = selectedOptionIndex === idx;
              const isRight = idx === exercise.correctIndex;

              let btnClass =
                'border-zinc-800 bg-zinc-950/70 text-zinc-200 hover:border-rose-500/50 hover:bg-zinc-800/80';
              if (isSubmitted) {
                if (isRight) {
                  btnClass =
                    'border-emerald-500/60 bg-emerald-500/15 text-emerald-200';
                } else if (isSelected && !isRight) {
                  btnClass = 'border-red-500/60 bg-red-500/15 text-red-200';
                } else {
                  btnClass =
                    'border-zinc-800/70 bg-zinc-950/40 text-zinc-500 opacity-70';
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isSubmitted}
                  onClick={() => handleCheckMultipleChoice(idx)}
                  className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-2.5 text-left text-sm font-medium transition-colors ${btnClass}`}
                >
                  <span>{opt}</span>
                  {isSubmitted && isRight && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  )}
                  {isSubmitted && isSelected && !isRight && (
                    <XCircle className="h-4 w-4 shrink-0 text-red-400" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* === FILL BLANK === */}
        {exercise.type === 'fill-blank' && (
          <div className="mt-4 space-y-3">
            <div className="rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-3.5 text-center text-xl font-bold tracking-wide text-zinc-100 sm:text-2xl">
              <span>{exercise.before}</span>
              <span
                className={`mx-1.5 inline-block min-w-14 rounded-xl border-2 px-3 py-0.5 align-middle text-lg ${
                  !isSubmitted
                    ? 'border-dashed border-rose-500/60 bg-rose-500/10 text-rose-300'
                    : isCorrect
                      ? 'border-emerald-500/70 bg-emerald-500/15 text-emerald-300'
                      : 'border-red-500/70 bg-red-500/15 text-red-300'
                }`}
              >
                {selectedBlank ?? '___'}
              </span>
              <span>{exercise.after}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {exercise.options.map((opt) => {
                const isSelected = selectedBlank === opt;
                const isRight = opt === exercise.correctAnswer;

                let btnClass =
                  'border-zinc-800 bg-zinc-950 text-zinc-100 hover:border-rose-500/60 hover:bg-rose-500/10';
                if (isSubmitted) {
                  if (isRight) {
                    btnClass =
                      'border-emerald-500/60 bg-emerald-500/15 text-emerald-200';
                  } else if (isSelected && !isRight) {
                    btnClass = 'border-red-500/60 bg-red-500/15 text-red-200';
                  } else {
                    btnClass =
                      'border-zinc-800/60 bg-zinc-950/40 text-zinc-500 opacity-60';
                  }
                }

                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={isSubmitted}
                    onClick={() => handleCheckFillBlank(opt)}
                    className={`rounded-2xl border py-2.5 text-center text-base font-bold transition-colors ${btnClass}`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* === CONJUGATION === */}
        {exercise.type === 'conjugation' && (
          <form
            key={currentIndex}
            onSubmit={handleCheckConjugation}
            className="mt-4 space-y-2.5"
          >
            <div className="flex items-baseline justify-center gap-2.5 rounded-2xl border border-zinc-800 bg-zinc-950 px-4 py-2.5 text-center">
              <span className="text-2xl font-extrabold text-zinc-100">
                {exercise.baseWord}
              </span>
              {exercise.reading !== exercise.baseWord && (
                <span className="text-xs font-medium text-zinc-400">
                  ({exercise.reading})
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <input
                  ref={inputRef}
                  type="text"
                  value={typedAnswer}
                  onChange={(e) => handleTypingChange(e.target.value)}
                  onCompositionStart={() => {
                    isComposingRef.current = true;
                  }}
                  onCompositionEnd={(e) => {
                    isComposingRef.current = false;
                    setTypedAnswer(e.currentTarget.value);
                  }}
                  disabled={isSubmitted}
                  autoFocus
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="Digite em romaji (converte p/ kana automaticamente)..."
                  className="w-full rounded-2xl border border-zinc-800 bg-zinc-950 py-2.5 pr-12 pl-4 text-center text-base font-medium text-zinc-100 placeholder:text-zinc-500 focus:border-rose-500/60 focus:outline-none disabled:opacity-75"
                />
                <span
                  title="Conversão automática de romaji para hiragana"
                  className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-0.5 text-[11px] font-bold text-rose-400"
                >
                  あ
                </span>
              </div>
              {!isSubmitted && (
                <button
                  type="submit"
                  disabled={!typedAnswer.trim()}
                  className="rounded-2xl bg-rose-500 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Verificar
                </button>
              )}
            </div>

            {/* Sugestões de kanji clicáveis (estilo IME) */}
            {!isSubmitted && kanjiCandidates.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <span className="text-[11px] font-medium text-zinc-500">
                  Kanji:
                </span>
                {kanjiCandidates.map((cand) => {
                  const isApplied = typedAnswer.includes(cand.kanji);
                  const matchesTypedKana =
                    !isApplied && typedAnswer.includes(cand.kana);

                  return (
                    <button
                      key={`${cand.kanji}-${cand.kana}`}
                      type="button"
                      onClick={() => handleApplyKanjiCandidate(cand)}
                      title={
                        isApplied
                          ? `Voltar "${cand.kanji}" para "${cand.kana}"`
                          : matchesTypedKana
                            ? `Converter "${cand.kana}" em "${cand.kanji}"`
                            : `Inserir "${cand.kanji}"`
                      }
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-semibold transition-all ${
                        isApplied
                          ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/20'
                          : matchesTypedKana
                            ? 'border-rose-500/60 bg-rose-500/15 text-rose-100 shadow-sm shadow-rose-950/40 hover:bg-rose-500/25'
                            : 'border-zinc-800 bg-zinc-950 text-zinc-200 hover:border-rose-500/40 hover:bg-zinc-800'
                      }`}
                    >
                      <span className="text-sm font-bold">{cand.kanji}</span>
                      <span className="text-[11px] text-zinc-400">
                        {cand.kana}
                      </span>
                      {isApplied && (
                        <Check className="h-3 w-3 text-emerald-400" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </form>
        )}

        {/* === SENTENCE BUILD === */}
        {exercise.type === 'sentence-build' && (
          <div className="mt-4 space-y-3">
            <div className="min-h-14 rounded-2xl border-2 border-dashed border-zinc-800 bg-zinc-950 p-2.5">
              {builtIndices.length === 0 ? (
                <p className="py-1.5 text-center text-xs text-zinc-500">
                  Clique nos blocos abaixo na ordem correta para montar a frase
                </p>
              ) : (
                <div className="flex flex-wrap justify-center gap-2">
                  {builtIndices.map((pieceIdx) => (
                    <button
                      key={pieceIdx}
                      type="button"
                      disabled={isSubmitted}
                      onClick={() => handleTogglePiece(pieceIdx)}
                      className={`rounded-xl border px-3.5 py-1.5 text-base font-bold transition-colors ${
                        !isSubmitted
                          ? 'border-rose-500/50 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                          : isCorrect
                            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                            : 'border-red-500/50 bg-red-500/15 text-red-200'
                      }`}
                    >
                      {exercise.pieces[pieceIdx]}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              {exercise.pieces.map((piece, idx) => {
                const used = builtIndices.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={isSubmitted || used}
                    onClick={() => handleTogglePiece(idx)}
                    className={`rounded-xl border px-3.5 py-1.5 text-base font-bold transition-all ${
                      used
                        ? 'border-zinc-800/60 bg-zinc-950/40 text-zinc-600 opacity-40'
                        : 'border-zinc-700 bg-zinc-800 text-zinc-100 hover:border-rose-500/60 hover:bg-zinc-700'
                    }`}
                  >
                    {piece}
                  </button>
                );
              })}
            </div>

            {!isSubmitted && (
              <div className="flex justify-center gap-2">
                {builtIndices.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setBuiltIndices([])}
                    className="rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-zinc-400 hover:text-zinc-200"
                  >
                    Limpar
                  </button>
                )}
                <button
                  type="button"
                  disabled={builtIndices.length !== exercise.pieces.length}
                  onClick={handleCheckSentenceBuild}
                  className="rounded-xl bg-rose-500 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Verificar ordem
                </button>
              </div>
            )}
          </div>
        )}

        {/* === FEEDBACK === */}
        {isSubmitted && (
          <div
            className={`mt-4 flex flex-col gap-3 rounded-2xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
              isCorrect
                ? 'border-emerald-500/40 bg-emerald-500/10'
                : 'border-red-500/40 bg-red-500/10'
            }`}
          >
            <div className="flex min-w-0 items-start gap-2.5">
              {isCorrect ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              ) : (
                <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
              )}
              <div className="min-w-0 text-sm">
                <p
                  className={`font-bold ${
                    isCorrect ? 'text-emerald-300' : 'text-red-300'
                  }`}
                >
                  {isCorrect ? 'Correto!' : 'Não foi dessa vez'}
                </p>
                {!isCorrect && exercise.type === 'conjugation' && (
                  <p className="mt-0.5 text-xs text-zinc-300">
                    Resposta aceita:{' '}
                    <strong className="text-emerald-300">
                      {exercise.acceptedAnswers.join(' / ')}
                    </strong>
                  </p>
                )}
                {!isCorrect && exercise.type === 'sentence-build' && (
                  <p className="mt-0.5 text-xs text-zinc-300">
                    Ordem correta:{' '}
                    <strong className="text-emerald-300">
                      {exercise.correctOrder.join(' ')}
                    </strong>
                  </p>
                )}
                <p className="mt-1 text-xs leading-relaxed text-zinc-200">
                  {exercise.explanation}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleNextQuestion}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 self-end rounded-xl bg-zinc-100 px-4 py-2 text-xs font-bold text-zinc-950 transition-colors hover:bg-white sm:self-center"
            >
              {currentIndex + 1 < exercises.length
                ? 'Próxima questão'
                : 'Ver resultado'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function TrilhaPage({
  lessonsProgress,
  cadernoIds,
  selectedLessonId,
  lessonTab,
  onOpenLesson,
  onCloseLesson,
  onChangeLessonTab,
  onCompleteLesson,
  onToggleCaderno,
  onSelectSong,
}: TrilhaPageProps) {

  const cadernoSet = useMemo(() => new Set(cadernoIds), [cadernoIds]);

  const totalLessons = catalog.lessons.length;
  const completedCount = useMemo(
    () =>
      catalog.lessons.filter((l) => lessonsProgress[l.id]?.completed).length,
    [lessonsProgress]
  );

  const nextRecommendedLesson = useMemo<GrammarLesson | null>(() => {
    return (
      catalog.lessons.find((l) => !lessonsProgress[l.id]?.completed) ??
      catalog.lessons[0] ??
      null
    );
  }, [lessonsProgress]);

  const activeLesson = selectedLessonId
    ? catalog.lessonsById[selectedLessonId] ?? null
    : null;

  const activeLessonIndex = useMemo(() => {
    if (!activeLesson) return -1;
    return catalog.lessons.findIndex((l) => l.id === activeLesson.id);
  }, [activeLesson]);

  const prevLesson =
    activeLessonIndex > 0 ? catalog.lessons[activeLessonIndex - 1] : null;
  const nextLesson =
    activeLessonIndex >= 0 && activeLessonIndex + 1 < catalog.lessons.length
      ? catalog.lessons[activeLessonIndex + 1]
      : null;

  const relatedEntries = useMemo<LexiconEntry[]>(() => {
    if (!activeLesson?.relatedEntryIds) return [];
    return activeLesson.relatedEntryIds
      .map((id) => catalog.lexicon[id])
      .filter((entry): entry is LexiconEntry => Boolean(entry));
  }, [activeLesson]);

  const songOccurrences = useMemo<SongOccurrence[]>(() => {
    if (!activeLesson?.relatedEntryIds) return [];
    return findSongOccurrences(activeLesson.relatedEntryIds, 5);
  }, [activeLesson]);

  function openLesson(
    lessonId: string,
    initialTab: 'conteudo' | 'quiz' = 'conteudo'
  ) {
    onOpenLesson(lessonId, initialTab);
  }

  // ========================================================
  // VISÃO DETALHADA DA LIÇÃO / QUIZ
  // ========================================================
  if (activeLesson) {
    const progress = lessonsProgress[activeLesson.id];
    const moduleMeta = MODULES.find((m) => m.id === activeLesson.moduleId);
    const isQuizMode = lessonTab === 'quiz';

    return (
      <div
        className={`mx-auto flex w-full flex-col px-4 sm:px-6 ${
          isQuizMode
            ? 'max-w-3xl space-y-3 py-3 sm:py-4'
            : 'max-w-4xl space-y-6 py-5 sm:py-6'
        }`}
      >
        {/* Topo da lição (1 linha compacta no modo Quiz) */}
        {isQuizMode ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onCloseLesson()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Voltar para a trilha</span>
              <span className="sm:hidden">Voltar</span>
            </button>

            <h1 className="order-3 w-full truncate text-center text-sm font-bold text-zinc-100 sm:order-2 sm:w-auto sm:flex-1 sm:px-3 sm:text-base">
              {activeLesson.order}. {activeLesson.title}
            </h1>

            <div className="order-2 inline-flex shrink-0 rounded-xl border border-zinc-800 bg-zinc-900 p-0.5 sm:order-3">
              <button
                type="button"
                onClick={() => onChangeLessonTab('conteudo')}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold text-zinc-400 transition-colors hover:text-zinc-100"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Lição
              </button>
              <button
                type="button"
                onClick={() => onChangeLessonTab('quiz')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-bold text-white transition-colors"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                Quiz ({activeLesson.exercises.length})
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onCloseLesson()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-300 transition-colors hover:border-zinc-700 hover:text-zinc-100"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Voltar para a trilha
              </button>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                {moduleMeta && (
                  <span className="rounded-full border border-zinc-800 bg-zinc-900 px-2.5 py-1 font-semibold text-zinc-300">
                    {moduleMeta.orderLabel} · {moduleMeta.title}
                  </span>
                )}
                {activeLesson.taeKimRef && (
                  <span className="rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 font-semibold text-rose-300">
                    Tae Kim {activeLesson.taeKimRef}
                  </span>
                )}
                {progress?.completed && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Concluída ({progress.bestScore}%)
                  </span>
                )}
              </div>
            </div>

            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-zinc-50 sm:text-3xl">
                {activeLesson.order}. {activeLesson.title}
              </h1>
              <p className="mt-1 text-sm text-zinc-400">
                {activeLesson.subtitle}
              </p>
            </div>

            {/* Abas Lição / Quiz */}
            <div>
              <div className="inline-flex rounded-2xl border border-zinc-800 bg-zinc-900 p-1">
                <button
                  type="button"
                  onClick={() => onChangeLessonTab('conteudo')}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white transition-colors"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Lição
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLessonTab('quiz')}
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-zinc-400 transition-colors hover:text-zinc-100"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  Quiz ({activeLesson.exercises.length})
                </button>
              </div>
            </div>
          </div>
        )}

        {isQuizMode ? (
          <LessonQuizView
            key={activeLesson.id}
            lesson={activeLesson}
            bestScore={progress?.bestScore}
            hasNextLesson={Boolean(nextLesson)}
            onFinish={(score) => onCompleteLesson(activeLesson.id, score)}
            onBackToLesson={() => onChangeLessonTab('conteudo')}
            onNextLesson={() => {
              if (nextLesson) openLesson(nextLesson.id, 'conteudo');
            }}
            onBackToTrack={() => onCloseLesson()}
          />
        ) : (
          <div className="space-y-6">
            {/* Mini-vocabulário (Tae Kim) */}
            {activeLesson.vocabPreview &&
              activeLesson.vocabPreview.length > 0 && (
                <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
                  <div className="mb-3 flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-rose-400" />
                    <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-200">
                      Vocabulário da lição
                    </h2>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {activeLesson.vocabPreview.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-baseline justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-950/70 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <span className="text-sm font-bold text-zinc-100">
                            {item.jp}
                          </span>
                          <span className="ml-2 text-xs text-zinc-400">
                            {item.kana} ({item.romaji})
                          </span>
                        </div>
                        <span className="shrink-0 text-right text-xs text-rose-300">
                          {item.meaning}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

            {/* Seções didáticas */}
            {activeLesson.secoes.map((sec, sIdx) => (
              <section
                key={sIdx}
                className="space-y-4 rounded-2xl border border-zinc-800 bg-zinc-900 p-5 sm:p-6"
              >
                <h2 className="text-lg font-bold text-zinc-100">
                  {sec.subtitulo}
                </h2>
                <p className="text-sm leading-relaxed text-zinc-300">
                  {sec.conteudo}
                </p>

                {sec.destaques && sec.destaques.length > 0 && (
                  <ul className="space-y-2 text-sm text-zinc-200">
                    {sec.destaques.map((item, dIdx) => (
                      <li
                        key={dIdx}
                        className="flex items-start gap-2.5 rounded-xl bg-zinc-950/70 px-3.5 py-2.5"
                      >
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                        <span className="leading-relaxed">{item}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {sec.tabela && (
                  <div className="overflow-x-auto rounded-xl border border-zinc-800">
                    <table className="w-full border-collapse text-left text-xs sm:text-sm">
                      <thead className="bg-zinc-950 text-zinc-300">
                        <tr>
                          {sec.tabela.colunas.map((col, cIdx) => (
                            <th
                              key={cIdx}
                              className="border-b border-zinc-800 px-3.5 py-2.5 font-bold"
                            >
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800/80 bg-zinc-900/60 text-zinc-200">
                        {sec.tabela.linhas.map((row, rIdx) => (
                          <tr key={rIdx}>
                            {row.map((cell, cellIdx) => (
                              <td
                                key={cellIdx}
                                className={`px-3.5 py-2.5 ${
                                  cellIdx === 0
                                    ? 'font-semibold text-rose-300'
                                    : ''
                                }`}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {sec.exemplos && sec.exemplos.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                      Exemplos
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {sec.exemplos.map((ex, eIdx) => (
                        <div
                          key={eIdx}
                          className="rounded-xl border border-zinc-800/80 bg-zinc-950/80 p-3.5"
                        >
                          <p className="text-sm font-bold text-zinc-100">
                            {ex.jp}
                          </p>
                          <p className="mt-0.5 text-[11px] text-zinc-500">
                            {ex.romaji}
                          </p>
                          <p className="mt-1.5 text-xs text-zinc-300">
                            {ex.traducao}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            ))}

            {/* Dica final */}
            {activeLesson.dicaFinal && (
              <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
                <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                <p className="leading-relaxed">{activeLesson.dicaFinal}</p>
              </div>
            )}

            {/* Termos relacionados no Léxico (com + Caderno) */}
            {relatedEntries.length > 0 && (
              <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
                <div className="mb-3 flex items-center gap-2">
                  <BookMarked className="h-4 w-4 text-rose-400" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-200">
                    Termos relacionados no seu léxico
                  </h2>
                </div>
                <div className="flex flex-wrap gap-2">
                  {relatedEntries.map((entry) => {
                    const inCaderno = cadernoSet.has(entry.id);
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => onToggleCaderno(entry.id)}
                        title={
                          inCaderno
                            ? 'Remover do Caderno/SRS'
                            : 'Salvar no Caderno/SRS'
                        }
                        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                          inCaderno
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                            : 'border-zinc-800 bg-zinc-950 text-zinc-200 hover:border-rose-500/50 hover:bg-rose-500/10'
                        }`}
                      >
                        <span className="font-bold">{entry.lema}</span>
                        <span className="max-w-44 truncate text-[11px] text-zinc-400">
                          {entry.significado}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-zinc-800/80 px-1.5 py-0.5 text-[10px] font-bold">
                          {inCaderno ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-400" />
                              Caderno
                            </>
                          ) : (
                            '+ Caderno'
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Onde aparece nas suas músicas */}
            {songOccurrences.length > 0 && (
              <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
                <div className="mb-3 flex items-center gap-2">
                  <Music2 className="h-4 w-4 text-rose-400" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-200">
                    Onde isso aparece nas suas músicas
                  </h2>
                </div>
                <div className="space-y-2.5">
                  {songOccurrences.map(({ song, line, matchedEntryIds }) => (
                    <div
                      key={`${song.id}-${line.id}`}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-zinc-500">
                          {song.titulo} · {song.artista}
                        </p>
                        <p className="mt-1 text-base font-medium text-zinc-100">
                          {line.tokens.map((tok, tIdx) => {
                            const isMatch =
                              tok.entryId && matchedEntryIds.has(tok.entryId);
                            return (
                              <span
                                key={tIdx}
                                className={
                                  isMatch
                                    ? 'rounded bg-rose-500/20 px-0.5 font-bold text-rose-300'
                                    : ''
                                }
                              >
                                {tok.superficie}
                              </span>
                            );
                          })}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          {line.traducao}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectSong(song.id)}
                        className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-semibold text-zinc-200 transition-colors hover:border-rose-500/50 hover:bg-rose-500/15 hover:text-rose-200 sm:self-center"
                      >
                        Abrir música
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Barra inferior de ação */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
              <div className="flex items-center gap-2">
                {prevLesson && (
                  <button
                    type="button"
                    onClick={() => openLesson(prevLesson.id, 'conteudo')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Anterior
                  </button>
                )}
                {nextLesson && (
                  <button
                    type="button"
                    onClick={() => openLesson(nextLesson.id, 'conteudo')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-zinc-700 hover:text-zinc-100"
                  >
                    Próxima
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => onChangeLessonTab('quiz')}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-rose-600"
              >
                <Play className="h-4 w-4" fill="currentColor" />
                Treinar no Quiz ({activeLesson.exercises.length})
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ========================================================
  // VISÃO GERAL DA TRILHA (MAPA DE MÓDULOS)
  // ========================================================
  const overallPercent =
    totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  return (
    <div className="mx-auto max-w-5xl space-y-7 px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
      {/* Cabeçalho + barra de progresso geral */}
      <header className="space-y-4">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-300">
            <GraduationCap className="h-3.5 w-3.5" />
            Trilha de Gramática · Tae Kim
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-zinc-50 sm:text-3xl">
            Aprenda a estrutura do japonês passo a passo
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Explicações diretas no estilo Tae Kim conectadas às suas músicas,
            com quizzes práticos para fixar cada regra.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4 md:col-span-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-zinc-400">
                Progresso geral
              </span>
              <span className="font-bold text-rose-400">
                {completedCount}/{totalLessons} lições ({overallPercent}%)
              </span>
            </div>
            <div className="mt-2.5 h-2.5 overflow-hidden rounded-full bg-zinc-800">
              <div
                className="h-full rounded-full bg-rose-500 transition-all duration-300"
                style={{ width: `${overallPercent}%` }}
              />
            </div>
          </div>

          {nextRecommendedLesson && (
            <button
              type="button"
              onClick={() => openLesson(nextRecommendedLesson.id, 'conteudo')}
              className="group flex items-center justify-between gap-4 rounded-2xl border border-rose-500/35 bg-rose-500/10 p-4 text-left transition-colors hover:bg-rose-500/15 md:col-span-7"
            >
              <div className="min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
                  {completedCount === 0
                    ? 'Começar por aqui'
                    : completedCount === totalLessons
                      ? 'Revisar trilha'
                      : 'Continuar de onde parou'}
                </span>
                <p className="mt-0.5 truncate text-sm font-extrabold text-zinc-50">
                  {nextRecommendedLesson.order}. {nextRecommendedLesson.title}
                </p>
                <p className="truncate text-xs text-zinc-400">
                  {nextRecommendedLesson.subtitle}
                </p>
              </div>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500 text-white transition-transform group-hover:translate-x-0.5">
                <ArrowRight className="h-4 w-4" />
              </span>
            </button>
          )}
        </div>
      </header>

      {/* Módulos da trilha */}
      <div className="space-y-8">
        {MODULES.map((mod) => {
          const modLessons = catalog.lessonsByModule[mod.id] ?? [];
          const modCompleted = modLessons.filter(
            (l) => lessonsProgress[l.id]?.completed
          ).length;

          return (
            <section key={mod.id} className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-rose-400">
                      {mod.orderLabel}
                    </span>
                    <span className="rounded-md bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400">
                      Tae Kim {mod.taeKimChapter}
                    </span>
                  </div>
                  <h2 className="mt-0.5 text-lg font-extrabold text-zinc-100">
                    {mod.title}
                  </h2>
                  <p className="text-xs text-zinc-400">{mod.description}</p>
                </div>

                {modLessons.length > 0 && (
                  <span className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 text-xs font-semibold text-zinc-300">
                    {modCompleted}/{modLessons.length} concluídas
                  </span>
                )}
              </div>

              {modLessons.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 px-5 py-4 text-xs text-zinc-500">
                  Em breve — quando o JSON deste módulo for adicionado em{' '}
                  <code className="text-zinc-400">src/data/lessons/</code>, as
                  lições aparecerão aqui automaticamente.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {modLessons.map((lesson) => {
                    const prog = lessonsProgress[lesson.id];
                    const isDone = Boolean(prog?.completed);
                    const isNext = nextRecommendedLesson?.id === lesson.id;

                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        onClick={() => openLesson(lesson.id, 'conteudo')}
                        className={`group flex items-start justify-between gap-3 rounded-2xl border p-4 text-left transition-all hover:-translate-y-0.5 ${
                          isDone
                            ? 'border-emerald-500/30 bg-zinc-900 hover:border-emerald-500/50'
                            : isNext
                              ? 'border-rose-500/40 bg-zinc-900 hover:border-rose-500/70'
                              : 'border-zinc-800 bg-zinc-900 hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <div
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
                              isDone
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : isNext
                                  ? 'bg-rose-500 text-white'
                                  : 'bg-zinc-800 text-zinc-300'
                            }`}
                          >
                            {isDone ? (
                              <Check className="h-4 w-4" />
                            ) : (
                              lesson.order
                            )}
                          </div>

                          <div className="min-w-0">
                            <h3 className="text-sm font-bold text-zinc-100 group-hover:text-white">
                              {lesson.title}
                            </h3>
                            <p className="mt-0.5 line-clamp-2 text-xs text-zinc-400">
                              {lesson.subtitle}
                            </p>

                            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {lesson.estimatedMinutes} min
                              </span>
                              <span>·</span>
                              <span>{lesson.exercises.length} questões</span>
                              {prog && prog.attempts > 0 && (
                                <>
                                  <span>·</span>
                                  <span
                                    className={
                                      isDone
                                        ? 'font-semibold text-emerald-400'
                                        : 'font-semibold text-amber-400'
                                    }
                                  >
                                    Melhor: {prog.bestScore}%
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-zinc-600 transition-transform group-hover:translate-x-0.5 group-hover:text-rose-400" />
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Keyboard,
  Languages,
  ListChecks,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { speakJapanese } from '../services/srsService';

type ScriptChoice = 'hiragana' | 'katakana' | 'ambos';
type KanaChallengeMode = 'digitar' | 'multipla_romaji' | 'multipla_kana';

interface KanaItem {
  id: string;
  kana: string;
  romaji: string;
  accepted: string[];
  script: 'hiragana' | 'katakana';
  row: string;
  group: 'base' | 'dakuten' | 'yoon';
}

interface KanaRowDef {
  id: string;
  label: string;
  group: 'base' | 'dakuten' | 'yoon';
  items: Array<{ h: string; k: string; r: string; alt?: string[] }>;
}

const KANA_ROWS: KanaRowDef[] = [
  // Base (46)
  {
    id: 'a',
    label: 'あ / ア',
    group: 'base',
    items: [
      { h: 'あ', k: 'ア', r: 'a' },
      { h: 'い', k: 'イ', r: 'i' },
      { h: 'う', k: 'ウ', r: 'u' },
      { h: 'え', k: 'エ', r: 'e' },
      { h: 'お', k: 'オ', r: 'o' },
    ],
  },
  {
    id: 'ka',
    label: 'か / カ',
    group: 'base',
    items: [
      { h: 'か', k: 'カ', r: 'ka' },
      { h: 'き', k: 'キ', r: 'ki' },
      { h: 'く', k: 'ク', r: 'ku' },
      { h: 'け', k: 'ケ', r: 'ke' },
      { h: 'こ', k: 'コ', r: 'ko' },
    ],
  },
  {
    id: 'sa',
    label: 'さ / サ',
    group: 'base',
    items: [
      { h: 'さ', k: 'サ', r: 'sa' },
      { h: 'し', k: 'シ', r: 'shi', alt: ['si'] },
      { h: 'す', k: 'ス', r: 'su' },
      { h: 'せ', k: 'セ', r: 'se' },
      { h: 'そ', k: 'ソ', r: 'so' },
    ],
  },
  {
    id: 'ta',
    label: 'た / タ',
    group: 'base',
    items: [
      { h: 'た', k: 'タ', r: 'ta' },
      { h: 'ち', k: 'チ', r: 'chi', alt: ['ti'] },
      { h: 'つ', k: 'ツ', r: 'tsu', alt: ['tu'] },
      { h: 'て', k: 'テ', r: 'te' },
      { h: 'と', k: 'ト', r: 'to' },
    ],
  },
  {
    id: 'na',
    label: 'な / ナ',
    group: 'base',
    items: [
      { h: 'な', k: 'ナ', r: 'na' },
      { h: 'に', k: 'ニ', r: 'ni' },
      { h: 'ぬ', k: 'ヌ', r: 'nu' },
      { h: 'ね', k: 'ネ', r: 'ne' },
      { h: 'の', k: 'ノ', r: 'no' },
    ],
  },
  {
    id: 'ha',
    label: 'は / ハ',
    group: 'base',
    items: [
      { h: 'は', k: 'ハ', r: 'ha' },
      { h: 'ひ', k: 'ヒ', r: 'hi' },
      { h: 'ふ', k: 'フ', r: 'fu', alt: ['hu'] },
      { h: 'へ', k: 'ヘ', r: 'he' },
      { h: 'ほ', k: 'ホ', r: 'ho' },
    ],
  },
  {
    id: 'ma',
    label: 'ま / マ',
    group: 'base',
    items: [
      { h: 'ま', k: 'マ', r: 'ma' },
      { h: 'み', k: 'ミ', r: 'mi' },
      { h: 'む', k: 'ム', r: 'mu' },
      { h: 'め', k: 'メ', r: 'me' },
      { h: 'も', k: 'モ', r: 'mo' },
    ],
  },
  {
    id: 'ya',
    label: 'や / ヤ',
    group: 'base',
    items: [
      { h: 'や', k: 'ヤ', r: 'ya' },
      { h: 'ゆ', k: 'ユ', r: 'yu' },
      { h: 'よ', k: 'ヨ', r: 'yo' },
    ],
  },
  {
    id: 'ra',
    label: 'ら / ラ',
    group: 'base',
    items: [
      { h: 'ら', k: 'ラ', r: 'ra' },
      { h: 'り', k: 'リ', r: 'ri' },
      { h: 'る', k: 'ル', r: 'ru' },
      { h: 'れ', k: 'レ', r: 're' },
      { h: 'ろ', k: 'ロ', r: 'ro' },
    ],
  },
  {
    id: 'wa',
    label: 'わ・を・ん',
    group: 'base',
    items: [
      { h: 'わ', k: 'ワ', r: 'wa' },
      { h: 'を', k: 'ヲ', r: 'wo', alt: ['o'] },
      { h: 'ん', k: 'ン', r: 'n', alt: ['nn'] },
    ],
  },
  // Dakuten / Handakuten
  {
    id: 'ga',
    label: 'が / ガ',
    group: 'dakuten',
    items: [
      { h: 'が', k: 'ガ', r: 'ga' },
      { h: 'ぎ', k: 'ギ', r: 'gi' },
      { h: 'ぐ', k: 'グ', r: 'gu' },
      { h: 'げ', k: 'ゲ', r: 'ge' },
      { h: 'ご', k: 'ゴ', r: 'go' },
    ],
  },
  {
    id: 'za',
    label: 'ざ / ザ',
    group: 'dakuten',
    items: [
      { h: 'ざ', k: 'ザ', r: 'za' },
      { h: 'じ', k: 'ジ', r: 'ji', alt: ['zi'] },
      { h: 'ず', k: 'ズ', r: 'zu' },
      { h: 'ぜ', k: 'ゼ', r: 'ze' },
      { h: 'ぞ', k: 'ゾ', r: 'zo' },
    ],
  },
  {
    id: 'da',
    label: 'だ / ダ',
    group: 'dakuten',
    items: [
      { h: 'だ', k: 'ダ', r: 'da' },
      { h: 'ぢ', k: 'ヂ', r: 'ji', alt: ['di', 'zi'] },
      { h: 'づ', k: 'ヅ', r: 'zu', alt: ['du'] },
      { h: 'で', k: 'デ', r: 'de' },
      { h: 'ど', k: 'ド', r: 'do' },
    ],
  },
  {
    id: 'ba',
    label: 'ば / バ',
    group: 'dakuten',
    items: [
      { h: 'ば', k: 'バ', r: 'ba' },
      { h: 'び', k: 'ビ', r: 'bi' },
      { h: 'ぶ', k: 'ブ', r: 'bu' },
      { h: 'べ', k: 'ベ', r: 'be' },
      { h: 'ぼ', k: 'ボ', r: 'bo' },
    ],
  },
  {
    id: 'pa',
    label: 'ぱ / パ',
    group: 'dakuten',
    items: [
      { h: 'ぱ', k: 'パ', r: 'pa' },
      { h: 'ぴ', k: 'ピ', r: 'pi' },
      { h: 'ぷ', k: 'プ', r: 'pu' },
      { h: 'ぺ', k: 'ペ', r: 'pe' },
      { h: 'ぽ', k: 'ポ', r: 'po' },
    ],
  },
  // Yōon (combinações)
  {
    id: 'kya',
    label: 'きゃ / キャ',
    group: 'yoon',
    items: [
      { h: 'きゃ', k: 'キャ', r: 'kya' },
      { h: 'きゅ', k: 'キュ', r: 'kyu' },
      { h: 'きょ', k: 'キョ', r: 'kyo' },
      { h: 'ぎゃ', k: 'ギャ', r: 'gya' },
      { h: 'ぎゅ', k: 'ギュ', r: 'gyu' },
      { h: 'ぎょ', k: 'ギョ', r: 'gyo' },
    ],
  },
  {
    id: 'sha',
    label: 'しゃ / シャ',
    group: 'yoon',
    items: [
      { h: 'しゃ', k: 'シャ', r: 'sha', alt: ['sya'] },
      { h: 'しゅ', k: 'シュ', r: 'shu', alt: ['syu'] },
      { h: 'しょ', k: 'ショ', r: 'sho', alt: ['syo'] },
      { h: 'じゃ', k: 'ジャ', r: 'ja', alt: ['jya', 'zya'] },
      { h: 'じゅ', k: 'ジュ', r: 'ju', alt: ['jyu', 'zyu'] },
      { h: 'じょ', k: 'ジョ', r: 'jo', alt: ['jyo', 'zyo'] },
    ],
  },
  {
    id: 'cha',
    label: 'ちゃ / チャ',
    group: 'yoon',
    items: [
      { h: 'ちゃ', k: 'チャ', r: 'cha', alt: ['tya', 'cya'] },
      { h: 'ちゅ', k: 'チュ', r: 'chu', alt: ['tyu', 'cyu'] },
      { h: 'ちょ', k: 'チョ', r: 'cho', alt: ['tyo', 'cyo'] },
      { h: 'にゃ', k: 'ニャ', r: 'nya' },
      { h: 'にゅ', k: 'ニュ', r: 'nyu' },
      { h: 'にょ', k: 'ニョ', r: 'nyo' },
    ],
  },
  {
    id: 'hya',
    label: 'ひゃ / ミャ / リャ',
    group: 'yoon',
    items: [
      { h: 'ひゃ', k: 'ヒャ', r: 'hya' },
      { h: 'ひゅ', k: 'ヒュ', r: 'hyu' },
      { h: 'ひょ', k: 'ヒョ', r: 'hyo' },
      { h: 'みゃ', k: 'ミャ', r: 'mya' },
      { h: 'みゅ', k: 'ミュ', r: 'myu' },
      { h: 'みょ', k: 'ミョ', r: 'myo' },
      { h: 'りゃ', k: 'リャ', r: 'rya' },
      { h: 'りゅ', k: 'リュ', r: 'ryu' },
      { h: 'りょ', k: 'リョ', r: 'ryo' },
    ],
  },
  {
    id: 'bya',
    label: 'びゃ / ピャ',
    group: 'yoon',
    items: [
      { h: 'びゃ', k: 'ビャ', r: 'bya' },
      { h: 'びゅ', k: 'ビュ', r: 'byu' },
      { h: 'びょ', k: 'ビョ', r: 'byo' },
      { h: 'ぴゃ', k: 'ピャ', r: 'pya' },
      { h: 'ぴゅ', k: 'ピュ', r: 'pyu' },
      { h: 'ぴょ', k: 'ピョ', r: 'pyo' },
    ],
  },
];

const CONFUSABLE_KANAS = new Set([
  'シ',
  'ツ',
  'ソ',
  'ン',
  'ぬ',
  'め',
  'わ',
  'れ',
  'ね',
  'さ',
  'ち',
  'る',
  'ろ',
  'ク',
  'ケ',
  'ウ',
  'ワ',
]);

const BASE_ROW_IDS = KANA_ROWS.filter((r) => r.group === 'base').map(
  (r) => r.id
);
const ALL_ROW_IDS = KANA_ROWS.map((r) => r.id);
const SESSION_LIMITS = [15, 30, 0] as const;

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildAllKanaItems(): KanaItem[] {
  const out: KanaItem[] = [];
  for (const row of KANA_ROWS) {
    for (const it of row.items) {
      const accepted = [it.r, ...(it.alt ?? [])];
      out.push({
        id: `h_${row.id}_${it.h}`,
        kana: it.h,
        romaji: it.r,
        accepted,
        script: 'hiragana',
        row: row.id,
        group: row.group,
      });
      out.push({
        id: `k_${row.id}_${it.k}`,
        kana: it.k,
        romaji: it.r,
        accepted,
        script: 'katakana',
        row: row.id,
        group: row.group,
      });
    }
  }
  return out;
}

const ALL_KANA_ITEMS = buildAllKanaItems();

interface KanaQuestion {
  uid: string;
  item: KanaItem;
  options: KanaItem[];
  isRetry?: boolean;
}

interface KanaPracticeViewProps {
  autoAudio: boolean;
  onToggleAudio: () => void;
}

export function KanaPracticeView({
  autoAudio,
  onToggleAudio,
}: KanaPracticeViewProps) {
  const [script, setScript] = useState<ScriptChoice>('hiragana');
  const [selectedRows, setSelectedRows] = useState<string[]>(BASE_ROW_IDS);
  const [confusablesOnly, setConfusablesOnly] = useState(false);
  const [challengeMode, setChallengeMode] =
    useState<KanaChallengeMode>('digitar');
  const [sessionLimit, setSessionLimit] = useState<number>(15);
  const [autoAdvance, setAutoAdvance] = useState(true);

  // Estado da sessão
  const [phase, setPhase] = useState<'setup' | 'playing' | 'result'>('setup');
  const [queue, setQueue] = useState<KanaQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [answered, setAnswered] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [totalCorrect, setTotalCorrect] = useState(0);
  const [totalAttempts, setTotalAttempts] = useState(0);
  const [missedMap, setMissedMap] = useState<Record<string, KanaItem>>({});

  const inputRef = useRef<HTMLInputElement | null>(null);

  const pool = useMemo(() => {
    if (confusablesOnly) {
      return ALL_KANA_ITEMS.filter((it) => CONFUSABLE_KANAS.has(it.kana));
    }
    const rowSet = new Set(selectedRows);
    return ALL_KANA_ITEMS.filter((it) => {
      if (!rowSet.has(it.row)) return false;
      if (script === 'ambos') return true;
      return it.script === script;
    });
  }, [script, selectedRows, confusablesOnly]);

  function makeQuestion(item: KanaItem, isRetry = false): KanaQuestion {
    const sameScript = ALL_KANA_ITEMS.filter(
      (other) =>
        other.id !== item.id &&
        other.romaji !== item.romaji &&
        other.script === item.script &&
        other.group === item.group
    );
    const distractors = shuffle(sameScript)
      .filter(
        (x, idx, arr) => arr.findIndex((y) => y.romaji === x.romaji) === idx
      )
      .slice(0, 3);
    return {
      uid: `${item.id}_${Math.random().toString(36).slice(2, 7)}`,
      item,
      options: shuffle([item, ...distractors]),
      isRetry,
    };
  }

  function startSession(customItems?: KanaItem[]) {
    const base = shuffle(customItems ?? pool);
    const chosen =
      !customItems && sessionLimit > 0 ? base.slice(0, sessionLimit) : base;
    if (chosen.length === 0) return;

    setQueue(chosen.map((item) => makeQuestion(item)));
    setCurrentIndex(0);
    setTyped('');
    setAnswered(false);
    setIsCorrect(false);
    setChosenId(null);
    setStreak(0);
    setTotalCorrect(0);
    setTotalAttempts(0);
    setMissedMap({});
    setPhase('playing');
  }

  function toggleRow(rowId: string) {
    setConfusablesOnly(false);
    setSelectedRows((prev) =>
      prev.includes(rowId) ? prev.filter((id) => id !== rowId) : [...prev, rowId]
    );
  }

  const currentQ = phase === 'playing' ? queue[currentIndex] : null;

  useEffect(() => {
    if (phase === 'playing' && !answered && challengeMode === 'digitar') {
      inputRef.current?.focus();
    }
  }, [phase, currentIndex, answered, challengeMode]);

  function finishCurrentAnswer(correct: boolean, optionId: string | null) {
    if (!currentQ) return;
    setAnswered(true);
    setIsCorrect(correct);
    setChosenId(optionId);
    setTotalAttempts((n) => n + 1);

    if (autoAudio) {
      speakJapanese(currentQ.item.kana);
    }

    if (correct) {
      setTotalCorrect((n) => n + 1);
      setStreak((s) => s + 1);
      if (autoAdvance && challengeMode === 'digitar') {
        window.setTimeout(() => {
          advanceToNext(currentIndex, queue.length);
        }, 420);
      }
    } else {
      setStreak(0);
      setMissedMap((prev) => ({
        ...prev,
        [currentQ.item.id]: currentQ.item,
      }));
      // Recoloca na fila para refixar na mesma sessão
      const retry = makeQuestion(currentQ.item, true);
      setQueue((prev) => {
        const copy = [...prev];
        const insertAt = Math.min(copy.length, currentIndex + 3);
        copy.splice(insertAt, 0, retry);
        return copy;
      });
    }
  }

  function advanceToNext(idx: number, total: number) {
    if (idx + 1 < total) {
      setCurrentIndex(idx + 1);
      setTyped('');
      setAnswered(false);
      setIsCorrect(false);
      setChosenId(null);
    } else {
      setPhase('result');
    }
  }

  function handleTypedSubmit(e?: React.FormEvent) {
    e?.preventDefault();
    if (answered || !currentQ) return;
    const clean = typed.trim().toLowerCase();
    if (!clean) return;
    const ok = currentQ.item.accepted.includes(clean);
    finishCurrentAnswer(ok, null);
  }

  function handleOptionClick(opt: KanaItem) {
    if (answered || !currentQ) return;
    const ok = opt.id === currentQ.item.id;
    finishCurrentAnswer(ok, opt.id);
  }

  useEffect(() => {
    if (phase !== 'playing' || !currentQ) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const inInput = e.target instanceof HTMLInputElement;
      if (!answered && challengeMode !== 'digitar' && !inInput) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < currentQ!.options.length) {
          e.preventDefault();
          handleOptionClick(currentQ!.options[idx]);
        }
      } else if (answered && e.key === 'Enter') {
        e.preventDefault();
        advanceToNext(currentIndex, queue.length);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // === SETUP ===
  if (phase === 'setup') {
    const baseRows = KANA_ROWS.filter((r) => r.group === 'base');
    const dakutenRows = KANA_ROWS.filter((r) => r.group === 'dakuten');
    const yoonRows = KANA_ROWS.filter((r) => r.group === 'yoon');

    return (
      <div className="space-y-5 rounded-3xl border border-zinc-800 bg-zinc-900 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Languages className="h-4 w-4 text-rose-400" />
              <h2 className="text-base font-bold text-zinc-100">
                Treino de Hiragana &amp; Katakana
              </h2>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Escolha os alfabetos e fileiras que quer praticar. Kanas errados
              voltam na mesma sessão para fixar rápido.
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleAudio}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
              autoAudio
                ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                : 'border-zinc-800 bg-zinc-950 text-zinc-400'
            }`}
          >
            {autoAudio ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            Áudio {autoAudio ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* 1. Escrita + Presets */}
        <div className="space-y-3 border-t border-zinc-800/80 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-zinc-400">
                Alfabeto:
              </span>
              {(
                [
                  ['hiragana', 'Hiragana (あ)'],
                  ['katakana', 'Katakana (ア)'],
                  ['ambos', 'Ambos (あ/ア)'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setConfusablesOnly(false);
                    setScript(key);
                  }}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    !confusablesOnly && script === key
                      ? 'border-rose-500 bg-rose-500/15 text-rose-200'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setConfusablesOnly(false);
                  setSelectedRows(BASE_ROW_IDS);
                }}
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 hover:border-zinc-700"
              >
                Básicos (46)
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfusablesOnly(false);
                  setSelectedRows(ALL_ROW_IDS);
                }}
                className="rounded-lg border border-zinc-800 bg-zinc-950 px-2.5 py-1 text-[11px] font-semibold text-zinc-300 hover:border-zinc-700"
              >
                Tudo
              </button>
              <button
                type="button"
                onClick={() => setConfusablesOnly((v) => !v)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
                  confusablesOnly
                    ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                    : 'border-zinc-800 bg-zinc-950 text-amber-300/80 hover:border-amber-500/40'
                }`}
              >
                Confusos famosos (シ/ツ, ぬ/め)
              </button>
            </div>
          </div>

          {/* Fileiras */}
          {!confusablesOnly && (
            <div className="space-y-2.5 pt-1">
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Base
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {baseRows.map((row) => (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => toggleRow(row.id)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        selectedRows.includes(row.id)
                          ? 'border-rose-500/60 bg-rose-500/15 text-rose-200'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-500 hover:text-zinc-200'
                      }`}
                    >
                      {row.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Dakuten / Handakuten (゛ / ゜)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {dakutenRows.map((row) => (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => toggleRow(row.id)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        selectedRows.includes(row.id)
                          ? 'border-purple-500/60 bg-purple-500/15 text-purple-200'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-500 hover:text-zinc-200'
                      }`}
                    >
                      {row.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Combinações (Yōon)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {yoonRows.map((row) => (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => toggleRow(row.id)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        selectedRows.includes(row.id)
                          ? 'border-sky-500/60 bg-sky-500/15 text-sky-200'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-500 hover:text-zinc-200'
                      }`}
                    >
                      {row.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 2. Modo + Quantidade */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-zinc-800/80 pt-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-zinc-400">Modo:</span>
              <button
                type="button"
                onClick={() => setChallengeMode('digitar')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  challengeMode === 'digitar'
                    ? 'border-indigo-400/60 bg-indigo-500/15 text-indigo-200'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <Keyboard className="h-3.5 w-3.5" />
                Digitar romaji
              </button>
              <button
                type="button"
                onClick={() => setChallengeMode('multipla_romaji')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  challengeMode === 'multipla_romaji'
                    ? 'border-rose-500 bg-rose-500/15 text-rose-200'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <ListChecks className="h-3.5 w-3.5" />
                Kana → Romaji
              </button>
              <button
                type="button"
                onClick={() => setChallengeMode('multipla_kana')}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  challengeMode === 'multipla_kana'
                    ? 'border-rose-500 bg-rose-500/15 text-rose-200'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
                }`}
              >
                <ListChecks className="h-3.5 w-3.5" />
                Romaji → Kana
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-zinc-400">Quantidade:</span>
                {SESSION_LIMITS.map((qty) => (
                  <button
                    key={qty}
                    type="button"
                    onClick={() => setSessionLimit(qty)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                      sessionLimit === qty
                        ? 'border-rose-500 bg-rose-500/15 text-rose-200'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {qty === 0 ? 'Todos' : qty}
                  </button>
                ))}
              </div>

              {challengeMode === 'digitar' && (
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-1 text-xs font-medium text-zinc-300">
                  <input
                    type="checkbox"
                    checked={autoAdvance}
                    onChange={(e) => setAutoAdvance(e.target.checked)}
                    className="h-3.5 w-3.5 accent-rose-500"
                  />
                  Avançar automático ao acertar
                </label>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={pool.length === 0}
            onClick={() => startSession()}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Sparkles className="h-4 w-4" />
            Treinar Kana ({pool.length} selecionados)
          </button>
        </div>
      </div>
    );
  }

  // === PLAYING ===
  if (phase === 'playing' && currentQ) {
    const progress = Math.round(
      ((currentIndex + (answered ? 1 : 0)) / Math.max(1, queue.length)) * 100
    );
    const showRomajiAsPrompt = challengeMode === 'multipla_kana';

    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800"
          >
            Sair
          </button>

          <span className="text-xs font-semibold text-zinc-400">
            {currentIndex + 1} de {queue.length}
          </span>

          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-300">
            Sequência: {streak}
          </span>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-rose-500 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>

        <section className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6 sm:p-8">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full border border-rose-500/35 bg-rose-500/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-rose-200">
              {currentQ.item.script === 'hiragana' ? 'Hiragana' : 'Katakana'}
            </span>
            {currentQ.isRetry && (
              <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                Refixando erro
              </span>
            )}
          </div>

          <div className="my-8 text-center">
            <p className="text-6xl font-black tracking-wide text-zinc-50 sm:text-7xl">
              {showRomajiAsPrompt ? currentQ.item.romaji : currentQ.item.kana}
            </p>
          </div>

          {challengeMode === 'digitar' ? (
            <form onSubmit={handleTypedSubmit} className="space-y-3">
              <div className="flex gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  disabled={answered}
                  value={typed}
                  onChange={(e) => setTyped(e.target.value)}
                  placeholder="Digite o romaji (ex.: ka, shi, tsu)"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  className={`flex-1 rounded-2xl border-2 px-4 py-3.5 text-center text-lg font-bold outline-none transition-colors ${
                    !answered
                      ? 'border-indigo-500/50 bg-zinc-950 text-zinc-50 focus:border-indigo-400'
                      : isCorrect
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-100'
                        : 'border-red-500 bg-red-500/15 text-red-100'
                  }`}
                />
                {!answered && (
                  <button
                    type="submit"
                    className="rounded-2xl bg-indigo-500 px-6 py-3.5 text-sm font-bold text-white hover:bg-indigo-600"
                  >
                    OK
                  </button>
                )}
              </div>
            </form>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {currentQ.options.map((opt, idx) => {
                const isSelected = chosenId === opt.id;
                const isRight = opt.id === currentQ.item.id;
                let style =
                  'border-zinc-800 bg-zinc-950 text-zinc-100 hover:border-rose-500/50 hover:bg-zinc-800/70';
                if (answered) {
                  if (isRight) {
                    style =
                      'border-emerald-500 bg-emerald-500/15 text-emerald-200';
                  } else if (isSelected) {
                    style = 'border-red-500 bg-red-500/15 text-red-200';
                  } else {
                    style = 'border-zinc-800/60 bg-zinc-950/40 text-zinc-500';
                  }
                }
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={answered}
                    onClick={() => handleOptionClick(opt)}
                    className={`flex items-center justify-between gap-2 rounded-2xl border px-4 py-4 text-left transition-all ${style}`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-zinc-800/80 text-[10px] font-bold text-zinc-400">
                        {idx + 1}
                      </span>
                      <span
                        className={
                          showRomajiAsPrompt
                            ? 'text-2xl font-extrabold'
                            : 'text-base font-bold'
                        }
                      >
                        {showRomajiAsPrompt ? opt.kana : opt.romaji}
                      </span>
                    </div>
                    {answered && isRight && (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    )}
                    {answered && isSelected && !isRight && (
                      <XCircle className="h-5 w-5 text-red-400" />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {answered && !(autoAdvance && isCorrect && challengeMode === 'digitar') && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl font-extrabold text-zinc-100">
                  {currentQ.item.kana}
                </span>
                <span className="text-sm font-bold text-rose-300">
                  = {currentQ.item.romaji}
                </span>
                <button
                  type="button"
                  onClick={() => speakJapanese(currentQ.item.kana)}
                  className="rounded-lg bg-zinc-800 p-1.5 text-zinc-300 hover:bg-zinc-700 hover:text-white"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => advanceToNext(currentIndex, queue.length)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-600"
              >
                {currentIndex + 1 < queue.length ? 'Próximo' : 'Ver resultado'}
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </section>
      </div>
    );
  }

  // === RESULT ===
  const missedList = Object.values(missedMap);
  const pct =
    totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6 text-center sm:p-8">
        <Trophy className="mx-auto h-12 w-12 text-amber-400" />
        <h2 className="mt-3 text-3xl font-extrabold text-zinc-50">
          {pct}% de precisão
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          Você acertou{' '}
          <strong className="text-zinc-100">{totalCorrect}</strong> de{' '}
          <strong className="text-zinc-100">{totalAttempts}</strong> tentativas.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => startSession()}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-600"
          >
            <RotateCcw className="h-4 w-4" />
            Treinar novamente
          </button>

          {missedList.length > 0 && (
            <button
              type="button"
              onClick={() => startSession(missedList)}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
            >
              <Sparkles className="h-4 w-4" />
              Reforçar só os erros ({missedList.length})
            </button>
          )}

          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:bg-zinc-700"
          >
            Voltar às opções
          </button>
        </div>
      </section>

      {missedList.length > 0 && (
        <section className="rounded-3xl border border-zinc-800 bg-zinc-900 p-5">
          <h3 className="text-sm font-bold text-zinc-100">
            Kanas para reforçar ({missedList.length})
          </h3>
          <div className="mt-3 flex flex-wrap gap-2">
            {missedList.map((it) => (
              <button
                key={it.id}
                type="button"
                onClick={() => speakJapanese(it.kana)}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs hover:border-rose-500/40"
              >
                <span className="text-lg font-extrabold text-zinc-100">
                  {it.kana}
                </span>
                <span className="font-semibold text-rose-300">{it.romaji}</span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

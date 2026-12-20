import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronRight,
  Eye,
  Gamepad2,
  RotateCcw,
  Sparkles,
  Trophy,
  XCircle,
} from 'lucide-react';
import { catalog } from '../data/catalog';
import { JLPT_STYLES } from '../utils/jlptColors';
import type {
  ClassifiedJlptLevel,
  LexiconEntry,
  Playlist,
  QuizScore,
} from '../types';

export type QuizSource =
  | 'catalogo'
  | 'caderno'
  | 'musica'
  | 'playlist'
  | 'nivel';

type QuizMode = 'misto' | 'significado' | 'leitura' | 'verso';
type ConcreteMode = Exclude<QuizMode, 'misto'>;

interface QuizOption {
  id: string;
  label: string;
  sub?: string;
}

interface QuizQuestion {
  id: string;
  mode: ConcreteMode;
  entry: LexiconEntry;
  promptMain: string;
  promptHint?: string;
  translationHint?: string;
  songTitle?: string;
  options: QuizOption[];
  correctOptionId: string;
}

interface AnsweredItem {
  question: QuizQuestion;
  chosenOptionId: string;
  isCorrect: boolean;
}

interface PracticePageProps {
  cadernoIds: string[];
  playlists: Playlist[];
  notasSimulados: Record<string, QuizScore>;
  initialSource?: QuizSource;
  initialPlaylistId?: string | null;
  onToggleCaderno: (entryId: string) => void;
  onSaveQuizScore: (quizKey: string, scorePercent: number) => void;
}

const HAS_KANJI = /[\u4e00-\u9faf\u3400-\u4dbf\u3005]/;
const JLPT_LEVELS: ClassifiedJlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
const QUESTION_COUNTS = [5, 10, 15, 0] as const; // 0 = todas

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getQuizKeyLabel(key: string, playlists: Playlist[]): string {
  const [mode, source, detail] = key.split(':');
  const modeMap: Record<string, string> = {
    misto: 'Misto',
    significado: 'Significado',
    leitura: 'Leitura',
    verso: 'Completar Verso',
  };
  const sourceMap: Record<string, string> = {
    catalogo: 'Catálogo',
    caderno: 'Meu Caderno',
    musica: detail ? catalog.songsById[detail]?.titulo ?? 'Música' : 'Música',
    playlist: detail
      ? playlists.find((p) => p.id === detail)?.nome ?? 'Playlist'
      : 'Playlist',
    nivel: detail ? `Nível ${detail}` : 'Nível',
  };

  return `${modeMap[mode] ?? mode} · ${sourceMap[source] ?? source}`;
}

export function PracticePage({
  cadernoIds,
  playlists,
  notasSimulados,
  initialSource = 'catalogo',
  initialPlaylistId = null,
  onToggleCaderno,
  onSaveQuizScore,
}: PracticePageProps) {
  const [source, setSource] = useState<QuizSource>(initialSource);
  const [selectedSongId, setSelectedSongId] = useState<string>(
    catalog.songs[0]?.id ?? ''
  );
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string>(
    initialPlaylistId ?? playlists[0]?.id ?? ''
  );
  const [selectedLevel, setSelectedLevel] = useState<ClassifiedJlptLevel>('N5');
  const [mode, setMode] = useState<QuizMode>('misto');
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [includeExtras, setIncludeExtras] = useState(false);

  // Estado da partida ativa
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [chosenOptionId, setChosenOptionId] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [answers, setAnswers] = useState<AnsweredItem[]>([]);
  const [phase, setPhase] = useState<'setup' | 'playing' | 'result'>('setup');
  const [activeQuizKey, setActiveQuizKey] = useState('');

  useEffect(() => {
    setSource(initialSource);
    if (initialPlaylistId) {
      setSelectedPlaylistId(initialPlaylistId);
    }
    setPhase('setup');
  }, [initialSource, initialPlaylistId]);

  const cadernoSet = useMemo(() => new Set(cadernoIds), [cadernoIds]);
  const allEntries = useMemo(() => Object.values(catalog.lexicon), []);

  // Conjunto de músicas relevantes para a fonte escolhida (para modo "Completar Verso")
  const relevantSongs = useMemo(() => {
    if (source === 'musica') {
      const song = catalog.songsById[selectedSongId];
      return song ? [song] : [];
    }
    if (source === 'playlist') {
      const pl = playlists.find((p) => p.id === selectedPlaylistId);
      if (!pl) return [];
      return pl.songIds
        .map((id) => catalog.songsById[id])
        .filter((s): s is NonNullable<typeof s> => Boolean(s));
    }
    return catalog.songs;
  }, [source, selectedSongId, selectedPlaylistId, playlists]);

  // Pool de entradas elegíveis
  const poolEntries = useMemo<LexiconEntry[]>(() => {
    let base: LexiconEntry[] = [];

    if (source === 'catalogo') {
      base = allEntries;
    } else if (source === 'caderno') {
      base = cadernoIds
        .map((id) => catalog.lexicon[id])
        .filter((e): e is LexiconEntry => Boolean(e));
    } else if (source === 'nivel') {
      base = allEntries.filter((e) => e.jlpt === selectedLevel);
    } else if (source === 'musica' || source === 'playlist') {
      const ids = new Set<string>();
      for (const song of relevantSongs) {
        for (const linha of song.linhas) {
          for (const token of linha.tokens) {
            if (token.entryId && catalog.lexicon[token.entryId]) {
              ids.add(token.entryId);
            }
          }
        }
      }
      base = Array.from(ids).map((id) => catalog.lexicon[id]);
    }

    if (!includeExtras) {
      base = base.filter((e) => e.tipo === 'vocab');
    }

    return base;
  }, [
    source,
    allEntries,
    cadernoIds,
    selectedLevel,
    relevantSongs,
    includeExtras,
  ]);

  const kanjiPoolCount = useMemo(
    () =>
      poolEntries.filter(
        (e) => HAS_KANJI.test(e.lema) && e.kana !== e.lema
      ).length,
    [poolEntries]
  );

  // Gera banco de questões possíveis
  function buildQuestionsForPool(
    entries: LexiconEntry[],
    chosenMode: QuizMode,
    limit: number
  ): QuizQuestion[] {
    const entryIdsSet = new Set(entries.map((e) => e.id));
    const distractorSource = includeExtras
      ? allEntries
      : allEntries.filter((e) => e.tipo === 'vocab');

    // Mapa auxiliar: um verso de exemplo por entryId
    const lineExamplesByEntry = new Map<
      string,
      Array<{
        superficie: string;
        blankedLine: string;
        traducao: string;
        songTitle: string;
      }>
    >();

    for (const song of relevantSongs) {
      for (const linha of song.linhas) {
        for (let idx = 0; idx < linha.tokens.length; idx++) {
          const tok = linha.tokens[idx];
          if (!tok.entryId || !entryIdsSet.has(tok.entryId)) continue;
          const blankedLine = linha.tokens
            .map((t, i) => (i === idx ? '＿＿＿' : t.superficie))
            .join('');
          const list = lineExamplesByEntry.get(tok.entryId) ?? [];
          list.push({
            superficie: tok.superficie,
            blankedLine,
            traducao: linha.traducao,
            songTitle: song.titulo,
          });
          lineExamplesByEntry.set(tok.entryId, list);
        }
      }
    }

    const makeMeaningQuestion = (entry: LexiconEntry): QuizQuestion => {
      const distractors = shuffle(
        distractorSource.filter(
          (other) =>
            other.id !== entry.id &&
            other.significado.toLowerCase() !== entry.significado.toLowerCase()
        )
      )
        .filter(
          (item, index, arr) =>
            arr.findIndex(
              (x) =>
                x.significado.toLowerCase() === item.significado.toLowerCase()
            ) === index
        )
        .slice(0, 3);

      const options: QuizOption[] = shuffle([
        { id: entry.id, label: entry.significado },
        ...distractors.map((d) => ({ id: d.id, label: d.significado })),
      ]);

      const ex = lineExamplesByEntry.get(entry.id)?.[0];

      return {
        id: `sig-${entry.id}-${Math.random().toString(36).slice(2, 7)}`,
        mode: 'significado',
        entry,
        promptMain: entry.lema,
        promptHint: `${entry.kana} · ${entry.romaji}`,
        songTitle: ex?.songTitle,
        options,
        correctOptionId: entry.id,
      };
    };

    const makeReadingQuestion = (entry: LexiconEntry): QuizQuestion | null => {
      if (!HAS_KANJI.test(entry.lema) || entry.kana === entry.lema) return null;

      const distractors = shuffle(
        distractorSource.filter(
          (other) =>
            other.id !== entry.id &&
            other.kana !== entry.kana &&
            HAS_KANJI.test(other.lema)
        )
      )
        .filter(
          (item, index, arr) =>
            arr.findIndex((x) => x.kana === item.kana) === index
        )
        .slice(0, 3);

      const options: QuizOption[] = shuffle([
        { id: entry.id, label: entry.kana, sub: entry.romaji },
        ...distractors.map((d) => ({
          id: d.id,
          label: d.kana,
          sub: d.romaji,
        })),
      ]);

      return {
        id: `lei-${entry.id}-${Math.random().toString(36).slice(2, 7)}`,
        mode: 'leitura',
        entry,
        promptMain: entry.lema,
        promptHint: entry.significado,
        options,
        correctOptionId: entry.id,
      };
    };

    const makeVerseQuestion = (entry: LexiconEntry): QuizQuestion | null => {
      const examples = lineExamplesByEntry.get(entry.id);
      if (!examples || examples.length === 0) return null;
      const picked = examples[Math.floor(Math.random() * examples.length)];

      const distractors = shuffle(
        distractorSource.filter(
          (other) =>
            other.id !== entry.id &&
            other.lema !== picked.superficie &&
            other.tipo === entry.tipo
        )
      )
        .filter(
          (item, index, arr) =>
            arr.findIndex((x) => x.lema === item.lema) === index
        )
        .slice(0, 3);

      const options: QuizOption[] = shuffle([
        { id: entry.id, label: picked.superficie },
        ...distractors.map((d) => ({ id: d.id, label: d.lema })),
      ]);

      return {
        id: `ver-${entry.id}-${Math.random().toString(36).slice(2, 7)}`,
        mode: 'verso',
        entry,
        promptMain: picked.blankedLine,
        translationHint: picked.traducao,
        promptHint: `${entry.significado} (${entry.kana})`,
        songTitle: picked.songTitle,
        options,
        correctOptionId: entry.id,
      };
    };

    const shuffledEntries = shuffle(entries);
    const built: QuizQuestion[] = [];

    for (const entry of shuffledEntries) {
      let q: QuizQuestion | null = null;

      if (chosenMode === 'significado') {
        q = makeMeaningQuestion(entry);
      } else if (chosenMode === 'leitura') {
        q = makeReadingQuestion(entry);
      } else if (chosenMode === 'verso') {
        q = makeVerseQuestion(entry);
      } else {
        // Modo misto: alterna entre os modos disponíveis para cada palavra
        const candidates: ConcreteMode[] = ['significado'];
        if (HAS_KANJI.test(entry.lema) && entry.kana !== entry.lema) {
          candidates.push('leitura');
        }
        if ((lineExamplesByEntry.get(entry.id)?.length ?? 0) > 0) {
          candidates.push('verso');
        }
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        if (pick === 'leitura') q = makeReadingQuestion(entry);
        else if (pick === 'verso') q = makeVerseQuestion(entry);
        else q = makeMeaningQuestion(entry);
      }

      if (q && q.options.length >= 2) {
        built.push(q);
      }
      if (limit > 0 && built.length >= limit) break;
    }

    return built;
  }

  function startQuiz(customEntries?: LexiconEntry[]) {
    const entriesToUse = customEntries ?? poolEntries;
    const built = buildQuestionsForPool(
      entriesToUse,
      mode,
      customEntries ? 0 : questionCount
    );
    if (built.length === 0) return;

    const detail =
      source === 'musica'
        ? `:${selectedSongId}`
        : source === 'playlist'
          ? `:${selectedPlaylistId}`
          : source === 'nivel'
            ? `:${selectedLevel}`
            : '';

    setActiveQuizKey(`${mode}:${source}${detail}`);
    setQuestions(built);
    setCurrentIndex(0);
    setChosenOptionId(null);
    setShowHint(false);
    setAnswers([]);
    setPhase('playing');
  }

  function handleAnswer(optionId: string) {
    if (chosenOptionId !== null) return;
    const currentQ = questions[currentIndex];
    const isCorrect = optionId === currentQ.correctOptionId;

    setChosenOptionId(optionId);
    setAnswers((prev) => [
      ...prev,
      { question: currentQ, chosenOptionId: optionId, isCorrect },
    ]);
  }

  function handleNext() {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((prev) => prev + 1);
      setChosenOptionId(null);
      setShowHint(false);
      return;
    }

    const correctTotal = answers.filter((a) => a.isCorrect).length;
    const percent = Math.round((correctTotal / questions.length) * 100);
    if (activeQuizKey) {
      onSaveQuizScore(activeQuizKey, percent);
    }
    setPhase('result');
  }

  const availableCount = mode === 'leitura' ? kanjiPoolCount : poolEntries.length;

  const recentScores = useMemo(() => {
    return Object.entries(notasSimulados)
      .sort(([, a], [, b]) => b.atualizadoEm.localeCompare(a.atualizadoEm))
      .slice(0, 6);
  }, [notasSimulados]);

  // --- TELA DE CONFIGURAÇÃO ---
  if (phase === 'setup') {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-6 py-6 lg:px-8">
        <header>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-300">
            <Gamepad2 className="h-3.5 w-3.5" />
            Simulados Interativos
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-zinc-50 sm:text-3xl">
            Praticar Japonês
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Monte um simulado rápido com o vocabulário das músicas, do seu
            caderno ou completando versos reais.
          </p>
        </header>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Painel de configuração */}
          <section className="space-y-5 rounded-3xl border border-zinc-800 bg-zinc-900 p-5 sm:p-6 lg:col-span-8">
            {/* 1. Fonte */}
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                1. De onde vêm as palavras?
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {(
                  [
                    ['catalogo', 'Catálogo inteiro'],
                    ['caderno', `Meu Caderno (${cadernoIds.length})`],
                    ['musica', 'Por Música'],
                    ['playlist', `Por Playlist (${playlists.length})`],
                    ['nivel', 'Por Nível JLPT'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSource(key)}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                      source === key
                        ? 'border-rose-500 bg-rose-500/15 text-rose-200'
                        : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {source === 'musica' && (
                <select
                  value={selectedSongId}
                  onChange={(e) => setSelectedSongId(e.target.value)}
                  className="mt-3 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-rose-500/60 focus:outline-none"
                >
                  {catalog.songs.map((song) => (
                    <option key={song.id} value={song.id}>
                      {song.titulo} — {song.artista} ({song.stats.nivel})
                    </option>
                  ))}
                </select>
              )}

              {source === 'playlist' &&
                (playlists.length === 0 ? (
                  <p className="mt-3 text-xs text-amber-300">
                    Você ainda não criou nenhuma playlist. Crie uma na aba
                    Playlists primeiro.
                  </p>
                ) : (
                  <select
                    value={selectedPlaylistId}
                    onChange={(e) => setSelectedPlaylistId(e.target.value)}
                    className="mt-3 w-full rounded-xl border border-zinc-800 bg-zinc-950 px-3.5 py-2.5 text-sm text-zinc-100 focus:border-rose-500/60 focus:outline-none"
                  >
                    {playlists.map((pl) => (
                      <option key={pl.id} value={pl.id}>
                        {pl.nome} ({pl.songIds.length} músicas)
                      </option>
                    ))}
                  </select>
                ))}

              {source === 'nivel' && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {JLPT_LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setSelectedLevel(lvl)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                        selectedLevel === lvl
                          ? JLPT_STYLES[lvl].badge
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 2. Modo */}
            <div className="border-t border-zinc-800/80 pt-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                2. Tipo de desafio
              </p>
              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {(
                  [
                    [
                      'misto',
                      'Simulado Misto',
                      'Combina significado, leitura e versos',
                    ],
                    [
                      'significado',
                      'Significado',
                      'Veja o termo em japonês e escolha o sentido',
                    ],
                    [
                      'leitura',
                      'Leitura de Kanji',
                      'Acerte o hiragana e romaji dos kanjis',
                    ],
                    [
                      'verso',
                      'Completar o Verso',
                      'Encaixe a palavra certa numa frase real',
                    ],
                  ] as const
                ).map(([key, title, desc]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMode(key)}
                    className={`rounded-2xl border p-3.5 text-left transition-colors ${
                      mode === key
                        ? 'border-rose-500 bg-rose-500/10'
                        : 'border-zinc-800 bg-zinc-950/70 hover:border-zinc-700'
                    }`}
                  >
                    <p
                      className={`text-sm font-bold ${
                        mode === key ? 'text-rose-200' : 'text-zinc-100'
                      }`}
                    >
                      {title}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-400">{desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Quantidade e extras */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-800/80 pt-5">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  3. Quantidade
                </p>
                <div className="mt-2 flex gap-1.5">
                  {QUESTION_COUNTS.map((qty) => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => setQuestionCount(qty)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        questionCount === qty
                          ? 'border-rose-500 bg-rose-500/15 text-rose-200'
                          : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {qty === 0 ? 'Todas' : qty}
                    </button>
                  ))}
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-xs font-medium text-zinc-300">
                <input
                  type="checkbox"
                  checked={includeExtras}
                  onChange={(e) => setIncludeExtras(e.target.checked)}
                  className="h-3.5 w-3.5 accent-rose-500"
                />
                Incluir gramática &amp; partículas
              </label>
            </div>

            {/* Botão iniciar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/80 pt-5">
              <p className="text-xs text-zinc-400">
                <strong className="text-zinc-200">{availableCount}</strong>{' '}
                {availableCount === 1
                  ? 'termo disponível'
                  : 'termos disponíveis'}{' '}
                para essa seleção.
              </p>

              <button
                type="button"
                disabled={availableCount === 0}
                onClick={() => startQuiz()}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Sparkles className="h-4 w-4" />
                Começar Simulado
              </button>
            </div>
          </section>

          {/* Histórico de notas */}
          <aside className="rounded-3xl border border-zinc-800 bg-zinc-900 p-5 lg:col-span-4">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-bold text-zinc-100">
                Histórico de Simulados
              </h2>
            </div>

            {recentScores.length === 0 ? (
              <p className="mt-4 text-xs leading-relaxed text-zinc-400">
                Suas melhores notas e tentativas vão aparecer aqui assim que
                você concluir o primeiro simulado.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {recentScores.map(([key, score]) => (
                  <div
                    key={key}
                    className="rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-3"
                  >
                    <p className="truncate text-xs font-semibold text-zinc-200">
                      {getQuizKeyLabel(key, playlists)}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-zinc-400">
                      <span>
                        Melhor:{' '}
                        <strong className="text-emerald-400">
                          {score.melhorNota}%
                        </strong>
                      </span>
                      <span>Última: {score.ultimaNota}%</span>
                      <span>{score.tentativas}x</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      </div>
    );
  }

  // --- TELA DO SIMULADO EM ANDAMENTO ---
  if (phase === 'playing') {
    const q = questions[currentIndex];
    const progressPercent = Math.round(
      ((currentIndex + (chosenOptionId ? 1 : 0)) / questions.length) * 100
    );
    const isSaved = cadernoSet.has(q.entry.id);
    const modeLabel =
      q.mode === 'significado'
        ? 'Qual é o significado?'
        : q.mode === 'leitura'
          ? 'Como se lê este kanji?'
          : 'Complete o verso da música';

    return (
      <div className="mx-auto max-w-3xl space-y-5 px-6 py-6 lg:px-8">
        {/* Topo com progresso */}
        <div className="flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800"
          >
            Sair
          </button>

          <span className="text-xs font-semibold text-zinc-400">
            Questão {currentIndex + 1} de {questions.length}
          </span>

          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-300">
            {answers.filter((a) => a.isCorrect).length} acerto(s)
          </span>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            className="h-full rounded-full bg-rose-500 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Cartão da questão */}
        <section className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-rose-300">
              {modeLabel}
            </span>
            <div className="flex items-center gap-2">
              {q.songTitle && (
                <span className="rounded-lg bg-zinc-800 px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
                  {q.songTitle}
                </span>
              )}
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${JLPT_STYLES[q.entry.jlpt].badge}`}
              >
                {q.entry.jlpt}
              </span>
            </div>
          </div>

          <div className="my-6 text-center">
            <p
              className={`font-extrabold tracking-wide text-zinc-50 ${
                q.mode === 'verso' ? 'text-2xl sm:text-3xl' : 'text-4xl sm:text-5xl'
              }`}
            >
              {q.promptMain}
            </p>

            {q.translationHint && (
              <p className="mt-2.5 text-sm text-zinc-400">
                {q.translationHint}
              </p>
            )}

            {q.promptHint && !chosenOptionId && (
              <div className="mt-3">
                {showHint ? (
                  <p className="text-xs font-medium text-rose-300">
                    Dica: {q.promptHint}
                  </p>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowHint(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800/80 px-3 py-1 text-xs font-medium text-zinc-400 transition-colors hover:text-zinc-200"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Mostrar dica
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Alternativas */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {q.options.map((opt) => {
              const isSelected = chosenOptionId === opt.id;
              const isCorrectOption = opt.id === q.correctOptionId;

              let buttonStyle =
                'border-zinc-800 bg-zinc-950 text-zinc-100 hover:border-rose-500/50 hover:bg-zinc-800/70';

              if (chosenOptionId !== null) {
                if (isCorrectOption) {
                  buttonStyle =
                    'border-emerald-500 bg-emerald-500/15 text-emerald-200';
                } else if (isSelected) {
                  buttonStyle = 'border-red-500 bg-red-500/15 text-red-200';
                } else {
                  buttonStyle =
                    'border-zinc-800/60 bg-zinc-950/40 text-zinc-500';
                }
              }

              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={chosenOptionId !== null}
                  onClick={() => handleAnswer(opt.id)}
                  className={`flex items-center justify-between gap-2 rounded-2xl border px-4 py-3.5 text-left transition-all ${buttonStyle}`}
                >
                  <div>
                    <p className="text-sm font-bold">{opt.label}</p>
                    {opt.sub && (
                      <p className="mt-0.5 text-xs italic opacity-75">
                        {opt.sub}
                      </p>
                    )}
                  </div>

                  {chosenOptionId !== null && isCorrectOption && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                  )}
                  {chosenOptionId !== null && isSelected && !isCorrectOption && (
                    <XCircle className="h-5 w-5 shrink-0 text-red-400" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Feedback após responder */}
          {chosenOptionId !== null && (
            <div className="mt-6 flex flex-col justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <p className="text-sm font-bold text-zinc-100">
                  {q.entry.lema}{' '}
                  <span className="font-normal text-zinc-400">
                    ({q.entry.kana} · {q.entry.romaji})
                  </span>
                </p>
                <p className="mt-0.5 text-xs text-zinc-300">
                  {q.entry.classe} — {q.entry.significado}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleCaderno(q.entry.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    isSaved
                      ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                      : 'border-zinc-700 bg-zinc-800 text-zinc-200 hover:border-rose-500/40 hover:text-rose-200'
                  }`}
                >
                  {isSaved ? (
                    <>
                      <BookmarkCheck className="h-3.5 w-3.5" />
                      No Caderno
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-3.5 w-3.5" />
                      Salvar
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-600"
                >
                  {currentIndex + 1 < questions.length
                    ? 'Próxima'
                    : 'Ver resultado'}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    );
  }

  // --- TELA DE RESULTADO ---
  const correctCount = answers.filter((a) => a.isCorrect).length;
  const percent =
    questions.length > 0
      ? Math.round((correctCount / questions.length) * 100)
      : 0;
  const missedEntries = answers
    .filter((a) => !a.isCorrect)
    .map((a) => a.question.entry)
    .filter(
      (entry, index, arr) => arr.findIndex((e) => e.id === entry.id) === index
    );

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-6 py-6 lg:px-8">
      <section className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6 text-center sm:p-8">
        <Trophy className="mx-auto h-12 w-12 text-amber-400" />
        <h1 className="mt-3 text-3xl font-extrabold text-zinc-50">
          {percent}% de acertos
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Você acertou <strong className="text-zinc-100">{correctCount}</strong>{' '}
          de <strong className="text-zinc-100">{questions.length}</strong>{' '}
          questões.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => startQuiz()}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-600"
          >
            <RotateCcw className="h-4 w-4" />
            Refazer simulado
          </button>

          {missedEntries.length > 0 && (
            <button
              type="button"
              onClick={() => startQuiz(missedEntries)}
              className="inline-flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
            >
              <Sparkles className="h-4 w-4" />
              Praticar só os erros ({missedEntries.length})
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

      {/* Revisão das questões */}
      <section className="space-y-3 rounded-3xl border border-zinc-800 bg-zinc-900 p-5">
        <h2 className="text-sm font-bold text-zinc-100">
          Revisão das questões
        </h2>
        <div className="divide-y divide-zinc-800/70">
          {answers.map((item, idx) => {
            const { entry } = item.question;
            const isSaved = cadernoSet.has(entry.id);

            return (
              <div
                key={`${item.question.id}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
              >
                <div className="flex items-start gap-3">
                  {item.isCorrect ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                  )}
                  <div>
                    <p className="text-sm font-bold text-zinc-100">
                      {entry.lema}{' '}
                      <span className="font-normal text-zinc-400">
                        ({entry.kana} · {entry.romaji})
                      </span>
                    </p>
                    <p className="text-xs text-zinc-400">{entry.significado}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleCaderno(entry.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                    isSaved
                      ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                      : 'border-zinc-700 bg-zinc-800 text-zinc-300 hover:border-rose-500/40 hover:text-rose-200'
                  }`}
                >
                  {isSaved ? (
                    <>
                      <BookmarkCheck className="h-3.5 w-3.5" />
                      Salvo
                    </>
                  ) : (
                    <>
                      <Bookmark className="h-3.5 w-3.5" />
                      Caderno
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
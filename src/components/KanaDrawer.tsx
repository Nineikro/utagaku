import { useEffect, useMemo, useState } from 'react';
import { Languages, Search, Volume2, X } from 'lucide-react';

interface KanaDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

interface KanaCell {
  hira: string;
  kata: string;
  romaji: string;
  altSearch?: string[];
  note?: string;
}

type ScriptMode = 'hiragana' | 'katakana' | 'ambos';
type KanaGroup = 'basicos' | 'dakuten' | 'combinacoes';

const BASIC_ROWS: Array<Array<KanaCell | null>> = [
  [
    { hira: 'あ', kata: 'ア', romaji: 'a' },
    { hira: 'い', kata: 'イ', romaji: 'i' },
    { hira: 'う', kata: 'ウ', romaji: 'u' },
    { hira: 'え', kata: 'エ', romaji: 'e' },
    { hira: 'お', kata: 'オ', romaji: 'o' },
  ],
  [
    { hira: 'か', kata: 'カ', romaji: 'ka' },
    { hira: 'き', kata: 'キ', romaji: 'ki' },
    { hira: 'く', kata: 'ク', romaji: 'ku' },
    { hira: 'け', kata: 'ケ', romaji: 'ke' },
    { hira: 'こ', kata: 'コ', romaji: 'ko' },
  ],
  [
    { hira: 'さ', kata: 'サ', romaji: 'sa' },
    { hira: 'し', kata: 'シ', romaji: 'shi', altSearch: ['si'] },
    { hira: 'す', kata: 'ス', romaji: 'su' },
    { hira: 'せ', kata: 'セ', romaji: 'se' },
    { hira: 'そ', kata: 'ソ', romaji: 'so' },
  ],
  [
    { hira: 'た', kata: 'タ', romaji: 'ta' },
    { hira: 'ち', kata: 'チ', romaji: 'chi', altSearch: ['ti'] },
    { hira: 'つ', kata: 'ツ', romaji: 'tsu', altSearch: ['tu'] },
    { hira: 'て', kata: 'テ', romaji: 'te' },
    { hira: 'と', kata: 'ト', romaji: 'to' },
  ],
  [
    { hira: 'な', kata: 'ナ', romaji: 'na' },
    { hira: 'に', kata: 'ニ', romaji: 'ni' },
    { hira: 'ぬ', kata: 'ヌ', romaji: 'nu' },
    { hira: 'ね', kata: 'ネ', romaji: 'ne' },
    { hira: 'の', kata: 'ノ', romaji: 'no' },
  ],
  [
    { hira: 'は', kata: 'ハ', romaji: 'ha', altSearch: ['wa'], note: 'wa como partícula' },
    { hira: 'ひ', kata: 'ヒ', romaji: 'hi' },
    { hira: 'ふ', kata: 'フ', romaji: 'fu', altSearch: ['hu'] },
    { hira: 'へ', kata: 'ヘ', romaji: 'he', altSearch: ['e'], note: 'e como partícula' },
    { hira: 'ほ', kata: 'ホ', romaji: 'ho' },
  ],
  [
    { hira: 'ま', kata: 'マ', romaji: 'ma' },
    { hira: 'み', kata: 'ミ', romaji: 'mi' },
    { hira: 'む', kata: 'ム', romaji: 'mu' },
    { hira: 'め', kata: 'メ', romaji: 'me' },
    { hira: 'も', kata: 'モ', romaji: 'mo' },
  ],
  [
    { hira: 'や', kata: 'ヤ', romaji: 'ya' },
    null,
    { hira: 'ゆ', kata: 'ユ', romaji: 'yu' },
    null,
    { hira: 'よ', kata: 'ヨ', romaji: 'yo' },
  ],
  [
    { hira: 'ら', kata: 'ラ', romaji: 'ra' },
    { hira: 'り', kata: 'リ', romaji: 'ri' },
    { hira: 'る', kata: 'ル', romaji: 'ru' },
    { hira: 'れ', kata: 'レ', romaji: 're' },
    { hira: 'ろ', kata: 'ロ', romaji: 'ro' },
  ],
  [
    { hira: 'わ', kata: 'ワ', romaji: 'wa' },
    null,
    null,
    null,
    { hira: 'を', kata: 'ヲ', romaji: 'wo', altSearch: ['o'], note: 'lê-se o' },
  ],
  [
    { hira: 'ん', kata: 'ン', romaji: 'n' },
    null,
    null,
    null,
    null,
  ],
];

const DAKUTEN_ROWS: Array<Array<KanaCell | null>> = [
  [
    { hira: 'が', kata: 'ガ', romaji: 'ga' },
    { hira: 'ぎ', kata: 'ギ', romaji: 'gi' },
    { hira: 'ぐ', kata: 'グ', romaji: 'gu' },
    { hira: 'げ', kata: 'ゲ', romaji: 'ge' },
    { hira: 'ご', kata: 'ゴ', romaji: 'go' },
  ],
  [
    { hira: 'ざ', kata: 'ザ', romaji: 'za' },
    { hira: 'じ', kata: 'ジ', romaji: 'ji', altSearch: ['zi'] },
    { hira: 'ず', kata: 'ズ', romaji: 'zu' },
    { hira: 'ぜ', kata: 'ゼ', romaji: 'ze' },
    { hira: 'ぞ', kata: 'ゾ', romaji: 'zo' },
  ],
  [
    { hira: 'だ', kata: 'ダ', romaji: 'da' },
    { hira: 'ぢ', kata: 'ヂ', romaji: 'ji', altSearch: ['di'], note: 'raro (di)' },
    { hira: 'づ', kata: 'ヅ', romaji: 'zu', altSearch: ['du', 'dzu'], note: 'raro (du)' },
    { hira: 'で', kata: 'デ', romaji: 'de' },
    { hira: 'ど', kata: 'ド', romaji: 'do' },
  ],
  [
    { hira: 'ば', kata: 'バ', romaji: 'ba' },
    { hira: 'び', kata: 'ビ', romaji: 'bi' },
    { hira: 'ぶ', kata: 'ブ', romaji: 'bu' },
    { hira: 'べ', kata: 'ベ', romaji: 'be' },
    { hira: 'ぼ', kata: 'ボ', romaji: 'bo' },
  ],
  [
    { hira: 'ぱ', kata: 'パ', romaji: 'pa' },
    { hira: 'ぴ', kata: 'ピ', romaji: 'pi' },
    { hira: 'ぷ', kata: 'プ', romaji: 'pu' },
    { hira: 'ぺ', kata: 'ペ', romaji: 'pe' },
    { hira: 'ぽ', kata: 'ポ', romaji: 'po' },
  ],
];

const YOON_ROWS: KanaCell[][] = [
  [
    { hira: 'きゃ', kata: 'キャ', romaji: 'kya' },
    { hira: 'きゅ', kata: 'キュ', romaji: 'kyu' },
    { hira: 'きょ', kata: 'キョ', romaji: 'kyo' },
  ],
  [
    { hira: 'しゃ', kata: 'シャ', romaji: 'sha', altSearch: ['sya'] },
    { hira: 'しゅ', kata: 'シュ', romaji: 'shu', altSearch: ['syu'] },
    { hira: 'しょ', kata: 'ショ', romaji: 'sho', altSearch: ['syo'] },
  ],
  [
    { hira: 'ちゃ', kata: 'チャ', romaji: 'cha', altSearch: ['tya'] },
    { hira: 'ちゅ', kata: 'チュ', romaji: 'chu', altSearch: ['tyu'] },
    { hira: 'ちょ', kata: 'チョ', romaji: 'cho', altSearch: ['tyo'] },
  ],
  [
    { hira: 'にゃ', kata: 'ニャ', romaji: 'nya' },
    { hira: 'にゅ', kata: 'ニュ', romaji: 'nyu' },
    { hira: 'にょ', kata: 'ニョ', romaji: 'nyo' },
  ],
  [
    { hira: 'ひゃ', kata: 'ヒャ', romaji: 'hya' },
    { hira: 'ひゅ', kata: 'ヒュ', romaji: 'hyu' },
    { hira: 'ひょ', kata: 'ヒョ', romaji: 'hyo' },
  ],
  [
    { hira: 'みゃ', kata: 'ミャ', romaji: 'mya' },
    { hira: 'みゅ', kata: 'ミュ', romaji: 'myu' },
    { hira: 'みょ', kata: 'ミョ', romaji: 'myo' },
  ],
  [
    { hira: 'りゃ', kata: 'リャ', romaji: 'rya' },
    { hira: 'りゅ', kata: 'リュ', romaji: 'ryu' },
    { hira: 'りょ', kata: 'リョ', romaji: 'ryo' },
  ],
  [
    { hira: 'ぎゃ', kata: 'ギャ', romaji: 'gya' },
    { hira: 'ぎゅ', kata: 'ギュ', romaji: 'gyu' },
    { hira: 'ぎょ', kata: 'ギョ', romaji: 'gyo' },
  ],
  [
    { hira: 'じゃ', kata: 'ジャ', romaji: 'ja', altSearch: ['zya', 'jya'] },
    { hira: 'じゅ', kata: 'ジュ', romaji: 'ju', altSearch: ['zyu', 'jyu'] },
    { hira: 'じょ', kata: 'ジョ', romaji: 'jo', altSearch: ['zyo', 'jyo'] },
  ],
  [
    { hira: 'びゃ', kata: 'ビャ', romaji: 'bya' },
    { hira: 'びゅ', kata: 'ビュ', romaji: 'byu' },
    { hira: 'びょ', kata: 'ビョ', romaji: 'byo' },
  ],
  [
    { hira: 'ぴゃ', kata: 'ピャ', romaji: 'pya' },
    { hira: 'ぴゅ', kata: 'ピュ', romaji: 'pyu' },
    { hira: 'ぴょ', kata: 'ピョ', romaji: 'pyo' },
  ],
];

const ALL_KANA: KanaCell[] = [
  ...BASIC_ROWS.flat().filter((c): c is KanaCell => c !== null),
  ...DAKUTEN_ROWS.flat().filter((c): c is KanaCell => c !== null),
  ...YOON_ROWS.flat(),
];

export function KanaDrawer({ isOpen, onClose }: KanaDrawerProps) {
  const [scriptMode, setScriptMode] = useState<ScriptMode>('ambos');
  const [group, setGroup] = useState<KanaGroup>('basicos');
  const [query, setQuery] = useState('');
  const [speakingKana, setSpeakingKana] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const normalizedQuery = query.trim().toLowerCase();

  const searchResults = useMemo(() => {
    if (!normalizedQuery) return [];
    return ALL_KANA.filter(
      (cell) =>
        cell.romaji.includes(normalizedQuery) ||
        cell.hira.includes(normalizedQuery) ||
        cell.kata.includes(normalizedQuery) ||
        cell.altSearch?.some((alt) => alt.includes(normalizedQuery))
    );
  }, [normalizedQuery]);

  function speakKana(cell: KanaCell) {
    setSpeakingKana(cell.hira);
    window.setTimeout(() => {
      setSpeakingKana((curr) => (curr === cell.hira ? null : curr));
    }, 550);

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(cell.hira);
      utterance.lang = 'ja-JP';
      utterance.rate = 0.85;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Ignora caso o navegador não suporte síntese de voz
    }
  }

  if (!isOpen) return null;

  const renderCell = (cell: KanaCell, key: string) => {
    const isSpeaking = speakingKana === cell.hira;

    return (
      <button
        key={key}
        type="button"
        onClick={() => speakKana(cell)}
        title={
          cell.note
            ? `${cell.hira} / ${cell.kata} (${cell.romaji} — ${cell.note}). Clique para ouvir.`
            : `${cell.hira} / ${cell.kata} (${cell.romaji}). Clique para ouvir.`
        }
        className={`group flex flex-col items-center justify-center rounded-xl border px-1.5 py-2 transition-all ${
          isSpeaking
            ? 'border-rose-500 bg-rose-500/20 text-white'
            : 'border-zinc-800 bg-zinc-950/80 text-zinc-100 hover:border-rose-500/50 hover:bg-zinc-800/80'
        }`}
      >
        {scriptMode === 'ambos' ? (
          <div className="flex items-baseline gap-1">
            <span className="text-lg font-bold leading-none text-zinc-50">
              {cell.hira}
            </span>
            <span className="text-xs font-medium leading-none text-zinc-400">
              {cell.kata}
            </span>
          </div>
        ) : (
          <span className="text-xl font-bold leading-none text-zinc-50">
            {scriptMode === 'hiragana' ? cell.hira : cell.kata}
          </span>
        )}

        <span className="mt-1 text-[11px] font-semibold text-rose-300/90">
          {cell.romaji}
        </span>

        {cell.note && (
          <span className="mt-0.5 line-clamp-1 text-[9px] text-zinc-500">
            {cell.note}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-stretch md:justify-end">
      {/* Fundo escuro */}
      <button
        type="button"
        aria-label="Fechar tabela Kana"
        onClick={onClose}
        className="fixed inset-0 bg-black/55 backdrop-blur-sm"
      />

      {/* Painel lateral */}
      <aside
        role="dialog"
        aria-label="Dicionário de Kana"
        className="relative z-10 flex h-[88dvh] w-full flex-col rounded-t-3xl border-t border-zinc-800 bg-zinc-900 shadow-2xl shadow-black/80 md:h-full md:max-w-md md:rounded-none md:border-t-0 md:border-l"
      >
        {/* Alça mobile */}
        <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-zinc-700 md:hidden" />
        {/* Cabeçalho */}
        <header className="flex items-center justify-between border-b border-zinc-800 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
              <Languages className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-50">
                Tabela Kana (あ / ア)
              </h2>
              <p className="text-[11px] text-zinc-400">
                Hiragana &amp; Katakana · clique para ouvir
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-zinc-800 hover:text-zinc-100"
            title="Fechar (Esc)"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Controles: busca + alfabeto + grupo */}
        <div className="space-y-3 border-b border-zinc-800 px-5 py-3.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar som ou kana (ex: tsu, shi, シ, kya)..."
              className="w-full rounded-xl border border-zinc-800 bg-zinc-950 py-2 pr-8 pl-9 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-rose-500/60 focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute top-1/2 right-2.5 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
                title="Limpar busca"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
            {(
              [
                ['ambos', 'Ambos (あア)'],
                ['hiragana', 'Hiragana'],
                ['katakana', 'Katakana'],
              ] as const
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setScriptMode(mode)}
                className={`rounded-lg py-1.5 text-[11px] font-semibold transition-colors ${
                  scriptMode === mode
                    ? 'bg-rose-500 text-white'
                    : 'text-zinc-400 hover:text-zinc-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {!normalizedQuery && (
            <div className="flex gap-1.5">
              {(
                [
                  ['basicos', 'Básicos (46)'],
                  ['dakuten', '゛ / ゜ (25)'],
                  ['combinacoes', 'Combinações (33)'],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setGroup(tabKey)}
                  className={`flex-1 rounded-lg border py-1.5 text-[11px] font-semibold transition-colors ${
                    group === tabKey
                      ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                      : 'border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Corpo com a tabela */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {normalizedQuery ? (
            searchResults.length === 0 ? (
              <p className="py-10 text-center text-xs text-zinc-400">
                Nenhum kana encontrado para &ldquo;{query}&rdquo;.
              </p>
            ) : (
              <div className="space-y-2">
                <p className="text-[11px] font-medium text-zinc-400">
                  {searchResults.length} resultado(s)
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {searchResults.map((cell, idx) =>
                    renderCell(cell, `search-${cell.hira}-${idx}`)
                  )}
                </div>
              </div>
            )
          ) : group === 'combinacoes' ? (
            <div className="space-y-1.5">
              <div className="grid grid-cols-3 gap-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                <span>ya</span>
                <span>yu</span>
                <span>yo</span>
              </div>
              {YOON_ROWS.map((row, rowIdx) => (
                <div key={rowIdx} className="grid grid-cols-3 gap-1.5">
                  {row.map((cell) => renderCell(cell, cell.hira))}
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-1.5">
              <div className="grid grid-cols-5 gap-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                <span>a</span>
                <span>i</span>
                <span>u</span>
                <span>e</span>
                <span>o</span>
              </div>
              {(group === 'basicos' ? BASIC_ROWS : DAKUTEN_ROWS).map(
                (row, rowIdx) => (
                  <div key={rowIdx} className="grid grid-cols-5 gap-1.5">
                    {row.map((cell, colIdx) =>
                      cell ? (
                        renderCell(cell, `${rowIdx}-${colIdx}-${cell.hira}`)
                      ) : (
                        <div
                          key={`empty-${rowIdx}-${colIdx}`}
                          className="rounded-xl border border-dashed border-zinc-800/40"
                        />
                      )
                    )}
                  </div>
                )
              )}
            </div>
          )}

          {/* Cola rápida de símbolos especiais e pares parecidos */}
          <div className="space-y-2 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-3.5 text-[11px] text-zinc-400">
            <p className="flex items-center gap-1.5 font-semibold text-zinc-200">
              <Volume2 className="h-3.5 w-3.5 text-rose-400" />
              Sinais especiais &amp; pegadinhas
            </p>
            <ul className="space-y-1.5 leading-relaxed">
              <li>
                <strong className="text-zinc-100">っ / ッ</strong> (tsu pequeno):
                dobra a consoante seguinte (ex.: <span className="text-zinc-200">言った</span> = i<strong>tt</strong>a).
              </li>
              <li>
                <strong className="text-zinc-100">ー</strong> (traço longo):
                alonga a vogal anterior no katakana (ex.: <span className="text-zinc-200">ガール</span> = g<strong>aa</strong>ru).
              </li>
              <li>
                <strong className="text-zinc-100">シ (shi)</strong> vs{' '}
                <strong className="text-zinc-100">ツ (tsu)</strong>: em{' '}
                <em>shi</em> os tracinhos deitam e o risco sobe; em <em>tsu</em>{' '}
                eles ficam em pé e o risco desce. O mesmo vale para{' '}
                <strong className="text-zinc-100">ン (n)</strong> vs{' '}
                <strong className="text-zinc-100">ソ (so)</strong>.
              </li>
            </ul>
          </div>
        </div>
      </aside>
    </div>
  );
}
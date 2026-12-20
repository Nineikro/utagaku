import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bookmark, BookmarkCheck, Check, CheckCircle2 } from 'lucide-react';
import { catalog, getFrequencyText } from '../data/catalog';
import { JLPT_STYLES } from '../utils/jlptColors';
import { buildFuriganaSegments, type RubySegment } from '../utils/furigana';
import type { LexiconType, LyricToken } from '../types';

interface LyricTokenItemProps {
  token: LyricToken;
  showFurigana: boolean;
  showVocabUnderline: boolean;
  showExtraUnderline: boolean;
  isJlptVisible: boolean;
  isSavedInCaderno: boolean;
  isKnown: boolean;
  onToggleCaderno: (entryId: string) => void;
  onToggleKnown: (entryId: string) => void;
}

type ExtraLexiconType = Exclude<LexiconType, 'vocab'>;

const EXTRA_UNDERLINE_CLASSES: Record<ExtraLexiconType, string> = {
  grammar: 'decoration-purple-400 decoration-dashed',
  particle: 'decoration-cyan-400 decoration-dotted',
  expression: 'decoration-pink-400 decoration-wavy',
};

const EXTRA_BADGE_STYLES: Record<
  ExtraLexiconType,
  { label: string; badge: string }
> = {
  grammar: {
    label: 'Gramática',
    badge: 'border-purple-500/40 bg-purple-500/15 text-purple-300',
  },
  particle: {
    label: 'Partícula',
    badge: 'border-cyan-500/40 bg-cyan-500/15 text-cyan-300',
  },
  expression: {
    label: 'Expressão',
    badge: 'border-pink-500/40 bg-pink-500/15 text-pink-300',
  },
};

const HAS_KANJI = /[\u4e00-\u9faf\u3400-\u4dbf\u3005]/;
const VIEWPORT_MARGIN = 12;
const POPUP_GAP = 8;

export function LyricTokenItem({
  token,
  showFurigana,
  showVocabUnderline,
  showExtraUnderline,
  isJlptVisible,
  isSavedInCaderno,
  isKnown,
  onToggleCaderno,
  onToggleKnown,
}: LyricTokenItemProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [isPinned, setIsPinned] = useState(false);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const entry = token.entryId ? catalog.lexicon[token.entryId] : undefined;
  const furiganaText = token.kanaOverride ?? entry?.kana;
  const shouldShowRuby =
    showFurigana &&
    Boolean(furiganaText) &&
    (HAS_KANJI.test(token.superficie) ||
      (Boolean(token.kanaOverride) && token.kanaOverride !== token.superficie));

  const isCategoryEnabled = Boolean(
    entry &&
      (entry.tipo === 'vocab'
        ? showVocabUnderline && isJlptVisible
        : showExtraUnderline)
  );
  const shouldShowUnderline = isCategoryEnabled && !isKnown;
  const isOpen = isCategoryEnabled && (isHovered || isPinned);

  const cancelCloseTimer = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const scheduleClose = () => {
    cancelCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setIsHovered(false);
    }, 120);
  };

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    const popupEl = popupRef.current;
    if (!triggerEl || !popupEl) return;

    const triggerRect = triggerEl.getBoundingClientRect();
    const popupRect = popupEl.getBoundingClientRect();

    if (triggerRect.bottom < 0 || triggerRect.top > window.innerHeight) {
      setIsHovered(false);
      setIsPinned(false);
      return;
    }

    const spaceAbove = triggerRect.top - VIEWPORT_MARGIN;
    const spaceBelow =
      window.innerHeight - triggerRect.bottom - VIEWPORT_MARGIN;

    let top: number;
    if (spaceAbove >= popupRect.height + POPUP_GAP) {
      top = triggerRect.top - popupRect.height - POPUP_GAP;
    } else if (spaceBelow >= popupRect.height + POPUP_GAP) {
      top = triggerRect.bottom + POPUP_GAP;
    } else {
      top =
        spaceBelow >= spaceAbove
          ? window.innerHeight - popupRect.height - VIEWPORT_MARGIN
          : VIEWPORT_MARGIN;
    }

    let left = triggerRect.left + triggerRect.width / 2 - popupRect.width / 2;
    const maxLeft = window.innerWidth - popupRect.width - VIEWPORT_MARGIN;
    left = Math.max(VIEWPORT_MARGIN, Math.min(left, maxLeft));

    popupEl.style.top = `${top}px`;
    popupEl.style.left = `${left}px`;
  }, []);

  useEffect(() => {
    if (!isCategoryEnabled) {
      setIsHovered(false);
      setIsPinned(false);
    }
  }, [isCategoryEnabled]);

  useLayoutEffect(() => {
    if (isOpen) {
      updatePosition();
    }
  }, [isOpen, updatePosition, isSavedInCaderno, isKnown]);

  useEffect(() => {
    if (!isOpen) return;

    const handleReposition = () => updatePosition();
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popupRef.current?.contains(target)
      ) {
        return;
      }
      setIsPinned(false);
      setIsHovered(false);
    };

    window.addEventListener('scroll', handleReposition, true);
    window.addEventListener('resize', handleReposition);
    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      window.removeEventListener('scroll', handleReposition, true);
      window.removeEventListener('resize', handleReposition);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    return () => cancelCloseTimer();
  }, []);

  const segments: RubySegment[] = shouldShowRuby
    ? buildFuriganaSegments(token.superficie, furiganaText)
    : [{ text: token.superficie }];

  const renderSurface = () =>
    segments.map((seg, i) =>
      seg.furigana ? (
        <ruby key={i}>
          {seg.text}
          <rt className="text-[11px] font-normal text-zinc-400 select-none">
            {seg.furigana}
          </rt>
        </ruby>
      ) : (
        <span key={i}>{seg.text}</span>
      )
    );

  if (!entry || !isCategoryEnabled) {
    return <span className="text-zinc-200">{renderSurface()}</span>;
  }

  const levelStyle = JLPT_STYLES[entry.jlpt];
  const underlineClass =
    entry.tipo === 'vocab'
      ? levelStyle.underline
      : EXTRA_UNDERLINE_CLASSES[entry.tipo];
  const extraBadge =
    entry.tipo === 'vocab' ? null : EXTRA_BADGE_STYLES[entry.tipo];

  const hasCustomReading =
    Boolean(token.kanaOverride) && token.kanaOverride !== entry.kana;
  const hasCustomRomaji =
    Boolean(token.romajiOverride) && token.romajiOverride !== entry.romaji;
  const showContextBox =
    hasCustomReading || hasCustomRomaji || Boolean(token.nota);

  const customReadingLabel = [
    hasCustomReading ? token.kanaOverride : null,
    hasCustomRomaji ? token.romajiOverride : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onMouseEnter={() => {
          if (isKnown) return;
          cancelCloseTimer();
          setIsHovered(true);
        }}
        onMouseLeave={scheduleClose}
        onClick={() => setIsPinned((prev) => !prev)}
        title={isKnown ? 'Palavra aprendida (clique para consultar)' : undefined}
        className={
          shouldShowUnderline
            ? `cursor-pointer rounded-sm px-0.5 text-left text-zinc-50 underline decoration-2 underline-offset-4 transition-colors hover:bg-zinc-800 ${underlineClass}`
            : 'cursor-pointer rounded-sm text-left text-zinc-200 transition-colors hover:bg-zinc-800/60 hover:text-zinc-50'
        }
      >
        {renderSurface()}
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={popupRef}
            role="dialog"
            style={{ top: -9999, left: -9999 }}
            onMouseEnter={cancelCloseTimer}
            onMouseLeave={scheduleClose}
            className="fixed z-50 w-80 max-w-[calc(100vw-24px)] rounded-2xl border border-zinc-700 bg-zinc-900 p-4 shadow-2xl shadow-black/80 ring-1 ring-white/5"
          >
            {/* Cabeçalho: lema + badges */}
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-2xl leading-tight font-bold text-zinc-50">
                  {entry.lema}
                </span>

                {extraBadge && (
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${extraBadge.badge}`}
                  >
                    {extraBadge.label}
                  </span>
                )}

                {(entry.tipo === 'vocab' || entry.jlpt !== 'N?') && (
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-bold ${levelStyle.badge}`}
                  >
                    {entry.jlpt}
                  </span>
                )}

                {isKnown && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                    <Check className="h-3 w-3" />
                    Aprendida
                  </span>
                )}
              </div>

              <p className="mt-1 text-sm text-zinc-300">
                {entry.kana} ·{' '}
                <span className="italic text-zinc-400">{entry.romaji}</span>
              </p>
            </div>

            {/* Forma conjugada / leitura / nota na música */}
            {showContextBox && (
              <div className="mt-3 rounded-lg bg-zinc-800/80 px-3 py-2 text-sm text-zinc-300">
                <p>
                  Na música:{' '}
                  <strong className="text-zinc-100">{token.superficie}</strong>
                  {customReadingLabel && <> ({customReadingLabel})</>}
                </p>
                {token.nota && (
                  <p className="mt-1 text-xs font-medium text-rose-300">
                    {token.nota}
                  </p>
                )}
              </div>
            )}

            {/* Classe gramatical + Significado */}
            <div className="mt-3 space-y-2">
              <span className="inline-block rounded-md bg-zinc-800 px-2.5 py-0.5 text-xs font-medium text-zinc-300">
                {entry.classe}
              </span>
              <p className="text-base leading-snug font-medium text-zinc-100">
                {entry.significado}
              </p>
            </div>

            {/* Ações: Caderno + Já sei */}
            <div className="mt-3.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleCaderno(entry.id);
                }}
                title={
                  isSavedInCaderno
                    ? 'Remover do caderno'
                    : 'Adicionar ao caderno'
                }
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                  isSavedInCaderno
                    ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                    : 'border-zinc-700 bg-zinc-800 text-zinc-200 hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-300'
                }`}
              >
                {isSavedInCaderno ? (
                  <>
                    <BookmarkCheck className="h-4 w-4" />
                    No caderno
                  </>
                ) : (
                  <>
                    <Bookmark className="h-4 w-4" />
                    Caderno
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleKnown(entry.id);
                }}
                title={
                  isKnown
                    ? 'Desmarcar como aprendida (volta a sublinhar)'
                    : 'Marcar como aprendida (remove sublinhado em todas as músicas)'
                }
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                  isKnown
                    ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'border-zinc-700 bg-zinc-800 text-zinc-200 hover:border-emerald-500/40 hover:bg-emerald-500/15 hover:text-emerald-300'
                }`}
              >
                {isKnown ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Aprendida
                  </>
                ) : (
                  <>
                    <Check className="h-4 w-4" />
                    Já sei
                  </>
                )}
              </button>
            </div>

            {/* Frequência no catálogo */}
            <p className="mt-3 border-t border-zinc-800 pt-2.5 text-xs text-zinc-400">
              {getFrequencyText(entry.id)}
            </p>
          </div>,
          document.body
        )}
    </>
  );
}
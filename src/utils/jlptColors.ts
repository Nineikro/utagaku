import type { JlptLevel } from '../types';

export interface JlptColorStyle {
  badge: string;
  underline: string;
  bar: string;
  dot: string;
}

export const JLPT_STYLES: Record<JlptLevel, JlptColorStyle> = {
  N5: {
    badge: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    underline: 'decoration-blue-400',
    bar: 'bg-blue-500',
    dot: 'bg-blue-400',
  },
  N4: {
    badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    underline: 'decoration-emerald-400',
    bar: 'bg-emerald-500',
    dot: 'bg-emerald-400',
  },
  N3: {
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    underline: 'decoration-amber-400',
    bar: 'bg-amber-400',
    dot: 'bg-amber-400',
  },
  N2: {
    badge: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
    underline: 'decoration-orange-400',
    bar: 'bg-orange-500',
    dot: 'bg-orange-400',
  },
  N1: {
    badge: 'bg-red-500/15 text-red-300 border-red-500/30',
    underline: 'decoration-red-400',
    bar: 'bg-red-500',
    dot: 'bg-red-400',
  },
  'N?': {
    badge: 'bg-zinc-700/40 text-zinc-300 border-zinc-600/50',
    underline: 'decoration-zinc-500',
    bar: 'bg-zinc-500',
    dot: 'bg-zinc-400',
  },
};
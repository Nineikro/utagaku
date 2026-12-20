import { JLPT_STYLES } from '../utils/jlptColors';
import type { JlptLevel, SongStats } from '../types';

interface DifficultyBarProps {
  stats: SongStats;
}

const ALL_LEVELS: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1', 'N?'];

export function DifficultyBar({ stats }: DifficultyBarProps) {
  const total = stats.totalUnicos;

  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-zinc-100">
            Distribuição de vocabulário e gramática
          </h3>
          <p className="text-xs text-zinc-400">
            Baseada em {total}{' '}
            {total === 1 ? 'termo único' : 'termos únicos'} · média ponderada{' '}
            <strong className="text-zinc-200">{stats.mediaPonderada}</strong>
          </p>
        </div>

        <span
          className={`rounded-full border px-3 py-1 text-xs font-bold ${JLPT_STYLES[stats.nivel].badge}`}
        >
          Classificação: {stats.nivel}
        </span>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-3 sm:grid-cols-6">
        {ALL_LEVELS.map((level) => {
          const count = stats.distribuicao[level];
          const percent = total > 0 ? Math.round((count / total) * 100) : 0;
          const style = JLPT_STYLES[level];

          return (
            <div
              key={level}
              className="flex flex-col items-center rounded-xl border border-zinc-800 bg-zinc-950/60 px-2 py-2.5"
            >
              <span
                className={`text-sm font-bold text-zinc-100 underline decoration-2 underline-offset-4 ${style.underline}`}
              >
                {level}
              </span>
              <span className="mt-1.5 text-xs font-semibold text-zinc-200">
                {count}
              </span>
              <span className="text-[11px] text-zinc-500">{percent}%</span>
            </div>
          );
        })}
      </div>

      {total === 0 ? (
        <div className="h-4 w-full rounded-full bg-zinc-800" />
      ) : (
        <div className="flex h-4 w-full overflow-hidden rounded-full bg-zinc-800">
          {ALL_LEVELS.map((level) => {
            const count = stats.distribuicao[level];
            if (count === 0) return null;
            const widthPercent = (count / total) * 100;

            return (
              <div
                key={level}
                style={{ width: `${widthPercent}%` }}
                title={`${level}: ${count} (${Math.round(widthPercent)}%)`}
                className={`h-full transition-all ${JLPT_STYLES[level].bar}`}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
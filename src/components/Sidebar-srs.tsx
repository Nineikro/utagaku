import { useRef } from 'react';
import {
  BookMarked,
  BookOpen,
  Download,
  Gamepad2,
  Heart,
  Home,
  Languages,
  ListMusic,
  Music2,
  Upload,
} from 'lucide-react';
import type { ClassifiedJlptLevel } from '../types';

export type AppTab =
  | 'home'
  | 'favoritos'
  | 'playlists'
  | 'caderno'
  | 'dicionario'
  | 'praticar';

interface SidebarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  userLevel: ClassifiedJlptLevel;
  onChangeLevel: (level: ClassifiedJlptLevel) => void;
  favoritosCount: number;
  playlistsCount: number;
  cadernoCount: number;
  dueReviewsCount?: number;
  isKanaOpen: boolean;
  onOpenKana: () => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => void;
}

const LEVELS: ClassifiedJlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

export function Sidebar({
  activeTab,
  onSelectTab,
  userLevel,
  onChangeLevel,
  favoritosCount,
  playlistsCount,
  cadernoCount,
  dueReviewsCount = 0,
  isKanaOpen,
  onOpenKana,
  onExportBackup,
  onImportBackup,
}: SidebarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const navItems: Array<{
    id: AppTab;
    label: string;
    icon: typeof Home;
    badge?: number;
  }> = [
    { id: 'home', label: 'Home', icon: Home },
    {
      id: 'favoritos',
      label: 'Favoritos',
      icon: Heart,
      badge: favoritosCount > 0 ? favoritosCount : undefined,
    },
    {
      id: 'playlists',
      label: 'Playlists',
      icon: ListMusic,
      badge: playlistsCount > 0 ? playlistsCount : undefined,
    },
    {
      id: 'caderno',
      label: 'Caderno',
      icon: BookMarked,
      badge: cadernoCount > 0 ? cadernoCount : undefined,
    },
    { id: 'dicionario', label: 'Dicionário', icon: BookOpen },
  ];

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportBackup(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  return (
    <aside className="flex h-screen w-60 shrink-0 flex-col border-r border-zinc-800 bg-zinc-900 px-4 py-5">
      <button
        type="button"
        onClick={() => onSelectTab('home')}
        className="mb-6 flex items-center gap-2.5 px-2 text-left"
      >
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500 text-white shadow-sm shadow-rose-500/20">
          <Music2 className="h-5 w-5" />
        </div>
        <div>
          <span className="block text-base font-bold tracking-tight text-zinc-100">
            UtaGaku
          </span>
          <span className="block text-xs text-zinc-400">
            Japonês com música
          </span>
        </div>
      </button>

      <nav className="flex flex-1 flex-col gap-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-rose-500/15 text-rose-400'
                  : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
              }`}
            >
              <span className="flex items-center gap-3">
                <Icon className="h-4 w-4" />
                {item.label}
              </span>
              {item.badge !== undefined && (
                <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs font-semibold text-zinc-300">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onSelectTab('praticar')}
          className={`mt-3 flex items-center justify-between rounded-xl px-4 py-2.5 text-sm font-semibold transition-all ${
            activeTab === 'praticar'
              ? 'bg-rose-600 text-white shadow-md shadow-rose-950/60'
              : 'bg-rose-500 text-white shadow-sm hover:bg-rose-600'
          }`}
        >
          <span className="flex items-center gap-2">
            <Gamepad2 className="h-4 w-4" />
            Praticar
          </span>
          {dueReviewsCount > 0 && (
            <span
              title={`${dueReviewsCount} revisão(ões) SRS pendente(s)`}
              className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-bold text-white"
            >
              {dueReviewsCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onOpenKana}
          className={`mt-1.5 flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
            isKanaOpen
              ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
              : 'border-zinc-800 bg-zinc-950/70 text-zinc-300 hover:border-zinc-700 hover:bg-zinc-800 hover:text-zinc-100'
          }`}
        >
          <span className="flex items-center gap-2">
            <Languages className="h-4 w-4 text-rose-400" />
            Tabela Kana
          </span>
          <span className="rounded-md bg-zinc-800 px-1.5 py-0.5 text-[10px] font-bold text-zinc-300">
            あ/ア
          </span>
        </button>
      </nav>

      <div className="mt-4 space-y-2.5">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-3">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Meu nível atual
          </p>
          <div className="grid grid-cols-5 gap-1">
            {LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => onChangeLevel(lvl)}
                className={`rounded-lg py-1.5 text-xs font-bold transition-colors ${
                  userLevel === lvl
                    ? 'bg-rose-500 text-white'
                    : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-100'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onExportBackup}
            title="Exportar progresso em JSON"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950/70 px-2.5 py-2 text-[11px] font-semibold text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-100"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Importar backup JSON"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-950/70 px-2.5 py-2 text-[11px] font-semibold text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-100"
          >
            <Upload className="h-3.5 w-3.5" />
            Importar
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </div>
    </aside>
  );
}
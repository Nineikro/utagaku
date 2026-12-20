
import { useRef, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Download,
  Gamepad2,
  Heart,
  Home,
  Languages,
  ListMusic,
  Menu,
  Music2,
  Upload,
  X,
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
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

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

  function selectTabAndClose(tab: AppTab) {
    onSelectTab(tab);
    setIsMobileMenuOpen(false);
  }

  const isMoreActive = activeTab === 'favoritos' || activeTab === 'playlists';

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* === DESKTOP SIDEBAR (md+) === */}
      <aside className="hidden h-full w-60 shrink-0 flex-col border-r border-zinc-800 bg-zinc-900 px-4 py-5 md:flex">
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
          </div>
        </div>
      </aside>

      {/* === MOBILE TOP BAR (< md) === */}
      <header className="flex shrink-0 items-center justify-between border-b border-zinc-800 bg-zinc-900/95 px-4 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur-md md:hidden">
        <button
          type="button"
          onClick={() => selectTabAndClose('home')}
          className="flex items-center gap-2 text-left"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500 text-white shadow-sm shadow-rose-500/20">
            <Music2 className="h-4 w-4" />
          </div>
          <span className="text-sm font-extrabold tracking-tight text-zinc-100">
            UtaGaku
          </span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            className="rounded-lg border border-zinc-800 bg-zinc-950 px-2 py-1 text-[11px] font-bold text-rose-300"
            title="Alterar nível JLPT"
          >
            {userLevel}
          </button>

          <button
            type="button"
            onClick={onOpenKana}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors ${
              isKanaOpen
                ? 'border-rose-500/60 bg-rose-500/20 text-rose-200'
                : 'border-zinc-800 bg-zinc-950 text-zinc-300'
            }`}
          >
            <Languages className="h-3.5 w-3.5 text-rose-400" />
            あ/ア
          </button>
        </div>
      </header>

      {/* === MOBILE BOTTOM NAVIGATION (< md) === */}
      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-zinc-800 bg-zinc-900/95 px-1 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] backdrop-blur-md md:hidden"
      >
        {(
          [
            { id: 'home', label: 'Home', icon: Home },
            {
              id: 'praticar',
              label: 'Praticar',
              icon: Gamepad2,
              badge: dueReviewsCount > 0 ? dueReviewsCount : undefined,
              highlight: true,
            },
            {
              id: 'caderno',
              label: 'Caderno',
              icon: BookMarked,
              badge: cadernoCount > 0 ? cadernoCount : undefined,
            },
            { id: 'dicionario', label: 'Dicionário', icon: BookOpen },
          ] as Array<{
            id: AppTab;
            label: string;
            icon: typeof Home;
            badge?: number;
            highlight?: boolean;
          }>
        ).map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => selectTabAndClose(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10px] font-semibold transition-colors ${
                isActive
                  ? 'text-rose-400'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {item.badge !== undefined && (
                  <span
                    className={`absolute -top-1.5 -right-2.5 min-w-4 rounded-full px-1 text-center text-[9px] font-extrabold leading-4 ${
                      item.highlight
                        ? 'bg-rose-500 text-white'
                        : 'bg-zinc-700 text-zinc-100'
                    }`}
                  >
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setIsMobileMenuOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10px] font-semibold transition-colors ${
            isMoreActive || isMobileMenuOpen
              ? 'text-rose-400'
              : 'text-zinc-400 hover:text-zinc-100'
          }`}
        >
          <Menu className="h-5 w-5" />
          <span>Mais</span>
        </button>
      </nav>

      {/* === MOBILE "MAIS" BOTTOM SHEET (< md) === */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex items-end md:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={() => setIsMobileMenuOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />

          <div className="relative z-10 w-full rounded-t-3xl border-t border-zinc-800 bg-zinc-900 px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-zinc-700" />

            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-bold text-zinc-100">
                Menu &amp; Configurações
              </span>
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => selectTabAndClose('favoritos')}
                className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-sm font-semibold transition-colors ${
                  activeTab === 'favoritos'
                    ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                    : 'border-zinc-800 bg-zinc-950/70 text-zinc-200'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Heart className="h-4 w-4 text-rose-400" />
                  Favoritos
                </span>
                {favoritosCount > 0 && (
                  <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
                    {favoritosCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => selectTabAndClose('playlists')}
                className={`flex w-full items-center justify-between rounded-2xl border px-4 py-3 text-sm font-semibold transition-colors ${
                  activeTab === 'playlists'
                    ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                    : 'border-zinc-800 bg-zinc-950/70 text-zinc-200'
                }`}
              >
                <span className="flex items-center gap-3">
                  <ListMusic className="h-4 w-4 text-rose-400" />
                  Playlists
                </span>
                {playlistsCount > 0 && (
                  <span className="rounded-full bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
                    {playlistsCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onOpenKana();
                }}
                className="flex w-full items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-950/70 px-4 py-3 text-sm font-semibold text-zinc-200"
              >
                <span className="flex items-center gap-3">
                  <Languages className="h-4 w-4 text-rose-400" />
                  Tabela Kana (あ / ア)
                </span>
                <span className="rounded-md bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
                  Abrir
                </span>
              </button>
            </div>

            <div className="mt-4 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-3.5">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Meu nível atual
              </p>
              <div className="grid grid-cols-5 gap-1.5">
                {LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => onChangeLevel(lvl)}
                    className={`rounded-xl py-2 text-xs font-bold transition-colors ${
                      userLevel === lvl
                        ? 'bg-rose-500 text-white'
                        : 'bg-zinc-800 text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  onExportBackup();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-xs font-semibold text-zinc-300"
              >
                <Download className="h-4 w-4" />
                Exportar JSON
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  fileInputRef.current?.click();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-xs font-semibold text-zinc-300"
              >
                <Upload className="h-4 w-4" />
                Importar JSON
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { catalog } from './data/catalog';
import {
  getDueSrsItems,
  resurrectSrsItem,
  updateSrsItemExtras,
} from './services/srsService';
import {
  exportUserStateJson,
  importUserStateJson,
  loadUserState,
  saveUserState,
} from './services/storageService-srs';
import { Sidebar, type AppTab } from './components/Sidebar-srs';
import { KanaDrawer } from './components/KanaDrawer';
import { HomePage } from './pages/HomePage';
import { SongPage } from './pages/SongPage';
import { DictionaryPage } from './pages/DictionaryPage';
import { CadernoPage } from './pages/CadernoPage';
import {
  FAVORITES_PLAYLIST_ID,
  PlaylistsPage,
} from './pages/PlaylistsPage';
import { PracticePage, type QuizSource } from './pages/PracticePage-srs';
import { TrilhaPage } from './pages/TrilhaPage';
import type {
  ClassifiedJlptLevel,
  PlacementAttempt,
  Playlist,
  SrsItem,
  UserState,
} from './types';

export default function App() {
  const [userState, setUserState] = useState<UserState>(() => loadUserState());
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [selectedSongId, setSelectedSongId] = useState<string | null>(null);
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [lessonTab, setLessonTab] = useState<'conteudo' | 'quiz'>('conteudo');
  const [practiceSource, setPracticeSource] = useState<QuizSource>('catalogo');
  const [practicePlaylistId, setPracticePlaylistId] = useState<string | null>(
    null
  );
  const [isKanaOpen, setIsKanaOpen] = useState(false);

  const mainRef = useRef<HTMLElement | null>(null);
  const scrollPositionsRef = useRef<Record<string, number>>({});
  const activeViewKeyRef = useRef<string>('tab:home');
  const isRestoringScrollRef = useRef(false);

  const currentViewKey = selectedSongId
    ? `song:${selectedSongId}`
    : activeTab === 'trilha' && selectedLessonId
      ? `lesson:${selectedLessonId}:${lessonTab}`
      : `tab:${activeTab}`;

  useEffect(() => {
    saveUserState(userState);
  }, [userState]);

  // Restaura o scroll salvo de cada tela (ou volta ao topo para músicas/novas telas)
  useLayoutEffect(() => {
    activeViewKeyRef.current = currentViewKey;
    const container = mainRef.current;
    if (!container) return;

    const targetTop = currentViewKey.startsWith('song:')
      ? 0
      : (scrollPositionsRef.current[currentViewKey] ?? 0);

    isRestoringScrollRef.current = true;
    container.scrollTop = targetTop;

    const rafId = requestAnimationFrame(() => {
      isRestoringScrollRef.current = false;
    });

    return () => cancelAnimationFrame(rafId);
  }, [currentViewKey]);

  function handleMainScroll(e: React.UIEvent<HTMLElement>) {
    if (isRestoringScrollRef.current) return;
    scrollPositionsRef.current[activeViewKeyRef.current] =
      e.currentTarget.scrollTop;
  }

  const dueReviewsCount = useMemo(
    () => getDueSrsItems(userState.srs).length,
    [userState.srs]
  );

  const lessonsProgress = userState.lessonsProgress ?? {};

  const completedLessonsCount = useMemo(
    () =>
      catalog.lessons.filter((lesson) => lessonsProgress[lesson.id]?.completed)
        .length,
    [lessonsProgress]
  );

  const playlistsForPractice = useMemo<Playlist[]>(() => {
    if (userState.favoritos.length === 0) return userState.playlists;
    return [
      {
        id: FAVORITES_PLAYLIST_ID,
        nome: 'Músicas Favoritas',
        songIds: userState.favoritos,
      },
      ...userState.playlists,
    ];
  }, [userState.favoritos, userState.playlists]);

  function handleSelectTab(tab: AppTab) {
    // Clicar novamente na aba já ativa volta suavemente ao topo (ou fecha a lição aberta)
    if (tab === activeTab && !selectedSongId) {
      if (tab === 'trilha' && selectedLessonId) {
        setSelectedLessonId(null);
        return;
      }
      scrollPositionsRef.current[`tab:${tab}`] = 0;
      mainRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSelectedSongId(null);
    if (tab === 'praticar') {
      setPracticeSource('catalogo');
      setPracticePlaylistId(null);
    }
    setActiveTab(tab);
  }

  function handleOpenLesson(
    lessonId: string,
    initialTab: 'conteudo' | 'quiz' = 'conteudo'
  ) {
    // Ao abrir uma lição (ou avançar para a próxima), sempre começa do topo
    scrollPositionsRef.current[`lesson:${lessonId}:conteudo`] = 0;
    scrollPositionsRef.current[`lesson:${lessonId}:quiz`] = 0;
    setSelectedLessonId(lessonId);
    setLessonTab(initialTab);
  }

  function handleCloseLesson() {
    setSelectedLessonId(null);
  }

  function handleChangeLessonTab(tab: 'conteudo' | 'quiz') {
    if (selectedLessonId && tab === 'quiz') {
      scrollPositionsRef.current[`lesson:${selectedLessonId}:quiz`] = 0;
    }
    setLessonTab(tab);
  }

  function handleSelectSong(songId: string) {
    setUserState((prev) => ({
      ...prev,
      historicoReproducoes: {
        ...prev.historicoReproducoes,
        [songId]: (prev.historicoReproducoes[songId] ?? 0) + 1,
      },
    }));
    setSelectedSongId(songId);
  }

  function handleToggleFavorite(songId: string) {
    setUserState((prev) => {
      const exists = prev.favoritos.includes(songId);
      return {
        ...prev,
        favoritos: exists
          ? prev.favoritos.filter((id) => id !== songId)
          : [...prev.favoritos, songId],
      };
    });
  }

  function handleToggleCaderno(entryId: string) {
    setUserState((prev) => {
      const exists = prev.caderno.includes(entryId);
      return {
        ...prev,
        caderno: exists
          ? prev.caderno.filter((id) => id !== entryId)
          : [...prev.caderno, entryId],
      };
    });
  }

  function handleToggleKnown(entryId: string) {
    setUserState((prev) => {
      const exists = prev.conhecidas.includes(entryId);
      return {
        ...prev,
        conhecidas: exists
          ? prev.conhecidas.filter((id) => id !== entryId)
          : [...prev.conhecidas, entryId],
      };
    });
  }

  function handleChangeLevel(level: ClassifiedJlptLevel) {
    setUserState((prev) => ({ ...prev, nivelAtual: level }));
  }

  function handleCreatePlaylist(nome: string): string {
    const id = `pl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setUserState((prev) => ({
      ...prev,
      playlists: [...prev.playlists, { id, nome, songIds: [] }],
    }));
    return id;
  }

  function handleRenamePlaylist(playlistId: string, novoNome: string) {
    setUserState((prev) => ({
      ...prev,
      playlists: prev.playlists.map((pl) =>
        pl.id === playlistId ? { ...pl, nome: novoNome } : pl
      ),
    }));
  }

  function handleDeletePlaylist(playlistId: string) {
    setUserState((prev) => ({
      ...prev,
      playlists: prev.playlists.filter((pl) => pl.id !== playlistId),
    }));
  }

  function handleToggleSongInPlaylist(playlistId: string, songId: string) {
    setUserState((prev) => ({
      ...prev,
      playlists: prev.playlists.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const exists = pl.songIds.includes(songId);
        return {
          ...pl,
          songIds: exists
            ? pl.songIds.filter((id) => id !== songId)
            : [...pl.songIds, songId],
        };
      }),
    }));
  }

  function handleSaveQuizScore(quizKey: string, scorePercent: number) {
    setUserState((prev) => {
      const existing = prev.notasSimulados[quizKey];
      return {
        ...prev,
        notasSimulados: {
          ...prev.notasSimulados,
          [quizKey]: {
            melhorNota: existing
              ? Math.max(existing.melhorNota, scorePercent)
              : scorePercent,
            ultimaNota: scorePercent,
            tentativas: (existing?.tentativas ?? 0) + 1,
            atualizadoEm: new Date().toISOString(),
          },
        },
      };
    });
  }

  function handleCompleteLesson(lessonId: string, scorePercent: number) {
    setUserState((prev) => {
      const currentMap = prev.lessonsProgress ?? {};
      const existing = currentMap[lessonId];
      const passed = scorePercent >= 70;
      const now = new Date().toISOString();

      return {
        ...prev,
        lessonsProgress: {
          ...currentMap,
          [lessonId]: {
            completed: Boolean(existing?.completed) || passed,
            bestScore: existing
              ? Math.max(existing.bestScore, scorePercent)
              : scorePercent,
            attempts: (existing?.attempts ?? 0) + 1,
            completedAt:
              existing?.completedAt ?? (passed ? now : undefined),
          },
        },
      };
    });
  }

  function handleRecordSrsResult(updatedItem: SrsItem, markAsKnown: boolean) {
    setUserState((prev) => {
      const nextConhecidas =
        markAsKnown && !prev.conhecidas.includes(updatedItem.entryId)
          ? [...prev.conhecidas, updatedItem.entryId]
          : prev.conhecidas;

      return {
        ...prev,
        conhecidas: nextConhecidas,
        srs: {
          ...prev.srs,
          [updatedItem.entryId]: updatedItem,
        },
      };
    });
  }

  function handleResurrectSrsItem(entryId: string) {
    setUserState((prev) => {
      const current = prev.srs[entryId];
      if (!current) return prev;

      return {
        ...prev,
        conhecidas: prev.conhecidas.filter((id) => id !== entryId),
        srs: {
          ...prev.srs,
          [entryId]: resurrectSrsItem(current),
        },
      };
    });
  }

  function handleUpdateSrsExtras(
    entryId: string,
    patch: { synonyms?: string[]; note?: string }
  ) {
    setUserState((prev) => ({
      ...prev,
      srs: {
        ...prev.srs,
        [entryId]: updateSrsItemExtras(prev.srs[entryId], entryId, patch),
      },
    }));
  }

  function handleCompletePlacement(attempt: PlacementAttempt) {
    setUserState((prev) => ({
      ...prev,
      nivelAtual: attempt.level,
      placement: {
        currentLevel: attempt.level,
        currentScore: attempt.score,
        lastTakenAt: attempt.takenAt,
        history: [...(prev.placement?.history ?? []), attempt].slice(-20),
      },
    }));
  }

  async function handleExportBackup() {
    const json = exportUserStateJson(userState);
    const fileName = `utagaku-backup-${new Date().toISOString().slice(0, 10)}.json`;

    if (Capacitor.isNativePlatform()) {
      try {
        const result = await Filesystem.writeFile({
          path: fileName,
          data: json,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        });

        await Share.share({
          title: 'Backup UtaGaku',
          text: 'Backup do seu progresso no UtaGaku',
          url: result.uri,
          dialogTitle: 'Salvar ou compartilhar backup JSON',
        });
      } catch {
        window.alert('Não foi possível exportar o backup no dispositivo.');
      }
      return;
    }

    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleImportBackup(jsonText: string) {
    try {
      const restored = importUserStateJson(jsonText);
      setUserState(restored);
      window.alert('Backup importado com sucesso!');
    } catch {
      window.alert(
        'Não foi possível importar o arquivo. Verifique se é um JSON válido do UtaGaku.'
      );
    }
  }

  function handleStartPracticeFromCaderno() {
    setSelectedSongId(null);
    setPracticeSource('caderno');
    setPracticePlaylistId(null);
    scrollPositionsRef.current['tab:praticar'] = 0;
    setActiveTab('praticar');
  }

  function handleStartPracticeFromPlaylist(playlistId: string) {
    setSelectedSongId(null);
    setPracticeSource('playlist');
    setPracticePlaylistId(playlistId);
    scrollPositionsRef.current['tab:praticar'] = 0;
    setActiveTab('praticar');
  }

  const selectedSong = selectedSongId
    ? catalog.songsById[selectedSongId]
    : null;

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-zinc-950 text-zinc-100 md:flex-row">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        userLevel={userState.nivelAtual}
        onChangeLevel={handleChangeLevel}
        completedLessonsCount={completedLessonsCount}
        totalLessonsCount={catalog.lessons.length}
        playlistsCount={userState.playlists.length}
        cadernoCount={userState.caderno.length}
        dueReviewsCount={dueReviewsCount}
        isKanaOpen={isKanaOpen}
        onOpenKana={() => setIsKanaOpen((prev) => !prev)}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
      />

      <main
        ref={mainRef}
        onScroll={handleMainScroll}
        className="flex-1 overflow-y-auto pb-20 md:pb-0"
      >
        {selectedSong ? (
          <SongPage
            song={selectedSong}
            isFavorite={userState.favoritos.includes(selectedSong.id)}
            cadernoIds={userState.caderno}
            knownIds={userState.conhecidas}
            onBack={() => setSelectedSongId(null)}
            onToggleFavorite={handleToggleFavorite}
            onToggleCaderno={handleToggleCaderno}
            onToggleKnown={handleToggleKnown}
          />
        ) : activeTab === 'home' ? (
          <HomePage
            userState={userState}
            onSelectSong={handleSelectSong}
            onToggleFavorite={handleToggleFavorite}
          />
        ) : activeTab === 'trilha' ? (
          <TrilhaPage
            lessonsProgress={lessonsProgress}
            cadernoIds={userState.caderno}
            selectedLessonId={selectedLessonId}
            lessonTab={lessonTab}
            onOpenLesson={handleOpenLesson}
            onCloseLesson={handleCloseLesson}
            onChangeLessonTab={handleChangeLessonTab}
            onCompleteLesson={handleCompleteLesson}
            onToggleCaderno={handleToggleCaderno}
            onSelectSong={handleSelectSong}
          />
        ) : activeTab === 'playlists' ? (
          <PlaylistsPage
            playlists={userState.playlists}
            favoritos={userState.favoritos}
            onCreatePlaylist={handleCreatePlaylist}
            onRenamePlaylist={handleRenamePlaylist}
            onDeletePlaylist={handleDeletePlaylist}
            onToggleSongInPlaylist={handleToggleSongInPlaylist}
            onSelectSong={handleSelectSong}
            onToggleFavorite={handleToggleFavorite}
            onPracticePlaylist={handleStartPracticeFromPlaylist}
          />
        ) : activeTab === 'caderno' ? (
          <CadernoPage
            cadernoIds={userState.caderno}
            srs={userState.srs}
            onToggleCaderno={handleToggleCaderno}
            onSelectSong={handleSelectSong}
            onUpdateSrsExtras={handleUpdateSrsExtras}
            onOpenDictionary={() => handleSelectTab('dicionario')}
            onStartPractice={handleStartPracticeFromCaderno}
          />
        ) : activeTab === 'dicionario' ? (
          <DictionaryPage
            cadernoIds={userState.caderno}
            knownIds={userState.conhecidas}
            onToggleCaderno={handleToggleCaderno}
            onToggleKnown={handleToggleKnown}
            onSelectSong={handleSelectSong}
          />
        ) : (
          <PracticePage
            cadernoIds={userState.caderno}
            playlists={playlistsForPractice}
            notasSimulados={userState.notasSimulados}
            srs={userState.srs}
            userLevel={userState.nivelAtual}
            placement={userState.placement}
            initialSource={practiceSource}
            initialPlaylistId={practicePlaylistId}
            onToggleCaderno={handleToggleCaderno}
            onSaveQuizScore={handleSaveQuizScore}
            onRecordSrsResult={handleRecordSrsResult}
            onResurrectSrsItem={handleResurrectSrsItem}
            onUpdateSrsExtras={handleUpdateSrsExtras}
            onCompletePlacement={handleCompletePlacement}
            onSelectSong={handleSelectSong}
          />
        )}
      </main>

      <KanaDrawer isOpen={isKanaOpen} onClose={() => setIsKanaOpen(false)} />
    </div>
  );
}

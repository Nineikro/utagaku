export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1' | 'N?';

export type ClassifiedJlptLevel = Exclude<JlptLevel, 'N?'>;

export type LexiconType = 'vocab' | 'grammar' | 'particle' | 'expression';

export type SrsStage = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface SrsItem {
  entryId: string;
  stage: SrsStage;
  nextReviewAt: string | null; // null quando stage === 9 (Dominado / Burned)
  correct: number;
  wrong: number;
  streak: number;
  lastReviewedAt: string | null;
  meaningCorrect?: number;
  meaningWrong?: number;
  readingCorrect?: number;
  readingWrong?: number;
  synonyms?: string[];
  note?: string;
}

export type PlacementSkill = 'vocab' | 'leitura' | 'gramatica';

export interface PlacementSkillStats {
  correct: number;
  total: number;
}

export interface PlacementAttempt {
  level: ClassifiedJlptLevel;
  score: number; // 0 a 100
  correctCount: number;
  totalQuestions: number;
  takenAt: string;
  bySkill: Record<PlacementSkill, PlacementSkillStats>;
}

export interface PlacementState {
  currentLevel: ClassifiedJlptLevel;
  currentScore: number;
  lastTakenAt: string;
  history: PlacementAttempt[];
}

export type LessonModuleId = 'basica' | 'essencial' | 'especial' | 'avancada';

export interface LessonVocabItem {
  jp: string;
  kana: string;
  romaji: string;
  meaning: string;
}

export interface LessonExample {
  jp: string;
  romaji: string;
  traducao: string;
}

export interface LessonSection {
  subtitulo: string;
  conteudo: string;
  destaques?: string[];
  tabela?: {
    colunas: string[];
    linhas: string[][];
  };
  exemplos?: LessonExample[];
}

export type LessonExercise =
  | {
      type: 'multiple-choice';
      prompt: string;
      sentenceJp?: string;
      options: string[];
      correctIndex: number;
      explanation: string;
    }
  | {
      type: 'fill-blank';
      prompt: string;
      before: string;
      after: string;
      options: string[];
      correctAnswer: string;
      explanation: string;
    }
  | {
      type: 'conjugation';
      prompt: string;
      baseWord: string;
      reading: string;
      acceptedAnswers: string[];
      explanation: string;
    }
  | {
      type: 'sentence-build';
      prompt: string;
      pieces: string[];
      correctOrder: string[];
      explanation: string;
    };

export interface GrammarLesson {
  id: string;
  moduleId: LessonModuleId;
  taeKimRef?: string;
  order: number;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  relatedEntryIds?: string[];
  vocabPreview?: LessonVocabItem[];
  secoes: LessonSection[];
  dicaFinal?: string;
  exercises: LessonExercise[];
}

export interface LessonProgress {
  completed: boolean;
  bestScore: number; // 0 a 100
  attempts: number;
  completedAt?: string;
}

export interface LexiconEntry {
  id: string;
  tipo: LexiconType;
  lema: string;
  kana: string;
  romaji: string;
  classe: string;
  jlpt: JlptLevel;
  significado: string;
  kanjis?: string[];
}

export interface LyricToken {
  superficie: string;
  entryId: string | null;
  kanaOverride?: string;
  romajiOverride?: string;
  nota?: string;
}

export interface LyricLine {
  id: string;
  timestamp?: number;
  endTimestamp?: number;
  traducao: string;
  tokens: LyricToken[];
}

export interface Song {
  id: string;
  titulo: string;
  artista: string;
  cantores?: string[];
  bannerUrl: string;
  youtubeId: string;
  linhas: LyricLine[];
}

export interface SongStats {
  nivel: ClassifiedJlptLevel;
  mediaPonderada: number;
  distribuicao: Record<JlptLevel, number>;
  totalUnicos: number;
  entryIdsUnicos: string[];
}

export interface Playlist {
  id: string;
  nome: string;
  songIds: string[];
}

export interface QuizScore {
  melhorNota: number;
  ultimaNota: number;
  tentativas: number;
  atualizadoEm: string;
}

export interface UserState {
  nivelAtual: ClassifiedJlptLevel;
  favoritos: string[];
  historicoReproducoes: Record<string, number>;
  playlists: Playlist[];
  caderno: string[];
  conhecidas: string[];
  notasSimulados: Record<string, QuizScore>;
  srs: Record<string, SrsItem>;
  placement?: PlacementState;
  lessonsProgress?: Record<string, LessonProgress>;
}

export interface EnrichedSong extends Song {
  stats: SongStats;
}

export interface TermUsage {
  count: number;
  songIds: string[];
}

export interface ArtistSummary {
  nome: string;
  songCount: number;
  bannerUrl: string;
}

export interface AvatarConfig {
  cantores?: Record<string, string>;
  produtores?: Record<string, string>;
}

export interface CatalogData {
  songs: EnrichedSong[];
  songsById: Record<string, EnrichedSong>;
  songsByLevel: Record<ClassifiedJlptLevel, EnrichedSong[]>;
  lexicon: Record<string, LexiconEntry>;
  termUsage: Record<string, TermUsage>;
  artists: ArtistSummary[];
  singers: ArtistSummary[];
  lessons: GrammarLesson[];
  lessonsById: Record<string, GrammarLesson>;
  lessonsByModule: Record<LessonModuleId, GrammarLesson[]>;
  totalSongs: number;
}

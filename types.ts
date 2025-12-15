export enum AppMode {
  GENERATOR = 'GENERATOR',
  FLASHCARDS = 'FLASHCARDS',
  QUIZ = 'QUIZ',
  GRAMMAR = 'GRAMMAR',
  COLLECTION = 'COLLECTION'
}

export enum ContentType {
  FLASHCARD = 'FLASHCARD',
  QUIZ = 'QUIZ',
  GRAMMAR_ANALYSIS = 'GRAMMAR_ANALYSIS',
  COLLECTION = 'COLLECTION'
}

export interface FlashcardItem {
  front: string;
  back: string;
  category?: string;
  // SRS Metadata
  box?: number; // Current Leitner box (0-5)
  nextReview?: number; // Timestamp for next review
}

export interface QuizItem {
  question: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string;
}

export interface GrammarError {
  original: string;
  correction: string;
  explanation: string;
  type: 'Grammar' | 'Spelling' | 'Punctuation' | 'Vocabulary';
}

export interface GrammarAnalysis {
  transcribedText: string;
  correctedText: string;
  score: number; // 0-100
  feedback: string;
  errors: GrammarError[];
}

export interface GeneratedContent {
  id: string; // Unique identifier for local storage and sharing
  title: string;
  type: ContentType;
  flashcards?: FlashcardItem[];
  quiz?: QuizItem[];
  grammarAnalysis?: GrammarAnalysis;
  items?: GeneratedContent[]; // For Collections
  lastAccessed?: number;
}

export interface FileData {
  base64: string;
  mimeType: string;
  name: string;
}
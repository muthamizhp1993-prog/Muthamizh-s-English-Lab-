import { GeneratedContent, FlashcardItem, ContentType } from '../types';

const DB_NAME = 'MuthamizhDB';
const STORE_NAME = 'decks';
const STATS_STORE = 'user_stats';
const DB_VERSION = 2; // Upgraded to support stats

export interface UserStats {
  id: string; // 'currentUser'
  lastStudyDate: string; // YYYY-MM-DD
  currentStreak: number;
  longestStreak: number;
}

export interface AggregateStats {
  totalCards: number;
  cardsLearned: number; // box > 0
  cardsMastered: number; // box >= 4
  cardsDue: number;
  masteryPercentage: number;
}

export const initDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STATS_STORE)) {
        db.createObjectStore(STATS_STORE, { keyPath: 'id' });
      }
    };
  });
};

export const saveDeck = async (content: GeneratedContent): Promise<void> => {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const record = { ...content, lastAccessed: Date.now() };
      const request = store.put(record);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  } catch (error) {
    console.error("Failed to save deck:", error);
    throw error;
  }
};

export const getDecks = async (): Promise<GeneratedContent[]> => {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
          const results = request.result.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
          resolve(results);
      };
    });
  } catch (error) {
    console.error("Failed to get decks:", error);
    return [];
  }
};

export const getDeck = async (id: string): Promise<GeneratedContent | undefined> => {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(id);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
  } catch (error) {
    console.error("Failed to get deck:", error);
    return undefined;
  }
};

export const deleteDeck = async (id: string): Promise<void> => {
  try {
    const db = await initDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(id);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve();
    });
  } catch (error) {
    console.error("Failed to delete deck:", error);
    throw error;
  }
};

export const updateDeckFlashcards = async (id: string, flashcards: FlashcardItem[]): Promise<void> => {
    const deck = await getDeck(id);
    if (deck) {
        deck.flashcards = flashcards;
        await saveDeck(deck);
    }
};

// --- Stats & Streak Logic ---

const getTodayString = () => new Date().toISOString().split('T')[0];

export const getUserStats = async (): Promise<UserStats> => {
  const db = await initDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STATS_STORE, 'readonly');
    const store = transaction.objectStore(STATS_STORE);
    const request = store.get('currentUser');

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const stats = request.result as UserStats;
      if (!stats) {
        resolve({
          id: 'currentUser',
          lastStudyDate: '',
          currentStreak: 0,
          longestStreak: 0
        });
      } else {
        resolve(stats);
      }
    };
  });
};

export const logStudyActivity = async (): Promise<UserStats> => {
  const db = await initDB();
  const today = getTodayString();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STATS_STORE, 'readwrite');
    const store = transaction.objectStore(STATS_STORE);
    const request = store.get('currentUser');

    request.onsuccess = () => {
      let stats = request.result as UserStats;
      if (!stats) {
        stats = { id: 'currentUser', lastStudyDate: '', currentStreak: 0, longestStreak: 0 };
      }

      if (stats.lastStudyDate !== today) {
        const lastDate = new Date(stats.lastStudyDate);
        const currentDate = new Date(today);
        const diffTime = Math.abs(currentDate.getTime() - lastDate.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
        
        // Note: diffDays might be NaN if lastStudyDate is ''
        if (stats.lastStudyDate && diffDays === 1) {
          stats.currentStreak += 1;
        } else if (stats.lastStudyDate && diffDays > 1) {
          stats.currentStreak = 1; // Streak broken
        } else if (!stats.lastStudyDate) {
          stats.currentStreak = 1; // First study
        }
        
        if (stats.currentStreak > stats.longestStreak) {
          stats.longestStreak = stats.currentStreak;
        }
        
        stats.lastStudyDate = today;
        store.put(stats);
      }
      resolve(stats);
    };
    
    request.onerror = () => reject(request.error);
  });
};

export const getAggregateStats = async (): Promise<AggregateStats> => {
  const decks = await getDecks();
  const flashcardDecks = decks.filter(d => d.type === ContentType.FLASHCARD && d.flashcards);
  
  let totalCards = 0;
  let cardsLearned = 0;
  let cardsMastered = 0;
  let cardsDue = 0;
  let totalMasteryPoints = 0;

  flashcardDecks.forEach(deck => {
    deck.flashcards?.forEach(card => {
      totalCards++;
      const box = card.box || 0;
      
      if (box > 0) cardsLearned++;
      if (box >= 4) cardsMastered++;
      
      // Check due
      if (!card.nextReview || card.nextReview <= Date.now()) {
        cardsDue++;
      }
      
      // Mastery points (0-5)
      totalMasteryPoints += box;
    });
  });

  const masteryPercentage = totalCards > 0 
    ? Math.round((totalMasteryPoints / (totalCards * 5)) * 100) 
    : 0;

  return {
    totalCards,
    cardsLearned,
    cardsMastered,
    cardsDue,
    masteryPercentage
  };
};
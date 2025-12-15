import React, { useState, useEffect, useMemo } from 'react';
import { FlashcardItem } from '../types';
import { ShareIcon, PlayIcon, CheckCircleIcon, XCircleIcon, RefreshIcon, Volume2Icon, StopIcon, DownloadIcon, EditIcon, SaveIcon, PlusIcon, TrashIcon } from './Icons';
import { TTSButton, SpellingButton } from './AudioControls';
import PronunciationPractice from './PronunciationPractice';

interface FlashcardViewProps {
  cards: FlashcardItem[];
  title: string;
  id: string; // Add ID for persistence
  voice: string;
  onBack: () => void;
  onShare: () => void;
  onDownload: () => void;
  onUpdateProgress: (cards: FlashcardItem[]) => void;
  onSave: (cards: FlashcardItem[], title?: string) => void;
}

const FlashcardView: React.FC<FlashcardViewProps> = ({ cards: initialCards, title, id, voice, onBack, onShare, onDownload, onUpdateProgress, onSave }) => {
  const [cards, setCards] = useState<FlashcardItem[]>(initialCards);
  const [isStudyMode, setIsStudyMode] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editedCards, setEditedCards] = useState<FlashcardItem[]>([]);
  
  // Title Editing State
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [tempTitle, setTempTitle] = useState(title);

  // Sync internal state if props change (e.g. reloaded from DB in parent)
  useEffect(() => {
    setCards(initialCards);
  }, [initialCards]);
  
  useEffect(() => {
    setTempTitle(title);
  }, [title]);

  const saveProgress = (updatedCards: FlashcardItem[]) => {
    setCards(updatedCards);
    onUpdateProgress(updatedCards);
  };

  const handleStudyResult = (cardIndex: number, success: boolean) => {
    const newCards = [...cards];
    const card = newCards[cardIndex];
    
    let newBox = card.box || 0;
    let nextInterval = 1; // Days

    if (success) {
      newBox = Math.min(newBox + 1, 5); // Max box 5
      // Intervals: 1, 3, 7, 14, 30, 60 days
      const intervals = [1, 3, 7, 14, 30, 60];
      nextInterval = intervals[Math.max(0, newBox - 1)];
    } else {
      newBox = 1; // Reset to Box 1
      nextInterval = 1;
    }

    newCards[cardIndex] = {
      ...card,
      box: newBox,
      nextReview: Date.now() + (nextInterval * 24 * 60 * 60 * 1000)
    };
    
    saveProgress(newCards);
  };

  // --- Edit Mode Logic ---

  const startEditing = () => {
    setEditedCards(JSON.parse(JSON.stringify(cards)));
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setEditedCards([]);
  };

  const saveEditing = () => {
    setCards(editedCards);
    onSave(editedCards);
    setIsEditing(false);
  };

  const addCard = () => {
    setEditedCards([...editedCards, { front: '', back: '', box: 0 }]);
  };

  const deleteCard = (index: number) => {
    const newCards = [...editedCards];
    newCards.splice(index, 1);
    setEditedCards(newCards);
  };

  const updateCard = (index: number, field: 'front' | 'back', value: string) => {
    const newCards = [...editedCards];
    newCards[index] = { ...newCards[index], [field]: value };
    setEditedCards(newCards);
  };
  
  // Title rename handler
  const saveTitle = () => {
    if (tempTitle.trim()) {
      onSave(cards, tempTitle);
      setIsEditingTitle(false);
    }
  };

  if (isStudyMode) {
    return (
      <StudySession 
        cards={cards} 
        voice={voice}
        onComplete={() => setIsStudyMode(false)}
        onResult={handleStudyResult}
        onExit={() => setIsStudyMode(false)}
      />
    );
  }

  const dueCardsCount = cards.filter(c => !c.nextReview || c.nextReview <= Date.now()).length;

  return (
    <div className="max-w-6xl mx-auto p-4 animate-fade-in">
      <div className="flex flex-col md:flex-row items-center justify-between mb-8 gap-4">
        <button 
          onClick={onBack}
          className="flex items-center text-slate-400 hover:text-white transition-colors self-start md:self-auto"
        >
          ← Back
        </button>
        
        <div className="text-center flex-grow">
          {isEditingTitle ? (
             <div className="flex items-center justify-center gap-2">
               <input 
                 type="text" 
                 value={tempTitle}
                 onChange={(e) => setTempTitle(e.target.value)}
                 className="bg-slate-800 text-white text-xl md:text-2xl font-bold px-3 py-1 rounded border border-blue-500 focus:outline-none w-full max-w-md text-center"
                 autoFocus
               />
               <button onClick={saveTitle} className="p-2 bg-green-600 hover:bg-green-500 rounded-full text-white"><CheckCircleIcon className="w-5 h-5" /></button>
             </div>
          ) : (
             <div className="flex items-center justify-center gap-2 group cursor-pointer" onClick={() => setIsEditingTitle(true)}>
                <h2 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500">
                  {title}
                </h2>
                <EditIcon className="w-4 h-4 text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity" />
             </div>
          )}
          <div className="text-slate-400 text-sm mt-1">{cards.length} Cards</div>
        </div>

        {isEditing ? (
           <div className="flex gap-2">
             <button
               onClick={cancelEditing}
               className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 font-medium transition-colors border border-slate-700"
             >
               Cancel
             </button>
             <button
               onClick={saveEditing}
               className="flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-500 rounded-lg text-white font-bold shadow-lg transition-colors"
             >
               <SaveIcon className="w-4 h-4" /> Save Changes
             </button>
           </div>
        ) : (
          <div className="flex gap-2 flex-wrap justify-center md:justify-end">
             <button
               onClick={startEditing}
               className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-200 transition-colors text-sm font-medium"
               title="Edit Cards"
             >
               <EditIcon className="w-4 h-4" />
             </button>
             <button
               onClick={onDownload}
               className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-200 transition-colors text-sm font-medium"
               title="Download File"
             >
               <DownloadIcon className="w-4 h-4" />
             </button>
             <button
               onClick={onShare}
               className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-200 transition-colors text-sm font-medium"
             >
               <ShareIcon className="w-4 h-4" /> Share
             </button>
             <button
               onClick={() => setIsStudyMode(true)}
               className="flex items-center gap-2 px-6 py-2 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 rounded-lg text-white font-bold shadow-lg shadow-blue-900/20 transition-all transform hover:scale-[1.02]"
             >
               <PlayIcon className="w-4 h-4 fill-current" />
               Study ({dueCardsCount > 0 ? dueCardsCount : 'All'})
             </button>
          </div>
        )}
      </div>

      {isEditing ? (
        <div className="space-y-4 max-w-4xl mx-auto">
          {editedCards.map((card, idx) => (
             <div key={idx} className="bg-slate-800 rounded-xl p-4 border border-slate-700 flex flex-col md:flex-row gap-4 items-start animate-fade-in">
                <div className="flex-grow space-y-2 w-full">
                  <div>
                    <label className="text-xs text-slate-500 font-bold uppercase ml-1">Front</label>
                    <textarea 
                      value={card.front}
                      onChange={(e) => updateCard(idx, 'front', e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-white focus:outline-none focus:border-blue-500 resize-none h-20"
                      placeholder="Term or Question"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 font-bold uppercase ml-1">Back</label>
                    <textarea 
                      value={card.back}
                      onChange={(e) => updateCard(idx, 'back', e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-white focus:outline-none focus:border-blue-500 resize-none h-20"
                      placeholder="Definition or Answer"
                    />
                  </div>
                </div>
                <button 
                  onClick={() => deleteCard(idx)}
                  className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors self-end md:self-center"
                  title="Delete Card"
                >
                  <TrashIcon className="w-5 h-5" />
                </button>
             </div>
          ))}
          
          <button 
            onClick={addCard}
            className="w-full py-4 border-2 border-dashed border-slate-700 hover:border-blue-500/50 hover:bg-slate-800/50 text-slate-400 hover:text-blue-400 rounded-xl transition-all flex items-center justify-center gap-2 font-medium"
          >
            <PlusIcon className="w-5 h-5" /> Add New Card
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {cards.map((card, index) => (
            <SingleFlashcard key={index} card={card} index={index} voice={voice} />
          ))}
        </div>
      )}
    </div>
  );
};

const StudySession: React.FC<{
  cards: FlashcardItem[];
  voice: string;
  onResult: (index: number, success: boolean) => void;
  onComplete: () => void;
  onExit: () => void;
}> = ({ cards, voice, onResult, onComplete, onExit }) => {
  const dueIndices = useMemo(() => {
    const indices = cards
      .map((c, i) => ({ c, i }))
      .filter(({ c }) => !c.nextReview || c.nextReview <= Date.now())
      .map(({ i }) => i);
    
    return indices.length > 0 ? indices : cards.map((_, i) => i);
  }, [cards]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [finished, setFinished] = useState(false);
  const [hasStruggled, setHasStruggled] = useState(false);

  const activeCardIndex = dueIndices[currentIndex];
  const activeCard = cards[activeCardIndex];

  useEffect(() => {
    setHasStruggled(false);
  }, [currentIndex]);

  const handleNext = (success: boolean) => {
    onResult(activeCardIndex, success);
    setIsFlipped(false);
    
    if (currentIndex < dueIndices.length - 1) {
      setTimeout(() => setCurrentIndex(c => c + 1), 150);
    } else {
      setFinished(true);
    }
  };

  const handleStillLearning = (e: React.MouseEvent) => {
    e.stopPropagation();
    setHasStruggled(true);
    setIsFlipped(false);
  };

  const handleIKnow = (e: React.MouseEvent) => {
    e.stopPropagation();
    handleNext(!hasStruggled);
  };

  if (finished) {
    return (
      <div className="max-w-2xl mx-auto p-8 text-center animate-fade-in pt-20">
        <div className="bg-slate-800 rounded-2xl p-10 border border-slate-700 shadow-2xl">
          <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircleIcon className="w-10 h-10 text-green-400" />
          </div>
          <h2 className="text-3xl font-bold mb-4 text-white">Session Complete!</h2>
          <p className="text-slate-400 mb-8 text-lg">
            You've reviewed all scheduled cards for now. Come back later for your next spaced repetition session.
          </p>
          <button
            onClick={onComplete}
            className="px-8 py-3 bg-blue-600 hover:bg-blue-500 rounded-lg font-bold text-white transition-colors"
          >
            Back to Deck
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-4 w-full h-[calc(100vh-100px)] flex flex-col justify-center animate-fade-in">
      <div className="flex justify-between items-center mb-6">
        <button onClick={onExit} className="text-slate-400 hover:text-white">Exit Study Mode</button>
        <span className="text-slate-500 font-medium">{currentIndex + 1} / {dueIndices.length}</span>
      </div>

      <div className="relative w-full aspect-[4/3] md:aspect-[16/9] perspective-1000">
         <div 
           className={`relative w-full h-full duration-500 transform-style-3d transition-all cursor-pointer ${isFlipped ? 'rotate-y-180' : ''}`}
           onClick={() => !isFlipped && setIsFlipped(true)}
         >
            {/* Front */}
            <div className="absolute inset-0 backface-hidden bg-slate-800 rounded-2xl p-8 border border-slate-700 shadow-2xl flex flex-col items-center justify-center text-center">
              <span className="absolute top-6 left-6 text-xs font-bold uppercase text-cyan-500 tracking-wider">Question</span>
              
              <div className="flex-grow flex flex-col items-center justify-center gap-4 w-full overflow-hidden">
                 <p className="text-2xl md:text-4xl font-medium text-white line-clamp-3">{activeCard.front}</p>
                 <div onClick={(e) => e.stopPropagation()} className="flex gap-2">
                   <TTSButton text={activeCard.front} voice={voice} className="scale-125" />
                   <PronunciationPractice text={activeCard.front} voice={voice} />
                 </div>
              </div>
              
              <p className="absolute bottom-6 text-slate-500 text-sm">Click to reveal answer</p>
            </div>

            {/* Back */}
            <div className="absolute inset-0 rotate-y-180 backface-hidden bg-slate-900 rounded-2xl p-8 border border-slate-700 shadow-2xl flex flex-col items-center justify-center text-center">
               <span className="absolute top-6 left-6 text-xs font-bold uppercase text-green-500 tracking-wider">Answer</span>
               <div className="flex-grow flex items-center justify-center w-full overflow-y-auto custom-scrollbar relative">
                 <div className="flex flex-col items-center gap-2 w-full">
                    <p className="text-xl md:text-2xl text-slate-200">{activeCard.back}</p>
                    <div onClick={(e) => e.stopPropagation()} className="flex gap-2">
                      <TTSButton text={activeCard.back} voice={voice} />
                      <SpellingButton text={activeCard.back} voice={voice} />
                      <PronunciationPractice text={activeCard.back} voice={voice} />
                    </div>
                 </div>
               </div>
               
               {/* Controls */}
               <div className="mt-8 w-full flex justify-between gap-4" onClick={(e) => e.stopPropagation()}>
                 <button
                   onClick={handleStillLearning}
                   className="flex-1 p-4 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 rounded-xl transition-colors group flex items-center justify-center gap-2"
                 >
                   <span className="text-red-400 font-bold group-hover:text-red-300">Still Learning</span>
                 </button>
                 <button
                   onClick={handleIKnow}
                   className="flex-1 p-4 bg-green-500/10 hover:bg-green-500/20 border border-green-500/30 rounded-xl transition-colors group flex items-center justify-center gap-2"
                 >
                   <span className="text-green-400 font-bold group-hover:text-green-300">I Know</span>
                 </button>
               </div>
            </div>
         </div>
      </div>
    </div>
  );
};

const SingleFlashcard: React.FC<{ card: FlashcardItem, index: number, voice: string }> = ({ card, index, voice }) => {
  const [isFlipped, setIsFlipped] = useState(false);
  
  const getBadge = () => {
    if (!card.box || card.box === 0) return <span className="bg-slate-700 text-slate-400 px-2 py-0.5 rounded text-[10px]">New</span>;
    const daysUntil = card.nextReview ? Math.ceil((card.nextReview - Date.now()) / (1000 * 60 * 60 * 24)) : 0;
    
    if (daysUntil <= 0) return <span className="bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded text-[10px]">Due Now</span>;
    return null;
  };

  return (
    <div 
      className="group h-64 perspective-1000 cursor-pointer"
      onClick={() => setIsFlipped(!isFlipped)}
    >
      <div className={`relative w-full h-full duration-500 transform-style-3d transition-all ${isFlipped ? 'rotate-y-180' : ''}`}>
        
        {/* Front */}
        <div className="absolute inset-0 w-full h-full backface-hidden bg-slate-800 rounded-xl p-6 border border-slate-700 shadow-lg flex flex-col justify-between group-hover:border-cyan-500/50 transition-colors">
          <div className="flex justify-between items-start">
             <div className="flex gap-2">
               <span className="text-xs font-semibold uppercase tracking-wider text-cyan-500">Front</span>
               {getBadge()}
             </div>
             {card.category && <span className="text-xs bg-slate-700 px-2 py-1 rounded text-slate-300">{card.category}</span>}
          </div>
          <div className="flex-grow flex items-center justify-center text-center">
            <p className="text-lg font-medium text-white line-clamp-6">{card.front}</p>
          </div>
          <div className="flex justify-between items-end">
             <div className="text-xs text-slate-500">Click to flip</div>
             <div onClick={(e) => e.stopPropagation()} className="flex gap-2">
               <TTSButton text={card.front} voice={voice} />
               <PronunciationPractice text={card.front} voice={voice} />
             </div>
          </div>
        </div>

        {/* Back */}
        <div className="absolute inset-0 w-full h-full backface-hidden rotate-y-180 bg-gradient-to-br from-slate-800 to-slate-900 rounded-xl p-6 border border-cyan-500/30 shadow-xl flex flex-col justify-between">
          <div className="text-xs font-semibold uppercase tracking-wider text-green-400">Back</div>
          <div className="flex-grow flex items-center justify-center text-center overflow-y-auto custom-scrollbar">
            <p className="text-lg text-slate-200">{card.back}</p>
          </div>
          <div className="flex justify-between items-end">
             <div className="text-xs text-slate-500">Click to flip back</div>
             <div onClick={(e) => e.stopPropagation()} className="flex gap-2">
               <TTSButton text={card.back} voice={voice} />
               <SpellingButton text={card.back} voice={voice} />
               <PronunciationPractice text={card.back} voice={voice} />
             </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default FlashcardView;
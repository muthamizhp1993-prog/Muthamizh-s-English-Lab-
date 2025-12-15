import React, { useState, useRef, useEffect } from 'react';
import { AppMode, ContentType, GeneratedContent, FileData, FlashcardItem, QuizItem, GrammarAnalysis } from './types';
import { generateStudyContent, analyzeGrammar } from './services/geminiService';
import { 
  getDecks, saveDeck, deleteDeck, updateDeckFlashcards, 
  getUserStats, getAggregateStats, logStudyActivity, UserStats, AggregateStats 
} from './services/storageService';
import FlashcardView from './components/FlashcardView';
import QuizView from './components/QuizView';
import GrammarView from './components/GrammarView';
import CollectionView from './components/CollectionView';
import Dashboard from './components/Dashboard';
import CameraCapture from './components/CameraCapture';
import { 
  BrainCircuitIcon, UploadIcon, DownloadIcon, FileTextIcon, LayersIcon, CheckCircleIcon, 
  MicIcon, MicOffIcon, XCircleIcon, ShareIcon, QrCodeIcon, LinkIcon, TwitterIcon, 
  WhatsAppIcon, LinkedinIcon, MailIcon, RefreshIcon, ScanLineIcon, CameraIcon, FolderIcon,
  CheckSquareIcon, SquareIcon, PlusIcon, LibraryIcon
} from './components/Icons';
// @ts-ignore
import LZString from 'lz-string';
// @ts-ignore
import QRCode from 'qrcode';

const VOICES = [
  { name: 'Kore', gender: 'Female', region: 'US' },
  { name: 'Puck', gender: 'Male', region: 'US' },
  { name: 'Charon', gender: 'Male', region: 'US' },
  { name: 'Fenrir', gender: 'Male', region: 'US' },
  { name: 'Zephyr', gender: 'Female', region: 'US' },
  { name: 'Aarav', gender: 'Male', region: 'IN' }
];

// --- Minification Helpers for Sharing ---

const SEP_REC = '\uFFFF'; // Record Separator
const SEP_UNIT = '\uFFFE'; // Unit Separator
const SEP_COLL = '\uFFFD'; // Collection Item Separator

// Minifies the content object into a dense string to save URL space (v2 format)
// Format: v2|Type|Title|Body
const minifyContent = (content: GeneratedContent): string => {
  let typeChar = 'F';
  let body = '';

  if (content.type === ContentType.FLASHCARD && content.flashcards) {
    typeChar = 'F';
    body = content.flashcards.map(c => 
      `${c.front}${SEP_UNIT}${c.back}${SEP_UNIT}${c.category || ''}`
    ).join(SEP_REC);
  } else if (content.type === ContentType.QUIZ && content.quiz) {
    typeChar = 'Q';
    body = content.quiz.map(q => {
       const opts = q.options.join(SEP_UNIT); 
       return `${q.question}${SEP_UNIT}${opts}${SEP_UNIT}${q.correctOptionIndex}${SEP_UNIT}${q.explanation}`;
    }).join(SEP_REC);
  } else if (content.type === ContentType.GRAMMAR_ANALYSIS && content.grammarAnalysis) {
    typeChar = 'G';
    body = JSON.stringify(content.grammarAnalysis);
  } else if (content.type === ContentType.COLLECTION && content.items) {
    typeChar = 'C';
    // Recursively minify items and join with SEP_COLL
    body = content.items.map(item => minifyContent(item)).join(SEP_COLL);
  }

  return `v2${SEP_UNIT}${typeChar}${SEP_UNIT}${content.title}${SEP_UNIT}${body}`;
};

// Expands data back into a GeneratedContent object
const expandContent = (data: any): GeneratedContent | null => {
  if (!data) return null;

  // 1. Handle Legacy JSON Formats
  if (typeof data !== 'string' || !data.startsWith('v2')) {
     if (Array.isArray(data)) {
        // Legacy Minified Array Logic
        const [title, typeCode, arr] = data;
        const id = Date.now().toString(36) + Math.random().toString(36).substr(2);
        if (typeCode === 0) {
           return {
             id, title, type: ContentType.FLASHCARD,
             flashcards: arr.map((item: any[]) => ({
               front: item[0], back: item[1], category: item[2], box: 0, nextReview: 0
             }))
           };
        }
        if (typeCode === 1) {
           return {
             id, title, type: ContentType.QUIZ,
             quiz: arr.map((item: any[]) => ({
               question: item[0], options: item[1], correctOptionIndex: item[2], explanation: item[3]
             }))
           };
        }
     } else if (data.id && data.title) {
       // Legacy Raw Object
       return { ...data, id: Date.now().toString(36) + Math.random().toString(36).substr(2) };
     }
     return null;
  }

  // 2. Handle v2 String Format (Custom Delimiters)
  try {
    const str = data;
    // Find header delimiters
    const i1 = str.indexOf(SEP_UNIT);
    const i2 = str.indexOf(SEP_UNIT, i1 + 1);
    const i3 = str.indexOf(SEP_UNIT, i2 + 1);
    
    if (i1 === -1 || i2 === -1 || i3 === -1) return null;

    const typeChar = str.substring(i1 + 1, i2);
    const titleStr = str.substring(i2 + 1, i3);
    const bodyStr = str.substring(i3 + 1);
    
    const id = Date.now().toString(36) + Math.random().toString(36).substr(2);

    if (typeChar === 'F') {
      const cards = bodyStr.split(SEP_REC).map((s: string) => {
         const parts = s.split(SEP_UNIT);
         return {
           front: parts[0],
           back: parts[1],
           category: parts[2] || undefined,
           box: 0,
           nextReview: 0
         };
      });
      return { id, title: titleStr, type: ContentType.FLASHCARD, flashcards: cards };
    }
    
    if (typeChar === 'Q') {
       const items = bodyStr.split(SEP_REC).map((s: string) => {
          const parts = s.split(SEP_UNIT);
          
          const question = parts[0];
          const explanation = parts[parts.length - 1];
          const correctIndex = parseInt(parts[parts.length - 2], 10);
          const options = parts.slice(1, parts.length - 2);
          
          return { question, options, correctOptionIndex: correctIndex, explanation };
       });
       return { id, title: titleStr, type: ContentType.QUIZ, quiz: items };
    }

    if (typeChar === 'G') {
      const analysis = JSON.parse(bodyStr);
      return { id, title: titleStr, type: ContentType.GRAMMAR_ANALYSIS, grammarAnalysis: analysis };
    }

    if (typeChar === 'C') {
       const itemStrings = bodyStr.split(SEP_COLL);
       const items = itemStrings.map(s => expandContent(s)).filter(i => i !== null) as GeneratedContent[];
       return { id, title: titleStr, type: ContentType.COLLECTION, items };
    }

    return null;
  } catch (e) {
    console.error("Failed to parse v2 content", e);
    return null;
  }
};

const shortenUrl = async (longUrl: string): Promise<string | null> => {
  try {
    const response = await fetch(`https://tinyurl.com/api-create.php?url=${encodeURIComponent(longUrl)}`);
    if (response.ok) {
      const text = await response.text();
      if (text.startsWith('http')) return text;
    }
  } catch (e) {
    console.warn("Shortener failed", e);
  }
  return null;
};

const App: React.FC = () => {
  const [mode, setMode] = useState<AppMode>(AppMode.GENERATOR);
  const [contentType, setContentType] = useState<ContentType>(ContentType.FLASHCARD);
  const [prompt, setPrompt] = useState('');
  const [fileData, setFileData] = useState<FileData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Data States
  const [generatedData, setGeneratedData] = useState<GeneratedContent | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [activeShareItem, setActiveShareItem] = useState<GeneratedContent | null>(null);
  
  // Library Selection State
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedDeckIds, setSelectedDeckIds] = useState<Set<string>>(new Set());
  
  // Storage & Library & Stats
  const [savedDecks, setSavedDecks] = useState<GeneratedContent[]>([]);
  const [userStats, setUserStats] = useState<UserStats | null>(null);
  const [aggregateStats, setAggregateStats] = useState<AggregateStats | null>(null);
  
  // Voice & Mic
  const [selectedVoice, setSelectedVoice] = useState('Kore');
  const [isListening, setIsListening] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const libraryRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Load Saved Decks & Stats on mount
  useEffect(() => {
    loadSavedDecks();
    loadStats();
  }, []);

  const loadSavedDecks = async () => {
    const decks = await getDecks();
    setSavedDecks(decks);
  };

  const loadStats = async () => {
    const user = await getUserStats();
    const agg = await getAggregateStats();
    setUserStats(user);
    setAggregateStats(agg);
  };

  // Load from URL if present
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const data = params.get('data');
    if (data) {
      try {
        let decompressed = LZString.decompressFromEncodedURIComponent(data);
        if (!decompressed) {
           try {
             decompressed = decodeURIComponent(escape(atob(data)));
           } catch (e) { /* Ignore legacy error */ }
        }

        if (decompressed) {
          let parsedData;
          try {
             parsedData = JSON.parse(decompressed);
          } catch (e) {
             parsedData = decompressed; // v2 string format
          }

          const content = expandContent(parsedData);

          if (content) {
            handleLoadDeck(content);
            saveDeck(content).then(loadSavedDecks);
            window.history.replaceState({}, document.title, window.location.pathname);
          } else {
             setError("Invalid share data format.");
          }
        } else {
           setError("Invalid share link.");
        }
      } catch (e) {
        console.error("Failed to load shared data", e);
        setError("Invalid or corrupted share link.");
      }
    }
  }, []);

  const scrollToLibrary = () => {
    if (libraryRef.current) {
      libraryRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const processStandardFile = () => {
      if (file.size > 4 * 1024 * 1024) { 
        setError("File size too large. Please upload a file smaller than 4MB.");
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = reader.result as string;
        const base64Content = base64String.split(',')[1];
        setFileData({
          name: file.name,
          mimeType: file.type,
          base64: base64Content
        });
        setError(null);
      };
      reader.readAsDataURL(file);
    };

    if (file.type === 'application/json' || file.name.endsWith('.json')) {
      const reader = new FileReader();
      reader.onload = async (ev) => {
        try {
          const text = ev.target?.result as string;
          let content: GeneratedContent | null = null;
          
          try {
            const json = JSON.parse(text);
            if (Array.isArray(json)) {
              content = expandContent(json);
            } else if (json.id && json.type) {
              content = json;
            }
          } catch(e) {
             if (text.startsWith('v2')) content = expandContent(text);
          }

          if (content) {
            handleLoadDeck(content);
            content.id = Date.now().toString(36) + Math.random().toString(36).substr(2);
            await saveDeck(content);
            await loadSavedDecks();
            setShareUrl("Item imported successfully!");
            setTimeout(() => setShareUrl(null), 3000);
            return;
          }
        } catch (err) {
           console.error("Import failed", err);
           setError("Failed to import valid content.");
        }
        processStandardFile();
      };
      reader.readAsText(file);
    } else {
      processStandardFile();
    }
  };

  const handleMicClick = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    if (!('webkitSpeechRecognition' in window)) {
      setError("Speech recognition is not supported in this browser.");
      return;
    }
    const recognition = new (window as any).webkitSpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';
    recognition.onstart = () => setIsListening(true);
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setPrompt(prev => prev + (prev ? ' ' : '') + transcript);
      setIsListening(false);
    };
    recognition.onerror = (event: any) => {
      console.error(event.error);
      setIsListening(false);
    };
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleGenerate = async () => {
    if (!prompt && !fileData) {
      setError("Please provide a prompt or upload a file.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (contentType === ContentType.GRAMMAR_ANALYSIS) {
        const analysis = await analyzeGrammar(fileData || undefined, prompt);
        const title = fileData?.name 
            ? `Correction: ${fileData.name}` 
            : `Grammar Check ${new Date().toLocaleDateString()}`;

        const newContent: GeneratedContent = {
          id: Date.now().toString(36),
          title: title,
          type: ContentType.GRAMMAR_ANALYSIS,
          grammarAnalysis: analysis,
          lastAccessed: Date.now()
        };

        setGeneratedData(newContent);
        setMode(AppMode.GRAMMAR);
        
        await saveDeck(newContent);
        await loadSavedDecks();
        setShareUrl("Saved to Library!");
        setTimeout(() => setShareUrl(null), 3000);

      } else {
        const result = await generateStudyContent(prompt, contentType, fileData || undefined);
        await saveDeck(result);
        await loadSavedDecks();
        await loadStats(); 
        setGeneratedData(result);
        setMode(contentType === ContentType.FLASHCARD ? AppMode.FLASHCARDS : AppMode.QUIZ);
        setShareUrl("Saved to Library!");
        setTimeout(() => setShareUrl(null), 3000);
      }
    } catch (err: any) {
      console.error(err);
      const msg = err.message || "Something went wrong.";
      if (msg.includes("500") || msg.includes("xhr")) {
        setError("Network error. Please try again with a smaller file or shorter text.");
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLoadDeck = (deck: GeneratedContent) => {
    setGeneratedData(deck);
    if (deck.type === ContentType.FLASHCARD) setMode(AppMode.FLASHCARDS);
    else if (deck.type === ContentType.QUIZ) setMode(AppMode.QUIZ);
    else if (deck.type === ContentType.GRAMMAR_ANALYSIS) setMode(AppMode.GRAMMAR);
    else if (deck.type === ContentType.COLLECTION) setMode(AppMode.COLLECTION);
    
    saveDeck(deck).then(loadSavedDecks);
  };

  const handleDeleteDeck = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (window.confirm("Are you sure you want to delete this item?")) {
      await deleteDeck(id);
      await loadSavedDecks();
      await loadStats();
      // If we are in collection view of the deleted item, reset
      if (generatedData?.id === id) handleReset();
    }
  };

  const handleUpdateProgress = async (updatedCards: FlashcardItem[]) => {
    if (generatedData && generatedData.type === ContentType.FLASHCARD) {
      const updatedDeck = { ...generatedData, flashcards: updatedCards };
      setGeneratedData(updatedDeck);
      await logStudyActivity();
      await updateDeckFlashcards(generatedData.id, updatedCards);
      await loadStats();
    }
  };

  // Unified save handler for content and title
  const handleSaveData = async (updatedContent: FlashcardItem[] | QuizItem[] | null, newTitle?: string) => {
    if (!generatedData) return;

    let updatedDeck = { ...generatedData };
    
    if (newTitle) {
      updatedDeck.title = newTitle;
    }

    if (updatedContent) {
      if (generatedData.type === ContentType.FLASHCARD) {
        updatedDeck.flashcards = updatedContent as FlashcardItem[];
      } else if (generatedData.type === ContentType.QUIZ) {
        updatedDeck.quiz = updatedContent as QuizItem[];
      }
    }
    
    setGeneratedData(updatedDeck);
    await saveDeck(updatedDeck);
    await loadSavedDecks();
    if (updatedContent) await loadStats();
  };

  const handleDownload = (deckToDownload?: GeneratedContent) => {
    const deck = deckToDownload || generatedData;
    if (!deck) return;
    try {
      const fullJsonStr = JSON.stringify(deck);
      const blob = new Blob([fullJsonStr], { type: 'application/json' });
      const href = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = href;
      link.download = `${deck.title.replace(/\s+/g, '_')}_data.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(href);
      setShareUrl("File downloaded!");
      setTimeout(() => setShareUrl(null), 3000);
    } catch (e) {
      console.error(e);
      setError("Failed to download file.");
    }
  };

  const generateShareLink = (deck: GeneratedContent): string | null => {
    const minified = minifyContent(deck);
    const compressed = LZString.compressToEncodedURIComponent(minified);
    const url = `${window.location.origin}${window.location.pathname}?data=${compressed}`;
    if (url.length < 4000) return url;
    return null;
  };

  const handleShare = (deckToShare?: GeneratedContent) => {
    const deck = deckToShare || generatedData;
    if (!deck) return;
    setActiveShareItem(deck);
  };

  const handleReset = () => {
    setMode(AppMode.GENERATOR);
    setGeneratedData(null);
    setPrompt('');
    setFileData(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    loadSavedDecks(); 
    loadStats();
    setIsSelectionMode(false);
    setSelectedDeckIds(new Set());
  };

  const handleCameraCapture = (base64: string, mimeType: string) => {
    setFileData({
      name: `Captured_Image_${new Date().toLocaleTimeString()}.jpg`,
      mimeType,
      base64
    });
  };

  // --- Collection Grouping Logic ---

  const toggleSelectionMode = () => {
    setIsSelectionMode(!isSelectionMode);
    setSelectedDeckIds(new Set());
  };

  const toggleDeckSelection = (id: string) => {
    const newSelection = new Set(selectedDeckIds);
    if (newSelection.has(id)) {
      newSelection.delete(id);
    } else {
      newSelection.add(id);
    }
    setSelectedDeckIds(newSelection);
  };

  const handleCreateCollection = async () => {
    if (selectedDeckIds.size === 0) return;
    const title = prompt("Enter a title for your new collection:");
    if (!title) return;

    // Get the selected items
    const selectedItems = savedDecks.filter(d => selectedDeckIds.has(d.id));
    
    // Create new Collection
    const newCollection: GeneratedContent = {
      id: Date.now().toString(36),
      title: title,
      type: ContentType.COLLECTION,
      items: selectedItems,
      lastAccessed: Date.now()
    };

    await saveDeck(newCollection);
    await loadSavedDecks();
    
    // Reset selection
    setIsSelectionMode(false);
    setSelectedDeckIds(new Set());
    setShareUrl("Collection Created!");
    setTimeout(() => setShareUrl(null), 3000);
  };


  const ShareToast = () => (
    <div className={`fixed top-6 right-6 z-50 transform transition-all duration-300 ${shareUrl ? 'translate-y-0 opacity-100' : '-translate-y-8 opacity-0 pointer-events-none'}`}>
      <div className="bg-green-500 text-white px-6 py-3 rounded-lg shadow-xl flex items-center gap-2 font-medium">
        <CheckCircleIcon className="w-5 h-5" />
        {shareUrl}
      </div>
    </div>
  );

  const ShareModal = () => {
    const [longLink, setLongLink] = useState<string | null>(null);
    const [shortLink, setShortLink] = useState<string | null>(null);
    const [isShortening, setIsShortening] = useState(false);
    const [qrCodeImg, setQrCodeImg] = useState<string | null>(null);
    const [copyBtnText, setCopyBtnText] = useState('Copy Link');

    useEffect(() => {
      if (activeShareItem) {
        const generatedLink = generateShareLink(activeShareItem);
        setLongLink(generatedLink);
        
        if (generatedLink) {
          QRCode.toDataURL(generatedLink, { width: 300, margin: 1, color: { dark: '#0f172a', light: '#ffffff' } })
             .then(setQrCodeImg)
             .catch(console.error);
          if (generatedLink.length < 2500) { 
            setIsShortening(true);
            shortenUrl(generatedLink).then((short) => {
              if (short) {
                setShortLink(short);
                QRCode.toDataURL(short, { width: 300, margin: 1, color: { dark: '#0f172a', light: '#ffffff' } })
                 .then(setQrCodeImg);
              }
              setIsShortening(false);
            });
          }
        }
      }
    }, [activeShareItem]);

    if (!activeShareItem) return null;
    const displayLink = shortLink || longLink;

    const handleCopy = () => {
      if (displayLink) {
        navigator.clipboard.writeText(displayLink);
        setCopyBtnText('Copied!');
        setTimeout(() => setCopyBtnText('Copy Link'), 2000);
      }
    };

    const handleWebShare = async () => {
       if (displayLink && navigator.share) {
         try {
           await navigator.share({
             title: activeShareItem.title,
             text: `Check out this study set: ${activeShareItem.title}`,
             url: displayLink
           });
         } catch (e) {
           console.log("Share cancelled or failed");
         }
       }
    };
    
    const encodedUrl = encodeURIComponent(displayLink || '');
    const encodedText = encodeURIComponent(`Check out this study set: ${activeShareItem.title}`);
    
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-fade-in" onClick={() => setActiveShareItem(null)}>
        <div className="bg-slate-800 border border-slate-700 p-6 rounded-2xl shadow-2xl max-w-md w-full relative overflow-hidden" onClick={e => e.stopPropagation()}>
           <div className="flex justify-between items-start mb-6">
             <div>
                <h3 className="text-white font-bold text-xl">Share {activeShareItem.type === ContentType.GRAMMAR_ANALYSIS ? 'Correction' : activeShareItem.type === ContentType.COLLECTION ? 'Collection' : 'Study Set'}</h3>
                <p className="text-slate-400 text-sm mt-1 truncate max-w-[280px]">{activeShareItem.title}</p>
             </div>
             <button onClick={() => setActiveShareItem(null)} className="text-slate-500 hover:text-white transition-colors">
               <XCircleIcon className="w-6 h-6" />
             </button>
           </div>
           {displayLink ? (
             <div className="space-y-6">
               <div>
                  <div className="flex items-center gap-2 bg-slate-900 rounded-lg p-1.5 border border-slate-700">
                      <div className="flex-grow px-3 py-1.5 text-sm text-slate-400 truncate font-mono select-all">
                        {isShortening ? 'Shortening link...' : displayLink}
                      </div>
                      <button 
                        onClick={handleCopy} 
                        className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-md text-sm font-bold transition-colors flex items-center gap-2 whitespace-nowrap"
                      >
                        <LinkIcon className="w-4 h-4" /> {copyBtnText}
                      </button>
                  </div>
                  {isShortening && <div className="text-xs text-blue-400 mt-1 ml-1 flex items-center gap-1"><RefreshIcon className="w-3 h-3 animate-spin"/> creating short link...</div>}
                  {shortLink && <div className="text-xs text-green-400 mt-1 ml-1">✓ Short link generated</div>}
               </div>
               <div className="grid grid-cols-4 gap-4">
                 <a href={`https://wa.me/?text=${encodedText}%20${encodedUrl}`} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-2 group">
                   <div className="w-12 h-12 rounded-full bg-green-500/20 group-hover:bg-green-500/30 flex items-center justify-center transition-colors"><WhatsAppIcon className="w-6 h-6 text-green-400" /></div>
                   <span className="text-xs text-slate-400">WhatsApp</span>
                 </a>
                 <a href={`https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-2 group">
                   <div className="w-12 h-12 rounded-full bg-slate-700 group-hover:bg-slate-600 flex items-center justify-center transition-colors"><TwitterIcon className="w-5 h-5 text-white" /></div>
                   <span className="text-xs text-slate-400">X</span>
                 </a>
                 <a href={`mailto:?subject=${encodedText}&body=${encodedText}%20${encodedUrl}`} className="flex flex-col items-center gap-2 group">
                   <div className="w-12 h-12 rounded-full bg-purple-500/20 group-hover:bg-purple-500/30 flex items-center justify-center transition-colors"><MailIcon className="w-6 h-6 text-purple-400" /></div>
                   <span className="text-xs text-slate-400">Email</span>
                 </a>
                  <a href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center gap-2 group">
                   <div className="w-12 h-12 rounded-full bg-blue-700/20 group-hover:bg-blue-700/30 flex items-center justify-center transition-colors"><LinkedinIcon className="w-6 h-6 text-blue-400" /></div>
                   <span className="text-xs text-slate-400">LinkedIn</span>
                 </a>
               </div>
               {navigator.share && (
                 <button onClick={handleWebShare} className="w-full py-3 mt-2 bg-slate-700 hover:bg-slate-600 rounded-xl font-semibold text-white transition-colors flex justify-center items-center gap-2">
                   <ShareIcon className="w-5 h-5" /> Open System Share Menu
                 </button>
               )}
               <div className="flex flex-col items-center pt-2 border-t border-slate-700/50">
                  <span className="text-slate-500 text-xs uppercase font-bold tracking-wider mb-3">Scan Code</span>
                  {qrCodeImg && <img src={qrCodeImg} alt="QR Code" className="w-32 h-32 rounded-lg border-4 border-white" />}
               </div>
             </div>
           ) : (
             <div className="text-center py-8">
               <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4"><ShareIcon className="w-8 h-8 text-red-400" /></div>
               <h4 className="text-lg font-bold text-white mb-2">Content Too Large for Link</h4>
               <p className="text-slate-400 text-sm mb-6 max-w-xs mx-auto">This item has too much content to be shared via a web link. You can download the file instead.</p>
               <button onClick={() => handleDownload(activeShareItem)} className="px-6 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-white font-medium flex items-center gap-2 mx-auto"><DownloadIcon className="w-4 h-4" /> Download File</button>
             </div>
           )}
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center relative overflow-hidden">
         <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-blue-900/20 via-slate-900 to-slate-900"></div>
         <div className="relative z-10 flex flex-col items-center">
            <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-6 shadow-[0_0_15px_rgba(59,130,246,0.5)]"></div>
            <h2 className="text-2xl font-bold text-white mb-2">Analyzing content...</h2>
            <p className="text-slate-400">Muthamizh's English is working its magic</p>
         </div>
      </div>
    );
  }

  // --- Views Handling ---

  if (mode === AppMode.GRAMMAR && generatedData?.grammarAnalysis) {
    return (
      <div className="min-h-screen bg-slate-900 overflow-hidden relative">
        <ShareToast />
        <ShareModal />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-purple-900/20 via-slate-900 to-slate-900 pointer-events-none"></div>
        <div className="relative z-10 py-8">
          <GrammarView 
            analysis={generatedData.grammarAnalysis}
            title={generatedData.title}
            onBack={handleReset} 
            onShare={() => handleShare()}
            onDownload={() => handleDownload()}
            onRename={(newTitle) => handleSaveData(null, newTitle)}
          />
        </div>
      </div>
    );
  }

  if (mode === AppMode.FLASHCARDS && generatedData?.flashcards) {
    return (
      <div className="min-h-screen bg-slate-900 overflow-hidden relative">
        <ShareToast />
        <ShareModal />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-cyan-900/20 via-slate-900 to-slate-900 pointer-events-none"></div>
        <div className="relative z-10 py-8">
           <FlashcardView 
             cards={generatedData.flashcards} 
             title={generatedData.title} 
             id={generatedData.id}
             voice={selectedVoice}
             onBack={handleReset} 
             onShare={() => handleShare()}
             onDownload={() => handleDownload()}
             onUpdateProgress={handleUpdateProgress}
             onSave={(cards, title) => handleSaveData(cards, title)}
           />
        </div>
      </div>
    );
  }

  if (mode === AppMode.QUIZ && generatedData?.quiz) {
    return (
      <div className="min-h-screen bg-slate-900 overflow-hidden relative">
        <ShareToast />
        <ShareModal />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-900/20 via-slate-900 to-slate-900 pointer-events-none"></div>
        <div className="relative z-10 py-8">
          <QuizView 
            questions={generatedData.quiz} 
            title={generatedData.title} 
            voice={selectedVoice}
            onBack={handleReset}
            onDownload={() => handleDownload()} 
            onShare={() => handleShare()}
            onSave={(questions, title) => handleSaveData(questions, title)}
          />
        </div>
      </div>
    );
  }

  if (mode === AppMode.COLLECTION && generatedData?.items) {
    return (
      <div className="min-h-screen bg-slate-900 overflow-hidden relative">
        <ShareToast />
        <ShareModal />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-900/20 via-slate-900 to-slate-900 pointer-events-none"></div>
        <div className="relative z-10 py-8">
           <CollectionView 
             collection={generatedData}
             onBack={handleReset}
             onOpenItem={handleLoadDeck}
             onShare={() => handleShare()}
             onDownload={() => handleDownload()}
           />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 font-sans selection:bg-blue-500/30">
      <ShareToast />
      <ShareModal />
      
      {isCameraOpen && (
        <CameraCapture 
          onCapture={handleCameraCapture} 
          onClose={() => setIsCameraOpen(false)} 
        />
      )}
      
      <div className="fixed inset-0 z-0">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-600/10 rounded-full blur-[120px]"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-cyan-600/10 rounded-full blur-[120px]"></div>
      </div>

      <div className="relative z-10 max-w-4xl mx-auto px-6 py-12 md:py-20">
        <div className="text-center mb-16">
          <div className="inline-flex items-center justify-center p-3 bg-blue-500/10 rounded-2xl mb-6 ring-1 ring-blue-500/20">
            <BrainCircuitIcon className="w-10 h-10 text-blue-400" />
          </div>
          <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight mb-4">
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-cyan-400 to-emerald-400">
              Muthamizh's English
            </span>
          </h1>
          <p className="text-slate-400 text-lg md:text-xl max-w-2xl mx-auto">
            Transform your notes, scan test papers, or ideas into interactive study materials.
          </p>
        </div>

        <div className="bg-slate-800/50 backdrop-blur-xl rounded-3xl border border-slate-700/50 shadow-2xl overflow-hidden p-8 md:p-10">
          <div className="flex flex-col md:flex-row gap-6 justify-between items-center mb-8">
            <div className="flex p-1 bg-slate-900/50 rounded-xl border border-slate-700/50 overflow-x-auto max-w-full">
              <button
                onClick={() => setContentType(ContentType.FLASHCARD)}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-medium transition-all duration-300 whitespace-nowrap ${
                  contentType === ContentType.FLASHCARD 
                    ? 'bg-blue-600 text-white shadow-lg' 
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <LayersIcon className="w-4 h-4" /> Flashcards
              </button>
              <button
                onClick={() => setContentType(ContentType.QUIZ)}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-medium transition-all duration-300 whitespace-nowrap ${
                  contentType === ContentType.QUIZ 
                    ? 'bg-blue-600 text-white shadow-lg' 
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <FileTextIcon className="w-4 h-4" /> Quiz
              </button>
              <button
                onClick={scrollToLibrary}
                className="flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-medium transition-all duration-300 whitespace-nowrap text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <LibraryIcon className="w-4 h-4" /> Library
              </button>
              <button
                onClick={() => setContentType(ContentType.GRAMMAR_ANALYSIS)}
                className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-medium transition-all duration-300 whitespace-nowrap ${
                  contentType === ContentType.GRAMMAR_ANALYSIS 
                    ? 'bg-purple-600 text-white shadow-lg' 
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <ScanLineIcon className="w-4 h-4" /> Scan Test
              </button>
            </div>
            <div className="flex items-center gap-3 bg-slate-900/50 p-2 rounded-xl border border-slate-700/50">
              <span className="text-slate-400 text-sm ml-2 font-medium">AI Voice:</span>
              <select 
                value={selectedVoice}
                onChange={(e) => setSelectedVoice(e.target.value)}
                className="bg-slate-800 text-white text-sm rounded-lg px-3 py-1.5 border-none outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
              >
                {VOICES.map(v => (
                  <option key={v.name} value={v.name}>{v.name} ({v.region})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-8">
            <div className="relative">
              <label className="block text-sm font-semibold text-slate-300 mb-3 ml-1">
                {contentType === ContentType.GRAMMAR_ANALYSIS ? 'Add instructions (optional)' : 'What do you want to study?'}
              </label>
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={contentType === ContentType.GRAMMAR_ANALYSIS ? "E.g. Correct this essay" : "Paste notes, or record your voice..."}
                className="w-full h-32 bg-slate-900/80 border border-slate-700 rounded-xl p-4 text-slate-200 placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all resize-none"
              />
              <button onClick={handleMicClick} className={`absolute bottom-4 right-4 p-2 rounded-full transition-all ${isListening ? 'bg-red-500 text-white animate-pulse' : 'bg-slate-700 text-slate-400 hover:text-white hover:bg-slate-600'}`} title="Dictate">
                {isListening ? <MicOffIcon className="w-5 h-5" /> : <MicIcon className="w-5 h-5" />}
              </button>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-300 mb-3 ml-1">
                {contentType === ContentType.GRAMMAR_ANALYSIS ? 'Upload Test Paper or Handwritten Note' : 'Or upload a document'}
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div 
                  className={`relative group cursor-pointer border-2 border-dashed rounded-xl p-8 transition-all duration-300 flex flex-col items-center justify-center text-center ${fileData && !fileData.name.startsWith("Captured") ? 'border-green-500/50 bg-green-500/5' : 'border-slate-700 hover:border-blue-500/50 hover:bg-slate-800/50'}`}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*,application/pdf,text/plain,audio/*,application/json" className="hidden" />
                  {fileData && !fileData.name.startsWith("Captured") ? (
                    <>
                      <div className="w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center mb-3"><FileTextIcon className="w-6 h-6 text-green-400" /></div>
                      <p className="text-green-400 font-medium truncate max-w-full px-2">{fileData.name}</p>
                      <p className="text-slate-500 text-sm mt-1">Click to replace</p>
                    </>
                  ) : (
                    <>
                      <div className="w-12 h-12 bg-slate-700/50 group-hover:bg-blue-500/20 rounded-full flex items-center justify-center mb-3 transition-colors"><UploadIcon className="w-6 h-6 text-slate-400 group-hover:text-blue-400" /></div>
                      <p className="text-slate-300 font-medium">Upload File</p>
                      <p className="text-slate-600 text-xs mt-1">PDF, Audio, Images</p>
                    </>
                  )}
                </div>
                <button
                  onClick={() => setIsCameraOpen(true)}
                  className={`relative border-2 border-dashed rounded-xl p-8 transition-all duration-300 flex flex-col items-center justify-center text-center ${fileData && fileData.name.startsWith("Captured") ? 'border-green-500/50 bg-green-500/5' : 'border-slate-700 hover:border-purple-500/50 hover:bg-slate-800/50'}`}
                >
                   {fileData && fileData.name.startsWith("Captured") ? (
                     <>
                        <div className="w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center mb-3"><CameraIcon className="w-6 h-6 text-green-400" /></div>
                        <p className="text-green-400 font-medium">Photo Captured</p>
                        <p className="text-slate-500 text-sm mt-1">Click to retake</p>
                     </>
                   ) : (
                     <>
                        <div className="w-12 h-12 bg-slate-700/50 group-hover:bg-purple-500/20 rounded-full flex items-center justify-center mb-3 transition-colors"><CameraIcon className="w-6 h-6 text-slate-400 group-hover:text-purple-400" /></div>
                        <p className="text-slate-300 font-medium">Use Camera</p>
                        <p className="text-slate-600 text-xs mt-1">Take a photo</p>
                     </>
                   )}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg text-red-400 text-sm text-center">{error}</div>
            )}

            <button
              onClick={handleGenerate}
              className={`w-full py-4 bg-gradient-to-r rounded-xl font-bold text-lg text-white shadow-xl transition-all transform hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed ${contentType === ContentType.GRAMMAR_ANALYSIS ? 'from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 shadow-purple-900/20' : 'from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 shadow-blue-900/20'}`}
              disabled={!prompt && !fileData}
            >
              {contentType === ContentType.GRAMMAR_ANALYSIS ? 'Scan & Correct' : `Generate ${contentType === ContentType.FLASHCARD ? 'Flashcards' : 'Quiz'}`}
            </button>
          </div>
        </div>

        <div ref={libraryRef} className="mt-16 animate-fade-in">
          {savedDecks.length > 0 ? (
            <>
            <Dashboard userStats={userStats} aggregateStats={aggregateStats} />
            <div className="flex items-center justify-between mb-6">
               <div className="flex items-center gap-4">
                 <h3 className="text-xl font-semibold text-slate-300 pl-2 border-l-4 border-blue-500">Your Library</h3>
                 <button 
                   onClick={toggleSelectionMode} 
                   className={`text-xs px-2 py-1 rounded border transition-colors ${isSelectionMode ? 'bg-blue-600 border-blue-500 text-white' : 'border-slate-600 text-slate-500 hover:text-blue-400'}`}
                 >
                   {isSelectionMode ? 'Cancel Selection' : 'Select to Group'}
                 </button>
               </div>
               
               {isSelectionMode && selectedDeckIds.size > 0 ? (
                  <button 
                    onClick={handleCreateCollection}
                    className="text-sm bg-blue-600 hover:bg-blue-500 text-white px-3 py-1.5 rounded-lg font-medium flex items-center gap-1 shadow-lg animate-fade-in"
                  >
                    <PlusIcon className="w-4 h-4" /> Group ({selectedDeckIds.size})
                  </button>
               ) : (
                  <button onClick={() => fileInputRef.current?.click()} className="text-sm text-blue-400 hover:text-blue-300 font-medium flex items-center gap-1"><UploadIcon className="w-4 h-4" /> Import</button>
               )}
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {savedDecks.map((deck) => {
                const isSelected = selectedDeckIds.has(deck.id);
                
                return (
                <div 
                  key={deck.id}
                  onClick={() => {
                     if (isSelectionMode) {
                        toggleDeckSelection(deck.id);
                     } else {
                        handleLoadDeck(deck);
                     }
                  }}
                  className={`relative bg-slate-800/80 border rounded-xl p-5 cursor-pointer transition-all group overflow-hidden ${
                    isSelected ? 'border-blue-500 bg-blue-900/20 ring-1 ring-blue-500' : 'border-slate-700 hover:bg-slate-800 hover:border-blue-500/50'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className={`p-2 rounded-lg bg-slate-900/50 ${
                       deck.type === ContentType.GRAMMAR_ANALYSIS ? 'text-purple-400' : 
                       deck.type === ContentType.COLLECTION ? 'text-indigo-400' : 'text-blue-400'
                    }`}>
                      {deck.type === ContentType.FLASHCARD ? <LayersIcon className="w-5 h-5" /> : 
                       deck.type === ContentType.QUIZ ? <FileTextIcon className="w-5 h-5" /> : 
                       deck.type === ContentType.COLLECTION ? <FolderIcon className="w-5 h-5" /> :
                       <ScanLineIcon className="w-5 h-5" />}
                    </div>
                    
                    {isSelectionMode ? (
                       <div className={`p-1 rounded-full ${isSelected ? 'text-blue-500' : 'text-slate-600'}`}>
                          {isSelected ? <CheckSquareIcon className="w-6 h-6" /> : <SquareIcon className="w-6 h-6" />}
                       </div>
                    ) : (
                      <div className="flex gap-1">
                        <button onClick={(e) => { e.stopPropagation(); handleShare(deck); }} className="p-1.5 text-slate-500 hover:text-blue-400 hover:bg-slate-700/50 rounded-lg transition-colors z-10" title="Share Options"><ShareIcon className="w-5 h-5" /></button>
                        <button onClick={(e) => handleDeleteDeck(e, deck.id)} className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-slate-700/50 rounded-lg transition-colors z-10" title="Delete"><XCircleIcon className="w-5 h-5" /></button>
                      </div>
                    )}
                  </div>
                  <h4 className="font-semibold text-slate-200 truncate pr-4">{deck.title}</h4>
                  <p className="text-sm text-slate-500 mt-1">
                    {deck.type === ContentType.FLASHCARD 
                      ? `${deck.flashcards?.length || 0} Cards` 
                      : deck.type === ContentType.QUIZ 
                         ? `${deck.quiz?.length || 0} Questions`
                         : deck.type === ContentType.COLLECTION
                            ? `${deck.items?.length || 0} Items`
                            : `Score: ${deck.grammarAnalysis?.score || 0}%`}
                  </p>
                  <div className={`absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r transform scale-x-0 group-hover:scale-x-100 transition-transform origin-left ${
                    deck.type === ContentType.GRAMMAR_ANALYSIS ? 'from-purple-500 to-pink-500' : 
                    deck.type === ContentType.COLLECTION ? 'from-indigo-500 to-purple-500' :
                    'from-blue-500 to-cyan-500'
                  }`}></div>
                </div>
              )})}
            </div>
            </>
          ) : (
             <div className="text-center py-20 bg-slate-800/30 rounded-3xl border border-dashed border-slate-700">
                 <LibraryIcon className="w-16 h-16 mx-auto text-slate-600 mb-4" />
                 <h3 className="text-xl font-bold text-slate-400">Library is Empty</h3>
                 <p className="text-slate-500 mt-2">Generate flashcards, quizzes, or corrections to fill your library.</p>
             </div>
          )}
        </div>

        <p className="text-center text-slate-600 mt-16 text-sm">Powered by Google Gemini • Built with React & Tailwind</p>
      </div>
    </div>
  );
};

export default App;
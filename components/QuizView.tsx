import React, { useState, useEffect } from 'react';
import { QuizItem } from '../types';
import { CheckCircleIcon, XCircleIcon, RefreshIcon, Volume2Icon, DownloadIcon, ShareIcon, EditIcon, SaveIcon, PlusIcon, TrashIcon } from './Icons';
import { TTSButton, SpellingButton } from './AudioControls';
import PronunciationPractice from './PronunciationPractice';

interface QuizViewProps {
  questions: QuizItem[];
  title: string;
  voice: string;
  onBack: () => void;
  onDownload: () => void;
  onShare: () => void;
  onSave: (questions: QuizItem[], title?: string) => void;
}

const QuizView: React.FC<QuizViewProps> = ({ questions: initialQuestions, title, voice, onBack, onDownload, onShare, onSave }) => {
  const [questions, setQuestions] = useState<QuizItem[]>(initialQuestions);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [score, setScore] = useState(0);
  const [showResults, setShowResults] = useState(false);

  // Edit State
  const [isEditing, setIsEditing] = useState(false);
  const [editedQuestions, setEditedQuestions] = useState<QuizItem[]>([]);
  
  // Title Edit State
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [tempTitle, setTempTitle] = useState(title);

  // Sync internal state if props change
  useEffect(() => {
    setQuestions(initialQuestions);
  }, [initialQuestions]);
  
  useEffect(() => {
    setTempTitle(title);
  }, [title]);

  const currentQuestion = questions[currentQuestionIndex];

  // --- Edit Mode Logic ---
  const startEditing = () => {
    setEditedQuestions(JSON.parse(JSON.stringify(questions)));
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setEditedQuestions([]);
  };

  const saveEditing = () => {
    setQuestions(editedQuestions);
    onSave(editedQuestions);
    setIsEditing(false);
    resetQuiz(); // Reset progress if questions changed
  };

  const addQuestion = () => {
    setEditedQuestions([...editedQuestions, { 
      question: '', 
      options: ['', '', '', ''], 
      correctOptionIndex: 0, 
      explanation: '' 
    }]);
  };

  const deleteQuestion = (index: number) => {
    const newQ = [...editedQuestions];
    newQ.splice(index, 1);
    setEditedQuestions(newQ);
  };

  const updateQuestion = (index: number, field: string, value: any) => {
    const newQ = [...editedQuestions];
    (newQ[index] as any)[field] = value;
    setEditedQuestions(newQ);
  };

  const updateOption = (qIndex: number, oIndex: number, value: string) => {
     const newQ = [...editedQuestions];
     const options = [...newQ[qIndex].options];
     options[oIndex] = value;
     newQ[qIndex].options = options;
     setEditedQuestions(newQ);
  };
  
  const saveTitle = () => {
    if (tempTitle.trim()) {
      onSave(questions, tempTitle);
      setIsEditingTitle(false);
    }
  };

  // --- Quiz Logic ---

  const handleOptionSelect = (index: number) => {
    if (isAnswered) return;
    setSelectedOption(index);
    setIsAnswered(true);
    
    if (index === currentQuestion.correctOptionIndex) {
      setScore(s => s + 1);
    }
  };

  const handleNext = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
      setSelectedOption(null);
      setIsAnswered(false);
    } else {
      setShowResults(true);
    }
  };

  const resetQuiz = () => {
    setCurrentQuestionIndex(0);
    setSelectedOption(null);
    setIsAnswered(false);
    setScore(0);
    setShowResults(false);
  };

  if (showResults) {
    return (
      <div className="max-w-2xl mx-auto p-8 text-center animate-fade-in">
        <div className="bg-slate-800 rounded-2xl p-10 border border-slate-700 shadow-2xl">
          <h2 className="text-3xl font-bold mb-4 text-white">Quiz Completed!</h2>
          <div className="text-6xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-green-400 to-blue-500 mb-6">
            {questions.length > 0 ? Math.round((score / questions.length) * 100) : 0}%
          </div>
          <p className="text-slate-400 mb-8 text-lg">
            You answered {score} out of {questions.length} questions correctly.
          </p>
          <div className="flex gap-4 justify-center">
            <button
              onClick={resetQuiz}
              className="flex items-center gap-2 px-6 py-3 bg-slate-700 hover:bg-slate-600 rounded-lg font-medium transition-colors"
            >
              <RefreshIcon className="w-5 h-5" /> Try Again
            </button>
            <button
              onClick={onBack}
              className="px-6 py-3 bg-blue-600 hover:bg-blue-500 rounded-lg font-medium transition-colors"
            >
              Generate New
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Render Editor ---
  if (isEditing) {
     return (
        <div className="max-w-4xl mx-auto p-4 animate-fade-in">
           <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-white">Edit Quiz</h2>
              <div className="flex gap-2">
                <button
                  onClick={cancelEditing}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-slate-300 font-medium border border-slate-700 transition-colors"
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
           </div>

           <div className="space-y-6">
              {editedQuestions.map((q, qIndex) => (
                 <div key={qIndex} className="bg-slate-800 rounded-xl p-6 border border-slate-700 animate-fade-in relative group">
                    <button 
                      onClick={() => deleteQuestion(qIndex)}
                      className="absolute top-4 right-4 p-2 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                      title="Delete Question"
                    >
                      <TrashIcon className="w-5 h-5" />
                    </button>
                    
                    <div className="mb-4 pr-10">
                       <label className="text-xs text-slate-500 font-bold uppercase mb-1 block">Question {qIndex + 1}</label>
                       <textarea
                         value={q.question}
                         onChange={(e) => updateQuestion(qIndex, 'question', e.target.value)}
                         className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-white focus:outline-none focus:border-blue-500 resize-none h-20"
                         placeholder="Enter question text..."
                       />
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                       {q.options.map((opt, oIndex) => (
                          <div key={oIndex} className="flex items-center gap-2">
                             <input 
                               type="radio" 
                               name={`correct-${qIndex}`}
                               checked={q.correctOptionIndex === oIndex}
                               onChange={() => updateQuestion(qIndex, 'correctOptionIndex', oIndex)}
                               className="w-4 h-4 text-blue-600 bg-slate-700 border-slate-500 focus:ring-blue-500 cursor-pointer"
                               title="Select as correct answer"
                             />
                             <input 
                               type="text"
                               value={opt}
                               onChange={(e) => updateOption(qIndex, oIndex, e.target.value)}
                               className={`w-full bg-slate-900 border rounded-lg p-2 text-sm focus:outline-none ${q.correctOptionIndex === oIndex ? 'border-green-500/50 text-green-100' : 'border-slate-700 text-slate-300 focus:border-blue-500'}`}
                               placeholder={`Option ${oIndex + 1}`}
                             />
                          </div>
                       ))}
                    </div>

                    <div>
                       <label className="text-xs text-slate-500 font-bold uppercase mb-1 block">Explanation</label>
                       <textarea
                         value={q.explanation}
                         onChange={(e) => updateQuestion(qIndex, 'explanation', e.target.value)}
                         className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-sm text-slate-300 focus:outline-none focus:border-blue-500 resize-none h-16"
                         placeholder="Explain why the answer is correct..."
                       />
                    </div>
                 </div>
              ))}

              <button 
                onClick={addQuestion}
                className="w-full py-4 border-2 border-dashed border-slate-700 hover:border-blue-500/50 hover:bg-slate-800/50 text-slate-400 hover:text-blue-400 rounded-xl transition-all flex items-center justify-center gap-2 font-medium"
              >
                <PlusIcon className="w-5 h-5" /> Add New Question
              </button>
           </div>
        </div>
     );
  }

  // --- Render Quiz ---
  return (
    <div className="max-w-3xl mx-auto p-4 w-full animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <button onClick={onBack} className="text-slate-400 hover:text-white">Quit</button>
        <div className="flex flex-col items-center flex-grow mx-4">
           {isEditingTitle ? (
             <div className="flex items-center justify-center gap-2">
               <input 
                 type="text" 
                 value={tempTitle}
                 onChange={(e) => setTempTitle(e.target.value)}
                 className="bg-slate-800 text-white font-semibold px-3 py-1 rounded border border-blue-500 focus:outline-none w-full max-w-xs text-center"
                 autoFocus
               />
               <button onClick={saveTitle} className="p-1.5 bg-green-600 hover:bg-green-500 rounded-full text-white"><CheckCircleIcon className="w-4 h-4" /></button>
             </div>
           ) : (
             <div className="flex items-center gap-2 cursor-pointer group" onClick={() => setIsEditingTitle(true)}>
                <h2 className="font-semibold text-slate-200">{title}</h2>
                <EditIcon className="w-3 h-3 text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity" />
             </div>
           )}
           <span className="text-xs text-slate-500 mt-1">Question {currentQuestionIndex + 1} of {questions.length}</span>
        </div>
        
        <div className="flex gap-4 items-center">
           <div className="text-blue-400 font-medium hidden md:block">Score: {score}</div>
           <button
              onClick={startEditing}
              className="p-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-300 transition-colors"
              title="Edit Quiz"
           >
             <EditIcon className="w-4 h-4" />
           </button>
           <button 
               onClick={onDownload}
               className="p-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-300 transition-colors hidden md:block"
               title="Download"
            >
              <DownloadIcon className="w-4 h-4" />
           </button>
           <button 
               onClick={onShare}
               className="p-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-300 transition-colors hidden md:block"
               title="Share"
            >
              <ShareIcon className="w-4 h-4" />
           </button>
        </div>
      </div>

      {/* Question Card */}
      <div className="bg-slate-800 rounded-2xl p-6 md:p-8 border border-slate-700 shadow-xl relative overflow-hidden">
        {/* Progress Bar */}
        <div className="absolute top-0 left-0 w-full h-1 bg-slate-700">
          <div 
            className="h-full bg-blue-500 transition-all duration-300"
            style={{ width: `${((currentQuestionIndex + 1) / questions.length) * 100}%` }}
          />
        </div>

        <div className="flex gap-2 items-start mb-6 mt-2">
           <div className="flex-grow">
             <h3 className="text-xl font-medium text-white leading-relaxed">
               {currentQuestion?.question}
             </h3>
             {currentQuestion && <PronunciationPractice text={currentQuestion.question} voice={voice} className="mt-2" />}
           </div>
           {currentQuestion && <TTSButton text={currentQuestion.question} voice={voice} className="mt-1" />}
        </div>

        <div className="space-y-3">
          {currentQuestion?.options.map((option, idx) => {
            let stateClasses = "bg-slate-700/50 border-slate-600 hover:bg-slate-700 hover:border-slate-500";
            
            if (isAnswered) {
              if (idx === currentQuestion.correctOptionIndex) {
                stateClasses = "bg-green-500/20 border-green-500 text-green-200";
              } else if (idx === selectedOption) {
                stateClasses = "bg-red-500/20 border-red-500 text-red-200";
              } else {
                stateClasses = "opacity-50 grayscale";
              }
            }

            return (
              <button
                key={idx}
                disabled={isAnswered}
                onClick={() => handleOptionSelect(idx)}
                className={`w-full text-left p-4 rounded-xl border transition-all duration-200 flex items-center justify-between group ${stateClasses}`}
              >
                <span>{option}</span>
                {isAnswered && idx === currentQuestion.correctOptionIndex && <CheckCircleIcon className="w-5 h-5 text-green-500" />}
                {isAnswered && idx === selectedOption && idx !== currentQuestion.correctOptionIndex && <XCircleIcon className="w-5 h-5 text-red-500" />}
              </button>
            );
          })}
        </div>

        {isAnswered && (
          <div className="mt-6 pt-6 border-t border-slate-700 animate-slide-up">
            <div className="bg-blue-900/20 rounded-lg p-4 border border-blue-500/20 mb-6">
              <span className="text-blue-400 text-sm font-bold uppercase block mb-1">Explanation</span>
              <p className="text-slate-300 text-sm">{currentQuestion.explanation}</p>
            </div>
             <div className="flex gap-2 mb-6">
                 <TTSButton text={currentQuestion.explanation} voice={voice} />
                 {/* Spelling button for the correct answer word (from options) if available, or just explanation context? 
                     Usually users want to spell the answer word. Let's find the correct option text. */}
                 {currentQuestion.options[currentQuestion.correctOptionIndex] && (
                     <SpellingButton text={currentQuestion.options[currentQuestion.correctOptionIndex]} voice={voice} />
                 )}
             </div>

            <button
              onClick={handleNext}
              className="w-full py-4 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 rounded-xl font-bold text-white shadow-lg shadow-blue-900/20 transition-all transform hover:scale-[1.01]"
            >
              {currentQuestionIndex === questions.length - 1 ? 'See Results' : 'Next Question'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default QuizView;
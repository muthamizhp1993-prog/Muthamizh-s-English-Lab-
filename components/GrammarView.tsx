import React, { useState, useEffect } from 'react';
import { GrammarAnalysis } from '../types';
import { CheckCircleIcon, XCircleIcon, ShareIcon, DownloadIcon, EditIcon, LayersIcon, FileTextIcon, CompareIcon } from './Icons';

interface GrammarViewProps {
  analysis: GrammarAnalysis;
  title: string;
  onBack: () => void;
  onShare: () => void;
  onDownload: () => void;
  onRename: (newTitle: string) => void;
}

const GrammarView: React.FC<GrammarViewProps> = ({ analysis, title, onBack, onShare, onDownload, onRename }) => {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [tempTitle, setTempTitle] = useState(title);
  const [activeTab, setActiveTab] = useState<'overview' | 'comparison' | 'clean'>('overview');

  useEffect(() => {
    setTempTitle(title);
  }, [title]);

  const saveTitle = () => {
    if (tempTitle.trim()) {
      onRename(tempTitle);
      setIsEditingTitle(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto p-4 md:p-6 animate-fade-in">
      <div className="flex flex-col md:flex-row items-center justify-between mb-8 gap-4">
        <button onClick={onBack} className="text-slate-400 hover:text-white flex items-center gap-2 self-start md:self-auto">
          ← Back
        </button>
        
        <div className="text-center flex-grow">
            {isEditingTitle ? (
               <div className="flex items-center justify-center gap-2">
                 <input 
                   type="text" 
                   value={tempTitle}
                   onChange={(e) => setTempTitle(e.target.value)}
                   className="bg-slate-800 text-white text-xl font-bold px-3 py-1 rounded border border-purple-500 focus:outline-none w-full max-w-md text-center"
                   autoFocus
                 />
                 <button onClick={saveTitle} className="p-2 bg-green-600 hover:bg-green-500 rounded-full text-white"><CheckCircleIcon className="w-5 h-5" /></button>
               </div>
            ) : (
               <div className="flex items-center justify-center gap-2 group cursor-pointer" onClick={() => setIsEditingTitle(true)}>
                  <h2 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">
                  {title}
                  </h2>
                  <EditIcon className="w-4 h-4 text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity" />
               </div>
            )}
             <p className="text-slate-400 text-sm mt-1">Grammar & Spelling Check</p>
        </div>
        
        <div className="flex gap-2 self-end md:self-auto">
           <button
             onClick={onDownload}
             className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-200 transition-colors text-sm font-medium"
             title="Download File"
           >
             <DownloadIcon className="w-4 h-4" /> <span className="hidden md:inline">Download</span>
           </button>
           <button
             onClick={onShare}
             className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-200 transition-colors text-sm font-medium"
             title="Share"
           >
             <ShareIcon className="w-4 h-4" /> <span className="hidden md:inline">Share</span>
           </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex justify-center mb-8">
        <div className="flex bg-slate-800 p-1 rounded-xl border border-slate-700">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'overview' ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
          >
            Overview & Errors
          </button>
          <button
            onClick={() => setActiveTab('comparison')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'comparison' ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
          >
            Comparison
          </button>
          <button
            onClick={() => setActiveTab('clean')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'clean' ? 'bg-purple-600 text-white shadow-lg' : 'text-slate-400 hover:text-white'}`}
          >
            Clean Text
          </button>
        </div>
      </div>

      {/* Score Card - Always Visible or just on Overview? Let's keep it on Overview */}
      {activeTab === 'overview' && (
        <>
          <div className="bg-slate-800/80 backdrop-blur rounded-2xl p-8 border border-slate-700 shadow-xl mb-8 flex flex-col md:flex-row items-center gap-8 relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-purple-500 to-pink-500"></div>
            
            <div className="flex-none flex flex-col items-center gap-2">
              <div className={`relative w-28 h-28 rounded-full flex items-center justify-center text-4xl font-bold border-8 ${
                analysis.score >= 80 ? 'border-green-500 text-green-400' : 
                analysis.score >= 60 ? 'border-amber-500 text-amber-400' : 
                'border-red-500 text-red-400'
              }`}>
                {analysis.score}
                <span className="absolute -bottom-2 bg-slate-900 px-2 text-xs font-normal text-slate-400">SCORE</span>
              </div>
            </div>
            
            <div className="flex-grow text-center md:text-left">
              <h3 className="text-xl font-bold text-white mb-2">Teacher's Feedback</h3>
              <p className="text-slate-300 leading-relaxed text-lg">"{analysis.feedback}"</p>
            </div>
          </div>

          <div className="space-y-6">
            <div className="flex items-center gap-2 mb-4">
               <div className="p-2 bg-red-500/10 rounded-lg text-red-400">
                 <XCircleIcon className="w-5 h-5" />
               </div>
               <h3 className="text-xl font-bold text-white">Identified Errors ({analysis.errors.length})</h3>
            </div>

            {analysis.errors.length === 0 ? (
              <div className="p-12 text-center bg-slate-800/50 rounded-2xl border border-slate-700 border-dashed text-slate-400">
                <CheckCircleIcon className="w-16 h-16 mx-auto mb-4 text-green-500 opacity-50" />
                <p className="text-lg font-medium">Perfect! No errors were found in this text.</p>
              </div>
            ) : (
              <div className="grid gap-4">
                {analysis.errors.map((error, idx) => (
                  <div key={idx} className="bg-slate-800 rounded-xl p-5 border border-slate-700 hover:border-purple-500/50 transition-colors group">
                    <div className="flex flex-col md:flex-row gap-4 items-start">
                      <div className="flex-none mt-1">
                         <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${
                            error.type === 'Grammar' ? 'bg-red-500/20 text-red-400 border border-red-500/30' :
                            error.type === 'Spelling' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                            error.type === 'Punctuation' ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' :
                            'bg-slate-700 text-slate-300 border border-slate-600'
                         }`}>
                           {error.type}
                         </span>
                      </div>
                      <div className="flex-grow space-y-3">
                         <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-lg font-medium">
                            <span className="text-red-400 line-through decoration-2 decoration-red-500/50 bg-red-500/5 px-2 rounded">
                              {error.original}
                            </span>
                            <span className="text-slate-500">→</span>
                            <span className="text-green-400 bg-green-500/5 px-2 rounded">
                              {error.correction}
                            </span>
                         </div>
                         <p className="text-slate-400 text-sm border-t border-slate-700/50 pt-2 mt-2">
                           <span className="font-semibold text-slate-500 mr-1">Note:</span>
                           {error.explanation}
                         </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === 'comparison' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 h-[calc(100vh-250px)]">
          {/* Original Text */}
          <div className="bg-slate-900 rounded-xl border border-slate-700 flex flex-col overflow-hidden">
            <div className="p-4 bg-slate-800/50 border-b border-slate-700 flex justify-between items-center">
               <h3 className="text-slate-400 text-xs font-bold uppercase tracking-wider">Original</h3>
            </div>
            <div className="p-6 overflow-y-auto custom-scrollbar flex-grow">
              <p className="text-slate-300 font-mono whitespace-pre-wrap leading-relaxed text-sm md:text-base">
                {analysis.transcribedText}
              </p>
            </div>
          </div>

          {/* Corrected Text */}
          <div className="bg-slate-900 rounded-xl border border-green-900/30 flex flex-col overflow-hidden shadow-lg shadow-green-900/10">
            <div className="p-4 bg-green-900/10 border-b border-green-900/30 flex justify-between items-center">
               <h3 className="text-green-400 text-xs font-bold uppercase tracking-wider">Corrected</h3>
            </div>
            <div className="p-6 overflow-y-auto custom-scrollbar flex-grow">
              <p className="text-green-100 font-mono whitespace-pre-wrap leading-relaxed text-sm md:text-base">
                {analysis.correctedText}
              </p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'clean' && (
        <div className="bg-slate-800 rounded-2xl p-8 border border-slate-700 shadow-2xl min-h-[500px]">
           <div className="flex items-center gap-3 mb-6 border-b border-slate-700 pb-4">
             <div className="p-2 bg-purple-500/20 rounded-lg text-purple-400">
               <FileTextIcon className="w-6 h-6" />
             </div>
             <h3 className="text-xl font-bold text-white">Final Corrected Version</h3>
           </div>
           <div className="prose prose-invert max-w-none">
             <p className="text-slate-200 text-lg leading-relaxed whitespace-pre-wrap font-serif">
               {analysis.correctedText}
             </p>
           </div>
        </div>
      )}

    </div>
  );
};

export default GrammarView;
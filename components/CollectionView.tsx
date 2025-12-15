import React from 'react';
import { GeneratedContent, ContentType } from '../types';
import { ShareIcon, DownloadIcon, LayersIcon, FileTextIcon, ScanLineIcon, ArrowLeftIcon } from './Icons';

interface CollectionViewProps {
  collection: GeneratedContent;
  onBack: () => void;
  onOpenItem: (item: GeneratedContent) => void;
  onShare: () => void;
  onDownload: () => void;
}

const CollectionView: React.FC<CollectionViewProps> = ({ collection, onBack, onOpenItem, onShare, onDownload }) => {
  return (
    <div className="max-w-4xl mx-auto p-6 animate-fade-in">
      <div className="flex flex-col md:flex-row items-center justify-between mb-8 gap-4">
        <button 
          onClick={onBack}
          className="flex items-center text-slate-400 hover:text-white transition-colors self-start md:self-auto"
        >
          <ArrowLeftIcon className="w-5 h-5 mr-1" /> Back to Library
        </button>
        
        <div className="text-center">
          <h2 className="text-2xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500">
            {collection.title}
          </h2>
          <div className="text-slate-400 text-sm mt-1">{collection.items?.length || 0} Items</div>
        </div>

        <div className="flex gap-2 self-end md:self-auto">
             <button
               onClick={onDownload}
               className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-200 transition-colors text-sm font-medium"
               title="Download Collection"
             >
               <DownloadIcon className="w-4 h-4" />
             </button>
             <button
               onClick={onShare}
               className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg text-slate-200 transition-colors text-sm font-medium"
               title="Share Collection"
             >
               <ShareIcon className="w-4 h-4" /> Share
             </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {collection.items?.map((item, idx) => (
          <div 
            key={item.id || idx}
            onClick={() => onOpenItem(item)}
            className="bg-slate-800/80 hover:bg-slate-800 border border-slate-700 hover:border-blue-500/50 rounded-xl p-5 cursor-pointer transition-all group relative overflow-hidden"
          >
            <div className="flex justify-between items-start mb-2">
              <div className={`p-2 rounded-lg bg-slate-900/50 ${
                item.type === ContentType.GRAMMAR_ANALYSIS ? 'text-purple-400' : 'text-blue-400'
              }`}>
                {item.type === ContentType.FLASHCARD ? <LayersIcon className="w-5 h-5" /> : 
                 item.type === ContentType.QUIZ ? <FileTextIcon className="w-5 h-5" /> : 
                 <ScanLineIcon className="w-5 h-5" />}
              </div>
            </div>
            <h4 className="font-semibold text-slate-200 truncate pr-4">{item.title}</h4>
            <p className="text-sm text-slate-500 mt-1">
              {item.type === ContentType.FLASHCARD 
                ? `${item.flashcards?.length || 0} Cards` 
                : item.type === ContentType.QUIZ 
                   ? `${item.quiz?.length || 0} Questions`
                   : `Score: ${item.grammarAnalysis?.score || 0}%`}
            </p>
            <div className={`absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r transform scale-x-0 group-hover:scale-x-100 transition-transform origin-left ${
              item.type === ContentType.GRAMMAR_ANALYSIS ? 'from-purple-500 to-pink-500' : 'from-blue-500 to-cyan-500'
            }`}></div>
          </div>
        ))}
        {(!collection.items || collection.items.length === 0) && (
            <div className="col-span-full text-center py-10 text-slate-500 bg-slate-800/30 rounded-xl border border-dashed border-slate-700">
                Empty Collection
            </div>
        )}
      </div>
    </div>
  );
};

export default CollectionView;

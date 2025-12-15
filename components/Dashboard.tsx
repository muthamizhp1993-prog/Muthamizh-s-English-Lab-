import React from 'react';
import { UserStats, AggregateStats } from '../services/storageService';
import { FlameIcon, TrendingUpIcon, AwardIcon, LayersIcon, CheckCircleIcon } from './Icons';

interface DashboardProps {
  userStats: UserStats | null;
  aggregateStats: AggregateStats | null;
}

const Dashboard: React.FC<DashboardProps> = ({ userStats, aggregateStats }) => {
  if (!userStats || !aggregateStats) return null;

  return (
    <div className="mb-12 animate-fade-in">
       <div className="flex items-center gap-3 mb-6">
          <h3 className="text-xl font-semibold text-slate-300 pl-2 border-l-4 border-blue-500">Your Progress</h3>
       </div>

       <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          
          {/* Streak Card */}
          <div className="bg-slate-800/80 border border-slate-700 p-5 rounded-2xl flex flex-col items-center justify-center text-center relative overflow-hidden group">
             <div className="absolute inset-0 bg-gradient-to-br from-orange-500/10 to-red-500/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
             <div className="mb-2 p-3 bg-orange-500/20 rounded-full text-orange-500">
                <FlameIcon className="w-6 h-6" />
             </div>
             <span className="text-3xl font-bold text-white mb-1">{userStats.currentStreak}</span>
             <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">Day Streak</span>
             {userStats.longestStreak > 0 && (
                <span className="text-[10px] text-slate-500 mt-1">Best: {userStats.longestStreak}</span>
             )}
          </div>

          {/* Mastery Card */}
          <div className="bg-slate-800/80 border border-slate-700 p-5 rounded-2xl flex flex-col items-center justify-center text-center relative overflow-hidden group">
             <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 to-cyan-500/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
             <div className="mb-2 p-3 bg-blue-500/20 rounded-full text-blue-400">
                <TrendingUpIcon className="w-6 h-6" />
             </div>
             <span className="text-3xl font-bold text-white mb-1">{aggregateStats.masteryPercentage}%</span>
             <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">Mastery</span>
             
             {/* Simple progress bar */}
             <div className="w-full h-1 bg-slate-700 rounded-full mt-3 overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-blue-500 to-cyan-500" 
                  style={{ width: `${aggregateStats.masteryPercentage}%` }}
                ></div>
             </div>
          </div>

          {/* Cards Learned */}
          <div className="bg-slate-800/80 border border-slate-700 p-5 rounded-2xl flex flex-col items-center justify-center text-center relative overflow-hidden group">
             <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 to-green-500/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
             <div className="mb-2 p-3 bg-emerald-500/20 rounded-full text-emerald-400">
                <AwardIcon className="w-6 h-6" />
             </div>
             <span className="text-3xl font-bold text-white mb-1">{aggregateStats.cardsMastered}</span>
             <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">Mastered</span>
             <span className="text-[10px] text-slate-500 mt-1">out of {aggregateStats.totalCards} cards</span>
          </div>

          {/* Due Review */}
          <div className="bg-slate-800/80 border border-slate-700 p-5 rounded-2xl flex flex-col items-center justify-center text-center relative overflow-hidden group">
             <div className="absolute inset-0 bg-gradient-to-br from-purple-500/10 to-pink-500/10 opacity-0 group-hover:opacity-100 transition-opacity"></div>
             <div className="mb-2 p-3 bg-purple-500/20 rounded-full text-purple-400">
                <LayersIcon className="w-6 h-6" />
             </div>
             <span className="text-3xl font-bold text-white mb-1">{aggregateStats.cardsDue}</span>
             <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">Due Review</span>
             {aggregateStats.cardsDue > 0 ? (
                 <span className="text-[10px] text-amber-500 mt-1 font-semibold">Study Now!</span>
             ) : (
                 <span className="text-[10px] text-green-500 mt-1">All Caught Up</span>
             )}
          </div>

       </div>
    </div>
  );
};

export default Dashboard;
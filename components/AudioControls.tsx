import React, { useState } from 'react';
import { Volume2Icon, AbcIcon } from './Icons';
import { generateSpeech, generateSpelling, playGeneratedAudio } from '../services/geminiService';

interface AudioButtonProps {
  text: string;
  voice: string;
  className?: string;
  onPlayStart?: () => void;
  onPlayEnd?: () => void;
}

export const TTSButton: React.FC<AudioButtonProps> = ({ text, voice, className, onPlayStart, onPlayEnd }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [audioCache, setAudioCache] = useState<string | null>(null);

  const handlePlay = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isPlaying) return;
    
    setIsPlaying(true);
    setIsLoading(true);
    if (onPlayStart) onPlayStart();
    
    try {
      let audioData = audioCache;
      if (!audioData) {
        audioData = await generateSpeech(text, voice);
        setAudioCache(audioData);
      }
      
      const source = await playGeneratedAudio(audioData);
      setIsLoading(false);
      
      if (source) {
        source.onended = () => {
          setIsPlaying(false);
          if (onPlayEnd) onPlayEnd();
        };
      } else {
        setIsPlaying(false);
        if (onPlayEnd) onPlayEnd();
      }
    } catch (err) {
      console.error(err);
      setIsLoading(false);
      setIsPlaying(false);
      if (onPlayEnd) onPlayEnd();
    }
  };

  return (
    <button 
      onClick={handlePlay}
      disabled={isPlaying || isLoading}
      className={`p-2 rounded-full hover:bg-slate-700/50 transition-colors ${isPlaying ? 'text-green-400' : 'text-slate-400'} ${className}`}
      title="Read aloud"
    >
      {isLoading ? (
        <div className="w-5 h-5 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />
      ) : (
        <Volume2Icon className="w-5 h-5" />
      )}
    </button>
  );
};

export const SpellingButton: React.FC<AudioButtonProps> = ({ text, voice, className, onPlayStart, onPlayEnd }) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [audioCache, setAudioCache] = useState<string | null>(null);

  const handlePlay = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isPlaying) return;
    
    setIsPlaying(true);
    setIsLoading(true);
    if (onPlayStart) onPlayStart();
    
    try {
      let audioData = audioCache;
      if (!audioData) {
        // Use the spelling generator
        audioData = await generateSpelling(text, voice);
        setAudioCache(audioData);
      }
      
      const source = await playGeneratedAudio(audioData);
      setIsLoading(false);
      
      if (source) {
        source.onended = () => {
          setIsPlaying(false);
          if (onPlayEnd) onPlayEnd();
        };
      } else {
        setIsPlaying(false);
        if (onPlayEnd) onPlayEnd();
      }
    } catch (err) {
      console.error(err);
      setIsLoading(false);
      setIsPlaying(false);
      if (onPlayEnd) onPlayEnd();
    }
  };

  return (
    <button 
      onClick={handlePlay}
      disabled={isPlaying || isLoading}
      className={`p-2 rounded-full hover:bg-slate-700/50 transition-colors ${isPlaying ? 'text-cyan-400' : 'text-slate-400'} ${className}`}
      title="Spell it out"
    >
      {isLoading ? (
        <div className="w-5 h-5 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />
      ) : (
        <AbcIcon className="w-5 h-5" />
      )}
    </button>
  );
};
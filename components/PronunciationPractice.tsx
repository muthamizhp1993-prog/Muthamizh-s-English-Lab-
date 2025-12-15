import React, { useState, useRef } from 'react';
import { MicIcon, MicOffIcon, Volume2Icon, CheckCircleIcon, XCircleIcon, CompareIcon } from './Icons';
import { generateSpeech, playGeneratedAudio, evaluatePronunciation } from '../services/geminiService';

interface PronunciationPracticeProps {
  text: string;
  voice: string;
  className?: string;
}

const PronunciationPractice: React.FC<PronunciationPracticeProps> = ({ text, voice, className }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [result, setResult] = useState<any>(null);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  // TTS Logic
  const handlePlayAI = async () => {
    try {
      const audioData = await generateSpeech(text, voice);
      await playGeneratedAudio(audioData);
    } catch (e) {
      console.error("Failed to play AI audio", e);
    }
  };

  // Recording Logic
  const startRecording = async () => {
    setResult(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        // Convert Blob to Base64
        const reader = new FileReader();
        reader.readAsDataURL(blob);
        reader.onloadend = async () => {
          const base64String = (reader.result as string).split(',')[1];
          setIsEvaluating(true);
          try {
            const evalResult = await evaluatePronunciation(text, base64String);
            setResult(evalResult);
          } catch (error) {
            console.error(error);
            setResult({ error: "Failed to evaluate" });
          } finally {
            setIsEvaluating(false);
          }
        };
        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      console.error("Microphone access denied", err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  if (!isOpen) {
    return (
      <button 
        onClick={(e) => { e.stopPropagation(); setIsOpen(true); }}
        className={`flex items-center gap-2 px-3 py-1.5 bg-slate-800/80 hover:bg-slate-700 rounded-lg text-xs font-medium text-slate-300 border border-slate-700 transition-colors ${className}`}
      >
        <CompareIcon className="w-4 h-4 text-cyan-400" />
        Practice
      </button>
    );
  }

  return (
    <div className="mt-4 p-4 bg-slate-900/90 rounded-xl border border-slate-700 animate-fade-in" onClick={(e) => e.stopPropagation()}>
      <div className="flex justify-between items-start mb-4">
        <h4 className="text-sm font-bold text-slate-300 uppercase tracking-wider">Pronunciation Lab</h4>
        <button onClick={() => setIsOpen(false)} className="text-slate-500 hover:text-white">
          <XCircleIcon className="w-5 h-5" />
        </button>
      </div>
      
      <p className="text-lg text-white font-medium mb-4 p-3 bg-slate-800 rounded-lg border border-slate-700/50">
        "{text}"
      </p>

      <div className="flex items-center gap-4 justify-center">
        {/* Listen Button */}
        <button 
          onClick={handlePlayAI}
          className="flex flex-col items-center gap-1 group"
          title="Listen to AI"
        >
          <div className="w-12 h-12 rounded-full bg-blue-500/20 group-hover:bg-blue-500/30 flex items-center justify-center transition-colors">
            <Volume2Icon className="w-6 h-6 text-blue-400" />
          </div>
          <span className="text-xs text-slate-400">Listen</span>
        </button>

        {/* Record Button */}
        <button 
          onClick={isRecording ? stopRecording : startRecording}
          disabled={isEvaluating}
          className="flex flex-col items-center gap-1 group"
        >
          <div className={`w-16 h-16 rounded-full flex items-center justify-center transition-all ${isRecording ? 'bg-red-500 animate-pulse scale-110' : 'bg-slate-700 group-hover:bg-slate-600'}`}>
            {isRecording ? <div className="w-6 h-6 bg-white rounded-sm" /> : <MicIcon className="w-8 h-8 text-white" />}
          </div>
          <span className="text-xs text-slate-400">{isRecording ? 'Stop' : 'Record'}</span>
        </button>
      </div>

      {/* Evaluation Result */}
      {isEvaluating && (
        <div className="mt-4 text-center text-sm text-slate-400 animate-pulse">
          Analyzing your pronunciation...
        </div>
      )}

      {result && !isEvaluating && (
        <div className="mt-4 pt-4 border-t border-slate-800">
          {result.error ? (
            <p className="text-red-400 text-sm text-center">Could not evaluate audio. Try again.</p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">Accuracy Score</span>
                <span className={`text-xl font-bold ${result.score > 80 ? 'text-green-400' : result.score > 50 ? 'text-amber-400' : 'text-red-400'}`}>
                  {result.score}%
                </span>
              </div>
              <div className="w-full bg-slate-800 rounded-full h-2">
                <div 
                   className={`h-2 rounded-full transition-all duration-1000 ${result.score > 80 ? 'bg-green-500' : result.score > 50 ? 'bg-amber-500' : 'bg-red-500'}`} 
                   style={{ width: `${result.score}%` }} 
                />
              </div>
              <div className="bg-slate-800/50 rounded-lg p-3">
                <p className="text-xs text-slate-500 uppercase font-bold mb-1">Feedback</p>
                <p className="text-sm text-slate-300">{result.feedback}</p>
              </div>
              <div className="bg-slate-800/50 rounded-lg p-3">
                <p className="text-xs text-slate-500 uppercase font-bold mb-1">Heard</p>
                <p className="text-sm text-slate-400 italic">"{result.recognizedText}"</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default PronunciationPractice;

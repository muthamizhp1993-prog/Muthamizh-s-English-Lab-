import React, { useRef, useState, useEffect } from 'react';
import { XCircleIcon, RefreshIcon } from './Icons';

interface CameraCaptureProps {
  onCapture: (base64: string, mimeType: string) => void;
  onClose: () => void;
}

const CameraCapture: React.FC<CameraCaptureProps> = ({ onCapture, onClose }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);

  const startCamera = async () => {
    try {
      // Prefer rear camera for document scanning
      const constraints = { 
        video: { facingMode: { ideal: 'environment' } } 
      };
      const mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err) {
      console.error("Camera error:", err);
      setError("Unable to access camera. Please ensure permissions are granted.");
    }
  };

  useEffect(() => {
    startCamera();
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const takePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        setCapturedImage(dataUrl);
      }
    }
  };

  const retake = () => {
    setCapturedImage(null);
  };

  const confirm = () => {
    if (capturedImage) {
      // remove data:image/jpeg;base64, prefix
      const base64 = capturedImage.split(',')[1];
      onCapture(base64, 'image/jpeg');
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col animate-fade-in">
      <div className="absolute top-4 right-4 z-10">
        <button onClick={onClose} className="text-white p-2 bg-black/50 rounded-full hover:bg-black/70 transition-colors">
           <XCircleIcon className="w-8 h-8" />
        </button>
      </div>
      
      <div className="flex-grow relative flex items-center justify-center overflow-hidden bg-black">
        {error ? (
          <div className="text-white text-center p-4">
            <p className="text-red-400 mb-4 text-lg">{error}</p>
            <button onClick={onClose} className="bg-slate-700 hover:bg-slate-600 px-6 py-2 rounded-lg transition-colors">Close</button>
          </div>
        ) : (
          <>
            {!capturedImage ? (
               <video 
                 ref={videoRef} 
                 autoPlay 
                 playsInline 
                 className="max-w-full max-h-full object-contain"
               />
            ) : (
               <img 
                 src={capturedImage} 
                 alt="Captured" 
                 className="max-w-full max-h-full object-contain" 
               />
            )}
            <canvas ref={canvasRef} className="hidden" />
          </>
        )}
      </div>

      <div className="bg-black/90 p-6 pb-12 flex justify-center items-center gap-12">
        {!capturedImage ? (
           <button 
             onClick={takePhoto}
             className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center bg-white/20 hover:bg-white/40 transition-colors transform active:scale-95"
           >
             <div className="w-16 h-16 bg-white rounded-full shadow-inner"></div>
           </button>
        ) : (
           <>
             <button onClick={retake} className="text-white flex flex-col items-center gap-2 group">
               <div className="p-4 bg-slate-700 group-hover:bg-slate-600 rounded-full transition-colors"><RefreshIcon className="w-6 h-6" /></div>
               <span className="text-sm font-medium">Retake</span>
             </button>
             <button onClick={confirm} className="text-white flex flex-col items-center gap-2 group">
               <div className="p-4 bg-green-600 group-hover:bg-green-500 rounded-full transition-colors"><div className="w-6 h-6 flex items-center justify-center font-bold text-xl">✓</div></div>
               <span className="text-sm font-medium">Use Photo</span>
             </button>
           </>
        )}
      </div>
    </div>
  );
};

export default CameraCapture;
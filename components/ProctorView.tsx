import React, { useRef, useEffect, useState, useCallback } from 'react';
import { Play, Pause, AlertTriangle, ShieldCheck, Upload, Camera, Settings, Loader2, ScanFace } from 'lucide-react';
import { analyzeFrame } from '../services/geminiService';
import { AnalysisResult, AppState } from '../types';

interface ProctorViewProps {
  appState: AppState;
  setAppState: (state: AppState) => void;
  onAnalysisComplete: (result: AnalysisResult) => void;
}

const ProctorView: React.FC<ProctorViewProps> = ({ appState, setAppState, onAnalysisComplete }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [sourceType, setSourceType] = useState<'camera' | 'upload'>('camera');
  const [videoFileUrl, setVideoFileUrl] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<AnalysisResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showOverlay, setShowOverlay] = useState(true);
  
  // Settings
  const [alertThreshold, setAlertThreshold] = useState(60);

  // Gaze Logic (3 Second Rule)
  const gazeTimerRef = useRef<number>(0);
  const [gazeWarning, setGazeWarning] = useState(false);

  const intervalRef = useRef<number | null>(null);

  // --- Source Management ---
  useEffect(() => {
    let stream: MediaStream | null = null;
    const setupCamera = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ 
          video: { width: { ideal: 1280 }, height: { ideal: 720 } } 
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.src = "";
          videoRef.current.play().catch(console.error);
        }
      } catch (err) {
        console.error("Error accessing camera:", err);
        alert("Camera access is required.");
      }
    };

    if (sourceType === 'camera') {
      setupCamera();
    } else {
      if (videoRef.current && videoRef.current.srcObject) {
        const s = videoRef.current.srcObject as MediaStream;
        s.getTracks().forEach(track => track.stop());
        videoRef.current.srcObject = null;
      }
      if (videoFileUrl && videoRef.current) {
        videoRef.current.src = videoFileUrl;
      }
    }
    return () => {
      if (stream) stream.getTracks().forEach(track => track.stop());
    };
  }, [sourceType, videoFileUrl]);

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      setVideoFileUrl(url);
      setSourceType('upload');
      setAppState(AppState.IDLE);
    }
  };

  // --- Drawing Logic (Fixed Scaling) ---
  const drawDetections = useCallback(() => {
    if (!lastResult || !showOverlay || !lastResult.detections || !overlayCanvasRef.current || !videoRef.current) return;

    const canvas = overlayCanvasRef.current;
    const video = videoRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Match canvas size to displayed video size strictly
    const rect = video.getBoundingClientRect();
    if (canvas.width !== rect.width || canvas.height !== rect.height) {
        canvas.width = rect.width;
        canvas.height = rect.height;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const now = Date.now();

    lastResult.detections.forEach(det => {
      const [ymin, xmin, ymax, xmax] = det.box_2d;
      
      // Coordinates are 0-1000 normalized. Scale to canvas.
      const x = (xmin / 1000) * canvas.width;
      const y = (ymin / 1000) * canvas.height;
      const w = ((xmax - xmin) / 1000) * canvas.width;
      const h = ((ymax - ymin) / 1000) * canvas.height;

      const labelLower = det.label.toLowerCase();
      const isCritical = ['mobile', 'phone', 'cheat', 'prohibited'].some(k => labelLower.includes(k));
      const shouldHighlight = isCritical && lastResult.cheating_likelihood >= alertThreshold;

      let color = '#34d399'; // Emerald 400
      let lineWidth = 2;
      let shadowBlur = 0;

      ctx.save(); // Save context state before applying styles

      if (shouldHighlight) {
        color = '#ef4444'; // Red 500
        lineWidth = 5; // Thicker border
        shadowBlur = 15; // Glow effect
        
        // Dynamic pulsating opacity for fill
        const alpha = 0.2 + (Math.sin(now / 200) * 0.1); 
        ctx.fillStyle = `rgba(239, 68, 68, ${alpha})`;
        ctx.fillRect(x, y, w, h);
        
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = shadowBlur;
      } else if (det.label === 'Person') {
        color = '#38bdf8'; // Sky 400
      }

      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.strokeRect(x, y, w, h);

      // Label
      ctx.shadowBlur = 0; // Reset shadow for text
      ctx.font = `bold ${shouldHighlight ? 14 : 12}px sans-serif`;
      const text = `${det.label}`;
      const metrics = ctx.measureText(text);
      const bgH = shouldHighlight ? 24 : 16;
      
      ctx.fillStyle = color;
      ctx.fillRect(x, y - bgH, metrics.width + 10, bgH);
      
      ctx.fillStyle = '#0f172a'; // Dark text
      ctx.fillText(text, x + 5, y - 5);
      
      ctx.restore(); // Restore context state
    });
  }, [lastResult, showOverlay, alertThreshold]);

  useEffect(() => {
    let animId: number;
    const loop = () => {
        drawDetections();
        animId = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(animId);
  }, [drawDetections]);


  // --- Logic ---
  const captureAndAnalyze = useCallback(async () => {
    if (!videoRef.current || isProcessing) return;
    
    // Create temp canvas for frame extraction at VIDEO NATIVE resolution
    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = videoRef.current.videoWidth;
    tempCanvas.height = videoRef.current.videoHeight;
    const ctx = tempCanvas.getContext('2d');
    if (!ctx) return;
    
    ctx.drawImage(videoRef.current, 0, 0);
    const base64 = tempCanvas.toDataURL('image/jpeg', 0.8);

    setIsProcessing(true);
    try {
      const result = await analyzeFrame(base64);
      
      // --- GAZE 3-SECOND RULE LOGIC ---
      if (result.gaze_direction !== 'center') {
         gazeTimerRef.current += 500; // increment by interval
      } else {
         gazeTimerRef.current = 0;
      }

      if (gazeTimerRef.current > 3000) {
         setGazeWarning(true);
         result.is_cheating = true;
         result.cheating_likelihood = Math.max(result.cheating_likelihood, 75);
         result.status_message = "VIOLATION: Suspicious Gaze > 3s";
      } else {
         setGazeWarning(false);
      }

      setLastResult(result);
      onAnalysisComplete(result);
    } catch (e) {
        console.error(e);
    } finally {
        setIsProcessing(false);
    }
  }, [isProcessing, onAnalysisComplete, alertThreshold]);

  useEffect(() => {
    if (appState === AppState.PROCTORING) {
      if (sourceType === 'upload' && videoRef.current) {
          videoRef.current.play().catch(console.error);
          videoRef.current.loop = true;
      }
      intervalRef.current = window.setInterval(captureAndAnalyze, 500);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (sourceType === 'upload' && videoRef.current) videoRef.current.pause();
      setLastResult(null);
      // Clear overlay
      const canvas = overlayCanvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx && canvas) ctx.clearRect(0,0, canvas.width, canvas.height);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [appState, captureAndAnalyze, sourceType]);

  const isSuspicious = lastResult && (lastResult.cheating_likelihood >= alertThreshold || gazeWarning);

  return (
    <div className="flex flex-col gap-4 font-sans">
      {/* Settings Panel & Header */}
      <div className="flex justify-between items-center bg-slate-900/50 p-2 rounded-lg border border-slate-700">
        <div className="flex gap-2">
           <button onClick={() => setSourceType('camera')} className={`text-xs px-3 py-1.5 rounded-md font-bold uppercase tracking-wider transition-colors ${sourceType === 'camera' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}>
             <Camera size={14} className="inline mr-1"/> Live Cam
           </button>
           <button onClick={() => fileInputRef.current?.click()} className={`text-xs px-3 py-1.5 rounded-md font-bold uppercase tracking-wider transition-colors ${sourceType === 'upload' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'}`}>
             <Upload size={14} className="inline mr-1"/> Upload Video
           </button>
           <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept="video/*" className="hidden" />
        </div>
        <button onClick={() => setShowSettings(!showSettings)} className="text-slate-400 hover:text-white p-2">
            <Settings size={18} />
        </button>
      </div>

      {showSettings && (
         <div className="bg-slate-800 p-4 rounded-lg border border-slate-700 shadow-xl grid grid-cols-1 gap-4 text-xs">
            <div>
               <label className="block text-slate-400 mb-1">Alert Sensitivity ({alertThreshold}%)</label>
               <input type="range" min="10" max="100" value={alertThreshold} onChange={(e) => setAlertThreshold(Number(e.target.value))} className="w-full h-1 bg-slate-600 rounded-lg appearance-none cursor-pointer"/>
            </div>
            <div>
               <label className="flex items-center gap-2 text-slate-400 cursor-pointer">
                  <input type="checkbox" checked={showOverlay} onChange={e => setShowOverlay(e.target.checked)} className="rounded bg-slate-700"/>
                  Show "Edge Guard" Overlay
               </label>
            </div>
         </div>
      )}

      {/* Main Viewport */}
      <div className="relative group">
         <div className={`relative overflow-hidden rounded-xl bg-black border-4 transition-colors duration-200 aspect-video ${isSuspicious ? 'border-red-600' : 'border-slate-800'}`} ref={containerRef}>
            <video ref={videoRef} playsInline muted className="w-full h-full object-contain" />
            <canvas ref={overlayCanvasRef} className="absolute inset-0 pointer-events-none" />
            
            {/* Status Indicators */}
            {appState === AppState.PROCTORING && (
               <div className="absolute top-4 left-4 flex flex-col gap-2 z-20">
                  <div className="bg-black/70 backdrop-blur px-3 py-1 rounded-full border border-slate-600/50 flex items-center gap-2 w-fit">
                     <div className={`w-2 h-2 rounded-full ${isProcessing ? 'bg-yellow-400 animate-pulse' : 'bg-green-400'}`}></div>
                     <span className="text-[10px] font-mono text-white tracking-widest uppercase">
                        Edge Guard Active
                     </span>
                  </div>
                  {gazeWarning && (
                     <div className="bg-red-600/90 text-white px-3 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 animate-pulse border border-red-400 w-fit">
                        <ScanFace size={12}/> GAZE VIOLATION
                     </div>
                  )}
               </div>
            )}
            
            {lastResult?.status_message === 'Initializing Edge Model...' && (
               <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-900/90 z-30">
                  <Loader2 className="animate-spin text-indigo-500 mb-4" size={40}/>
                  <p className="text-indigo-200 font-mono text-sm">LOADING EDGE MODEL...</p>
               </div>
            )}
         </div>
      </div>

      {/* Control Bar */}
      <div className="bg-slate-800 p-4 rounded-xl border border-slate-700 flex justify-between items-center">
         <div className="flex items-center gap-4">
            {appState === AppState.PROCTORING ? (
               <button onClick={() => setAppState(AppState.PAUSED)} className="bg-slate-700 hover:bg-slate-600 text-white px-5 py-2 rounded-lg font-bold flex items-center gap-2 transition-all">
                  <Pause size={18}/> PAUSE
               </button>
            ) : (
               <button onClick={() => setAppState(AppState.PROCTORING)} disabled={sourceType === 'upload' && !videoFileUrl} className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2 rounded-lg font-bold flex items-center gap-2 shadow-lg shadow-indigo-900/50 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                  <Play size={18}/> {sourceType === 'upload' ? 'ANALYZE VIDEO' : 'START PROCTOR'}
               </button>
            )}
         </div>
         <div className="text-right">
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-1">SYSTEM STATUS</p>
            <div className={`text-xl font-black tracking-tighter flex items-center justify-end gap-2 ${isSuspicious ? 'text-red-500' : 'text-emerald-500'}`}>
               {isSuspicious ? <AlertTriangle size={24} className="animate-bounce"/> : <ShieldCheck size={24}/>}
               {isSuspicious ? 'THREAT DETECTED' : 'SECURE'}
            </div>
         </div>
      </div>
    </div>
  );
};

export default ProctorView;
import React, { useState, useCallback, useEffect } from 'react';
import { Shield, LayoutDashboard, Settings, Info, Clock, Timer } from 'lucide-react';
import ProctorView from './components/ProctorView';
import EventLog from './components/EventLog';
import AnalysisChart from './components/AnalysisChart';
import GazeVisualizer from './components/GazeVisualizer';
import { AnalysisResult, AppState, LogEntry, ChartDataPoint } from './types';

function App() {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [chartData, setChartData] = useState<ChartDataPoint[]>([]);
  const [currentGaze, setCurrentGaze] = useState<AnalysisResult['gaze_direction']>('center');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    let interval: number;
    if (appState === AppState.PROCTORING) {
      interval = window.setInterval(() => {
        setElapsedSeconds(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [appState]);

  const formatTime = (totalSeconds: number) => {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const handleAnalysisResult = useCallback((result: AnalysisResult) => {
    const newLog: LogEntry = { ...result, id: Math.random().toString(36).substr(2, 9) };
    setLogs(prev => [newLog, ...prev].slice(0, 50));

    setChartData(prev => {
      const newData = [...prev, { time: result.timestamp, suspicion: result.cheating_likelihood }];
      return newData.slice(-20);
    });

    setCurrentGaze(result.gaze_direction);
  }, []);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 font-sans selection:bg-indigo-500/30">
      {/* Header */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-50 shadow-md">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-lg shadow-lg shadow-indigo-600/20">
              <Shield className="text-white" size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent tracking-tight">
                EDGE GUARD
              </h1>
              <p className="text-[10px] text-slate-400 tracking-widest font-mono">
                AI PROCTORING SYSTEM
              </p>
            </div>
          </div>
          
          <div className="hidden md:flex items-center gap-3 bg-slate-800/50 px-4 py-1.5 rounded-full border border-slate-700/50">
             <Timer size={16} className={appState === AppState.PROCTORING ? "text-emerald-400 animate-pulse" : "text-slate-500"} />
             <span className={`font-mono text-lg font-bold ${appState === AppState.PROCTORING ? "text-emerald-100" : "text-slate-500"}`}>
               {formatTime(elapsedSeconds)}
             </span>
          </div>
          
          <div className="flex items-center gap-2">
               <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-slate-300">
                  ADM
               </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          <div className="lg:col-span-8 flex flex-col gap-6">
            <section>
              <div className="flex justify-between items-end mb-4">
                <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                  <span className="w-1.5 h-6 bg-indigo-500 rounded-full"></span>
                  Live Surveillance
                </h2>
              </div>
              
              <ProctorView 
                appState={appState} 
                setAppState={setAppState} 
                onAnalysisComplete={handleAnalysisResult}
              />
            </section>

            <section>
               <AnalysisChart data={chartData} />
            </section>
          </div>

          <div className="lg:col-span-4 flex flex-col gap-6">
             <div className="grid grid-cols-1 gap-6">
                <GazeVisualizer direction={currentGaze} />
             </div>

             <EventLog logs={logs} />
             
             <div className="bg-slate-800 rounded-lg p-4 border border-slate-700 shadow-sm">
                <h3 className="text-slate-400 text-xs font-bold uppercase mb-4 tracking-wider">Session Metrics</h3>
                <div className="grid grid-cols-2 gap-4">
                   <div className="bg-slate-900/50 p-3 rounded border border-slate-700 flex flex-col">
                      <p className="text-xs text-slate-500 mb-1">Threats Detected</p>
                      <span className="text-2xl font-bold text-white tracking-tight">{logs.filter(l => l.is_cheating).length}</span>
                   </div>
                   <div className="bg-slate-900/50 p-3 rounded border border-slate-700 flex flex-col">
                      <p className="text-xs text-slate-500 mb-1">Risk Level</p>
                      <span className="text-2xl font-bold text-white tracking-tight">
                        {logs.length > 0 
                           ? Math.round(logs.reduce((acc, curr) => acc + curr.cheating_likelihood, 0) / logs.length) 
                           : 0}<span className="text-sm text-slate-500 ml-1">%</span>
                      </span>
                   </div>
                </div>
             </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
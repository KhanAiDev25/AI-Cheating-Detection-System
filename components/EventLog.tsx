import React from 'react';
import { LogEntry } from '../types';
import { Smartphone, Users, Eye, AlertCircle, CheckCircle2 } from 'lucide-react';

interface EventLogProps {
  logs: LogEntry[];
}

const EventLog: React.FC<EventLogProps> = ({ logs }) => {
  const getSeverityColor = (score: number) => {
    if (score >= 80) return 'bg-red-500 text-white shadow-red-500/50';
    if (score >= 50) return 'bg-orange-500 text-white shadow-orange-500/50';
    return 'bg-emerald-500 text-white shadow-emerald-500/50';
  };

  const getDetectionCounts = (log: LogEntry) => {
    if (!log.detections || log.detections.length === 0) {
      const counts: Record<string, number> = {};
      log.detected_objects.forEach(obj => {
         counts[obj] = (counts[obj] || 0) + 1;
      });
      return Object.entries(counts).map(([label, count]) => ({ label, count }));
    }

    const counts: Record<string, number> = {};
    log.detections.forEach(d => {
      const label = d.label.trim(); 
      counts[label] = (counts[label] || 0) + 1;
    });
    
    return Object.entries(counts).map(([label, count]) => ({ label, count }));
  };

  return (
    <div className="bg-slate-800 rounded-lg border border-slate-700 h-[400px] flex flex-col shadow-lg">
      <div className="p-4 border-b border-slate-700 bg-slate-900/50 rounded-t-lg">
        <h3 className="text-slate-200 text-sm font-bold uppercase tracking-wider flex items-center justify-between">
          <span>Security Logs</span>
          <span className="text-[10px] bg-indigo-900/50 text-indigo-200 px-2 py-0.5 rounded border border-indigo-700/50">{logs.length} EVENTS</span>
        </h3>
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar">
        {logs.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-slate-600">
            <CheckCircle2 size={32} className="mb-2 opacity-50" />
            <p className="text-xs font-mono">NO THREATS DETECTED</p>
          </div>
        )}
        {logs.map((log) => {
          const detectionCounts = getDetectionCounts(log);
          
          return (
            <div 
              key={log.id} 
              className={`p-3 rounded-md border-l-4 transition-all ${
                log.is_cheating 
                  ? 'bg-red-950/10 border-red-500' 
                  : 'bg-slate-800/50 border-emerald-500'
              }`}
            >
              <div className="flex justify-between items-center mb-2">
                <span className="font-mono text-[10px] text-slate-500">{log.timestamp}</span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded shadow-sm ${getSeverityColor(log.cheating_likelihood)}`}>
                  RISK: {log.cheating_likelihood}%
                </span>
              </div>
              
              <p className="text-slate-300 text-xs font-semibold mb-2">{log.status_message}</p>
              
              <div className="flex flex-wrap gap-2">
                 {detectionCounts.map(({ label, count }, i) => {
                    const labelLower = label.toLowerCase();
                    let icon = <AlertCircle size={10}/>;
                    let style = "text-slate-400 border-slate-600";
                    
                    if (labelLower.includes('phone') || labelLower.includes('cheat')) {
                       icon = <Smartphone size={10} />;
                       style = "text-red-300 border-red-800 bg-red-900/20";
                    } else if (labelLower.includes('person')) {
                       icon = <Users size={10}/>;
                       style = "text-blue-300 border-blue-800 bg-blue-900/20";
                    }

                    return (
                      <span key={i} className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded border ${style}`}>
                          {icon} {label} {count > 1 && `(x${count})`}
                      </span>
                    );
                 })}
                 
                 {log.gaze_direction !== 'center' && log.gaze_direction !== 'unknown' && (
                    <span className="inline-flex items-center gap-1 text-[10px] bg-orange-900/20 text-orange-300 px-2 py-0.5 rounded border border-orange-800">
                      <Eye size={10} /> {log.gaze_direction.toUpperCase()}
                    </span>
                 )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default EventLog;
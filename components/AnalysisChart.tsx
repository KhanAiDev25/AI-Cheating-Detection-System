import React from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from 'recharts';
import { ChartDataPoint } from '../types';

interface AnalysisChartProps {
  data: ChartDataPoint[];
}

const AnalysisChart: React.FC<AnalysisChartProps> = ({ data }) => {
  return (
    <div className="w-full h-64 bg-slate-800 rounded-lg p-4 border border-slate-700 shadow-sm">
      <h3 className="text-slate-300 text-sm font-semibold mb-4">Suspicion Level Over Time</h3>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{
            top: 5,
            right: 10,
            left: -20,
            bottom: 5,
          }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
          <XAxis 
            dataKey="time" 
            stroke="#94a3b8" 
            tick={{ fontSize: 10 }}
            interval="preserveStartEnd"
          />
          <YAxis 
            stroke="#94a3b8" 
            domain={[0, 100]} 
            tick={{ fontSize: 10 }}
          />
          <Tooltip 
            contentStyle={{ backgroundColor: '#1e293b', borderColor: '#475569', color: '#f1f5f9' }}
            itemStyle={{ color: '#f1f5f9' }}
          />
          <Line
            type="monotone"
            dataKey="suspicion"
            stroke="#ef4444"
            strokeWidth={2}
            dot={false}
            activeDot={{ r: 4 }}
            animationDuration={500}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

export default AnalysisChart;

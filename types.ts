export interface DetectedObject {
  label: string;
  box_2d: number[]; // [ymin, xmin, ymax, xmax] normalized 0-1000 for agnostic scaling
}

export interface AnalysisResult {
  is_cheating: boolean;
  cheating_likelihood: number;
  detected_objects: string[];
  detections: DetectedObject[];
  gaze_direction: 'center' | 'left' | 'right' | 'up' | 'down' | 'unknown';
  status_message: string;
  timestamp: string;
}

export interface LogEntry extends AnalysisResult {
  id: string;
}

export enum AppState {
  IDLE = 'IDLE',
  PROCTORING = 'PROCTORING',
  PAUSED = 'PAUSED'
}

export interface ChartDataPoint {
  time: string;
  suspicion: number;
}
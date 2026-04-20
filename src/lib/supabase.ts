import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type EmotionType = 'happy' | 'sad' | 'angry' | 'fearful' | 'disgusted' | 'surprised' | 'neutral';

export interface EmotionSession {
  id: string;
  user_id: string | null;
  session_type: 'webcam' | 'image';
  started_at: string;
  ended_at: string | null;
  created_at: string;
}

export interface EmotionDetection {
  id: string;
  session_id: string;
  detected_at: string;
  dominant_emotion: EmotionType;
  emotion_scores: Record<EmotionType, number>;
  face_count: number;
  confidence: number;
  created_at: string;
}

export interface EmotionStats {
  id: string;
  session_id: string;
  total_detections: number;
  emotion_distribution: Record<EmotionType, number>;
  avg_confidence: number;
  updated_at: string;
}

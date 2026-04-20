import { supabase } from './supabase';
import type { EmotionType } from './supabase';

export async function createSession(type: 'webcam' | 'image'): Promise<string | null> {
  const { data, error } = await supabase
    .from('emotion_sessions')
    .insert({ session_type: type })
    .select('id')
    .maybeSingle();

  if (error) {
    console.error('Failed to create session:', error);
    return null;
  }
  return data?.id ?? null;
}

export async function endSession(sessionId: string): Promise<void> {
  await supabase
    .from('emotion_sessions')
    .update({ ended_at: new Date().toISOString() })
    .eq('id', sessionId);
}

export async function saveDetection(
  sessionId: string,
  dominantEmotion: EmotionType,
  emotionScores: Record<EmotionType, number>,
  faceCount: number,
  confidence: number
): Promise<void> {
  await supabase.from('emotion_detections').insert({
    session_id: sessionId,
    dominant_emotion: dominantEmotion,
    emotion_scores: emotionScores,
    face_count: faceCount,
    confidence: Math.round(confidence * 1000) / 1000,
  });
}

export async function upsertStats(
  sessionId: string,
  distribution: Record<EmotionType, number>,
  totalDetections: number,
  avgConfidence: number
): Promise<void> {
  const { data: existing } = await supabase
    .from('emotion_stats')
    .select('id')
    .eq('session_id', sessionId)
    .maybeSingle();

  if (existing) {
    await supabase
      .from('emotion_stats')
      .update({
        total_detections: totalDetections,
        emotion_distribution: distribution,
        avg_confidence: Math.round(avgConfidence * 1000) / 1000,
        updated_at: new Date().toISOString(),
      })
      .eq('session_id', sessionId);
  } else {
    await supabase.from('emotion_stats').insert({
      session_id: sessionId,
      total_detections: totalDetections,
      emotion_distribution: distribution,
      avg_confidence: Math.round(avgConfidence * 1000) / 1000,
    });
  }
}

export async function getRecentDetections(limit = 50) {
  const { data } = await supabase
    .from('emotion_detections')
    .select('*')
    .order('detected_at', { ascending: false })
    .limit(limit);
  return data ?? [];
}

export async function getSessionHistory(limit = 10) {
  const { data } = await supabase
    .from('emotion_sessions')
    .select('*, emotion_stats(*)')
    .order('created_at', { ascending: false })
    .limit(limit);
  return data ?? [];
}

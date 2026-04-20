import { useEffect, useState } from 'react';
import { getSessionHistory } from '../lib/emotionDb';
import type { EmotionType } from '../lib/supabase';
import { getEmotionColor, getEmotionEmoji } from '../lib/faceDetection';

interface SessionRow {
  id: string;
  session_type: 'webcam' | 'image';
  started_at: string;
  ended_at: string | null;
  emotion_stats: {
    total_detections: number;
    emotion_distribution: Record<EmotionType, number>;
    avg_confidence: number;
  }[] | null;
}

export default function HistoryPanel() {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchHistory = async () => {
    setLoading(true);
    const data = await getSessionHistory(20);
    setSessions(data as SessionRow[]);
    setLoading(false);
  };

  useEffect(() => { fetchHistory(); }, []);

  const getDominantEmotion = (dist: Record<EmotionType, number> | undefined): EmotionType => {
    if (!dist) return 'neutral';
    return (Object.entries(dist) as [EmotionType, number][]).reduce(
      (best, [e, c]) => c > best[1] ? [e, c] : best,
      ['neutral', 0] as [EmotionType, number]
    )[0];
  };

  const formatDuration = (start: string, end: string | null) => {
    if (!end) return 'ongoing';
    const ms = new Date(end).getTime() - new Date(start).getTime();
    const secs = Math.floor(ms / 1000);
    if (secs < 60) return `${secs}s`;
    return `${Math.floor(secs / 60)}m ${secs % 60}s`;
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });

  return (
    <div className="history-panel">
      <div className="history-header">
        <h3>Session History</h3>
        <button className="btn btn--ghost btn--sm" onClick={fetchHistory}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-4.96"/>
          </svg>
          Refresh
        </button>
      </div>

      {loading && (
        <div className="history-loading">
          <div className="spinner" />
          <span>Loading sessions...</span>
        </div>
      )}

      {!loading && sessions.length === 0 && (
        <div className="no-face-msg">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <polyline points="14 2 14 8 20 8"/>
          </svg>
          <p>No sessions yet</p>
          <span>Start a webcam or image detection session to see history</span>
        </div>
      )}

      {!loading && sessions.length > 0 && (
        <div className="session-list">
          {sessions.map((session) => {
            const stats = session.emotion_stats?.[0];
            const dominant = getDominantEmotion(stats?.emotion_distribution);
            const color = getEmotionColor(dominant);

            return (
              <div key={session.id} className="session-card">
                <div className="session-card-header">
                  <div className="session-type-badge" style={{ background: session.session_type === 'webcam' ? '#3b82f620' : '#f9731620', color: session.session_type === 'webcam' ? '#3b82f6' : '#f97316' }}>
                    {session.session_type === 'webcam' ? (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M15 10l4.553-2.069A1 1 0 0 1 21 8.876v6.248a1 1 0 0 1-1.447.894L15 14v-4zM3 8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8z"/></svg>
                    ) : (
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8" stroke="currentColor" strokeWidth="2" fill="none"/><line x1="12" y1="3" x2="12" y2="15" stroke="currentColor" strokeWidth="2"/></svg>
                    )}
                    {session.session_type}
                  </div>
                  <span className="session-date">{formatDate(session.started_at)}</span>
                </div>

                {stats ? (
                  <>
                    <div className="session-dominant">
                      <span style={{ color }}>{getEmotionEmoji(dominant)} {dominant}</span>
                      <span className="session-confidence">{Math.round((stats.avg_confidence ?? 0) * 100)}% avg confidence</span>
                    </div>
                    <div className="session-meta">
                      <span>{stats.total_detections} detections</span>
                      <span>{formatDuration(session.started_at, session.ended_at)}</span>
                    </div>
                    <div className="session-mini-dist">
                      {(Object.entries(stats.emotion_distribution ?? {}) as [EmotionType, number][])
                        .filter(([, c]) => c > 0)
                        .sort(([, a], [, b]) => b - a)
                        .slice(0, 4)
                        .map(([emotion, count]) => (
                          <div key={emotion} className="mini-dist-item" style={{ background: `${getEmotionColor(emotion)}20`, color: getEmotionColor(emotion) }}>
                            {getEmotionEmoji(emotion)} {count}
                          </div>
                        ))}
                    </div>
                  </>
                ) : (
                  <p className="session-no-stats">No detection data</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

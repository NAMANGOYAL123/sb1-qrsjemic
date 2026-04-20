import type { EmotionType } from '../lib/supabase';
import { getEmotionColor, getEmotionEmoji } from '../lib/faceDetection';

interface Props {
  scores: Record<EmotionType, number>;
  dominant: EmotionType;
}

const EMOTIONS: EmotionType[] = ['happy', 'neutral', 'sad', 'surprised', 'angry', 'fearful', 'disgusted'];

export default function EmotionBar({ scores, dominant }: Props) {
  return (
    <div className="emotion-bar-container">
      {EMOTIONS.map((emotion) => {
        const pct = Math.round((scores[emotion] ?? 0) * 100);
        const isTop = emotion === dominant;
        return (
          <div key={emotion} className={`emotion-row${isTop ? ' emotion-row--active' : ''}`}>
            <div className="emotion-label">
              <span className="emotion-emoji">{getEmotionEmoji(emotion)}</span>
              <span className="emotion-name">{emotion}</span>
            </div>
            <div className="emotion-track">
              <div
                className="emotion-fill"
                style={{
                  width: `${pct}%`,
                  background: getEmotionColor(emotion),
                  boxShadow: isTop ? `0 0 8px ${getEmotionColor(emotion)}80` : 'none',
                }}
              />
            </div>
            <span className="emotion-pct">{pct}%</span>
          </div>
        );
      })}
    </div>
  );
}

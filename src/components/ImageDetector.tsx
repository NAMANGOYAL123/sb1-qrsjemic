import { useRef, useState, useCallback } from 'react';
import { detectEmotions, drawDetections, getEmotionColor, getEmotionEmoji } from '../lib/faceDetection';
import { createSession, endSession, saveDetection, upsertStats } from '../lib/emotionDb';
import type { EmotionType } from '../lib/supabase';
import EmotionBar from './EmotionBar';

interface Props {
  isModelLoaded: boolean;
}

const EMPTY_SCORES: Record<EmotionType, number> = {
  happy: 0, sad: 0, angry: 0, fearful: 0, disgusted: 0, surprised: 0, neutral: 0,
};

export default function ImageDetector({ isModelLoaded }: Props) {
  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [scores, setScores] = useState<Record<EmotionType, number>>(EMPTY_SCORES);
  const [dominant, setDominant] = useState<EmotionType>('neutral');
  const [faceCount, setFaceCount] = useState(0);
  const [analyzed, setAnalyzed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const analyzeImage = useCallback(async (_url: string) => {
    if (!isModelLoaded || !imageRef.current) return;
    setIsAnalyzing(true);
    setAnalyzed(false);

    await new Promise<void>((res) => {
      if (imageRef.current!.complete) return res();
      imageRef.current!.onload = () => res();
    });

    const result = await detectEmotions(imageRef.current!);
    if (result && canvasRef.current) {
      setScores(result.emotionScores);
      setDominant(result.dominantEmotion);
      setFaceCount(result.faceCount);
      drawDetections(canvasRef.current, result.detections, {
        width: imageRef.current!.naturalWidth,
        height: imageRef.current!.naturalHeight,
      });

      const sessionId = await createSession('image');
      if (sessionId) {
        await saveDetection(sessionId, result.dominantEmotion, result.emotionScores, result.faceCount, result.confidence);
        await upsertStats(sessionId, { [result.dominantEmotion]: 1 } as Record<EmotionType, number>, 1, result.confidence);
        await endSession(sessionId);
      }
    } else {
      setFaceCount(0);
      setScores(EMPTY_SCORES);
    }
    setAnalyzed(true);
    setIsAnalyzing(false);
  }, [isModelLoaded]);

  const handleFile = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setAnalyzed(false);
    setScores(EMPTY_SCORES);
    setFaceCount(0);
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    setTimeout(() => analyzeImage(url), 100);
  }, [analyzeImage]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const dominantColor = getEmotionColor(dominant);

  return (
    <div className="detector-layout">
      <div className="video-wrapper">
        <div className="image-frame" style={{ '--accent': dominantColor } as React.CSSProperties}>
          {imageUrl ? (
            <div className="image-result-wrapper">
              <img
                ref={imageRef}
                src={imageUrl}
                className="analysis-image"
                crossOrigin="anonymous"
                alt="Analysis target"
              />
              <canvas ref={canvasRef} className="detection-canvas-img" />
              {isAnalyzing && (
                <div className="analyzing-overlay">
                  <div className="spinner" />
                  <p>Analyzing faces...</p>
                </div>
              )}
            </div>
          ) : (
            <div
              className={`drop-zone${isDragging ? ' drop-zone--active' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="drop-icon">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <rect x="3" y="3" width="18" height="18" rx="2"/>
                  <circle cx="8.5" cy="8.5" r="1.5"/>
                  <polyline points="21 15 16 10 5 21"/>
                </svg>
              </div>
              <p className="drop-title">Drop an image here</p>
              <p className="drop-sub">or click to browse — JPG, PNG, WEBP</p>
            </div>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden-input"
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
        />

        <div className="video-controls">
          <button className="btn btn--secondary" onClick={() => fileInputRef.current?.click()} disabled={!isModelLoaded}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/>
              <line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
            {isModelLoaded ? 'Upload Image' : 'Loading Models...'}
          </button>
          {imageUrl && (
            <button className="btn btn--ghost" onClick={() => {
              setImageUrl(null); setAnalyzed(false); setScores(EMPTY_SCORES); setFaceCount(0);
            }}>
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="emotion-panel">
        <div className="panel-header">
          <h3>Emotion Analysis</h3>
          {analyzed && faceCount > 0 && (
            <div className="dominant-badge" style={{ background: `${dominantColor}20`, color: dominantColor, borderColor: `${dominantColor}40` }}>
              {getEmotionEmoji(dominant)} {dominant}
            </div>
          )}
        </div>

        {!imageUrl && (
          <div className="no-face-msg">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/>
              <polyline points="21 15 16 10 5 21"/>
            </svg>
            <p>No image selected</p>
            <span>Upload an image to analyze emotions</span>
          </div>
        )}

        {analyzed && faceCount === 0 && (
          <div className="no-face-msg">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="12" cy="12" r="10"/><path d="M8 15h8M9 9h.01M15 9h.01"/>
            </svg>
            <p>No faces detected</p>
            <span>Try a clearer image with visible faces</span>
          </div>
        )}

        {analyzed && faceCount > 0 && (
          <>
            <EmotionBar scores={scores} dominant={dominant} />
            <div className="detection-stats">
              <div className="stat-item">
                <span className="stat-label">Faces Found</span>
                <span className="stat-value">{faceCount}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Dominant</span>
                <span className="stat-value" style={{ color: dominantColor, textTransform: 'capitalize' }}>{dominant}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Confidence</span>
                <span className="stat-value">{Math.round((scores[dominant] ?? 0) * 100)}%</span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

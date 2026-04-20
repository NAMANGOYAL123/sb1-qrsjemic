import { useRef, useState, useEffect, useCallback } from 'react';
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

export default function WebcamDetector({ isModelLoaded }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef<number>(0);
  const sessionIdRef = useRef<string | null>(null);
  const distributionRef = useRef<Record<EmotionType, number>>({ ...EMPTY_SCORES });
  const totalRef = useRef(0);
  const confidenceSumRef = useRef(0);
  const dbThrottleRef = useRef(0);

  const [isRunning, setIsRunning] = useState(false);
  const [currentScores, setCurrentScores] = useState<Record<EmotionType, number>>(EMPTY_SCORES);
  const [dominantEmotion, setDominantEmotion] = useState<EmotionType>('neutral');
  const [faceCount, setFaceCount] = useState(0);
  const [fps, setFps] = useState(0);
  const fpsCountRef = useRef({ frames: 0, lastTime: Date.now() });

  const stopDetection = useCallback(async () => {
    cancelAnimationFrame(rafRef.current);
    const stream = videoRef.current?.srcObject as MediaStream | null;
    stream?.getTracks().forEach((t) => t.stop());
    if (videoRef.current) videoRef.current.srcObject = null;
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    if (sessionIdRef.current) {
      await upsertStats(
        sessionIdRef.current,
        distributionRef.current,
        totalRef.current,
        totalRef.current > 0 ? confidenceSumRef.current / totalRef.current : 0
      );
      await endSession(sessionIdRef.current);
      sessionIdRef.current = null;
    }
    distributionRef.current = { ...EMPTY_SCORES };
    totalRef.current = 0;
    confidenceSumRef.current = 0;
    setIsRunning(false);
    setCurrentScores(EMPTY_SCORES);
    setDominantEmotion('neutral');
    setFaceCount(0);
    setFps(0);
  }, []);

  const runDetectionLoop = useCallback(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.paused || video.ended) return;

    fpsCountRef.current.frames++;
    const now = Date.now();
    const elapsed = now - fpsCountRef.current.lastTime;
    if (elapsed >= 1000) {
      setFps(Math.round((fpsCountRef.current.frames * 1000) / elapsed));
      fpsCountRef.current = { frames: 0, lastTime: now };
    }

    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }

    detectEmotions(video).then((result) => {
      if (result) {
        setCurrentScores(result.emotionScores);
        setDominantEmotion(result.dominantEmotion);
        setFaceCount(result.faceCount);
        drawDetections(canvas, result.detections, {
          width: video.videoWidth,
          height: video.videoHeight,
        });

        distributionRef.current[result.dominantEmotion] = (distributionRef.current[result.dominantEmotion] || 0) + 1;
        totalRef.current++;
        confidenceSumRef.current += result.confidence;

        if (sessionIdRef.current && now - dbThrottleRef.current > 2000) {
          dbThrottleRef.current = now;
          saveDetection(
            sessionIdRef.current,
            result.dominantEmotion,
            result.emotionScores,
            result.faceCount,
            result.confidence
          );
          upsertStats(
            sessionIdRef.current,
            distributionRef.current,
            totalRef.current,
            confidenceSumRef.current / totalRef.current
          );
        }
      } else {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
        setFaceCount(0);
      }
    });

    rafRef.current = requestAnimationFrame(runDetectionLoop);
  }, []);

  const startDetection = useCallback(async () => {
    if (!isModelLoaded) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 1280, min: 640 },
          height: { ideal: 720, min: 480 },
          frameRate: { ideal: 30 },
          facingMode: 'user',
        },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      const id = await createSession('webcam');
      sessionIdRef.current = id;
      setIsRunning(true);
      fpsCountRef.current = { frames: 0, lastTime: Date.now() };
      rafRef.current = requestAnimationFrame(runDetectionLoop);
    } catch (err) {
      console.error('Camera access denied:', err);
    }
  }, [isModelLoaded, runDetectionLoop]);

  useEffect(() => () => { stopDetection(); }, [stopDetection]);

  const dominantColor = getEmotionColor(dominantEmotion);

  return (
    <div className="detector-layout">
      <div className="video-wrapper">
        <div className="video-frame" style={{ '--accent': dominantColor } as React.CSSProperties}>
          <video ref={videoRef} className="video-feed" muted playsInline />
          <canvas ref={canvasRef} className="detection-canvas" />

          {!isRunning && (
            <div className="video-overlay">
              <div className="overlay-content">
                <div className="camera-icon">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/>
                    <circle cx="12" cy="13" r="4"/>
                  </svg>
                </div>
                <p className="overlay-text">
                  {isModelLoaded ? 'Camera ready — start detection' : 'Loading AI models...'}
                </p>
              </div>
            </div>
          )}

          {isRunning && (
            <div className="video-hud">
              <div className="hud-badge hud-badge--faces">
                {faceCount} {faceCount === 1 ? 'face' : 'faces'}
              </div>
              <div className="hud-badge hud-badge--fps">{fps} fps</div>
              {faceCount > 0 && (
                <div className="hud-dominant" style={{ background: dominantColor }}>
                  {getEmotionEmoji(dominantEmotion)} {dominantEmotion}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="video-controls">
          {!isRunning ? (
            <button
              className="btn btn--primary"
              onClick={startDetection}
              disabled={!isModelLoaded}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="5 3 19 12 5 21 5 3"/>
              </svg>
              {isModelLoaded ? 'Start Detection' : 'Loading Models...'}
            </button>
          ) : (
            <button className="btn btn--danger" onClick={stopDetection}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>
              </svg>
              Stop Detection
            </button>
          )}
        </div>
      </div>

      <div className="emotion-panel">
        <div className="panel-header">
          <h3>Emotion Analysis</h3>
          {isRunning && faceCount > 0 && (
            <div className="dominant-badge" style={{ background: `${dominantColor}20`, color: dominantColor, borderColor: `${dominantColor}40` }}>
              {getEmotionEmoji(dominantEmotion)} {dominantEmotion}
            </div>
          )}
        </div>

        {isRunning && faceCount === 0 && (
          <div className="no-face-msg">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <circle cx="12" cy="12" r="10"/><path d="M8 15h8M9 9h.01M15 9h.01"/>
            </svg>
            <p>No face detected</p>
            <span>Position your face in front of the camera</span>
          </div>
        )}

        {(!isRunning || faceCount > 0) && (
          <EmotionBar scores={currentScores} dominant={dominantEmotion} />
        )}

        {isRunning && (
          <div className="detection-stats">
            <div className="stat-item">
              <span className="stat-label">Detections</span>
              <span className="stat-value">{totalRef.current}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Faces</span>
              <span className="stat-value">{faceCount}</span>
            </div>
            <div className="stat-item">
              <span className="stat-label">Confidence</span>
              <span className="stat-value">{Math.round((currentScores[dominantEmotion] ?? 0) * 100)}%</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

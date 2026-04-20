import * as faceapi from 'face-api.js';
import type { EmotionType } from './supabase';

let modelsLoaded = false;

export async function loadModels(): Promise<void> {
  if (modelsLoaded) return;

  const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.12/model';

  await Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
    faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL),
    faceapi.nets.faceLandmark68TinyNet.loadFromUri(MODEL_URL),
  ]);

  modelsLoaded = true;
}

export interface DetectionResult {
  dominantEmotion: EmotionType;
  emotionScores: Record<EmotionType, number>;
  faceCount: number;
  confidence: number;
  detections: faceapi.WithFaceExpressions<faceapi.WithFaceLandmarks<{ detection: faceapi.FaceDetection }, faceapi.FaceLandmarks68>>[];
}

export async function detectEmotions(
  input: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement
): Promise<DetectionResult | null> {
  if (!modelsLoaded) return null;

  const detections = await faceapi
    .detectAllFaces(input, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.35 }))
    .withFaceLandmarks(true)
    .withFaceExpressions();

  if (!detections.length) return null;

  const allScores: Record<EmotionType, number>[] = detections.map((d) => ({
    happy: d.expressions.happy,
    sad: d.expressions.sad,
    angry: d.expressions.angry,
    fearful: d.expressions.fearful,
    disgusted: d.expressions.disgusted,
    surprised: d.expressions.surprised,
    neutral: d.expressions.neutral,
  }));

  const avgScores = allScores.reduce<Record<EmotionType, number>>(
    (acc, scores) => {
      (Object.keys(scores) as EmotionType[]).forEach((k) => {
        acc[k] = (acc[k] || 0) + scores[k] / allScores.length;
      });
      return acc;
    },
    {} as Record<EmotionType, number>
  );

  const dominant = (Object.entries(avgScores) as [EmotionType, number][]).reduce(
    (best, [emotion, score]) => (score > best[1] ? [emotion, score] : best),
    ['neutral', 0] as [EmotionType, number]
  );

  return {
    dominantEmotion: dominant[0],
    emotionScores: avgScores,
    faceCount: detections.length,
    confidence: dominant[1],
    detections,
  };
}

export function drawDetections(
  canvas: HTMLCanvasElement,
  detections: DetectionResult['detections'],
  displaySize: { width: number; height: number }
): void {
  faceapi.matchDimensions(canvas, displaySize);
  const resized = faceapi.resizeResults(detections, displaySize);

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  resized.forEach((d) => {
    const box = d.detection.box;
    const dominant = (Object.entries(d.expressions) as [string, number][]).reduce(
      (best, [e, s]) => (s > best[1] ? [e, s] : best),
      ['neutral', 0]
    );

    ctx.strokeStyle = getEmotionColor(dominant[0] as EmotionType);
    ctx.lineWidth = 2.5;
    ctx.strokeRect(box.x, box.y, box.width, box.height);

    const label = `${dominant[0]} ${(dominant[1] * 100).toFixed(0)}%`;
    ctx.fillStyle = getEmotionColor(dominant[0] as EmotionType);
    ctx.font = 'bold 13px Inter, sans-serif';
    const textWidth = ctx.measureText(label).width;

    ctx.fillRect(box.x - 1, box.y - 22, textWidth + 8, 20);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, box.x + 3, box.y - 7);

    faceapi.draw.drawFaceLandmarks(canvas, [d]);
  });
}

export function getEmotionColor(emotion: EmotionType | string): string {
  const colors: Record<string, string> = {
    happy: '#22c55e',
    sad: '#3b82f6',
    angry: '#ef4444',
    fearful: '#f97316',
    disgusted: '#84cc16',
    surprised: '#eab308',
    neutral: '#94a3b8',
  };
  return colors[emotion] ?? '#94a3b8';
}

export function getEmotionEmoji(emotion: EmotionType | string): string {
  const emojis: Record<string, string> = {
    happy: '😄',
    sad: '😢',
    angry: '😠',
    fearful: '😨',
    disgusted: '🤢',
    surprised: '😲',
    neutral: '😐',
  };
  return emojis[emotion] ?? '😐';
}

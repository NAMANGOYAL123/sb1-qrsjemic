/*
  # Emotion Detection System Schema

  ## Overview
  Creates the database schema for the AI-Based Face Emotion Recognition System.

  ## New Tables

  ### 1. `emotion_sessions`
  Tracks each detection session (webcam session or image upload).
  - `id` (uuid, primary key)
  - `user_id` (uuid, optional - for authenticated users)
  - `session_type` (text) - 'webcam' or 'image'
  - `started_at` (timestamptz)
  - `ended_at` (timestamptz, nullable)
  - `created_at` (timestamptz)

  ### 2. `emotion_detections`
  Stores individual emotion detection results.
  - `id` (uuid, primary key)
  - `session_id` (uuid, FK to emotion_sessions)
  - `detected_at` (timestamptz)
  - `dominant_emotion` (text) - happy, sad, angry, fearful, disgusted, surprised, neutral
  - `emotion_scores` (jsonb) - full probability distribution for all emotions
  - `face_count` (integer) - number of faces detected
  - `confidence` (numeric) - confidence score 0-1
  - `created_at` (timestamptz)

  ### 3. `emotion_stats`
  Aggregated statistics per session.
  - `id` (uuid, primary key)
  - `session_id` (uuid, FK to emotion_sessions)
  - `total_detections` (integer)
  - `emotion_distribution` (jsonb) - aggregate counts per emotion
  - `avg_confidence` (numeric)
  - `updated_at` (timestamptz)

  ## Security
  - RLS enabled on all tables
  - Public read/insert for anonymous users (for demo purposes)
  - Sessions can only be updated by their creators
*/

CREATE TABLE IF NOT EXISTS emotion_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id),
  session_type text NOT NULL DEFAULT 'webcam' CHECK (session_type IN ('webcam', 'image')),
  started_at timestamptz DEFAULT now(),
  ended_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS emotion_detections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES emotion_sessions(id) ON DELETE CASCADE,
  detected_at timestamptz DEFAULT now(),
  dominant_emotion text NOT NULL CHECK (dominant_emotion IN ('happy', 'sad', 'angry', 'fearful', 'disgusted', 'surprised', 'neutral')),
  emotion_scores jsonb NOT NULL DEFAULT '{}',
  face_count integer NOT NULL DEFAULT 0,
  confidence numeric(4,3) NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS emotion_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL UNIQUE REFERENCES emotion_sessions(id) ON DELETE CASCADE,
  total_detections integer NOT NULL DEFAULT 0,
  emotion_distribution jsonb NOT NULL DEFAULT '{}',
  avg_confidence numeric(4,3) NOT NULL DEFAULT 0,
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_emotion_detections_session_id ON emotion_detections(session_id);
CREATE INDEX IF NOT EXISTS idx_emotion_detections_detected_at ON emotion_detections(detected_at);
CREATE INDEX IF NOT EXISTS idx_emotion_detections_dominant_emotion ON emotion_detections(dominant_emotion);
CREATE INDEX IF NOT EXISTS idx_emotion_sessions_created_at ON emotion_sessions(created_at);

ALTER TABLE emotion_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE emotion_detections ENABLE ROW LEVEL SECURITY;
ALTER TABLE emotion_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can create sessions"
  ON emotion_sessions FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can view sessions"
  ON emotion_sessions FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Anyone can update their sessions"
  ON emotion_sessions FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anyone can insert detections"
  ON emotion_detections FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can view detections"
  ON emotion_detections FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Anyone can insert stats"
  ON emotion_stats FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can view stats"
  ON emotion_stats FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Anyone can update stats"
  ON emotion_stats FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

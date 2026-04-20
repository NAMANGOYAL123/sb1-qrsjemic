import { useState, useEffect } from 'react';
import { loadModels } from './lib/faceDetection';
import WebcamDetector from './components/WebcamDetector';
import ImageDetector from './components/ImageDetector';
import HistoryPanel from './components/HistoryPanel';
import './App.css';

type Tab = 'webcam' | 'image' | 'history';

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('webcam');
  const [isModelLoaded, setIsModelLoaded] = useState(false);
  const [modelError, setModelError] = useState(false);

  useEffect(() => {
    loadModels()
      .then(() => setIsModelLoaded(true))
      .catch(() => setModelError(true));
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-content">
          <div className="header-brand">
            <div className="brand-icon">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                <circle cx="12" cy="12" r="3"/>
              </svg>
            </div>
            <div className="brand-text">
              <h1>FaceEmotion AI</h1>
              <span>Real-time Facial Emotion Recognition</span>
            </div>
          </div>

          <div className="header-status">
            {!isModelLoaded && !modelError && (
              <div className="status-badge status-badge--loading">
                <div className="status-dot status-dot--pulse" />
                Loading AI Models...
              </div>
            )}
            {isModelLoaded && (
              <div className="status-badge status-badge--ready">
                <div className="status-dot status-dot--green" />
                AI Models Ready
              </div>
            )}
            {modelError && (
              <div className="status-badge status-badge--error">
                <div className="status-dot status-dot--red" />
                Model Load Failed
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="app-main">
        <div className="tab-bar">
          <button
            className={`tab-btn${activeTab === 'webcam' ? ' tab-btn--active' : ''}`}
            onClick={() => setActiveTab('webcam')}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
              <path d="M15 10l4.553-2.069A1 1 0 0 1 21 8.876v6.248a1 1 0 0 1-1.447.894L15 14v-4zM3 8a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8z"/>
            </svg>
            Live Webcam
          </button>
          <button
            className={`tab-btn${activeTab === 'image' ? ' tab-btn--active' : ''}`}
            onClick={() => setActiveTab('image')}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="3" width="18" height="18" rx="2"/>
              <circle cx="8.5" cy="8.5" r="1.5"/>
              <polyline points="21 15 16 10 5 21"/>
            </svg>
            Image Upload
          </button>
          <button
            className={`tab-btn${activeTab === 'history' ? ' tab-btn--active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/>
              <line x1="16" y1="17" x2="8" y2="17"/>
            </svg>
            History
          </button>
        </div>

        <div className="tab-content">
          {activeTab === 'webcam' && <WebcamDetector isModelLoaded={isModelLoaded} />}
          {activeTab === 'image' && <ImageDetector isModelLoaded={isModelLoaded} />}
          {activeTab === 'history' && <HistoryPanel />}
        </div>
      </main>

      <footer className="app-footer">
        <p>Powered by face-api.js CNN deep learning • TinyFaceDetector + FaceExpressionNet + FaceLandmark68</p>
      </footer>
    </div>
  );
}

import React, { useRef, useState, useEffect } from 'react';
import './App.css';

function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const intervalRef = useRef(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [intervalMs, setIntervalMs] = useState(500);
  const [response, setResponse] = useState("");
  const [baseURL, setBaseURL] = useState("http://localhost:8080");
  const [stream, setStream] = useState(null);
  const [error, setError] = useState("");

  const startCamera = async () => {
    try {
      setError("");
      const mediaStream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: { ideal: 640 }, height: { ideal: 480 } }, 
        audio: false 
      });
      setStream(mediaStream);
      videoRef.current.srcObject = mediaStream;
    } catch (err) {
      console.error("Camera error:", err);
      setError(`Camera access denied: ${err.message}`);
    }
  };

  const captureImage = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !video.videoWidth) return null;
    
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.8);
  };

  const sendToBackend = async () => {
    const imageBase64 = captureImage();
    if (!imageBase64) {
      setError("Failed to capture image");
      return;
    }

    setError("");

    try {
      const res = await fetch(`${baseURL}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          max_tokens: 150,
          temperature: 0.3,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: "what do you see?" },
                { type: 'image_url', image_url: { url: imageBase64 } }
              ]
            }
          ]
        })
      });

      const data = await res.json();
      if (res.ok) {
        setResponse(data.choices[0].message.content);
      } else {
        throw new Error(data.detail || 'API Error');
      }
    } catch (err) {
      setError(`Error: ${err.message}`);
    }
  };

  const startStreaming = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    
    intervalRef.current = setInterval(sendToBackend, intervalMs);
    sendToBackend();
    setIsStreaming(true);
  };

  const stopStreaming = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    setIsStreaming(false);
  };

  const toggleStreaming = () => {
    if (!stream) {
      setError("Camera not available");
      return;
    }
    
    if (isStreaming) {
      stopStreaming();
    } else {
      startStreaming();
    }
  };

  useEffect(() => {
    if (isStreaming) {
      stopStreaming();
      startStreaming();
    }
  }, [intervalMs]);

  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [stream]);

  useEffect(() => {
    startCamera();
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <h1>The Watcher</h1>
        <p>AI-Powered Surveillance System</p>
      </header>

      <div className="main-container">
        {/* Camera Section */}
        <div className="panel camera-panel">
          <h2>Surveillance Feed</h2>
          <div className="video-container">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="video-feed"
            />
            <canvas ref={canvasRef} className="hidden" />
            {!stream && (
              <div className="video-overlay">
                <div className="camera-off-icon">🔒</div>
                <p>Camera Feed Unavailable</p>
              </div>
            )}
          </div>

          <div className="controls">
            <div className="control-group">
              <label>Analysis Interval</label>
              <select
                value={intervalMs}
                onChange={(e) => setIntervalMs(Number(e.target.value))}
                className="interval-select"
                disabled={isStreaming}
              >
                <option value={100}>100ms (Real-time)</option>
                <option value={250}>250ms (Fast)</option>
                <option value={500}>500ms (Balanced)</option>
                <option value={1000}>1s (Standard)</option>
                <option value={2000}>2s (Conservative)</option>
                <option value={5000}>5s (Low Power)</option>
                <option value={10000}>10s (Minimal)</option>
              </select>
            </div>

            <button
              onClick={toggleStreaming}
              className={`stream-button ${isStreaming ? 'stop' : 'start'}`}
            >
              {isStreaming ? 'Stop Surveillance' : 'Activate Surveillance'}
            </button>
          </div>
        </div>

        {/* Response Section */}
        <div className="panel response-panel">
          <h2>AI Analysis</h2>
          
          <div className="response-container">
            {response ? (
              <div className="response-content">
                <p>{response}</p>
              </div>
            ) : error ? (
              <div className="error-state">
                <span className="error-icon">⚠️</span>
                {error}
              </div>
            ) : (
              <div className="empty-state">
                <div className="message-icon">👁️</div>
                <p>Activate surveillance to begin AI monitoring</p>
              </div>
            )}
          </div>

          <div className="status-bar">
            <div className={`status-indicator ${isStreaming ? 'active' : 'inactive'}`}>
              <div className={`status-dot ${isStreaming ? 'active' : 'inactive'}`}></div>
              {isStreaming ? 'Monitoring Active' : 'Monitoring Inactive'}
            </div>
            <div className="interval-info">
              Interval: {intervalMs >= 1000 ? `${intervalMs/1000}s` : `${intervalMs}ms`}
            </div>
          </div>
        </div>
      </div>

      <footer className="app-footer">
        <p>The Watcher • Advanced AI Surveillance System</p>
      </footer>
    </div>
  );
}

export default App;
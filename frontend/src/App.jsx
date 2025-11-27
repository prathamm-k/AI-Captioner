import React, { useRef, useState, useEffect } from 'react';
// import './App.css'; // Removed as we are using Tailwind

function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const intervalRef = useRef(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [intervalMs, setIntervalMs] = useState(500);
  const [response, setResponse] = useState("");
  const [baseURL, setBaseURL] = useState("http://localhost:8081");
  const [stream, setStream] = useState(null);
  const [error, setError] = useState("");

  const abortControllerRef = useRef(null);
  const isProcessingRef = useRef(false);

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
    // Skip if already processing a request
    if (isProcessingRef.current) return;

    const imageBase64 = captureImage();
    if (!imageBase64) {
      setError("Failed to capture image");
      return;
    }

    isProcessingRef.current = true;

    // Create new controller for this request
    const controller = new AbortController();
    abortControllerRef.current = controller;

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
        }),
        signal: controller.signal
      });

      const data = await res.json();
      if (res.ok) {
        setResponse(data.choices[0].message.content);
      } else {
        throw new Error(data.detail || 'API Error');
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        console.log('Request aborted');
        return;
      }
      setError(`Error: ${err.message}`);
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      isProcessingRef.current = false;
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
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    isProcessingRef.current = false;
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
    <div className="min-h-screen bg-orange-50 flex items-center justify-center p-6 font-sans text-stone-800">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-2 gap-8">

        {/* Left Column: Camera & Controls */}
        <div className="flex flex-col gap-6">
          <header>
            <h1 className="text-3xl font-semibold tracking-tight text-amber-950">The Watcher</h1>
            <p className="text-amber-800/60 mt-1">AI-Powered Surveillance System</p>
          </header>

          <div className="bg-white p-4 rounded-3xl shadow-xl shadow-orange-100/50 border border-white">
            <div className="relative aspect-video rounded-2xl overflow-hidden bg-orange-50 ring-1 ring-orange-900/5">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
              <canvas ref={canvasRef} className="hidden" />

              {!stream && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-amber-900/20">
                  <span className="text-4xl mb-2">🔒</span>
                  <p className="text-sm font-medium">Camera Feed Unavailable</p>
                </div>
              )}

              {/* Status Badge Overlay */}
              <div className="absolute top-4 left-4">
                <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full backdrop-blur-md border ${isStreaming
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700'
                  : 'bg-amber-900/5 border-amber-900/10 text-amber-900/60'
                  }`}>
                  <div className={`w-2 h-2 rounded-full ${isStreaming ? 'bg-emerald-500 animate-pulse' : 'bg-amber-900/30'}`}></div>
                  <span className="text-xs font-medium tracking-wide uppercase">
                    {isStreaming ? 'Live Monitoring' : 'Standby'}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-col sm:flex-row gap-4 items-center justify-between px-2">
              <div className="flex items-center gap-3 w-full sm:w-auto group">
                <span className="text-sm font-medium text-amber-900/40 group-hover:text-amber-900/60 transition-colors duration-300">Update every</span>
                <div className="relative">
                  <select
                    value={intervalMs}
                    onChange={(e) => setIntervalMs(Number(e.target.value))}
                    disabled={isStreaming}
                    className="appearance-none bg-orange-50/50 border border-orange-100 text-amber-900/80 text-sm rounded-xl focus:ring-2 focus:ring-orange-200 focus:border-orange-300 block w-full pl-3 pr-8 py-2 cursor-pointer hover:bg-orange-50 hover:shadow-sm transition-all duration-300 outline-none"
                  >
                    <option value={100}>0.1s</option>
                    <option value={250}>0.25s</option>
                    <option value={500}>0.5s</option>
                    <option value={1000}>1s</option>
                    <option value={2000}>2s</option>
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-amber-900/30">
                    <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" /></svg>
                  </div>
                </div>
              </div>

              <button
                onClick={toggleStreaming}
                className={`w-full sm:w-auto px-8 py-2.5 rounded-xl font-medium text-sm transition-all duration-300 ease-out transform active:scale-95 ${isStreaming
                  ? 'bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-300 shadow-sm'
                  : 'bg-amber-700 text-white hover:bg-amber-800 hover:shadow-lg hover:shadow-amber-900/20'
                  }`}
              >
                {isStreaming ? 'Stop' : 'Start Surveillance'}
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Analysis */}
        <div className="flex flex-col h-full">
          <div className="bg-white rounded-3xl shadow-xl shadow-orange-100/50 border border-white h-full flex flex-col overflow-hidden transition-all duration-500 hover:shadow-2xl hover:shadow-orange-100/60">
            <div className="p-6 border-b border-orange-50">
              <h2 className="text-lg font-medium text-amber-900/80 flex items-center gap-2">
                <span className="text-xl">✨</span> Analysis
              </h2>
            </div>

            <div className="flex-1 p-6 overflow-y-auto custom-scrollbar">
              {response ? (
                <div className="prose prose-stone prose-sm max-w-none animate-in fade-in slide-in-from-bottom-2 duration-500">
                  <p className="text-stone-600 leading-relaxed text-lg">
                    {response}
                  </p>
                </div>
              ) : error ? (
                <div className="h-full flex flex-col items-center justify-center text-amber-600/80 text-center p-8 animate-in fade-in duration-300">
                  <span className="text-3xl mb-3">⚠️</span>
                  <p className="font-medium">{error}</p>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-amber-900/20 text-center p-8">
                  <span className="text-5xl mb-4 opacity-30 transition-opacity duration-500 hover:opacity-50">👁️</span>
                  <p className="font-medium text-amber-900/40">Ready to observe</p>
                </div>
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

export default App;
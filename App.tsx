import React, { useState, useCallback } from 'react';
import type { View, AnalysisResult, Prediction, AbacaGrade } from './types';
import BottomNav from './components/BottomNav';
import CameraView from './components/CameraView';
import ResultsView from './components/ResultsView';
import { getAbacaDetails } from './services/geminiService';

const HomeView: React.FC = () => (
  <div className="flex flex-col items-center justify-center h-full text-center p-8 text-white">
    <img src="https://picsum.photos/seed/abaca/200" alt="Abaca Fiber" className="rounded-full w-40 h-40 object-cover mb-6 shadow-lg" />
    <h1 className="text-4xl font-bold text-green-300 mb-2">AbacaScan</h1>
    <p className="text-lg text-gray-300">
      Your modern tool for instant Abaca fiber classification.
    </p>
    <p className="mt-6 text-gray-400">
      Tap the camera icon below to begin scanning.
    </p>
  </div>
);

const App: React.FC = () => {
  const [view, setView] = useState<View>('home');
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);

  const handleOpenCamera = useCallback(() => {
    setView('camera');
  }, []);

  const handleCloseCamera = useCallback(() => {
    setView('home');
    setCapturedImage(null);
  }, []);

  const handleCapture = useCallback(async (imageSrc: string, prediction: Prediction) => {
    setCapturedImage(imageSrc);
    setAnalysisResult(null); // Show loading state in ResultsView
    setView('results');

    try {
      const grade = prediction.className as AbacaGrade;
      const details = await getAbacaDetails(grade);
      setAnalysisResult({
        grade,
        confidence: prediction.probability,
        ...details
      });
    } catch (error) {
      console.error("Failed to get abaca details:", error);
      // Set a fallback result on error
      setAnalysisResult({
        grade: prediction.className as AbacaGrade,
        confidence: prediction.probability,
        description: "Could not load details. Please check your network connection and try again.",
        price: "N/A",
        uses: ["-"]
      });
    }
  }, []);
  
  const handleScanAgain = useCallback(() => {
      setCapturedImage(null);
      setAnalysisResult(null);
      setView('camera');
  }, []);

  const renderContent = () => {
    switch (view) {
      case 'camera':
        return <CameraView onCapture={handleCapture} onClose={handleCloseCamera} />;
      case 'results':
        return capturedImage ? <ResultsView result={analysisResult} imageSrc={capturedImage} onScanAgain={handleScanAgain} /> : <HomeView />;
      case 'home':
      default:
        return <HomeView />;
    }
  };

  return (
    <div className="h-screen w-screen bg-gray-900 flex flex-col font-sans overflow-hidden">
      <div className="relative flex-grow h-full overflow-y-auto">
        <div className="max-w-md mx-auto h-full bg-black">
          {renderContent()}
        </div>
      </div>
      {view === 'home' && (
        <div className="absolute bottom-0 left-0 right-0 max-w-md mx-auto">
          <BottomNav onCameraClick={handleOpenCamera} />
        </div>
      )}
    </div>
  );
};

export default App;

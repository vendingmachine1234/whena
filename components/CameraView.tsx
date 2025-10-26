import React, { useRef, useEffect, useState, useCallback } from 'react';
import { UploadIcon, CloseIcon, HelpIcon } from './Icons';
import { loadModel } from '../services/abacaAnalyzer';
import type { Prediction } from '../types';

interface CameraViewProps {
  onCapture: (imageSrc: string, prediction: Prediction) => void;
  onClose: () => void;
}

interface PredictionRowProps {
  grade: string;
  confidence: number;
  isTop: boolean;
}

const PredictionRow: React.FC<PredictionRowProps> = ({ grade, confidence, isTop }) => {
  const confidencePercentage = (confidence * 100).toFixed(1);
  return (
    <div className={`p-2 rounded-lg transition-all duration-200 ${isTop ? 'bg-green-500/20 border border-green-500' : 'bg-gray-800'}`}>
      <div className="flex justify-between items-center text-white">
        <span className={`font-bold ${isTop ? 'text-green-300' : 'text-gray-300'}`}>{grade}</span>
        <span className={`text-sm ${isTop ? 'text-white' : 'text-gray-400'}`}>{confidencePercentage}%</span>
      </div>
      <div className="w-full bg-gray-700/50 rounded-full h-1.5 mt-1">
        <div 
            className={`h-1.5 rounded-full transition-all duration-200 ${isTop ? 'bg-green-400' : 'bg-green-600'}`} 
            style={{ width: `${confidencePercentage}%` }}
        ></div>
      </div>
    </div>
  );
};

const CameraView: React.FC<CameraViewProps> = ({ onCapture, onClose }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [hasCamera, setHasCamera] = useState(true);
  const [model, setModel] = useState<any>(null);
  const [allPredictions, setAllPredictions] = useState<Prediction[]>([]);
  const [classLabels, setClassLabels] = useState<string[]>([]);
  const animationFrameId = useRef<number>();
  const predictionHistory = useRef<Prediction[][]>([]);
  const PREDICTION_HISTORY_SIZE = 10; // Number of frames to average for smoothing

  // Load model and get class labels
  useEffect(() => {
    loadModel().then(loadedModel => {
      setModel(loadedModel);
      // FIX: The return from getClassLabels might not be a true array. Spreading it into a new array ensures sortability.
      const labels = [...loadedModel.getClassLabels()].sort((a: string, b: string) => a.localeCompare(b));
      setClassLabels(labels);
    }).catch(err => console.error("Failed to load model for CameraView", err));
  }, []);
  
  // Setup camera
  useEffect(() => {
    let stream: MediaStream | null = null;
    const enableCamera = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      } catch (err) {
        console.error("Error accessing camera: ", err);
        setHasCamera(false);
      }
    };

    enableCamera();

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  // Prediction loop with smoothing
  useEffect(() => {
    const predict = async () => {
      // Ensure model is ready, video is playing, and we have class labels to work with
      if (model && videoRef.current && videoRef.current.readyState === 4 && classLabels.length > 0) {
        const predictions: Prediction[] = await model.predict(videoRef.current);
        
        // Add current predictions to our history buffer
        predictionHistory.current.push(predictions);
        if (predictionHistory.current.length > PREDICTION_HISTORY_SIZE) {
            predictionHistory.current.shift(); // Keep history size constant
        }

        // Calculate smoothed predictions if we have history
        if (predictionHistory.current.length > 0) {
            const probabilitySums: { [key: string]: number } = {};
            
            // Initialize sums for all known classes to zero
            classLabels.forEach(label => {
                probabilitySums[label] = 0;
            });

            // Sum probabilities for each class across all frames in history
            for (const framePredictions of predictionHistory.current) {
                for (const prediction of framePredictions) {
                    if (probabilitySums[prediction.className] !== undefined) {
                        probabilitySums[prediction.className] += prediction.probability;
                    }
                }
            }
            
            // Create the new array of averaged predictions
            const smoothedPredictions = Object.keys(probabilitySums).map(className => ({
                className,
                probability: probabilitySums[className] / predictionHistory.current.length
            }));

            setAllPredictions(smoothedPredictions);
        }
      }
      // Continue the loop
      animationFrameId.current = requestAnimationFrame(predict);
    };

    if (model && hasCamera) {
      animationFrameId.current = requestAnimationFrame(predict);
    }
    
    return () => {
      if(animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
      // Clear history when the effect is cleaned up
      predictionHistory.current = []; 
    };
  }, [model, hasCamera, classLabels]); // Rerun if model, camera, or labels change
  
  const topPrediction = allPredictions.length > 0
    ? allPredictions.reduce((prev, current) =>
        (prev.probability > current.probability) ? prev : current
      )
    : null;

  const handleViewDetailsClick = useCallback(() => {
    if (videoRef.current && canvasRef.current && topPrediction) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext('2d');
      if (context) {
        context.drawImage(video, 0, 0, video.videoWidth, video.videoHeight);
        const dataUrl = canvas.toDataURL('image/jpeg');
        onCapture(dataUrl, topPrediction);
      }
    }
  }, [onCapture, topPrediction]);

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file && model) {
      const reader = new FileReader();
      reader.onload = (e) => {
        if (typeof e.target?.result === 'string') {
          const imageSrc = e.target.result;
          const img = new Image();
          img.src = imageSrc;
          img.onload = async () => {
              const predictions: Prediction[] = await model.predict(img);
              if (predictions && predictions.length > 0) {
                  const top = predictions.reduce((prev, current) => 
                    (prev.probability > current.probability) ? prev : current
                  );
                  onCapture(imageSrc, top);
              }
          };
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="relative w-full h-full bg-black flex flex-col">
      {/* Top Section: Camera Preview */}
      <div className="relative w-full flex-shrink-0" style={{ height: '60%' }}>
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="w-full h-full object-cover"
        ></video>
        {!hasCamera && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black bg-opacity-75 text-white p-4">
              <h2 className="text-xl font-bold mb-2">Camera Not Found</h2>
              <p className="text-center">Could not access the camera. Please check permissions and try again, or upload an image instead.</p>
          </div>
        )}
        <canvas ref={canvasRef} className="hidden"></canvas>
        
        {/* Top Controls */}
        <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-center bg-gradient-to-b from-black/50 to-transparent">
          <button onClick={onClose} className="p-2 bg-black/30 rounded-full backdrop-blur-sm">
            <CloseIcon className="w-6 h-6 text-white" />
          </button>
          <button className="p-2 bg-black/30 rounded-full backdrop-blur-sm">
            <HelpIcon className="w-6 h-6 text-white" />
          </button>
        </div>
      </div>

      {/* Bottom Section: Live Classification */}
      <div className="w-full flex-grow bg-gray-900 p-4 flex flex-col overflow-hidden">
        <h2 className="text-lg font-semibold text-green-300 text-center mb-3">Live Classification</h2>
        
        <div className="flex-grow overflow-y-auto space-y-2 pr-2">
            {classLabels.length > 0 ? (
                classLabels.map(label => {
                    const prediction = allPredictions.find(p => p.className === label);
                    const confidence = prediction ? prediction.probability : 0;
                    return (
                        <PredictionRow
                            key={label}
                            grade={label}
                            confidence={confidence}
                            isTop={label === topPrediction?.className}
                        />
                    );
                })
            ) : (
              <div className="text-center text-gray-400 pt-8">
                <p>Loading classification model...</p>
              </div>
            )}
        </div>

        {/* Action Button Area */}
        <div className="pt-4 mt-auto flex-shrink-0">
          <button
            onClick={handleViewDetailsClick}
            disabled={!topPrediction}
            className="w-full bg-green-500 text-white font-bold py-3 px-4 rounded-lg hover:bg-green-600 transition-all focus:outline-none focus:ring-2 focus:ring-green-400 focus:ring-opacity-75 shadow-lg shadow-green-500/20 disabled:bg-gray-600 disabled:text-gray-400 disabled:cursor-not-allowed disabled:shadow-none"
          >
            {topPrediction ? `View Details for ${topPrediction.className}` : 'Waiting for prediction...'}
          </button>
          
          <button onClick={handleUploadClick} className="w-full text-center text-gray-400 mt-3 text-sm hover:text-white">
            <div className="flex items-center justify-center">
                <UploadIcon className="w-4 h-4 mr-2" />
                <span>Or upload an image</span>
            </div>
          </button>
          <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
        </div>
      </div>
    </div>
  );
};

export default CameraView;
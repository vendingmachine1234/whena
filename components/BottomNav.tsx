import React from 'react';
import { HomeIcon, ChartBarIcon, CameraIcon } from './Icons';

interface BottomNavProps {
  onCameraClick: () => void;
}

const BottomNav: React.FC<BottomNavProps> = ({ onCameraClick }) => {
  return (
    // Main container holds the layout and provides the positioning context.
    // The height accommodates the raised camera button and the notch.
    <div className="relative w-full h-24">
      {/* The notched background shape with backdrop blur */}
      <div className="absolute bottom-0 w-full h-[88px] text-gray-800/50 backdrop-blur-lg">
        <svg 
            className="w-full h-full"
            viewBox="0 0 375 88" 
            preserveAspectRatio="none"
        >
            <path
                d="M0 88L0 30L147.5 30Q187.5 60 227.5 30L375 30L375 88Z"
                fill="currentColor"
            />
        </svg>
      </div>

      {/* Navigation Icons */}
      <div className="absolute bottom-0 w-full h-20 flex justify-around items-end pb-3">
        <button className="flex flex-col items-center justify-center text-gray-400 hover:text-green-300 transition-colors w-1/4">
          <HomeIcon className="w-7 h-7" />
          <span className="text-xs mt-1">Home</span>
        </button>
        {/* Spacer to leave room for the camera button */}
        <div className="w-1/2" />
        <button className="flex flex-col items-center justify-center text-gray-400 hover:text-green-300 transition-colors w-1/4">
          <ChartBarIcon className="w-7 h-7" />
          <span className="text-xs mt-1">History</span>
        </button>
      </div>

      {/* The main camera button, positioned within the notch */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2">
        <button
            onClick={onCameraClick}
            className="bg-green-500 rounded-full p-4 shadow-lg shadow-green-500/30 border-4 border-gray-900 hover:bg-green-400 transition-transform transform hover:scale-110 focus:outline-none"
            aria-label="Scan Abaca"
            >
            <CameraIcon className="w-10 h-10 text-white" />
        </button>
      </div>
    </div>
  );
};

export default BottomNav;
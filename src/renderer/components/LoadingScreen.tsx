import React from 'react';
import AvTheoryLogo from './AvTheoryLogo';

interface LoadingScreenProps {
  message?: string;
  progress?: number;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ 
  message = "Loading...", 
  progress 
}) => {
  return (
    <div className="loading-screen">
      <div className="loading-content">
        {/* AvTheory Logo */}
        <div className="loading-logo">
          <AvTheoryLogo size={120} showText={true} />
        </div>
        
        {/* Loading Animation */}
        <div className="loading-animation">
          <div className="rotary-loader"></div>
        </div>
        
        {/* Loading Message */}
        <div className="loading-message">
          <h2>{message}</h2>
          <p>Initializing Flight Simulator Connection</p>
        </div>
        
        {/* Progress Bar (optional) */}
        {typeof progress === 'number' && (
          <div className="loading-progress">
            <div className="progress-bar">
              <div 
                className="progress-fill" 
                style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
              />
            </div>
            <span className="progress-text">{Math.round(progress)}%</span>
          </div>
        )}
        
      </div>
    </div>
  );
};

export default LoadingScreen;
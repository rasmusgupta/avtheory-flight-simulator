import React from 'react';

interface LoadingScreenProps {
  message?: string;
  progress?: number;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  message = "Loading...",
  progress
}) => {
  // Import new logo
  const logoImage = require('../assets/images/Logo PNG_4.png');

  return (
    <div className="loading-screen">
      <div className="loading-content">
        {/* AvTheory Logo - New Logo */}
        <div className="loading-logo">
          <img
            src={logoImage}
            alt="AvTheory AI Logo"
            style={{
              height: '120px',
              width: 'auto',
              objectFit: 'contain'
            }}
          />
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
                style={{ width: `\${Math.min(100, Math.max(0, progress))}%` }}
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

import React, { useState } from 'react';

// Import the actual AvTheory logo
// Note: The actual AvTheoryAi_logo.png file should be placed in src/renderer/assets/images/
let logoUrl: string;
try {
  logoUrl = require('../assets/images/AvTheoryAi_logo.png');
} catch {
  logoUrl = ''; // Will trigger fallback
}

interface AvTheoryLogoProps {
  size?: number;
  className?: string;
  showText?: boolean;
}

export const AvTheoryLogo: React.FC<AvTheoryLogoProps> = ({ 
  size = 32, 
  className = '', 
  showText = true 
}) => {
  const [imageError, setImageError] = useState(false);

  // Fallback SVG logo if image fails to load
  if (imageError) {
    return (
      <div className={`avtheory-logo ${className}`} style={{ height: size }}>
        <svg
          width={size * 4}
          height={size}
          viewBox="0 0 192 32"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="avtheory-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#8b5cf6" />
            </linearGradient>
          </defs>
          
          {/* AvTheory Text */}
          <text 
            x="10" 
            y="22" 
            fill="url(#avtheory-gradient)" 
            fontSize="20" 
            fontWeight="bold" 
            fontFamily="Inter, sans-serif"
          >
            AvTheory
          </text>
          <text 
            x="120" 
            y="22" 
            fill="url(#avtheory-gradient)" 
            fontSize="16" 
            fontWeight="600" 
            fontFamily="Inter, sans-serif"
            opacity="0.8"
          >
            AI
          </text>
        </svg>
      </div>
    );
  }

  return (
    <div className={`avtheory-logo ${className}`} style={{ height: size }}>
      <img 
        src={logoUrl || "/assets/images/AvTheoryAi_logo.png"}
        alt="AvTheory AI" 
        style={{
          height: size,
          width: 'auto',
          objectFit: 'contain'
        }}
        onError={(e) => {
          console.error('Failed to load AvTheory logo, using fallback');
          setImageError(true);
        }}
      />
    </div>
  );
};

export default AvTheoryLogo;
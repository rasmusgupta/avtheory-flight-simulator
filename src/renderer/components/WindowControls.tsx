import React from 'react';
import { Minus, Square, X } from 'lucide-react';

interface WindowControlsProps {
  onMinimize: () => void;
  onMaximize: () => void;
  onClose: () => void;
}

const WindowControls: React.FC<WindowControlsProps> = ({ onMinimize, onMaximize, onClose }) => {
  return (
    <div className="title-bar-controls">
      <button
        className="title-bar-button minimize-btn"
        onClick={onMinimize}
        title="Minimize"
        aria-label="Minimize window"
      >
        <Minus size={16} strokeWidth={2} />
      </button>
      <button
        className="title-bar-button maximize-btn"
        onClick={onMaximize}
        title="Maximize"
        aria-label="Maximize window"
      >
        <Square size={14} strokeWidth={2} />
      </button>
      <button
        className="title-bar-button close-btn"
        onClick={onClose}
        title="Close"
        aria-label="Close window"
      >
        <X size={16} strokeWidth={2} />
      </button>
    </div>
  );
};

export default WindowControls;
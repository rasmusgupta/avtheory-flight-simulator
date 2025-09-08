import React from 'react';
import { useSettings } from '../../contexts/SettingsContext';

const SettingsView: React.FC = () => {
  const { settings, updateSettings, resetToDefaults } = useSettings();

  const handleInputChange = (key: keyof typeof settings, value: any) => {
    updateSettings({ [key]: value });
  };

  const handleNumberInput = (key: keyof typeof settings, inputValue: string) => {
    const numValue = parseFloat(inputValue);
    if (!isNaN(numValue) && numValue >= 0) {
      handleInputChange(key, numValue);
    }
  };

  return (
    <div className="settings-view">
      <div className="settings-header">
        <h2>Application Settings</h2>
        <p>Configure flight recording and application preferences</p>
      </div>

      <div className="settings-sections">
        {/* Recording Settings Section */}
        <section className="settings-section">
          <h3>Flight Recording</h3>
          
          <div className="setting-group">
            <div className="setting-item">
              <label htmlFor="auto-recording-enabled">
                <input
                  id="auto-recording-enabled"
                  type="checkbox"
                  checked={settings.autoRecordingEnabled}
                  onChange={(e) => handleInputChange('autoRecordingEnabled', e.target.checked)}
                />
                Enable Automatic Recording
              </label>
              <span className="setting-description">
                Automatically start recording when flight conditions are met
              </span>
            </div>

            <div className="setting-item">
              <label htmlFor="use-minimum-conditions">
                <input
                  id="use-minimum-conditions"
                  type="checkbox"
                  checked={settings.useMinimumConditions}
                  onChange={(e) => handleInputChange('useMinimumConditions', e.target.checked)}
                />
                Use Minimum Conditions
              </label>
              <span className="setting-description">
                When disabled, auto-recording starts immediately when connected (for testing/debugging)
              </span>
            </div>

            <div className="setting-item">
              <label htmlFor="min-altitude">
                Minimum Altitude for Recording (ft)
              </label>
              <input
                id="min-altitude"
                type="number"
                min="0"
                max="50000"
                step="1"
                value={settings.minAltitudeForRecording}
                onChange={(e) => handleNumberInput('minAltitudeForRecording', e.target.value)}
              />
              <span className="setting-description">
                Start recording when aircraft exceeds this altitude
              </span>
            </div>

            <div className="setting-item">
              <label htmlFor="min-airspeed">
                Minimum Airspeed for Recording (kts)
              </label>
              <input
                id="min-airspeed"
                type="number"
                min="0"
                max="500"
                step="1"
                value={settings.minAirspeedForRecording}
                onChange={(e) => handleNumberInput('minAirspeedForRecording', e.target.value)}
              />
              <span className="setting-description">
                Start recording when aircraft exceeds this airspeed
              </span>
            </div>

            <div className="setting-item">
              <label htmlFor="session-prefix">
                Recording Session Name Prefix
              </label>
              <input
                id="session-prefix"
                type="text"
                value={settings.recordingSessionNamePrefix}
                onChange={(e) => handleInputChange('recordingSessionNamePrefix', e.target.value)}
                placeholder="Flight Session"
              />
              <span className="setting-description">
                Prefix for automatically generated session names
              </span>
            </div>
          </div>
        </section>

        {/* Performance Settings Section */}
        <section className="settings-section">
          <h3>Performance & Storage</h3>
          
          <div className="setting-group">
            <div className="setting-item">
              <label htmlFor="auto-save-interval">
                Auto-save Interval (ms)
              </label>
              <input
                id="auto-save-interval"
                type="number"
                min="1000"
                max="60000"
                step="1000"
                value={settings.autoSaveInterval}
                onChange={(e) => handleNumberInput('autoSaveInterval', e.target.value)}
              />
              <span className="setting-description">
                How often to save flight data to database (milliseconds)
              </span>
            </div>

            <div className="setting-item">
              <label htmlFor="max-data-points">
                Maximum Data Points in Memory
              </label>
              <input
                id="max-data-points"
                type="number"
                min="100"
                max="10000"
                step="100"
                value={settings.maxDataPointsInMemory}
                onChange={(e) => handleNumberInput('maxDataPointsInMemory', e.target.value)}
              />
              <span className="setting-description">
                Maximum flight path points to keep in memory for display
              </span>
            </div>
          </div>
        </section>

        {/* Recording Trigger Info */}
        <section className="settings-section">
          <h3>Recording Trigger Logic</h3>
          <div className="trigger-info">
            <div className="trigger-condition">
              <div className="condition-badge">Current Trigger Conditions</div>
              <div className="condition-text">
                {settings.useMinimumConditions ? (
                  <>
                    Recording will start when:
                    <br />
                    <strong>Altitude &gt; {settings.minAltitudeForRecording} ft</strong>
                    <br />
                    OR
                    <br />
                    <strong>Airspeed &gt; {settings.minAirspeedForRecording} kts</strong>
                  </>
                ) : (
                  <>
                    <strong style={{ color: '#ffaa00' }}>⚠️ Minimum conditions disabled</strong>
                    <br />
                    Recording will start <strong>immediately when connected</strong> to MSFS24
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Reset Section */}
        <section className="settings-section">
          <div className="setting-actions">
            <button 
              className="btn btn-secondary"
              onClick={resetToDefaults}
            >
              Reset to Defaults
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

export default SettingsView;
import { useState, useEffect } from 'react';

const AUTO_CONNECT_KEY = 'avtheory_autoconnect_enabled';

export const useAutoConnect = () => {
  const [autoConnectEnabled, setAutoConnectEnabled] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Load saved preference from localStorage on mount
  useEffect(() => {
    try {
      const savedPreference = localStorage.getItem(AUTO_CONNECT_KEY);
      if (savedPreference !== null) {
        setAutoConnectEnabled(JSON.parse(savedPreference));
      }
    } catch (error) {
      console.error('[AutoConnect] Error loading preference:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Save preference to localStorage whenever it changes
  const toggleAutoConnect = (enabled: boolean) => {
    try {
      setAutoConnectEnabled(enabled);
      localStorage.setItem(AUTO_CONNECT_KEY, JSON.stringify(enabled));
      console.log('[AutoConnect] Preference saved:', enabled);
    } catch (error) {
      console.error('[AutoConnect] Error saving preference:', error);
    }
  };

  return {
    autoConnectEnabled,
    toggleAutoConnect,
    isLoading
  };
};

export default useAutoConnect;

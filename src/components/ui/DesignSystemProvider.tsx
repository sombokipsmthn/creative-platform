'use client';

import React, { createContext, useContext, useSyncExternalStore } from 'react';

interface DesignSystemContextType {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  setTheme: (theme: 'light' | 'dark') => void;
}

const DesignSystemContext = createContext<DesignSystemContextType | undefined>(undefined);

export function DesignSystemProvider({ children }: { children: React.ReactNode }) {
  const theme = useSyncExternalStore(
    (callback) => { window.addEventListener('storage', callback); return () => window.removeEventListener('storage', callback); },
    () => localStorage.getItem('theme') === 'light' ? 'light' : 'dark',
    () => 'dark' as const,
  );
  const setTheme = (next: 'light' | 'dark') => {
    localStorage.setItem('theme', next);
    document.documentElement.classList.toggle('dark', next === 'dark');
    window.dispatchEvent(new Event('storage'));
  };
  const toggleTheme = () => setTheme(theme === 'light' ? 'dark' : 'light');

  return (
    <DesignSystemContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </DesignSystemContext.Provider>
  );
}

export function useDesignSystem() {
  const context = useContext(DesignSystemContext);
  if (context === undefined) {
    throw new Error('useDesignSystem must be used within a DesignSystemProvider');
  }
  return context;
}

export default DesignSystemProvider;

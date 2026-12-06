import { createContext, ReactNode, useContext, useState } from 'react';

// Shared state: which generator is on screen. Everything else is read
// from the database by the screens that need it.

export type SetupGenerator = { id: string; code: string; name: string; tankLitres: number };

type AppState = {
  generator: SetupGenerator | null;
  setGenerator: (g: SetupGenerator | null) => void;
};

const AppStateContext = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [generator, setGenerator] = useState<SetupGenerator | null>(null);
  return <AppStateContext.Provider value={{ generator, setGenerator }}>{children}</AppStateContext.Provider>;
}

export function useAppState() {
  const state = useContext(AppStateContext);
  if (!state) throw new Error('useAppState must be used inside AppStateProvider');
  return state;
}

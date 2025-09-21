
import React from 'react';
import { AppProvider } from './hooks/useAppReducer';
import { ToastProvider } from './hooks/useToast';
import AppShell from './components/AppShell';

const App: React.FC = () => {
  return (
    <ToastProvider>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ToastProvider>
  );
};

export default App;

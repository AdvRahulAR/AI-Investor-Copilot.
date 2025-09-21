import React, { useEffect, useCallback, useState } from 'react';
import { useAppReducer } from '../hooks/useAppReducer';
import { useToast } from '../hooks/useToast';
import InputsPanel from './InputsPanel';
import OutputPanel from './OutputPanel';
import HistoryDrawer from './HistoryDrawer';
import SettingsModal from './SettingsModal';
import LiveSessionModal from './LiveSessionModal';
import { storageService } from '../services/storage';
import Tooltip from './Tooltip';

const AppShell: React.FC = () => {
  const { state, dispatch } = useAppReducer();
  const { addToast } = useToast();
  const [isLiveModalOpen, setIsLiveModalOpen] = useState(false);

  useEffect(() => {
    const history = storageService.getAll();
    dispatch({ type: 'SET_HISTORY', payload: history });
  }, [dispatch]);

  const handleExport = useCallback(() => {
    try {
        const jsonString = storageService.export();
        const blob = new Blob([jsonString], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ai-analyst-export-${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        addToast('History exported successfully.', 'success');
    } catch (error) {
        addToast('Failed to export history.', 'error');
        console.error(error);
    }
  }, [addToast]);

  const handleImport = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    input.onchange = (event) => {
      const file = (event.target as HTMLInputElement).files?.[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            const result = storageService.import(e.target?.result as string);
            dispatch({ type: 'SET_HISTORY', payload: storageService.getAll() });
            addToast(`Import complete: ${result.imported} imported, ${result.skipped} skipped.`, 'success');
          } catch (error) {
            addToast('Import failed. Invalid file.', 'error');
          }
        };
        reader.readAsText(file);
      }
    };
    input.click();
  }, [addToast, dispatch]);

  const handleNewAnalysis = () => {
      dispatch({ type: 'RESET_INPUTS' });
      addToast('New analysis started.', 'info');
  };

  return (
    <div className="min-h-screen bg-black text-gray-100 font-sans">
      <header className="bg-gray-900 border-b border-gray-700 p-4 flex justify-between items-center fixed top-0 left-0 right-0 z-20 h-20">
        <h1 className="text-xl font-bold text-white">AI Investor Copilot</h1>
        <div className="flex items-center space-x-2">
           <button 
             onClick={() => setIsLiveModalOpen(true)}
             disabled={!state.currentAnalysis}
             className="px-3 py-2 text-sm bg-red-600 hover:bg-red-700 rounded-md flex items-center space-x-2 disabled:bg-red-900 disabled:cursor-not-allowed disabled:opacity-50"
           >
             <LiveIcon />
             <span>Go Live</span>
           </button>
          <button onClick={handleNewAnalysis} className="px-3 py-2 text-sm bg-cyan-600 hover:bg-cyan-700 rounded-md flex items-center space-x-2">
            <NewAnalysisIcon />
            <span>New Analysis</span>
          </button>
          <Tooltip text="View History">
            <button onClick={() => dispatch({ type: 'TOGGLE_HISTORY', payload: true })} className="p-2 hover:bg-gray-800 rounded-md" aria-label="History">
              <HistoryIcon />
            </button>
          </Tooltip>
          <Tooltip text="Import History">
            <button onClick={handleImport} className="p-2 hover:bg-gray-800 rounded-md" aria-label="Import History">
              <ImportIcon />
            </button>
          </Tooltip>
          <Tooltip text="Export History">
            <button onClick={handleExport} className="p-2 hover:bg-gray-800 rounded-md" aria-label="Export History">
              <ExportIcon />
            </button>
          </Tooltip>
          <Tooltip text="Settings">
            <button onClick={() => dispatch({ type: 'TOGGLE_SETTINGS', payload: true })} className="p-2 hover:bg-gray-800 rounded-md" aria-label="Settings">
              <SettingsIcon />
            </button>
          </Tooltip>
        </div>
      </header>

      <main className="flex pt-20 h-screen overflow-hidden">
        <div className="w-[35%] max-w-[550px] flex-shrink-0 border-r border-gray-700 overflow-y-auto">
          <InputsPanel />
        </div>
        <div className="flex-grow p-6 bg-gray-950 overflow-y-auto">
          <OutputPanel />
        </div>
      </main>

      <HistoryDrawer />
      <SettingsModal />
      
      {isLiveModalOpen && (
        <LiveSessionModal
          isOpen={isLiveModalOpen}
          onClose={() => setIsLiveModalOpen(false)}
          analysisContext={state.currentAnalysis?.dealNote}
        />
      )}
      
      {state.isLoading && (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex flex-col items-center justify-center z-50">
            <svg className="animate-spin h-10 w-10 text-cyan-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            <p className="mt-4 text-lg text-white">{state.loadingMessage}</p>
        </div>
      )}
    </div>
  );
};

const HistoryIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l4 2" /></svg>
);

const NewAnalysisIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
);
const ImportIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
);
const ExportIcon = () => (
   <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
);

const SettingsIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
);

const LiveIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"></path><path d="M19 10v2a7 7 0 0 1-14 0v-2"></path><line x1="12" y1="19" x2="12" y2="23"></line></svg>
);

export default AppShell;
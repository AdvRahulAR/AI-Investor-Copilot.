import React, { createContext, useReducer, useContext, ReactNode } from 'react';
import { AnalysisRecord, AppMode, AnalysisInputs, AnalystConfig } from '../types';
import { DEFAULT_CONFIG } from '../constants';

interface AppState {
  isLoading: boolean;
  loadingMessage: string;
  currentInputs: AnalysisInputs;
  currentAnalysis: AnalysisRecord | null;
  history: AnalysisRecord[];
  isHistoryOpen: boolean;
  isSettingsOpen: boolean;
}

const initialState: AppState = {
  isLoading: false,
  loadingMessage: '',
  currentInputs: {
    files: [],
    notes: '',
    publicSnippets: '',
    config: DEFAULT_CONFIG,
  },
  currentAnalysis: null,
  history: [],
  isHistoryOpen: false,
  isSettingsOpen: false,
};

type Action =
  | { type: 'SET_LOADING'; payload: { isLoading: boolean; message?: string } }
  | { type: 'SET_CURRENT_INPUTS'; payload: Partial<AnalysisInputs> }
  | { type: 'SET_CONFIG'; payload: Partial<AnalystConfig> }
  | { type: 'SET_CURRENT_ANALYSIS'; payload: AnalysisRecord | null }
  | { type: 'SET_HISTORY'; payload: AnalysisRecord[] }
  | { type: 'ADD_TO_HISTORY'; payload: AnalysisRecord }
  | { type: 'REMOVE_FROM_HISTORY'; payload: string }
  | { type: 'TOGGLE_HISTORY'; payload?: boolean }
  | { type: 'RESET_INPUTS' }
  | { type: 'TOGGLE_SETTINGS'; payload?: boolean };

const appReducer = (state: AppState, action: Action): AppState => {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, isLoading: action.payload.isLoading, loadingMessage: action.payload.message || '' };
    case 'SET_CURRENT_INPUTS':
      return { ...state, currentInputs: { ...state.currentInputs, ...action.payload } };
    case 'SET_CONFIG':
        return { ...state, currentInputs: { ...state.currentInputs, config: {...state.currentInputs.config, ...action.payload} } };
    case 'SET_CURRENT_ANALYSIS':
      return { ...state, currentAnalysis: action.payload };
    case 'SET_HISTORY':
      return { ...state, history: action.payload };
    case 'ADD_TO_HISTORY': {
        const newHistory = [action.payload, ...state.history.filter(item => item.id !== action.payload.id)];
        return { ...state, history: newHistory };
    }
    case 'REMOVE_FROM_HISTORY':
        return { ...state, history: state.history.filter(item => item.id !== action.payload) };
    case 'TOGGLE_HISTORY':
        return { ...state, isHistoryOpen: action.payload !== undefined ? action.payload : !state.isHistoryOpen };
    case 'TOGGLE_SETTINGS':
        return { ...state, isSettingsOpen: action.payload !== undefined ? action.payload : !state.isSettingsOpen };
    case 'RESET_INPUTS':
        return { ...state, currentInputs: { ...initialState.currentInputs, config: state.currentInputs.config }, currentAnalysis: null };
    default:
      return state;
  }
};

const AppContext = createContext<{ state: AppState; dispatch: React.Dispatch<Action> } | undefined>(undefined);

export const AppProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [state, dispatch] = useReducer(appReducer, initialState);
  return React.createElement(AppContext.Provider, { value: { state, dispatch } }, children);
};

export const useAppReducer = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppReducer must be used within an AppProvider');
  }
  return context;
};
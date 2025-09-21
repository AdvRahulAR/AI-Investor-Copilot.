import React from 'react';
import { useAppReducer } from '../hooks/useAppReducer';

const SettingsModal: React.FC = () => {
    const { state, dispatch } = useAppReducer();

    const handleSave = () => {
        dispatch({ type: 'TOGGLE_SETTINGS', payload: false });
    };

    if (!state.isSettingsOpen) {
        return null;
    }

    return (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50" onClick={() => dispatch({ type: 'TOGGLE_SETTINGS', payload: false })}>
            <div className="bg-gray-900 rounded-lg shadow-xl w-full max-w-md p-6 space-y-4" onClick={e => e.stopPropagation()}>
                <h2 className="text-xl font-bold">Settings</h2>
                
                <div>
                    <label htmlFor="model" className="block text-sm font-medium text-gray-300">Model</label>
                     <input
                            id="model"
                            type="text"
                            value={state.currentInputs.config.model}
                            onChange={(e) => dispatch({type: 'SET_CONFIG', payload: {model: e.target.value}})}
                            className="mt-1 block w-full bg-gray-950 border border-gray-700 rounded-md p-2 focus:ring-2 focus:ring-cyan-500"
                        />
                </div>
                
                 <div>
                    <label htmlFor="temperature" className="block text-sm font-medium text-gray-300">Temperature: {state.currentInputs.config.temperature}</label>
                     <input
                            id="temperature"
                            type="range"
                            min="0"
                            max="1"
                            step="0.1"
                            value={state.currentInputs.config.temperature}
                            onChange={(e) => dispatch({type: 'SET_CONFIG', payload: {temperature: parseFloat(e.target.value)}})}
                            className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
                        />
                </div>

                <div className="flex justify-end space-x-2 pt-4">
                    <button onClick={() => dispatch({ type: 'TOGGLE_SETTINGS', payload: false })} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 rounded-md">Cancel</button>
                    <button onClick={handleSave} className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 rounded-md">Save Settings</button>
                </div>
            </div>
        </div>
    );
};

export default SettingsModal;
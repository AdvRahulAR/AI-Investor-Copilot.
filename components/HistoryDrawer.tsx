import React, { useState } from 'react';
import { useAppReducer } from '../hooks/useAppReducer';
import { storageService } from '../services/storage';
import { useToast } from '../hooks/useToast';
import { AnalysisRecord, UploadedFile } from '../types';

// This helper function converts stored file metadata into placeholder UploadedFile objects.
// This allows historical file lists to be displayed without having the original File objects,
// and prevents re-parsing of non-existent content.
const convertStoredFilesToUploadedFiles = (files: AnalysisRecord['inputs']['files']): UploadedFile[] => {
    return files.map(f => {
        const dummyFile = new File([], f.name, { type: f.type });
        return {
            file: dummyFile,
            status: 'success', // Marked as 'success' to prevent re-parsing.
            content: `--- Historical file placeholder: ${f.name} (content not stored). Re-upload if needed for new analysis. ---`
        };
    });
};

const HistoryDrawer: React.FC = () => {
    const { state, dispatch } = useAppReducer();
    const { addToast } = useToast();
    const [searchTerm, setSearchTerm] = useState('');

    const closeDrawer = () => dispatch({ type: 'TOGGLE_HISTORY', payload: false });

    const loadAnalysis = (record: AnalysisRecord) => {
        dispatch({ type: 'SET_CURRENT_ANALYSIS', payload: record });
        // Correctly map the stored 'inputs' object to the 'AnalysisInputs' type by converting the 'files' array.
        // This resolves the type mismatch error.
        dispatch({
            type: 'SET_CURRENT_INPUTS', payload: {
                notes: record.inputs.notes,
                publicSnippets: record.inputs.publicSnippets,
                config: record.inputs.config,
                files: convertStoredFilesToUploadedFiles(record.inputs.files),
            }
        });
        closeDrawer();
        addToast(`Loaded analysis for ${record.companyName}.`, 'info');
    };

    const deleteAnalysis = (id: string, companyName: string) => {
        if (window.confirm(`Are you sure you want to delete the analysis for ${companyName}?`)) {
            storageService.remove(id);
            dispatch({ type: 'REMOVE_FROM_HISTORY', payload: id });
            addToast(`Deleted analysis for ${companyName}.`, 'success');
        }
    };
    
    const duplicateAnalysis = (record: AnalysisRecord) => {
        dispatch({
            type: 'SET_CURRENT_INPUTS', payload: {
                notes: record.inputs.notes,
                publicSnippets: record.inputs.publicSnippets,
                config: record.inputs.config,
                files: convertStoredFilesToUploadedFiles(record.inputs.files),
            }
        });
        dispatch({ type: 'SET_CURRENT_ANALYSIS', payload: null });
        closeDrawer();
        addToast(`Inputs for ${record.companyName} loaded for a new run.`, 'info');
    };
    
    const filteredHistory = state.history.filter(record => 
        record.companyName.toLowerCase().includes(searchTerm.toLowerCase())
    );

    return (
        <>
            <div className={`fixed inset-0 bg-black z-30 transition-opacity ${state.isHistoryOpen ? 'bg-opacity-50' : 'bg-opacity-0 pointer-events-none'}`} onClick={closeDrawer}></div>
            <div className={`fixed top-0 right-0 h-full w-full max-w-md bg-gray-900 shadow-lg z-40 transform transition-transform ${state.isHistoryOpen ? 'translate-x-0' : 'translate-x-full'}`}>
                <div className="p-4 flex justify-between items-center border-b border-gray-700">
                    <h2 className="text-lg font-semibold">Analysis History</h2>
                    <button onClick={closeDrawer} className="p-2 rounded-full hover:bg-gray-800">&times;</button>
                </div>
                <div className="p-4">
                    <input 
                        type="text" 
                        placeholder="Search by company name..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full p-2 bg-gray-950 border border-gray-700 rounded-md"
                    />
                </div>
                <div className="overflow-y-auto h-[calc(100%-120px)]">
                    {filteredHistory.length > 0 ? (
                        <ul>
                            {filteredHistory.map(record => (
                                <li key={record.id} className="border-b border-gray-700 p-4 hover:bg-gray-800">
                                    <div className="flex justify-between">
                                        <div>
                                            <p className="font-bold">{record.companyName}</p>
                                            <p className="text-sm text-gray-400">{new Date(record.createdAt).toLocaleString()}</p>
                                        </div>
                                        <div className="flex items-center space-x-2">
                                            <span className="text-2xl font-bold">{record.score}</span>
                                        </div>
                                    </div>
                                    <div className="mt-2 flex space-x-2">
                                        <button onClick={() => loadAnalysis(record)} className="text-sm px-3 py-1 bg-cyan-600 hover:bg-cyan-700 rounded">View</button>
                                        <button onClick={() => duplicateAnalysis(record)} className="text-sm px-3 py-1 bg-gray-700 hover:bg-gray-600 rounded">Duplicate</button>
                                        <button onClick={() => deleteAnalysis(record.id, record.companyName)} className="text-sm px-3 py-1 bg-red-600 hover:bg-red-700 rounded">Delete</button>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-center text-gray-500 mt-8">No analysis history found.</p>
                    )}
                </div>
            </div>
        </>
    );
};

export default HistoryDrawer;
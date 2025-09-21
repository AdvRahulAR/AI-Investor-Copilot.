import React, { useCallback, useState, ReactNode } from 'react';
import { useAppReducer } from '../hooks/useAppReducer';
import { useToast } from '../hooks/useToast';
import { parseFile } from '../services/parser';
import { llmClient } from '../services/llmClient';
import { storageService } from '../services/storage';
import { v4 as uuidv4 } from 'uuid';
import { UploadedFile, AnalysisRecord } from '../types';

const AccordionItem: React.FC<{ title: string; children: ReactNode; defaultOpen?: boolean }> = ({ title, children, defaultOpen = false }) => {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    return (
        <div className="bg-gray-900 rounded-lg border border-gray-800">
            <button onClick={() => setIsOpen(!isOpen)} className="w-full flex justify-between items-center p-4 font-semibold text-left">
                <span>{title}</span>
                <svg className={`w-5 h-5 transition-transform ${isOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
            </button>
            {isOpen && <div className="p-4 pt-0">{children}</div>}
        </div>
    );
};

const InputsPanel: React.FC = () => {
  const { state, dispatch } = useAppReducer();
  const { addToast } = useToast();
  const { currentInputs } = state;
  const [isDragging, setIsDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (files) {
      const newFiles: UploadedFile[] = Array.from(files).map(file => ({
        file,
        status: 'pending',
      }));
      dispatch({ type: 'SET_CURRENT_INPUTS', payload: { files: [...currentInputs.files, ...newFiles] } });
    }
  };
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => handleFiles(e.target.files);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  const removeFile = (fileName: string) => {
    dispatch({
      type: 'SET_CURRENT_INPUTS',
      payload: { files: currentInputs.files.filter(f => f.file.name !== fileName) },
    });
  };

  const handleRunAnalysis = useCallback(async () => {
    if (currentInputs.files.length === 0 && currentInputs.notes.length < 100 && currentInputs.publicSnippets.length < 100) {
      addToast('Please upload a file or provide substantial notes.', 'error');
      return;
    }

    dispatch({ type: 'SET_LOADING', payload: { isLoading: true, message: 'Parsing files...' } });

    const parsedFiles: UploadedFile[] = await Promise.all(currentInputs.files.map(async (uploadedFile) => {
        if (uploadedFile.status === 'success') return uploadedFile;
        try {
            const content = await parseFile(uploadedFile.file);
            return { ...uploadedFile, status: 'success' as const, content };
        } catch (error) {
            console.error(`Failed to parse ${uploadedFile.file.name}:`, error);
            addToast(`Failed to parse ${uploadedFile.file.name}`, 'error');
            return { ...uploadedFile, status: 'error' as const };
        }
    }));
    
    dispatch({ type: 'SET_CURRENT_INPUTS', payload: { files: parsedFiles } });
    
    dispatch({ type: 'SET_LOADING', payload: { isLoading: true, message: `Running analysis...` } });
    
    try {
        const result = await llmClient.analyze({ ...currentInputs, files: parsedFiles });
        const newRecord: AnalysisRecord = { ...result, id: uuidv4(), createdAt: new Date().toISOString() };
        dispatch({ type: 'SET_CURRENT_ANALYSIS', payload: newRecord });
        storageService.save(newRecord);
        dispatch({ type: 'ADD_TO_HISTORY', payload: newRecord });
        addToast('Analysis complete!', 'success');
    } catch (error) {
        console.error('Analysis failed:', error);
        addToast((error as Error).message || 'An unknown error occurred during analysis.', 'error');
    } finally {
        dispatch({ type: 'SET_LOADING', payload: { isLoading: false } });
    }
  }, [currentInputs, dispatch, addToast]);
  
  return (
    <div className="p-4 space-y-4">
      <AccordionItem title="1. Upload Founder Materials" defaultOpen={true}>
        <p className="text-sm text-gray-400 mb-4">Upload pitch decks, memos, or data rooms (PDF, DOCX, PPTX, TXT).</p>
        <div 
          onDrop={handleDrop}
          onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(true); }}
          onDragLeave={(e) => { e.preventDefault(); e.stopPropagation(); setIsDragging(false); }}
          className={`relative border-2 border-dashed rounded-lg p-8 text-center transition-colors ${isDragging ? 'border-cyan-500 bg-cyan-900/20' : 'border-gray-600'}`}>
          <UploadIcon />
          <p className="mt-2 text-gray-400">Drag & drop files here or click to browse</p>
          <input type="file" multiple onChange={handleFileChange} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" />
        </div>
        <div className="mt-4 space-y-2">
            {currentInputs.files.map((f, i) => (
                <div key={i} className="flex justify-between items-center bg-gray-800 p-2 rounded">
                    <span className="text-sm truncate mr-2">{f.file.name}</span>
                    <button onClick={() => removeFile(f.file.name)} className="text-red-400 hover:text-red-300 flex-shrink-0">&times;</button>
                </div>
            ))}
        </div>
      </AccordionItem>

      <AccordionItem title="2. Add Notes & Snippets">
        <textarea
            value={currentInputs.notes}
            onChange={(e) => dispatch({ type: 'SET_CURRENT_INPUTS', payload: { notes: e.target.value } })}
            placeholder="Paste founder emails, call transcripts, your personal notes..."
            className="w-full h-32 p-2 bg-gray-950 border border-gray-700 rounded-md focus:ring-2 focus:ring-cyan-500"
        />
        <textarea
            value={currentInputs.publicSnippets}
            onChange={(e) => dispatch({ type: 'SET_CURRENT_INPUTS', payload: { publicSnippets: e.target.value } })}
            placeholder="Paste public links, news snippets, competitor info..."
            className="w-full h-24 p-2 mt-2 bg-gray-950 border border-gray-700 rounded-md focus:ring-2 focus:ring-cyan-500"
        />
      </AccordionItem>

       <AccordionItem title="3. Analyst Configuration">
        <div className="grid grid-cols-2 gap-4">
          <input type="text" placeholder="Sector (e.g., SaaS)" value={currentInputs.config.sector} onChange={e => dispatch({type: 'SET_CONFIG', payload: {sector: e.target.value}})} className="p-2 bg-gray-950 border border-gray-700 rounded-md" />
          <input type="text" placeholder="Stage (e.g., Seed)" value={currentInputs.config.stage} onChange={e => dispatch({type: 'SET_CONFIG', payload: {stage: e.target.value}})} className="p-2 bg-gray-950 border border-gray-700 rounded-md" />
          <input type="text" placeholder="Geography (e.g., Global)" value={currentInputs.config.geography} onChange={e => dispatch({type: 'SET_CONFIG', payload: {geography: e.target.value}})} className="p-2 bg-gray-950 border border-gray-700 rounded-md" />
          <div className="flex items-center">
            <input type="checkbox" id="india-context" checked={currentInputs.config.indiaContext} onChange={e => dispatch({type: 'SET_CONFIG', payload: {indiaContext: e.target.checked}})} className="w-4 h-4 text-cyan-600 bg-gray-800 border-gray-600 rounded focus:ring-cyan-500" />
            <label htmlFor="india-context" className="ml-2 text-sm">India Context</label>
          </div>
        </div>
      </AccordionItem>
      
       <AccordionItem title="4. Set Weightages">
        {Object.keys(currentInputs.config.weights).map((key) => {
            const weightKey = key as keyof typeof currentInputs.config.weights;
            return (
                <div key={key} className="flex items-center justify-between my-2">
                    <label className="capitalize text-sm">{key.replace('_', ' ')}</label>
                    <div className="flex items-center w-2/3">
                        <input type="range" min={weightKey === 'risks' ? -50 : 0} max={weightKey === 'risks' ? 0 : 50} value={currentInputs.config.weights[weightKey]} 
                         onChange={(e) => dispatch({ type: 'SET_CONFIG', payload: { weights: { ...currentInputs.config.weights, [weightKey]: parseInt(e.target.value) } } })} 
                         className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer" />
                         <span className="ml-4 w-12 text-center text-sm font-bold">{currentInputs.config.weights[weightKey]}%</span>
                    </div>
                </div>
            )
        })}
       </AccordionItem>

      <div className="p-4 bg-gray-900 bg-opacity-30 border border-gray-700 text-gray-400 rounded-lg text-sm">
        <p><strong className="font-bold text-gray-300">Privacy Notice:</strong> All data is processed and stored exclusively in your browser. Nothing is ever sent to our servers.</p>
      </div>
      
      <div className="sticky bottom-0 bg-black py-4">
        <button onClick={handleRunAnalysis} disabled={state.isLoading} className="w-full py-3 text-lg font-bold text-white bg-cyan-600 rounded-lg hover:bg-cyan-700 disabled:bg-cyan-900 disabled:cursor-not-allowed flex items-center justify-center">
          {state.isLoading ? <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></div> : `Run Analysis`}
        </button>
      </div>
    </div>
  );
};

const UploadIcon = () => (
    <svg className="mx-auto h-12 w-12 text-gray-500" stroke="currentColor" fill="none" viewBox="0 0 48 48" aria-hidden="true"><path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

export default InputsPanel;
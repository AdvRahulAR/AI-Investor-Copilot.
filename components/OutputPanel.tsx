import React, { useState } from 'react';
import { useAppReducer } from '../hooks/useAppReducer';
import { useToast } from '../hooks/useToast';
import ScoreCard from './ScoreCard';
import RadarChart from './RadarChart';
import { AnalystJSON } from '../types';

declare var jspdf: any;
declare var html2canvas: any;

const OutputPanel: React.FC = () => {
  const { state } = useAppReducer();
  const [isJsonModalOpen, setIsJsonModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const { addToast } = useToast();

  const handleCopy = (content: string) => {
    navigator.clipboard.writeText(content).then(() => {
      addToast('Copied to clipboard!', 'success');
    }).catch(err => {
      addToast('Failed to copy.', 'error');
      console.error(err);
    });
  };
  
  const handleExportPdf = async () => {
    if (!state.currentAnalysis) return;
    setIsExporting(true);
    addToast('Generating PDF...', 'info');

    try {
        const analysis = state.currentAnalysis;

        // --- PDF Styling Constants ---
        const BACKGROUND_COLOR = '#111827';
        const FONT_COLOR = '#E5E7EB';
        const SECONDARY_FONT_COLOR = '#9CA3AF';
        const PRIMARY_COLOR = '#0891B2'; // Darker cyan for better contrast
        const MARGIN = 40;

        const { jsPDF } = jspdf;
        const doc = new jsPDF('p', 'pt', 'a4');
        const PAGE_WIDTH = doc.internal.pageSize.getWidth();
        const PAGE_HEIGHT = doc.internal.pageSize.getHeight();
        const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
        
        // --- PDF Helper Functions ---
        const addBackground = (docInstance: any) => {
            docInstance.setFillColor(BACKGROUND_COLOR);
            docInstance.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT, 'F');
        };

        const addPageWithBackground = (docInstance: any) => {
            docInstance.addPage();
            addBackground(docInstance);
        };
        
        const addSection = (docInstance: any, title: string, content: string[], cursor: { y: number }) => {
            const addPageIfNeeded = (requiredHeight: number) => {
                if (cursor.y + requiredHeight > PAGE_HEIGHT - MARGIN) {
                    addPageWithBackground(docInstance);
                    cursor.y = MARGIN;
                }
            };
            
            cursor.y += 20; // Space before section
            addPageIfNeeded(30); // Title height
            
            docInstance.setFont('Helvetica', 'bold');
            docInstance.setFontSize(14);
            docInstance.setTextColor(PRIMARY_COLOR);
            docInstance.text(title, MARGIN, cursor.y);
            cursor.y += 25;

            docInstance.setFont('Helvetica', 'normal');
            docInstance.setFontSize(10);
            docInstance.setTextColor(FONT_COLOR);
            
            content.forEach((item: string) => {
                const lines = docInstance.splitTextToSize(`• ${item}`, CONTENT_WIDTH - 10); // Indent bullet
                const sectionHeight = lines.length * 12 + 5;
                addPageIfNeeded(sectionHeight);
                docInstance.text(lines, MARGIN + 10, cursor.y);
                cursor.y += sectionHeight;
            });
            return cursor.y;
        };

        // --- Canvas Rendering ---
        const scoreCardEl = document.getElementById('score-card-component');
        const radarChartEl = document.getElementById('radar-chart-container');

        if (!scoreCardEl || !radarChartEl) {
            throw new Error("Could not find elements to export.");
        }

        const [scoreCardCanvas, radarChartCanvas] = await Promise.all([
            html2canvas(scoreCardEl, { backgroundColor: '#111827', scale: 2 }),
            html2canvas(radarChartEl, { backgroundColor: '#1f2937', scale: 2 })
        ]);

        const scoreCardImgData = scoreCardCanvas.toDataURL('image/png');
        const radarChartImgData = radarChartCanvas.toDataURL('image/png');
        
        // --- PDF Generation ---
        addBackground(doc);
        const cursor = { y: MARGIN };

        // Page 1: Header
        doc.setFontSize(24);
        doc.setFont('Helvetica', 'bold');
        doc.setTextColor(FONT_COLOR);
        doc.text(`Investment Memo: ${analysis.companyName}`, MARGIN, cursor.y);
        cursor.y += 25;
        
        doc.setFontSize(10);
        doc.setFont('Helvetica', 'normal');
        doc.setTextColor(SECONDARY_FONT_COLOR);
        doc.text(`Analysis Date: ${new Date(analysis.createdAt).toLocaleDateString()}`, MARGIN, cursor.y);
        cursor.y += 30;

        // Page 1: ScoreCard Image
        const scoreCardHeight = (scoreCardCanvas.height * CONTENT_WIDTH) / scoreCardCanvas.width;
        doc.addImage(scoreCardImgData, 'PNG', MARGIN, cursor.y, CONTENT_WIDTH, scoreCardHeight);
        cursor.y += scoreCardHeight + 30;

        // Page 1: Deal Note & Radar Chart
        const radarChartWidth = 200;
        const radarChartHeight = (radarChartCanvas.height * radarChartWidth) / radarChartCanvas.width;
        if (cursor.y + radarChartHeight > PAGE_HEIGHT - MARGIN) {
            addPageWithBackground(doc);
            cursor.y = MARGIN;
        }
        doc.addImage(radarChartImgData, 'PNG', MARGIN, cursor.y, radarChartWidth, radarChartHeight);
        
        const noteX = MARGIN + radarChartWidth + 20;
        const noteWidth = CONTENT_WIDTH - radarChartWidth - 20;

        doc.setFontSize(14);
        doc.setFont('Helvetica', 'bold');
        doc.setTextColor(PRIMARY_COLOR);
        doc.text("Deal Note", noteX, cursor.y);
        
        doc.setFontSize(9);
        doc.setFont('Helvetica', 'normal');
        doc.setTextColor(FONT_COLOR);
        // Process markdown bold as uppercase for emphasis
        const cleanDealNote = analysis.dealNote.replace(/\*\*(.*?)\*\*/g, (_, p1) => p1.toUpperCase());
        const dealNoteLines = doc.splitTextToSize(cleanDealNote, noteWidth);
        const dealNoteHeight = dealNoteLines.length * 11;
        doc.text(dealNoteLines, noteX, cursor.y + 20);

        cursor.y += Math.max(radarChartHeight, dealNoteHeight) + 20;

        // Subsequent Pages
        addPageWithBackground(doc);
        cursor.y = MARGIN;
        
        const metricsContent = [
          `ARR: ${analysis.json.financials.arr}`,
          `Net Burn: ${analysis.json.financials.burn}`,
          `Runway: ${analysis.json.financials.runway}`,
          `LTV / CAC: ${analysis.json.financials.ltv} / ${analysis.json.financials.cac}`,
        ];
        addSection(doc, "Key Metrics & Financials", metricsContent, cursor);
        
        const risksContent = analysis.json.risks.map(r => `[${r.severity.toUpperCase()}] ${r.item}`);
        addSection(doc, "Risks & Red Flags", risksContent, cursor);
        
        addSection(doc, "Actionable Diligence Questions", analysis.json.followups.diligence_questions, cursor);

        doc.save(`deal-note-${analysis.companyName.replace(/ /g, '_')}.pdf`);
        addToast('PDF exported successfully!', 'success');
    } catch (error) {
        console.error("PDF export failed:", error);
        addToast('PDF export failed.', 'error');
    } finally {
        setIsExporting(false);
    }
  };

  if (!state.currentAnalysis) {
    return (
      <div className="flex items-center justify-center h-full text-gray-500">
        <div className="text-center">
            <svg xmlns="http://www.w3.org/2000/svg" className="mx-auto h-16 w-16 text-gray-600" width="44" height="44" viewBox="0 0 24 24" strokeWidth="1.5" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round"><path stroke="none" d="M0 0h24v24H0z" fill="none"/><path d="M10.264 3.204l-7.264 4.796v8l7.264 4.796l7.472 -4.921v-7.95l-7.472 -4.921z" /><path d="M10.264 3.204l7.472 4.921" /><path d="M3 8l7.264 4.796" /><path d="M17.736 8.125v7.95" /><path d="M10.264 12.796v8" /></svg>
          <p className="text-xl mt-4">Your analysis results will appear here.</p>
          <p className="text-sm">Complete the inputs on the left and click "Run Analysis".</p>
        </div>
      </div>
    );
  }

  const { dealNote, json, score, decision, confidence, inputs, sources } = state.currentAnalysis;
  const radarData = Object.entries(inputs.config.weights).map(([key, value]) => ({
      label: key.replace('_', ' '),
      value: Math.abs(value)
  }));
  
  const riskColorMap = { Low: 'bg-green-600/20 text-green-300', Medium: 'bg-yellow-600/20 text-yellow-300', High: 'bg-red-600/20 text-red-300' };

  return (
    <div className="space-y-6">
      <ScoreCard id="score-card-component" score={score} decision={decision} confidence={confidence} companyName={json.company.name} />
      
      <div className="grid grid-cols-12 gap-6">
          <div id="radar-chart-container" className="col-span-12 lg:col-span-4 bg-gray-900 p-4 rounded-lg border border-gray-800">
              <h3 className="font-bold mb-4 text-lg">Analysis Weights</h3>
              <RadarChart data={radarData} size={300} />
          </div>
          <div className="col-span-12 lg:col-span-8 bg-gray-900 p-6 rounded-lg border border-gray-800">
              <h3 className="font-bold mb-4 text-lg">Deal Note</h3>
              <div className="prose prose-invert max-w-none text-gray-300 whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: dealNote.replace(/\n/g, '<br />').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>') }} />
          </div>
      </div>

      <div className="bg-gray-900 p-6 rounded-lg border border-gray-800">
        <h3 className="font-bold mb-4 text-lg">Key Metrics & Financials</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <MetricCard label="ARR" value={json.financials.arr} />
            <MetricCard label="Net Burn" value={json.financials.burn} />
            <MetricCard label="Runway" value={json.financials.runway} />
            <MetricCard label="LTV / CAC" value={`${json.financials.ltv} / ${json.financials.cac}`} />
        </div>
      </div>

       <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-gray-900 p-6 rounded-lg border border-gray-800">
                <h3 className="font-bold mb-4 text-lg">Risks & Red Flags</h3>
                <ul className="space-y-2">
                    {json.risks.map((risk, i) => (
                        <li key={i} className="flex items-start space-x-3">
                            <span className={`px-2 py-0.5 mt-1 text-xs rounded-full ${riskColorMap[risk.severity]}`}>{risk.severity}</span>
                            <p className="text-gray-300">{risk.item}</p>
                        </li>
                    ))}
                </ul>
            </div>
             <div className="bg-gray-900 p-6 rounded-lg border border-gray-800">
                <h3 className="font-bold mb-4 text-lg">Actionable Diligence Questions</h3>
                <ul className="space-y-3">
                    {json.followups.diligence_questions.map((q, i) => (
                        <li key={i} className="flex items-start space-x-3 text-gray-300">
                           <span className="text-cyan-400 mt-1">●</span>
                           <span>{q}</span>
                        </li>
                    ))}
                </ul>
            </div>
       </div>

       <div className="bg-gray-900 p-6 rounded-lg border border-gray-800">
            <h3 className="font-bold mb-4 text-lg">Sources</h3>
            <ul className="space-y-2 text-sm max-h-48 overflow-y-auto">
                {sources.map((source, i) => {
                    if (source.startsWith('http')) {
                        try {
                            const url = new URL(source);
                            return (
                                <li key={i} className="flex items-start space-x-2">
                                    <LinkIcon />
                                    <a href={source} target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline truncate" title={source}>
                                        {url.hostname}
                                    </a>
                                </li>
                            );
                        } catch (e) {
                            return null; // Invalid URL
                        }
                    }
                    if (source === 'User Notes' || source === 'Public Snippets') {
                        return (
                            <li key={i} className="flex items-start space-x-2 text-gray-300">
                                <NoteIcon />
                                <span>{source}</span>
                            </li>
                        );
                    }
                    return (
                        <li key={i} className="flex items-start space-x-2 text-gray-300">
                            <FileIcon />
                            <span>{source}</span>
                        </li>
                    );
                })}
            </ul>
        </div>

      <div className="text-center pt-4 flex justify-center space-x-4">
        <button onClick={() => setIsJsonModalOpen(true)} className="px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-md">View Full JSON Output</button>
        <button 
            onClick={handleExportPdf} 
            disabled={isExporting}
            className="px-4 py-2 bg-cyan-600 hover:bg-cyan-700 rounded-md disabled:bg-cyan-900 disabled:cursor-not-allowed flex items-center space-x-2">
            {isExporting ? <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></div> : <ExportPdfIcon />}
            <span>{isExporting ? 'Exporting...' : 'Export as PDF'}</span>
        </button>
      </div>

      {isJsonModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center z-50 p-4" onClick={() => setIsJsonModalOpen(false)}>
            <div className="bg-gray-900 rounded-lg shadow-xl w-full max-w-4xl max-h-full flex flex-col" onClick={e => e.stopPropagation()}>
                <div className="p-4 flex justify-between items-center border-b border-gray-700">
                  <h2 className="text-xl font-bold">Raw JSON Output</h2>
                  <div className="flex space-x-2">
                    <button onClick={() => handleCopy(JSON.stringify(json, null, 2))} className="p-2 bg-gray-700 hover:bg-gray-600 rounded-md text-sm">Copy</button>
                    <button onClick={() => setIsJsonModalOpen(false)} className="p-2 rounded-full hover:bg-gray-800">&times;</button>
                  </div>
                </div>
                <div className="p-4 overflow-y-auto">
                    <pre className="text-xs whitespace-pre-wrap overflow-x-auto">{JSON.stringify(json, null, 2)}</pre>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};


const MetricCard: React.FC<{label: string; value: string}> = ({label, value}) => (
    <div className="bg-gray-950 p-4 rounded-lg border border-gray-800">
        <p className="text-sm text-gray-400">{label}</p>
        <p className="text-xl font-bold text-white">{value}</p>
    </div>
);

const ExportPdfIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z"/><path d="M9 17h6"/><path d="M9 13h6"/></svg>
);

const LinkIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mt-0.5 text-gray-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
);
const NoteIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mt-0.5 text-gray-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
);
const FileIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mt-0.5 text-gray-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
);

export default OutputPanel;
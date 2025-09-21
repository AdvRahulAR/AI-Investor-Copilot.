import React from 'react';
import { Decision, Confidence } from '../types';

interface ScoreCardProps {
  score: number;
  decision: Decision;
  confidence: Confidence;
  companyName: string;
  id?: string;
}

const ScoreCard: React.FC<ScoreCardProps> = ({ score, decision, confidence, companyName, id }) => {
  const getScoreColor = (s: number) => {
    if (s >= 80) return 'text-green-400';
    if (s >= 60) return 'text-yellow-400';
    return 'text-red-400';
  };
   const getScoreStrokeColor = (s: number) => {
    if (s >= 80) return 'stroke-green-500';
    if (s >= 60) return 'stroke-yellow-500';
    return 'stroke-red-500';
  };

  const getDecisionChip = (d: Decision) => {
    switch (d) {
      case 'Invest': return 'bg-emerald-600';
      case 'Watchlist': return 'bg-cyan-600';
      case 'Pass': return 'bg-gray-600';
      default: return 'bg-gray-800';
    }
  };
  
  const radius = 65;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div id={id} className="bg-gray-900 p-6 rounded-lg flex justify-between items-center border border-gray-800">
      <div>
        <h2 className="text-2xl font-bold text-white">{companyName}</h2>
        <div className="flex items-center space-x-4 mt-2">
           <span className={`${getDecisionChip(decision)} px-4 py-1 text-lg font-bold rounded-full`}>{decision}</span>
           <span className="text-gray-400">Confidence: <span className="font-semibold text-white">{confidence}</span></span>
        </div>
      </div>
      <div className="flex items-center space-x-4">
        <p className={`text-sm font-semibold ${getScoreColor(score)}`}>Normalized Score</p>
        <div className="relative h-40 w-40">
            <svg className="h-full w-full" viewBox="0 0 150 150">
                <circle
                    className="stroke-gray-700"
                    strokeWidth="10"
                    fill="transparent"
                    r={radius}
                    cx="75"
                    cy="75"
                />
                <circle
                    className={`transform -rotate-90 origin-center transition-all duration-1000 ease-out ${getScoreStrokeColor(score)}`}
                    strokeWidth="10"
                    strokeDasharray={circumference}
                    strokeDashoffset={offset}
                    strokeLinecap="round"
                    fill="transparent"
                    r={radius}
                    cx="75"
                    cy="75"
                />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
                 <span className={`text-5xl font-bold ${getScoreColor(score)}`}>{score}</span>
            </div>
        </div>
      </div>
    </div>
  );
};

export default ScoreCard;
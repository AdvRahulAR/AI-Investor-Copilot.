import React, { useState, useEffect, useRef } from 'react';
import { GoogleGenAI, Modality } from '@google/genai';
import { useToast } from '../hooks/useToast';
import { Visualizer } from '../services/live/visualizer';
import { AudioInputController, AudioPlaybackController, PlaybackState, VoiceOption, voicePlaybackRates } from '../services/live/audioUtils';

interface LiveSessionModalProps {
  isOpen: boolean;
  onClose: () => void;
  analysisContext?: string;
}

type SessionStatus = "Idle" | "Connecting" | "Connected" | "Recording" | "Error" | "Closed";

const LiveSessionModal: React.FC<LiveSessionModalProps> = ({ isOpen, onClose, analysisContext }) => {
  const { addToast } = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const visualizerRef = useRef<Visualizer | null>(null);
  const audioInputControllerRef = useRef<AudioInputController | null>(null);
  const audioPlaybackControllerRef = useRef<AudioPlaybackController | null>(null);
  const sessionRef = useRef<any | null>(null);

  const [sessionStatus, setSessionStatus] = useState<SessionStatus>("Idle");
  const [playbackState, setPlaybackState] = useState<PlaybackState>('IDLE');
  const [volume, setVolume] = useState(1);
  const [selectedVoice, setSelectedVoice] = useState<VoiceOption>('Alloy');

  useEffect(() => {
    if (!isOpen) return;

    const visualizer = new Visualizer(canvasRef.current!);
    visualizerRef.current = visualizer;
    visualizer.start();

    const playbackController = new AudioPlaybackController(setPlaybackState);
    audioPlaybackControllerRef.current = playbackController;
    playbackController.setVolume(volume);
    playbackController.setVoice(selectedVoice);

    return () => {
      visualizer.stop();
      visualizer.dispose();
      visualizerRef.current = null;
      
      if (sessionRef.current) {
          sessionRef.current.close();
          sessionRef.current = null;
      }
      audioInputControllerRef.current?.stop();
      audioInputControllerRef.current = null;

      playbackController.dispose();
      audioPlaybackControllerRef.current = null;

      setSessionStatus("Idle");
      setPlaybackState('IDLE');
    };
  }, [isOpen]);
  
  const handleSpeechEnd = () => {
    if (sessionRef.current && sessionStatus === 'Recording') {
      console.log("Silence detected, ending user turn.");
      // Signal the end of the user's turn to the API so it can respond.
      sessionRef.current.sendClientContent({ turns: [] });
    }
  };

  const startSession = async () => {
    if (!analysisContext || !audioPlaybackControllerRef.current) return;

    setSessionStatus("Connecting");
    try {
      const handleMicData = (data: string) => {
        if (sessionRef.current && sessionStatus === 'Recording') {
          sessionRef.current.sendRealtimeInput({
            audio: { data, mimeType: "audio/pcm;rate=16000" },
          });
        }
      };
      
      const inputController = new AudioInputController(handleMicData, handleSpeechEnd);
      await inputController.start();
      audioInputControllerRef.current = inputController;
      
      if (visualizerRef.current) {
        visualizerRef.current.setAnalysers(inputController.inputAnalyser, audioPlaybackControllerRef.current.analyser);
      }
      
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });
      const model = 'gemini-2.5-flash-preview-native-audio-dialog';
      const config = { responseModalities: [Modality.AUDIO] };

      const callbacks = {
        onmessage: (message: any) => {
            const part = message.serverContent?.modelTurn?.parts?.[0];
            if (part?.inlineData?.data && part?.inlineData?.mimeType) {
                audioPlaybackControllerRef.current?.addChunk(part.inlineData.data, part.inlineData.mimeType);
            }
             if (message.serverEvent?.userInterrupted) {
                audioPlaybackControllerRef.current?.stop();
            }
        },
        onerror: (error: any) => {
            console.error("Session error:", error);
            addToast("Session error. Check the console.", "error");
            setSessionStatus("Error");
            onClose();
        },
        onclose: () => setSessionStatus("Closed"),
      };

      const session = await ai.live.connect({ model, config, callbacks });
      sessionRef.current = session;
      
      session.sendClientContent({
          turns: [`You are a helpful AI investor copilot. The user has just completed an analysis of a startup. The following is their deal note, which you should use as the core context for this conversation. Be ready to answer questions, brainstorm, and discuss the investment based on this note. Here is the deal note: \n\n---\n\n${analysisContext}`]
      });

      setSessionStatus("Recording");
      addToast("Connection open! You can start speaking.", "info");
      
    } catch (error) {
      console.error("Failed to start session:", error);
      addToast((error as Error).message || "Failed to get microphone permissions.", "error");
      setSessionStatus("Error");
    }
  };
  
  const handlePlayPause = () => {
    const controller = audioPlaybackControllerRef.current;
    if (!controller) return;
    if (playbackState === 'PLAYING') controller.pause();
    else controller.play();
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVolume = parseFloat(e.target.value);
    setVolume(newVolume);
    audioPlaybackControllerRef.current?.setVolume(newVolume);
  };
  
  const handleVoiceChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const newVoice = e.target.value as VoiceOption;
    setSelectedVoice(newVoice);
    audioPlaybackControllerRef.current?.setVoice(newVoice);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black z-50 flex flex-col items-center justify-between p-8">
      <div className="absolute top-0 left-0 w-full h-full -z-10">
        <canvas ref={canvasRef} className="w-full h-full" />
      </div>
      
      {/* Top Section: Status */}
      <div className="relative z-10 text-white text-center">
        <h1 className="text-4xl font-bold">Live Investor Session</h1>
        <p className="mt-4 text-lg bg-black bg-opacity-50 p-2 rounded-md">{statusMessages[sessionStatus]}</p>
      </div>

      {/* Bottom Section: Controls */}
      <div className="relative z-10 w-full max-w-2xl flex items-center justify-center space-x-4 p-3 bg-black/30 backdrop-blur-sm rounded-full">
        {sessionStatus === "Idle" || sessionStatus === "Error" || sessionStatus === "Closed" ? (
          <button onClick={startSession} className="px-5 py-2 bg-cyan-600 hover:bg-cyan-700 rounded-full text-base font-semibold">
            Start Session
          </button>
        ) : (
          <button onClick={onClose} className="px-5 py-2 bg-red-600 hover:bg-red-700 rounded-full text-base font-semibold">
            End Session
          </button>
        )}
        <button
            onClick={handlePlayPause}
            className="w-14 h-14 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={playbackState === 'IDLE'}
        >
            {playbackState === 'BUFFERING' && <div className="animate-spin h-7 w-7 border-4 border-white/20 border-t-white rounded-full"></div>}
            {playbackState === 'PLAYING' && <PauseIcon />}
            {(playbackState === 'IDLE' || playbackState === 'PAUSED') && <PlayIcon />}
        </button>
        <select value={selectedVoice} onChange={handleVoiceChange} className="bg-black/50 border border-gray-600 rounded-md p-2 text-sm focus:ring-2 focus:ring-cyan-500">
            {Object.keys(voicePlaybackRates).map(v => <option key={v} value={v}>{v}</option>)}
        </select>
        <div className="flex items-center space-x-2">
            <VolumeIcon />
            <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={volume}
                onChange={handleVolumeChange}
                className="w-24 h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer"
            />
        </div>
      </div>

      <button onClick={onClose} className="absolute top-4 right-4 text-2xl p-2 hover:bg-white/10 rounded-full z-20">&times;</button>
    </div>
  );
};

const statusMessages: Record<SessionStatus, string> = {
    Idle: "Ready to start the live session.",
    Connecting: "Connecting to AI and accessing microphone...",
    Connected: "Connected. Ready to record.",
    Recording: "🔴 Live: Speak now. The AI is listening.",
    Error: "An error occurred. Please try again.",
    Closed: "Session closed."
};

const PlayIcon = () => <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>;
const PauseIcon = () => <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>;
const VolumeIcon = () => <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon></svg>;

export default LiveSessionModal;
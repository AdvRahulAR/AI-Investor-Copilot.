import { Analyser } from './analyser';

// Required sample rate for the Gemini API
const REQUIRED_SAMPLE_RATE = 16000;

// --- Types ---
interface WavConversionOptions {
  numChannels: number,
  sampleRate: number,
  bitsPerSample: number
}

interface WavHeaderOptions extends WavConversionOptions {
  numFrames: number;
}

export type PlaybackState = 'IDLE' | 'BUFFERING' | 'PLAYING' | 'PAUSED';
export type VoiceOption = 'Alloy' | 'Echo' | 'Fable' | 'Onyx' | 'Nova' | 'Shimmer';

export const voicePlaybackRates: Record<VoiceOption, number> = {
  Alloy: 1.0,    // Normal
  Echo: 0.9,     // Slower, deeper
  Fable: 1.1,    // Faster, higher
  Onyx: 0.85,    // Very deep
  Nova: 1.15,    // Very high
  Shimmer: 1.05, // Slightly higher
};

// --- Helper Functions ---
function parseMimeType(mimeType: string): WavConversionOptions {
  const [fileType, ...params] = mimeType.split(';').map(s => s.trim());
  const [_, format] = fileType.split('/');
  const options: Partial<WavConversionOptions> = { numChannels: 1, bitsPerSample: 16 };
  if (format && format.startsWith('L')) {
    const bits = parseInt(format.slice(1), 10);
    if (!isNaN(bits)) options.bitsPerSample = bits;
  }
  for (const param of params) {
    const [key, value] = param.split('=').map(s => s.trim());
    if (key === 'rate') options.sampleRate = parseInt(value, 10);
  }
  if (!options.sampleRate) {
    console.warn(`Sample rate not found in mimeType "${mimeType}". Defaulting to 24000.`);
    options.sampleRate = 24000;
  }
  return options as WavConversionOptions;
}

function createWavHeader(options: WavHeaderOptions): ArrayBuffer {
    const { numFrames, sampleRate, numChannels, bitsPerSample } = options;
    const bytesPerSample = bitsPerSample / 8;
    const dataSize = numFrames * numChannels * bytesPerSample;
    const buffer = new ArrayBuffer(44);
    const view = new DataView(buffer);
    const writeString = (offset: number, string: string) => {
        for (let i = 0; i < string.length; i++) view.setUint8(offset + i, string.charCodeAt(i));
    };
    writeString(0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
    view.setUint16(32, numChannels * bytesPerSample, true);
    view.setUint16(34, bitsPerSample, true);
    writeString(36, 'data');
    view.setUint32(40, dataSize, true);
    return buffer;
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
    const binary_string = window.atob(base64);
    const len = binary_string.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
        bytes[i] = binary_string.charCodeAt(i);
    }
    return bytes.buffer;
}

// --- Audio Playback Controller ---
export class AudioPlaybackController {
    private audioContext: AudioContext;
    private gainNode: GainNode;
    private state: PlaybackState = 'IDLE';
    private onStateChange: (state: PlaybackState) => void;
    private chunkQueue: { base64: string; mimeType: string }[] = [];
    private decodedQueue: AudioBuffer[] = [];
    private currentSource: AudioBufferSourceNode | null = null;
    private isProcessing = false;
    private playbackRate = 1.0;
    public analyser: Analyser;

    constructor(onStateChange: (state: PlaybackState) => void) {
        this.audioContext = new AudioContext();
        this.onStateChange = onStateChange;
        this.gainNode = this.audioContext.createGain();
        this.gainNode.connect(this.audioContext.destination);
        this.analyser = new Analyser(this.audioContext);
        this.gainNode.connect(this.analyser.analyser);
    }

    private setState(newState: PlaybackState) {
        if (this.state !== newState) {
            this.state = newState;
            this.onStateChange(newState);
        }
    }

    public addChunk(base64: string, mimeType: string) {
        this.chunkQueue.push({ base64, mimeType });
        if (this.state === 'IDLE' || this.state === 'BUFFERING') {
            this.setState('BUFFERING');
        }
        if (!this.isProcessing) {
            this.processChunkQueue();
        }
    }

    private async processChunkQueue() {
        if (this.chunkQueue.length === 0) {
            this.isProcessing = false;
            // If we were playing and the buffer runs out, mark as finished
            if(this.state === 'PLAYING' && this.decodedQueue.length === 0 && !this.currentSource) {
                this.setState('IDLE');
            }
            return;
        }
        this.isProcessing = true;
        const { base64, mimeType } = this.chunkQueue.shift()!;
        try {
            const rawAudioData = base64ToArrayBuffer(base64);
            const audioParams = parseMimeType(mimeType);
            const numFrames = rawAudioData.byteLength / (audioParams.bitsPerSample / 8);
            const wavHeader = createWavHeader({ ...audioParams, numFrames });
            const wavBytes = new Uint8Array(wavHeader.byteLength + rawAudioData.byteLength);
            wavBytes.set(new Uint8Array(wavHeader), 0);
            wavBytes.set(new Uint8Array(rawAudioData), wavHeader.byteLength);
            
            const audioBuffer = await this.audioContext.decodeAudioData(wavBytes.buffer);
            this.decodedQueue.push(audioBuffer);

            // If we were buffering and now have a decoded chunk, start playing automatically.
            if (this.state === 'BUFFERING' && this.decodedQueue.length > 0) {
                this.play();
            } else if (this.state === 'PLAYING' && !this.currentSource) {
                this.playFromDecodedQueue();
            }
        } catch (error) {
            console.error("Error decoding audio chunk:", error);
        }
        this.processChunkQueue();
    }

    private playFromDecodedQueue() {
        if (this.decodedQueue.length === 0 || this.state !== 'PLAYING') {
            this.currentSource = null;
            if(this.chunkQueue.length === 0 && !this.isProcessing) this.setState('IDLE');
            return;
        }
        const audioBuffer = this.decodedQueue.shift()!;
        const source = this.audioContext.createBufferSource();
        source.buffer = audioBuffer;
        source.playbackRate.value = this.playbackRate;
        source.connect(this.gainNode);
        source.onended = () => this.playFromDecodedQueue();
        source.start();
        this.currentSource = source;
    }

    public play() {
        if (this.state === 'PAUSED') {
            this.resume();
            return;
        }
        if (this.state === 'BUFFERING' || this.state === 'IDLE') {
            // Ensure context is running after user gesture
            if(this.audioContext.state === 'suspended') this.audioContext.resume();

            this.setState('PLAYING');
            if (this.decodedQueue.length > 0) {
                this.playFromDecodedQueue();
            }
        }
    }

    public pause() {
        if (this.state === 'PLAYING') {
            this.audioContext.suspend();
            this.setState('PAUSED');
        }
    }
    
    public resume() {
        if (this.state === 'PAUSED') {
            this.audioContext.resume();
            this.setState('PLAYING');
        }
    }
    
    public stop() {
        if (this.currentSource) {
            this.currentSource.onended = null;
            this.currentSource.stop();
            this.currentSource = null;
        }
        this.chunkQueue = [];
        this.decodedQueue = [];
        this.isProcessing = false;
        if(this.audioContext.state === 'running') this.audioContext.suspend();
        this.setState('IDLE');
    }
    
    public setVolume(volume: number) {
        this.gainNode.gain.setValueAtTime(volume, this.audioContext.currentTime);
    }

    public setVoice(voice: VoiceOption) {
        this.playbackRate = voicePlaybackRates[voice];
        if (this.currentSource) {
            this.currentSource.playbackRate.value = this.playbackRate;
        }
    }
    
    public dispose() {
        this.stop();
        this.audioContext.close();
    }
}


// --- Audio Input Controller ---
export class AudioInputController {
  private audioContext: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private onMicData: (data: string) => void;
  private onSpeechEnd: () => void;
  private silenceTimer: number | null = null;
  private readonly silenceDelay = 1500; // 1.5 seconds of silence to trigger end of turn

  public inputAnalyser!: Analyser;

  constructor(onMicData: (data: string) => void, onSpeechEnd: () => void) {
    this.onMicData = onMicData;
    this.onSpeechEnd = onSpeechEnd;
  }

  async start(): Promise<void> {
    this.audioContext = new AudioContext({ sampleRate: REQUIRED_SAMPLE_RATE });
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.source = this.audioContext.createMediaStreamSource(this.stream);
    this.processor = this.audioContext.createScriptProcessor(1024, 1, 1);
    this.source.connect(this.processor);
    this.processor.connect(this.audioContext.destination);
    this.processor.onaudioprocess = this.handleAudioProcess.bind(this);
    this.inputAnalyser = new Analyser(this.audioContext);
    this.source.connect(this.inputAnalyser.analyser);
  }

  stop(): void {
    if (this.silenceTimer) {
        clearTimeout(this.silenceTimer);
        this.silenceTimer = null;
    }
    this.stream?.getTracks().forEach(track => track.stop());
    this.processor?.disconnect();
    this.source?.disconnect();
    this.audioContext?.close();
    this.audioContext = null;
    this.stream = null;
  }
  
  private handleAudioProcess(event: AudioProcessingEvent): void {
      if (!this.audioContext) return;
      
      let inputData = event.inputBuffer.getChannelData(0);

      // Simple Voice Activity Detection (VAD)
      const threshold = 0.01; // Sensitivity threshold for speech detection
      let isSpeaking = false;
      for (let i = 0; i < inputData.length; i++) {
        if (Math.abs(inputData[i]) > threshold) {
          isSpeaking = true;
          break;
        }
      }

      if (isSpeaking) {
        // If speech is detected, clear any existing silence timer.
        if (this.silenceTimer) {
          clearTimeout(this.silenceTimer);
          this.silenceTimer = null;
        }
      } else {
        // If silence is detected, start a timer to signal the end of speech.
        if (!this.silenceTimer) {
          this.silenceTimer = window.setTimeout(() => {
            this.onSpeechEnd();
            this.silenceTimer = null; // Reset timer after firing
          }, this.silenceDelay);
        }
      }

      if (this.audioContext.sampleRate !== REQUIRED_SAMPLE_RATE) {
          inputData = this.resample(inputData, this.audioContext.sampleRate, REQUIRED_SAMPLE_RATE);
      }
      const pcm16 = this.float32To16BitPCM(inputData);
      const base64 = this.arrayBufferToBase64(pcm16.buffer);
      this.onMicData(base64);
  }

  private resample(buffer: Float32Array, fromSampleRate: number, toSampleRate: number): Float32Array {
      if (fromSampleRate === toSampleRate) return buffer;
      const ratio = fromSampleRate / toSampleRate;
      const newLength = Math.floor(buffer.length / ratio);
      const result = new Float32Array(newLength);
      for (let i = 0; i < newLength; i++) {
          const index = i * ratio;
          const lower = Math.floor(index);
          const upper = lower + 1;
          const fraction = index - lower;
          if (upper < buffer.length) {
              result[i] = buffer[lower] * (1 - fraction) + buffer[upper] * fraction;
          } else {
              result[i] = buffer[lower];
          }
      }
      return result;
  }

  private float32To16BitPCM(input: Float32Array): Int16Array {
      const output = new Int16Array(input.length);
      for (let i = 0; i < input.length; i++) {
          const s = Math.max(-1, Math.min(1, input[i]));
          output[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
      }
      return output;
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
      let binary = '';
      const bytes = new Uint8Array(buffer);
      for (let i = 0; i < bytes.byteLength; i++) {
          binary += String.fromCharCode(bytes[i]);
      }
      return window.btoa(binary);
  }
}
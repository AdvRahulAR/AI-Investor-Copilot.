export class Analyser {
    analyser: AnalyserNode;
    frequencyData: Uint8Array;

    constructor(audioContext: AudioContext, fftSize = 256) {
        this.analyser = audioContext.createAnalyser();
        this.analyser.fftSize = fftSize;
        this.frequencyData = new Uint8Array(this.analyser.frequencyBinCount);
    }

    connect(node: AudioNode) {
        node.connect(this.analyser);
    }

    getFrequencyData(): Uint8Array {
        this.analyser.getByteFrequencyData(this.frequencyData);
        return this.frequencyData;
    }

    getAverageFrequency(): number {
        this.analyser.getByteFrequencyData(this.frequencyData);
        let sum = 0;
        for (let i = 0; i < this.frequencyData.length; i++) {
            sum += this.frequencyData[i];
        }
        return sum / this.frequencyData.length;
    }
}

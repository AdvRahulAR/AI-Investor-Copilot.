// FIX: Standardized on a namespace import for Three.js to ensure maximum stability and resolve
// potential module resolution issues in a CDN-based environment.
// UPDATE: Switched to named imports to resolve TypeScript namespace resolution errors.
import {
    WebGLRenderer,
    Scene,
    PerspectiveCamera,
    Mesh,
    Clock,
    IcosahedronGeometry,
    ShaderMaterial,
    SphereGeometry,
    BackSide,
    Vector2
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { sphereVertexShader, sphereFragmentShader, backgroundVertexShader, backgroundFragmentShader } from './shaders';
import { Analyser } from './analyser';

export class Visualizer {
    private canvas: HTMLCanvasElement;
    private renderer: WebGLRenderer;
    private scene: Scene;
    private camera: PerspectiveCamera;
    private sphere: Mesh;
    private background: Mesh;
    private composer: EffectComposer;
    private clock: Clock;
    private animationFrameId: number = 0;
    
    private inputAnalyser?: Analyser;
    private outputAnalyser?: Analyser;

    constructor(canvas: HTMLCanvasElement) {
        this.canvas = canvas;

        // Renderer
        this.renderer = new WebGLRenderer({ canvas: this.canvas, antialias: true });
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.setSize(window.innerWidth, window.innerHeight);

        // Scene
        this.scene = new Scene();
        this.clock = new Clock();

        // Camera
        this.camera = new PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.z = 3;

        // Main Sphere
        const sphereGeometry = new IcosahedronGeometry(1, 64);
        const sphereMaterial = new ShaderMaterial({
            vertexShader: sphereVertexShader,
            fragmentShader: sphereFragmentShader,
            uniforms: {
                u_time: { value: 0.0 },
                u_intensity_input: { value: 0.0 },
                u_intensity_output: { value: 0.0 },
            }
        });
        this.sphere = new Mesh(sphereGeometry, sphereMaterial);
        this.scene.add(this.sphere);

        // Background
        const backgroundGeometry = new SphereGeometry(10, 64, 64);
        const backgroundMaterial = new ShaderMaterial({
            vertexShader: backgroundVertexShader,
            fragmentShader: backgroundFragmentShader,
            uniforms: {
                u_time: { value: 0.0 },
                u_intensity: { value: 0.0 }
            },
            side: BackSide
        });
        this.background = new Mesh(backgroundGeometry, backgroundMaterial);
        this.scene.add(this.background);

        // Post-processing
        const renderPass = new RenderPass(this.scene, this.camera);
        const bloomPass = new UnrealBloomPass(new Vector2(window.innerWidth, window.innerHeight), 1.5, 0.4, 0.85);
        this.composer = new EffectComposer(this.renderer);
        this.composer.addPass(renderPass);
        this.composer.addPass(bloomPass);

        // Event listener for resize
        window.addEventListener('resize', this.handleResize.bind(this));
    }

    setAnalysers(inputAnalyser?: Analyser, outputAnalyser?: Analyser) {
        this.inputAnalyser = inputAnalyser;
        this.outputAnalyser = outputAnalyser;
    }

    private animate() {
        const elapsedTime = this.clock.getElapsedTime();

        let inputIntensity = 0;
        if (this.inputAnalyser) {
            inputIntensity = this.inputAnalyser.getAverageFrequency() / 255;
        }

        let outputIntensity = 0;
        if (this.outputAnalyser) {
            outputIntensity = this.outputAnalyser.getAverageFrequency() / 255;
        }
        
        // Update sphere uniforms with some smoothing
        const sphereMaterial = this.sphere.material as ShaderMaterial;
        sphereMaterial.uniforms.u_time.value = elapsedTime;
        sphereMaterial.uniforms.u_intensity_input.value += (inputIntensity - sphereMaterial.uniforms.u_intensity_input.value) * 0.1;
        sphereMaterial.uniforms.u_intensity_output.value += (outputIntensity - sphereMaterial.uniforms.u_intensity_output.value) * 0.1;

        // Update background uniforms
        const backgroundMaterial = this.background.material as ShaderMaterial;
        backgroundMaterial.uniforms.u_time.value = elapsedTime;
        backgroundMaterial.uniforms.u_intensity.value = (sphereMaterial.uniforms.u_intensity_input.value + sphereMaterial.uniforms.u_intensity_output.value) * 0.5;

        this.sphere.rotation.y = elapsedTime * 0.1;

        this.composer.render();

        this.animationFrameId = requestAnimationFrame(this.animate.bind(this));
    }

    public start() {
        if (this.animationFrameId) return;
        this.animate();
    }

    public stop() {
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
            this.animationFrameId = 0;
        }
    }

    public dispose() {
        this.stop();
        window.removeEventListener('resize', this.handleResize.bind(this));
        this.renderer.dispose();
        if(this.sphere.material) (this.sphere.material as ShaderMaterial).dispose();
        if(this.sphere.geometry) this.sphere.geometry.dispose();
        if(this.background.material) (this.background.material as ShaderMaterial).dispose();
        if(this.background.geometry) this.background.geometry.dispose();
    }

    private handleResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.composer.setSize(window.innerWidth, window.innerHeight);
    }
}

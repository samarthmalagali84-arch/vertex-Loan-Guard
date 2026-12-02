/**
 * ScamScope × Dogstudio 3D Interactive WebGL Scene
 * Built on Three.js, DRACOLoader, GLTFLoader, GSAP ScrollTrigger & Lenis
 * Features custom dual-matcap shader transitions, skeletal animation,
 * scroll-linked 3D choreography, and interactive showcase responses.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

class DogStudioExperience {
    constructor() {
        this.canvas = document.getElementById('canvas-elem');
        if (!this.canvas) {
            console.error('[DogStudioExperience] Canvas element #canvas-elem not found');
            return;
        }

        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        this.mixer = null;
        this.clock = new THREE.Clock();
        this.dogModel = null;
        this.dogMaterial = null;
        this.branchMaterial = null;
        this.isOrbitActive = false;
        this.lenis = null;

        this.matcaps = [];
        this.textures = {};
        this.materialState = {
            uMatcap1: { value: null },
            uMatcap2: { value: null },
            uProgress: { value: 1.0 }
        };

        this.init();
    }

    async init() {
        this.setupLenis();
        this.setupThree();
        await this.loadAssets();
        this.setupModel();
        this.setupInteractions();
        this.setupWindowResize();
        this.render();
    }

    /* ----------------------------------------------------------------------
       1. Lenis Smooth Momentum Scrolling
       ---------------------------------------------------------------------- */
    setupLenis() {
        if (window.Lenis) {
            this.lenis = new window.Lenis({
                lerp: 0.08,
                duration: 1.2,
                smoothWheel: true
            });

            if (window.ScrollTrigger) {
                this.lenis.on('scroll', window.ScrollTrigger.update);
            }

            if (window.gsap) {
                window.gsap.ticker.add((time) => {
                    this.lenis.raf(time * 1000);
                });
                window.gsap.ticker.lagSmoothing(0);
            }
        }
    }

    /* ----------------------------------------------------------------------
       2. Three.js Scene, Camera, Lighting & Renderer Setup
       ---------------------------------------------------------------------- */
    setupThree() {
        this.scene = new THREE.Scene();

        const aspect = window.innerWidth / window.innerHeight;
        this.camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 100);
        this.camera.position.set(0, 0, 0.55);

        this.renderer = new THREE.WebGLRenderer({
            canvas: this.canvas,
            antialias: true,
            alpha: true,
            powerPreference: 'high-performance'
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.toneMapping = THREE.ReinhardToneMapping;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;

        // Lighting
        const dirLight = new THREE.DirectionalLight(0xffffff, 10);
        dirLight.position.set(0, 5, 5);
        this.scene.add(dirLight);

        const ambientLight = new THREE.AmbientLight(0xffffff, 1.2);
        this.scene.add(ambientLight);

        // Orbit Controls (for 360 inspection & showreel mode)
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.enableZoom = true;
        this.controls.minDistance = 0.3;
        this.controls.maxDistance = 2.0;
        this.controls.enabled = false; // Disabled by default, activated in 360 mode
    }

    /* ----------------------------------------------------------------------
       3. Asset & Matcap Texture Loading
       ---------------------------------------------------------------------- */
    async loadAssets() {
        const textureLoader = new THREE.TextureLoader();
        const loadTex = (url, flipY = true) => {
            return new Promise((resolve) => {
                textureLoader.load(url, (tex) => {
                    tex.colorSpace = THREE.SRGBColorSpace;
                    tex.flipY = flipY;
                    resolve(tex);
                }, undefined, () => {
                    console.warn(`[DogStudioExperience] Texture failed to load: ${url}`);
                    resolve(new THREE.Texture());
                });
            });
        };

        // Normal and diffuse maps
        const [dogNormals, branchDiff, branchNorm] = await Promise.all([
            loadTex('/models/assets/dog_normals.jpg', false),
            loadTex('/models/assets/branches_diffuse.jpeg', true),
            loadTex('/models/assets/branches_normals.jpeg', true)
        ]);

        this.textures.normalMap = dogNormals;
        this.textures.branchMap = branchDiff;
        this.textures.branchNormalMap = branchNorm;

        // Load 20 Matcaps
        const matcapPromises = [];
        for (let i = 1; i <= 20; i++) {
            matcapPromises.push(loadTex(`/models/assets/matcap/mat-${i}.png`, true));
        }
        this.matcaps = await Promise.all(matcapPromises);

        // Initialize dual-matcap shader state (Default: mat-2 bronze)
        const defaultMat = this.matcaps[1] || this.matcaps[0]; // mat-2 is index 1
        this.materialState.uMatcap1.value = defaultMat;
        this.materialState.uMatcap2.value = defaultMat;
        this.materialState.uProgress.value = 1.0;

        // Create Custom Shader Matcap Material
        this.dogMaterial = new THREE.MeshMatcapMaterial({
            normalMap: this.textures.normalMap,
            matcap: defaultMat
        });

        const state = this.materialState;
        this.dogMaterial.onBeforeCompile = function (shader) {
            shader.uniforms.uMatcapTexture1 = state.uMatcap1;
            shader.uniforms.uMatcapTexture2 = state.uMatcap2;
            shader.uniforms.uProgress = state.uProgress;

            shader.fragmentShader = shader.fragmentShader.replace(
                'void main() {',
                `
                uniform sampler2D uMatcapTexture1;
                uniform sampler2D uMatcapTexture2;
                uniform float uProgress;

                void main() {
                `
            );

            shader.fragmentShader = shader.fragmentShader.replace(
                'vec4 matcapColor = texture2D( matcap, uv );',
                `
                vec4 matcapColor1 = texture2D( uMatcapTexture1, uv );
                vec4 matcapColor2 = texture2D( uMatcapTexture2, uv );
                float transitionFactor = 0.2;
                float progress = smoothstep(uProgress - transitionFactor, uProgress, (vViewPosition.x + vViewPosition.y) * 0.5 + 0.5);
                vec4 matcapColor = mix(matcapColor2, matcapColor1, progress);
                `
            );
        };

        this.branchMaterial = new THREE.MeshMatcapMaterial({
            map: this.textures.branchMap,
            normalMap: this.textures.branchNormalMap
        });
    }

    /* ----------------------------------------------------------------------
       4. Draco & GLTF Model Loading and Material Binding
       ---------------------------------------------------------------------- */
    setupModel() {
        const dracoLoader = new DRACOLoader();
        dracoLoader.setDecoderPath('/models/draco/');

        const gltfLoader = new GLTFLoader();
        gltfLoader.setDRACOLoader(dracoLoader);

        gltfLoader.load(
            '/models/dog.drc.glb',
            (gltf) => {
                this.dogModel = gltf.scene;
                this.dogModel.scale.set(1.01, 1.01, 1.01);
                this.dogModel.position.set(0.25, -0.55, 0);
                this.dogModel.rotation.set(0, Math.PI / 4.5, 0);

                this.dogModel.traverse((child) => {
                    if (child.isMesh) {
                        if (child.name.includes('DOG')) {
                            child.material = this.dogMaterial;
                        } else {
                            child.material = this.branchMaterial;
                        }
                    }
                });

                this.scene.add(this.dogModel);

                // Skeletal Animation
                if (gltf.animations && gltf.animations.length > 0) {
                    this.mixer = new THREE.AnimationMixer(this.dogModel);
                    const clip = gltf.animations.find((a) => a.name === 'Take 001') || gltf.animations[0];
                    const action = this.mixer.clipAction(clip);
                    action.reset().play();
                }

                // Register ScrollTrigger choreography
                this.setupScrollAnimation();
            },
            undefined,
            (error) => {
                console.error('[DogStudioExperience] Error loading GLB model:', error);
            }
        );
    }

    /* ----------------------------------------------------------------------
       5. GSAP ScrollTrigger 3D Choreography
       ---------------------------------------------------------------------- */
    setupScrollAnimation() {
        if (!window.gsap || !window.ScrollTrigger || !this.dogModel) return;

        window.gsap.registerPlugin(window.ScrollTrigger);

        const tl = window.gsap.timeline({
            scrollTrigger: {
                trigger: '#section-1',
                endTrigger: '#section-3',
                start: 'top top',
                end: '+=1200 bottom',
                scrub: true
            }
        });

        tl.to(this.dogModel.position, {
            z: '-=0.75',
            y: '+=0.1'
        })
        .to(this.dogModel.rotation, {
            x: `+=${Math.PI / 15}`
        })
        .to(
            this.dogModel.rotation,
            {
                y: `-=${Math.PI}`
            },
            'third'
        )
        .to(
            this.dogModel.position,
            {
                x: '-=0.5',
                z: '+=0.6',
                y: '-=0.05'
            },
            'third'
        );
    }

    /* ----------------------------------------------------------------------
       6. Interactive Showcase Titles & Shader Transitions
       ---------------------------------------------------------------------- */
    setupInteractions() {
        const titleItems = document.querySelectorAll('.ds-title-item');
        const imagesContainer = document.querySelector('.images-container');
        const defaultMat = this.matcaps[1] || this.matcaps[0]; // mat-2

        // Mapping from title img-title attribute to matcap index (0-based)
        const matcapMap = {
            'tomorrowland': this.matcaps[18], // mat-19
            'navy-pier': this.matcaps[7],     // mat-8
            'chicago': this.matcaps[8],       // mat-9
            'pink': this.matcaps[11],         // mat-12
            'festival': this.matcaps[9],      // mat-10
            'man': this.matcaps[7],           // mat-8
            'royal': this.matcaps[12]         // mat-13
        };

        const transitionToMatcap = (targetTexture) => {
            if (!targetTexture || !window.gsap) return;
            this.materialState.uMatcap1.value = targetTexture;

            window.gsap.to(this.materialState.uProgress, {
                value: 0.0,
                duration: 1.0,
                overwrite: 'auto',
                onComplete: () => {
                    this.materialState.uMatcap2.value = targetTexture;
                    this.materialState.uProgress.value = 1.0;
                }
            });
        };

        titleItems.forEach((item) => {
            const key = item.getAttribute('img-title');
            const targetMat = matcapMap[key] || defaultMat;

            item.addEventListener('mouseenter', () => {
                document.body.classList.add('active-hover');

                // Cross-fade background images
                if (imagesContainer) {
                    imagesContainer.querySelectorAll('img').forEach((img) => img.classList.remove('active'));
                    const targetImg = document.getElementById(key);
                    if (targetImg) targetImg.classList.add('active');
                }

                transitionToMatcap(targetMat);
            });
        });

        const titlesParent = document.querySelector('.ds-titles-container');
        if (titlesParent) {
            titlesParent.addEventListener('mouseleave', () => {
                document.body.classList.remove('active-hover');

                if (imagesContainer) {
                    imagesContainer.querySelectorAll('img').forEach((img) => img.classList.remove('active'));
                }

                transitionToMatcap(defaultMat);
            });
        }

        // Setup 3D HUD controls (Orbit mode, wireframe, matcap picker)
        this.setupHUDControls();
    }

    setupHUDControls() {
        const orbitBtn = document.getElementById('hudOrbitBtn');
        const wireframeBtn = document.getElementById('hudWireframeBtn');
        const showreelBtn = document.getElementById('showreelBtn');
        const modal = document.getElementById('showreelModal');
        const modalClose = document.getElementById('modalCloseBtn');

        if (orbitBtn) {
            orbitBtn.addEventListener('click', () => {
                this.isOrbitActive = !this.isOrbitActive;
                this.controls.enabled = this.isOrbitActive;
                this.canvas.style.pointerEvents = this.isOrbitActive ? 'auto' : 'none';
                orbitBtn.classList.toggle('active', this.isOrbitActive);
                orbitBtn.textContent = this.isOrbitActive ? '🎮 Orbit Active (Drag)' : '🔄 360° Free Orbit';
            });
        }

        if (wireframeBtn) {
            let isWire = false;
            wireframeBtn.addEventListener('click', () => {
                isWire = !isWire;
                if (this.dogMaterial) this.dogMaterial.wireframe = isWire;
                if (this.branchMaterial) this.branchMaterial.wireframe = isWire;
                wireframeBtn.classList.toggle('active', isWire);
                wireframeBtn.textContent = isWire ? '🕸️ Wireframe ON' : '💎 Shaded';
            });
        }

        if (showreelBtn && modal) {
            showreelBtn.addEventListener('click', () => {
                modal.classList.add('open');
                // Automatically switch to orbit mode inside showreel modal
                this.isOrbitActive = true;
                this.controls.enabled = true;
                this.canvas.style.pointerEvents = 'auto';
            });
        }

        if (modalClose && modal) {
            modalClose.addEventListener('click', () => {
                modal.classList.remove('open');
                this.isOrbitActive = false;
                this.controls.enabled = false;
                this.canvas.style.pointerEvents = 'none';
                if (orbitBtn) {
                    orbitBtn.classList.remove('active');
                    orbitBtn.textContent = '🔄 360° Free Orbit';
                }
            });
        }

        // Render Matcap Swatches in Modal for direct interaction
        const swatchContainer = document.getElementById('matcapSwatches');
        if (swatchContainer) {
            swatchContainer.innerHTML = '';
            for (let i = 1; i <= 20; i++) {
                const swatch = document.createElement('div');
                swatch.className = 'ds-matcap-swatch';
                swatch.style.backgroundImage = `url('/models/assets/matcap/mat-${i}.png')`;
                swatch.title = `Matcap #${i}`;
                swatch.addEventListener('click', () => {
                    swatchContainer.querySelectorAll('.ds-matcap-swatch').forEach((s) => s.classList.remove('active'));
                    swatch.classList.add('active');
                    const selectedTex = this.matcaps[i - 1];
                    if (selectedTex && window.gsap) {
                        this.materialState.uMatcap1.value = selectedTex;
                        window.gsap.to(this.materialState.uProgress, {
                            value: 0.0,
                            duration: 0.8,
                            onComplete: () => {
                                this.materialState.uMatcap2.value = selectedTex;
                                this.materialState.uProgress.value = 1.0;
                            }
                        });
                    }
                });
                swatchContainer.appendChild(swatch);
            }
        }
    }

    /* ----------------------------------------------------------------------
       7. Resize & Render Loop
       ---------------------------------------------------------------------- */
    setupWindowResize() {
        window.addEventListener('resize', () => {
            const width = window.innerWidth;
            const height = window.innerHeight;

            this.camera.aspect = width / height;
            this.camera.updateProjectionMatrix();

            this.renderer.setSize(width, height);
            this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        });
    }

    render() {
        requestAnimationFrame(() => this.render());

        const delta = this.clock.getDelta();

        if (this.mixer) {
            this.mixer.update(delta);
        }

        if (this.controls && this.controls.enabled) {
            this.controls.update();
        }

        this.renderer.render(this.scene, this.camera);
    }
}

// Instantiate on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    window.dogStudioApp = new DogStudioExperience();
});


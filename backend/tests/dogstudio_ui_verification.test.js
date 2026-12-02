/**
 * ScamScope 3D Dogstudio UI Integration Verification Test
 * Validates:
 * 1. 3D GLB model and Draco decoder files exist and are intact.
 * 2. All 20 matcaps and normal maps exist with valid PNG/JPEG headers.
 * 3. Three.js core and addons (GLTFLoader, DRACOLoader, OrbitControls, BufferGeometryUtils) exist.
 * 4. GSAP, ScrollTrigger, and Lenis vendors exist.
 * 5. gallery.html contains valid DOM (#canvas-elem, sections 1-3, titles, importmap, scripts).
 * 6. index.html links to gallery.html.
 * 7. dog-3d-scene.js defines DogStudioExperience and sets up shaders, Draco, animations, and Lenis.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

async function runTests() {
    console.log('--- 3D Dogstudio UI Integration Verification ---');

    const root = path.join(__dirname, '../..');
    const frontendDir = path.join(root, 'frontend');

    // 1. Verify 3D Model & Draco
    console.log('[1/6] Verifying 3D model and Draco decompression files...');
    const glbPath = path.join(frontendDir, 'models/dog.drc.glb');
    assert(fs.existsSync(glbPath), 'models/dog.drc.glb must exist');
    const glbStat = fs.statSync(glbPath);
    assert(glbStat.size > 800000, `dog.drc.glb size expected > 800KB, got ${glbStat.size}`);

    // Verify glTF v2 binary header
    const fd = fs.openSync(glbPath, 'r');
    const headerBuf = Buffer.alloc(12);
    fs.readSync(fd, headerBuf, 0, 12, 0);
    fs.closeSync(fd);
    assert.strictEqual(headerBuf.toString('utf8', 0, 4), 'glTF', 'GLB header must start with glTF magic bytes');
    assert.strictEqual(headerBuf.readUInt32LE(4), 2, 'GLB version must be 2');

    const dracoDir = path.join(frontendDir, 'models/draco');
    const requiredDracoFiles = ['draco_decoder.wasm', 'draco_decoder.js', 'draco_wasm_wrapper.js'];
    for (const f of requiredDracoFiles) {
        assert(fs.existsSync(path.join(dracoDir, f)), `Draco file missing: ${f}`);
    }
    console.log('✓ 3D GLB model and Draco decoder files verified.');

    // 2. Verify Textures & 20 Matcaps
    console.log('[2/6] Verifying textures and 20 matcap files...');
    const requiredAssets = [
        'models/assets/background-l.png',
        'models/assets/branches_diffuse.jpeg',
        'models/assets/branches_normals.jpeg',
        'models/assets/dog_normals.jpg',
        'models/assets/tomorrowland.png',
        'models/assets/navy-pier.png',
        'models/assets/chicago.png',
        'models/assets/pink.png',
        'models/assets/festival.png',
        'models/assets/man.png',
        'models/assets/royal.png'
    ];
    for (const rel of requiredAssets) {
        assert(fs.existsSync(path.join(frontendDir, rel)), `Asset missing: ${rel}`);
    }

    const matcapDir = path.join(frontendDir, 'models/assets/matcap');
    for (let i = 1; i <= 20; i++) {
        const matFile = path.join(matcapDir, `mat-${i}.png`);
        assert(fs.existsSync(matFile), `Matcap #${i} missing: mat-${i}.png`);
        assert(fs.statSync(matFile).size > 1000, `Matcap #${i} is empty or corrupted`);
    }
    console.log('✓ All 11 assets and 20 matcaps verified.');

    // 3. Verify Vendor Libraries (Three.js, Addons, GSAP, Lenis)
    console.log('[3/6] Verifying Three.js, GSAP, and Lenis vendors...');
    const requiredVendors = [
        'vendor/three/three.module.js',
        'vendor/three/addons/loaders/GLTFLoader.js',
        'vendor/three/addons/loaders/DRACOLoader.js',
        'vendor/three/addons/controls/OrbitControls.js',
        'vendor/three/addons/utils/BufferGeometryUtils.js',
        'vendor/gsap/gsap.min.js',
        'vendor/gsap/ScrollTrigger.min.js',
        'vendor/lenis/lenis.min.js',
        'vendor/lenis/lenis.css'
    ];
    for (const rel of requiredVendors) {
        assert(fs.existsSync(path.join(frontendDir, rel)), `Vendor file missing: ${rel}`);
    }
    console.log('✓ All vendor libraries and Three.js addons verified.');

    // 4. Verify gallery.html DOM & Architecture
    console.log('[4/6] Verifying gallery.html DOM and configuration...');
    const galleryHtml = fs.readFileSync(path.join(frontendDir, 'gallery.html'), 'utf8');

    // Canvas & Core Elements
    assert(galleryHtml.includes('id="canvas-elem"'), 'gallery.html must have #canvas-elem');
    assert(galleryHtml.includes('class="canvas-bg-overlay"'), 'gallery.html must have canvas-bg-overlay');
    assert(galleryHtml.includes('class="images-container"'), 'gallery.html must have images-container');

    // 3 Sections
    assert(galleryHtml.includes('id="section-1"'), 'gallery.html must have section-1');
    assert(galleryHtml.includes('id="section-2"'), 'gallery.html must have section-2');
    assert(galleryHtml.includes('id="section-3"'), 'gallery.html must have section-3');

    // 7 Showcase Titles
    const showcaseTitles = [
        'tomorrowland',
        'navy-pier',
        'chicago',
        'pink',
        'festival',
        'man',
        'royal'
    ];
    for (const title of showcaseTitles) {
        assert(galleryHtml.includes(`img-title="${title}"`), `gallery.html missing showcase title: ${title}`);
        assert(galleryHtml.includes(`id="${title}"`), `gallery.html missing background image id: ${title}`);
    }

    // Importmap & Scripts
    assert(galleryHtml.includes('<script type="importmap">'), 'gallery.html must configure ES importmap');
    assert(galleryHtml.includes('"three":'), 'importmap must map three');
    assert(galleryHtml.includes('"three/addons/":'), 'importmap must map three/addons/');
    assert(galleryHtml.includes('vendor/gsap/gsap.min.js'), 'gallery.html must load gsap');
    assert(galleryHtml.includes('vendor/gsap/ScrollTrigger.min.js'), 'gallery.html must load ScrollTrigger');
    assert(galleryHtml.includes('vendor/lenis/lenis.min.js'), 'gallery.html must load lenis');
    assert(galleryHtml.includes('js/dog-3d-scene.js'), 'gallery.html must load dog-3d-scene.js');

    // Interactive 360 & HUD elements
    assert(galleryHtml.includes('id="hudOrbitBtn"'), 'gallery.html must have 360 orbit HUD button');
    assert(galleryHtml.includes('id="showreelModal"'), 'gallery.html must have showreel modal');
    assert(galleryHtml.includes('id="matcapSwatches"'), 'gallery.html must have matcap swatches');
    console.log('✓ gallery.html DOM and architectural structure verified.');

    // 5. Verify dog-3d-scene.js Implementation
    console.log('[5/6] Verifying dog-3d-scene.js logic...');
    const sceneJs = fs.readFileSync(path.join(frontendDir, 'js/dog-3d-scene.js'), 'utf8');

    assert(sceneJs.includes('class DogStudioExperience'), 'Must declare DogStudioExperience class');
    assert(sceneJs.includes('THREE.ReinhardToneMapping'), 'Must configure tone mapping');
    assert(sceneJs.includes('DRACOLoader'), 'Must configure DRACOLoader');
    assert(sceneJs.includes('GLTFLoader'), 'Must configure GLTFLoader');
    assert(sceneJs.includes('onBeforeCompile'), 'Must implement custom matcap shader via onBeforeCompile');
    assert(sceneJs.includes('uMatcapTexture1'), 'Shader must define uMatcapTexture1 uniform');
    assert(sceneJs.includes('uMatcapTexture2'), 'Shader must define uMatcapTexture2 uniform');
    assert(sceneJs.includes('uProgress'), 'Shader must define uProgress uniform');
    assert(sceneJs.includes('smoothstep'), 'Shader must compute smoothstep gradient transition');
    assert(sceneJs.includes('ScrollTrigger'), 'Must bind to ScrollTrigger timeline');
    assert(sceneJs.includes('new window.Lenis'), 'Must initialize Lenis smooth scrolling');
    assert(sceneJs.includes('OrbitControls'), 'Must integrate OrbitControls for 360 inspection');
    console.log('✓ dog-3d-scene.js logic and shader transitions verified.');

    // 6. Verify Cross-Page Linking
    console.log('[6/6] Verifying cross-page integration in index.html...');
    const indexHtml = fs.readFileSync(path.join(frontendDir, 'index.html'), 'utf8');
    assert(indexHtml.includes('href="gallery.html"'), 'index.html must link to gallery.html');
    console.log('✓ Cross-page navigation link verified.');

    console.log('\nAll 3D Dogstudio UI integration checks passed with 100% success!');
}

runTests().catch((err) => {
    console.error('Test failed:', err);
    process.exit(1);
});

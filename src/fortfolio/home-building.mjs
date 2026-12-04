import {
    DirectionalLight, GLTFLoader, HemisphereLight, OrthographicCamera, Scene, WebGLRenderer,
} from './vendor/three-gltf.mjs';
import { buildingCatalog, fitBuilding } from './building-catalog.mjs';

const SPRITE_WIDTH = 228;
const SPRITE_HEIGHT = 424;
const FRAME_SCALE = 2;
const ALPHA_THRESHOLD = 96;

// 3D 프레임은 업종·단계마다 한 번만 그려 둔다. 화면을 다시 그려도 바로 붙어서 건물 크기가 흔들리지 않는다.
const frames = new Map(); // key → 프레임, 실패하면 null(2D 그림을 쓴다)
const loading = new Map();
let gl = null;
let atlas = null;
let atlasLoad = null;
const isNight = () => document.documentElement.dataset.ffTime === 'night';

function disposeModels(models) {
    const resources = new Set();
    for (const model of models) {
        model.traverse(({geometry, material}) => {
            if (geometry) resources.add(geometry);
            if (!material) return;
            for (const item of [material].flat()) {
                resources.add(item);
                for (const value of Object.values(item)) {
                    if (value?.isTexture) resources.add(value);
                }
            }
        });
    }
    const images = new Set();
    for (const resource of resources) {
        resource.dispose();
        if (resource.isTexture && resource.image?.close) images.add(resource.image);
    }
    for (const image of images) image.close();
}

function alphaMask(pixels, width, height, flip = false) {
    const alpha = new Uint8Array(width * height);
    for (let y = 0; y < height; y++) {
        const row = (flip ? height - 1 - y : y) * width;
        for (let x = 0; x < width; x++) alpha[y * width + x] = pixels[(row + x) * 4 + 3];
    }
    return {alpha, width, height};
}

async function spriteMask(night) {
    const image = new Image();
    const file = night ? 'village-tiles-night.png' : 'village-tiles.png';
    image.src = new URL(`./assets/${file}`, import.meta.url).href;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth / 2;
    canvas.height = image.naturalHeight / 2;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const {width, height, data} = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return alphaMask(data, width, height);
}

function openGl() {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', {alpha: true, antialias: true});
    if (!context) throw new Error('WebGL 2');
    const renderer = new WebGLRenderer({canvas, context, alpha: true});
    renderer.setClearColor(0, 0);
    renderer.setSize(SPRITE_WIDTH * FRAME_SCALE, SPRITE_HEIGHT * FRAME_SCALE, false);
    const scene = new Scene();
    const night = isNight();
    const sky = new HemisphereLight(night ? '#b7caff' : '#f4f8ff', night ? '#5e678b' : '#a6a9b7', night ? 0.9 : 1.65);
    const sun = new DirectionalLight(night ? '#a9befa' : '#fff1db', night ? 1.3 : 2.5);
    sun.position.set(-3, 7, 5);
    scene.add(sky, sun);

    // Match the sprite's 228×424 frame and its ground anchor at (114, 348).
    const unit = 1.66 / SPRITE_WIDTH;
    const camera = new OrthographicCamera(-114 * unit, 114 * unit, 348 * unit, -76 * unit, 0.1, 30);
    camera.position.set(4, Math.sqrt(32 / 3), 4);
    camera.lookAt(0, 0, 0);
    return {canvas, context, renderer, scene, camera};
}

function closeGl() {
    gl?.renderer.dispose();
    gl?.renderer.forceContextLoss();
    gl = null;
}

function renderFrame(template) {
    if (!gl || gl.context.isContextLost()) gl = openGl();
    const {object} = fitBuilding(template, {width: 1, depth: 1});
    gl.scene.add(object);
    try {
        gl.renderer.render(gl.scene, gl.camera);
        if (gl.context.isContextLost() || !gl.renderer.info.render.calls) return null;
        const canvas = document.createElement('canvas');
        canvas.width = gl.canvas.width;
        canvas.height = gl.canvas.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(gl.canvas, 0, 0);
        const mask = alphaMask(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
        return mask.alpha.some(alpha => alpha > ALPHA_THRESHOLD) ? {canvas, mask} : null;
    } finally {
        gl.scene.remove(object);
    }
}

function loadFrame(key) {
    if (!loading.has(key)) {
        loading.set(key, (async () => {
            let scenes = [];
            try {
                const url = buildingCatalog.find(design => design.key === key)?.url;
                const response = await fetch(url);
                if (!response.ok) return null;
                const gltf = await new GLTFLoader().parseAsync(await response.arrayBuffer(), url);
                scenes = gltf.scenes;
                return renderFrame(gltf.scene);
            } catch {
                return null;
            } finally {
                disposeModels(scenes);
            }
        })().then(frame => {
            frames.set(key, frame);
            loading.delete(key);
            if (!loading.size) closeGl();
            return frame;
        }));
    }
    return loading.get(key);
}

export function mountBuildings(village, controller) {
    const {signal} = controller;
    if (signal.aborted) return null;
    const records = [...village.querySelectorAll('[data-sprite]')].reverse().map(tile => {
        const [column, row] = tile.dataset.sprite.split(',').map(Number);
        return {tile, column, row};
    });
    atlasLoad ??= spriteMask(isNight()).then(mask => { atlas = mask; }).catch(() => {});

    function pick(event) {
        const original = event.target.closest('[data-a]');
        if (!records.some(record => record.mask)) return original;
        // The browser paints the tiles in DOM order. Test visible pixels from the front.
        for (const {tile, column, row, mask} of records) {
            const box = tile.getBoundingClientRect();
            const x = (event.clientX - box.left) / box.width;
            const y = (event.clientY - box.top) / box.height;
            if (!(x >= 0 && x < 1 && y >= 0 && y < 1)) continue;
            if (mask) {
                const index = Math.floor(y * mask.height) * mask.width + Math.floor(x * mask.width);
                if (mask.alpha[index] > ALPHA_THRESHOLD) return tile;
            } else if (atlas) {
                const sx = Math.floor((column + x) * atlas.width / 9);
                const sy = Math.floor((row + y) * atlas.height / 3);
                if (atlas.alpha[sy * atlas.width + sx] > ALPHA_THRESHOLD) return tile;
            } else if (tile === original) {
                return tile;
            }
        }
        return null;
    }

    // 피해 숫자는 3D 건물의 실제 지붕 높이에 붙인다
    function liftTag(tile, mask) {
        const tag = village.querySelector(`.vtag[data-i="${tile.dataset.i}"]`);
        const first = mask.alpha.findIndex(alpha => alpha > ALPHA_THRESHOLD);
        if (!tag || first < 0) return;
        const roof = Math.floor(first / mask.width) / mask.height;
        tag.style.top = `${Math.max(4, parseFloat(tile.style.top) + roof * parseFloat(tile.style.height))}%`;
    }

    function apply(record, frame) {
        const {tile} = record;
        if (frame) {
            const copy = document.createElement('canvas');
            copy.width = frame.canvas.width;
            copy.height = frame.canvas.height;
            copy.getContext('2d').drawImage(frame.canvas, 0, 0);
            tile.querySelector('canvas')?.remove();
            tile.append(copy);
            record.mask = frame.mask;
            liftTag(tile, frame.mask);
            tile.classList.add('ff-vt--3d');
        }
        tile.classList.remove('ff-vt--wait');
    }

    for (const record of records) {
        const key = record.tile.dataset.model;
        if (!key) continue;
        if (frames.has(key)) apply(record, frames.get(key));
        else loadFrame(key).then(frame => {
            if (!signal.aborted && village.isConnected) apply(record, frame);
        });
    }
    return pick;
}

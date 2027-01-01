import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { ColladaLoader } from 'three/examples/jsm/loaders/ColladaLoader.js';
import { PLYLoader } from 'three/examples/jsm/loaders/PLYLoader.js';
import { USDLoader } from 'three/examples/jsm/loaders/USDLoader.js';
import { VRMLLoader } from 'three/examples/jsm/loaders/VRMLLoader.js';
import { TDSLoader } from 'three/examples/jsm/loaders/TDSLoader.js';
import { BlendLoader } from 'plugblend/three';
import { zipSync, strToU8 } from 'three/examples/jsm/libs/fflate.module.js';

const ID = '@local/blender-preview';
const KIND = 'blender-model';
const NS = 'blenderPreview';
const BROWSER_FORMATS = new Set(['glb', 'gltf', 'obj', 'stl', 'fbx', 'ply', 'dae', 'usdz', 'wrl', '3ds']);
const HOST_CONVERT_FORMATS = new Set(['abc', 'otio', 'spz', 'vrm', 'x3d', 'usd', 'usda', 'usdc']);
const SUPPORTED = new Set(['blend', ...BROWSER_FORMATS, ...HOST_CONVERT_FORMATS]);
const MANIFEST_NAME = '__blender_preview_manifest__.json';
const ERROR_KEYS = {
  noScene: 'errorNoScene',
  empty: 'errorEmpty',
  bounds: 'errorBounds',
  unsupported: 'errorUnsupported',
  noUrl: 'errorNoUrl',
  'blend-parse': 'blendParseError',
  'format-unsupported': 'formatNotSupported',
  'blender-missing': 'blenderMissing',
  'conversion-failed': 'conversionFailed',
  'invalid-archive': 'invalidArchive',
  'too-large': 'tooLarge',
  duplicateFiles: 'duplicateFiles',
};

const dictionaries = {
  en: {
    tabTitle: '3D model',
    guideTitle: 'Blender model preview',
    guideDescription: 'Open a Blender-exported model in the right panel.',
    openModel: 'Open model',
    resetView: 'Reset view',
    autoRotate: 'Auto rotate',
    wireframe: 'Wireframe',
    chooseTitle: 'Preview a Blender model',
    chooseBody: 'Select one .blend or Blender-exported model. Direct formats include GLB, GLTF, OBJ, STL, FBX, PLY, DAE, USDZ, VRML, and 3DS; other formats use local Blender conversion when available.',
    keyboardHelp: 'Arrow keys orbit, + / - zoom, 0 resets the view.',
    multipleModels: 'Select one model file at a time. You can include its .bin, .mtl, and texture files.',
    duplicateFiles: 'Each selected file must have a unique name.',
    blendHint: 'Blender .blend files are not read directly. In Blender, choose File > Export > glTF 2.0 (.glb).',
    loading: 'Loading model…',
    loadError: 'The model could not be loaded. Check the file and its companion resources.',
    unsupported: 'Choose a supported model file.',
    ready: 'Ready',
    meshes: '{count} meshes',
    noFile: 'No model selected',
    canvasLabel: 'Interactive 3D model preview',
    errorNoScene: 'The glTF file contains no scene.',
    errorEmpty: 'The model contains no renderable geometry.',
    errorBounds: 'The model has an invalid bounding box.',
    errorUnsupported: 'This model format is not supported.',
    errorNoUrl: 'The model file could not be read.',
    blendParseError: 'The .blend file could not be parsed. It may use an unsupported Blender version or contain damaged data.',
    formatNotSupported: 'This format is not supported by the available browser and Blender backends.',
    blenderMissing: 'Blender is not available. Export the model as GLB, or install Blender to enable conversion.',
    conversionFailed: 'Blender could not convert this model. Try exporting it as GLB.',
    invalidArchive: 'The model archive is invalid.',
    tooLarge: 'The model or its companion files are too large to process.',
  },
  zh: {
    tabTitle: '3D 模型',
    guideTitle: 'Blender 模型预览',
    guideDescription: '在右侧栏打开本地 Blender 导出的模型',
    openModel: '打开模型',
    resetView: '重置视角',
    autoRotate: '自动旋转',
    wireframe: '线框',
    chooseTitle: '预览 Blender 模型',
    chooseBody: '每次选择一个 .blend 或 Blender 导出模型。直接支持 GLB、GLTF、OBJ、STL、FBX、PLY、DAE、USDZ、VRML 和 3DS；其他格式可在有本地 Blender 时转换。',
    keyboardHelp: '方向键旋转，+ / - 缩放，0 重置视角。',
    multipleModels: '请每次只选择一个模型文件，可同时选择它的 .bin、.mtl 和贴图文件。',
    duplicateFiles: '每次选择的文件必须具有唯一名称。',
    blendHint: '无法直接读取 .blend。请在 Blender 中选择 文件 > 导出 > glTF 2.0 (.glb)。',
    loading: '正在加载模型…',
    loadError: '模型加载失败，请检查文件及关联资源。',
    unsupported: '请选择支持的模型文件。',
    ready: '已就绪',
    meshes: '{count} 个网格',
    noFile: '尚未选择模型',
    canvasLabel: '可交互的 3D 模型预览',
    errorNoScene: 'glTF 文件中没有场景。',
    errorEmpty: '模型中没有可渲染的几何体。',
    errorBounds: '模型的边界框无效。',
    errorUnsupported: '不支持此模型格式。',
    errorNoUrl: '无法读取模型文件。',
    blendParseError: '无法解析 .blend 文件，可能是 Blender 版本不受支持或文件已损坏。',
    formatNotSupported: '当前浏览器和 Blender 后端都不支持此格式。',
    blenderMissing: '未找到 Blender。请将模型导出为 GLB，或安装 Blender 以启用转换。',
    conversionFailed: 'Blender 无法转换此模型，请尝试导出为 GLB。',
    invalidArchive: '模型压缩包无效。',
    tooLarge: '模型或其关联文件过大，无法处理。',
  },
};

const CSS = `
.dsh-blender-preview {
  height: 100%; min-height: 0; display: flex; flex-direction: column;
  color: var(--dsw-alias-label-primary); font-family: var(--dsh-font-family-text); font-size: 12px;
}
.dsh-blender-preview *, .dsh-blender-preview *::before, .dsh-blender-preview *::after { box-sizing: border-box; }
.dsh-blender-preview__toolbar {
  display: flex; align-items: center; flex-wrap: wrap; gap: 6px; padding: 8px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.dsh-blender-preview__button {
  appearance: none; min-height: 28px; padding: 4px 8px; border: 1px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-sm); background: var(--dsw-alias-bg-layer-1);
  color: var(--dsw-alias-label-primary); font: inherit; cursor: pointer;
}
.dsh-blender-preview__button:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.dsh-blender-preview__button:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.dsh-blender-preview__button:disabled { opacity: .45; cursor: default; }
.dsh-blender-preview__button[aria-pressed="true"] {
  border-color: var(--dsw-alias-border-selected); background: var(--dsw-alias-appearance-selected-fill);
}
.dsh-blender-preview__spacer { flex: 1; }
.dsh-blender-preview__viewport {
  position: relative; flex: 1; min-height: 120px; overflow: hidden;
  background: var(--dsw-alias-bg-document-preview);
}
.dsh-blender-preview__viewport canvas { position: absolute; inset: 0; display: block; }
.dsh-blender-preview__viewport canvas:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: -2px; }
.dsh-blender-preview__overlay {
  position: absolute; inset: 0; z-index: 2; display: flex; flex-direction: column;
  align-items: center; justify-content: center; justify-content: safe center; gap: 8px;
  padding: clamp(12px, 4%, 20px); text-align: center; overflow-y: auto; overscroll-behavior: contain;
  background: var(--dsw-alias-bg-document-preview);
}
.dsh-blender-preview__overlay p { max-width: 290px; margin: 0; color: var(--dsw-alias-label-secondary); line-height: 1.5; }
.dsh-blender-preview__overlay strong { font-size: 13px; font-weight: 600; }
.dsh-blender-preview__error { color: var(--dsw-alias-state-error-primary); }
.dsh-blender-preview__progress {
  width: min(220px, 80%); height: 4px; overflow: hidden; border-radius: var(--dsw-radius-xs);
  background: var(--dsw-alias-bg-layer-3);
}
.dsh-blender-preview__progress > span {
  display: block; height: 100%; background: var(--dsw-alias-brand-primary); transition: width .2s ease;
}
.dsh-blender-preview__footer {
  display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 8px;
  border-top: 1px solid var(--dsw-alias-border-l1); color: var(--dsw-alias-label-secondary);
}
.dsh-blender-preview__filename { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-blender-preview__stats { flex: none; }
@media (prefers-reduced-motion: reduce) {
  .dsh-blender-preview__progress > span { transition: none; }
}
`;

const extensionOf = name => String(name || '').split('.').pop().toLowerCase();
const failure = (code, message) => Object.assign(new Error(message), { code });
const errorMessage = (error, t) => t(ERROR_KEYS[error?.code] || 'loadError');

function createBlendLoader(manager, useWorker) {
  let workerUrl;
  if (useWorker) {
    const blob = new Blob([__PLUGBLEND_WORKER_SOURCE__], { type: 'text/javascript' });
    workerUrl = URL.createObjectURL(blob);
  }
  const loader = new BlendLoader(manager, {
    useWorker,
    ...workerUrl ? { workerUrl } : {},
  });
  return {
    loader,
    dispose() {
      loader.dispose();
      if (workerUrl) URL.revokeObjectURL(workerUrl);
    },
  };
}

async function parseBlendFile(file, manager) {
  const data = await file.arrayBuffer();
  let handle;
  try {
    handle = createBlendLoader(manager, true);
    try {
      return await handle.loader.parse(data);
    } catch (error) {
      const workerFailure = error?.code === 'WORKER_ERROR' || /worker/i.test(String(error?.message || ''));
      if (!workerFailure) throw error;
      handle.dispose();
      handle = createBlendLoader(manager, false);
      return await handle.loader.parse(data);
    }
  } catch (error) {
    throw failure('blend-parse', error instanceof Error ? error.message : String(error));
  } finally {
    handle?.dispose();
  }
}

async function createModelArchive(files, primary) {
  const names = new Set();
  const entries = Object.create(null);
  let total = 0;
  for (const file of files) {
    if (names.has(file.name)) throw failure('duplicateFiles', `Duplicate file name: ${file.name}`);
    if (file.name === MANIFEST_NAME) throw failure('invalid-archive', 'Reserved archive entry');
    names.add(file.name);
    total += Number.isFinite(file.size) ? file.size : 0;
    if (total > 512 * 1024 * 1024) throw failure('too-large', 'Archive exceeds 512 MiB');
    const data = new Uint8Array(await file.arrayBuffer());
    total += Number.isFinite(file.size) ? 0 : data.byteLength;
    if (total > 512 * 1024 * 1024) throw failure('too-large', 'Archive exceeds 512 MiB');
    entries[file.name] = data;
  }
  entries[MANIFEST_NAME] = strToU8(JSON.stringify({ primary: primary.name }));
  return zipSync(entries, { level: 0 });
}

async function convertWithBlender(files, primary, signal) {
  const body = await createModelArchive(files, primary);
  let response;
  try {
    response = await fetch('api/blender-preview/convert', {
      method: 'POST',
      headers: { 'content-type': 'application/zip' },
      body,
      credentials: 'include',
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw failure('conversion-failed', error instanceof Error ? error.message : String(error));
  }
  if (!response.ok) {
    let code = 'conversion-failed';
    try {
      const detail = await response.json();
      if (detail?.code) code = detail.code;
    } catch { /* use the generic conversion error */ }
    throw failure(code, `Blender conversion failed with HTTP ${response.status}`);
  }
  const blob = await response.blob();
  if (blob.size === 0) throw failure('conversion-failed', 'Blender returned an empty model');
  return URL.createObjectURL(blob);
}

export function start(require) {
  const React = require('react');
  const h = React.createElement;
  const { useCallback, useEffect, useRef, useState } = React;

  function ModelIcon(props = {}) {
    const { size = 16, className, ...rest } = props;
    return h('svg', {
      ...rest, className, width: size, height: size, viewBox: '0 0 24 24',
      fill: 'none', stroke: 'currentColor', 'aria-hidden': true,
    },
    h('path', { d: 'M12 3 20 7.5v9L12 21l-8-4.5v-9Z', strokeWidth: 1.6, strokeLinejoin: 'round' }),
    h('path', { d: 'm4 7.5 8 4.5 8-4.5M12 12v9', strokeWidth: 1.6, strokeLinejoin: 'round' }));
  }

  function createViewer(container, callbacks) {
    let disposed = false;
    let generation = 0;
    let currentRoot = null;
    let currentRelease = null;
    let currentMaterials = new Set();
    let wireframe = false;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.01, 100);
    camera.position.set(3, 2.2, 4);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.style.position = 'absolute';
    renderer.domElement.style.inset = '0';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.setAttribute('aria-label', callbacks.canvasLabel || '3D model');
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.5;
    controls.maxDistance = 30;
    controls.autoRotateSpeed = 1.2;

    scene.add(new THREE.HemisphereLight(0xffffff, 0x444444, 2.0));
    const key = new THREE.DirectionalLight(0xffffff, 3.0);
    key.position.set(3, 5, 4);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffffff, 1.2);
    fill.position.set(-4, 2, -3);
    scene.add(fill);
    const grid = new THREE.GridHelper(8, 8, 0x7a7a7a, 0x4a4a4a);
    grid.position.y = -1.3;
    grid.material.transparent = true;
    grid.material.opacity = 0.35;
    scene.add(grid);

    const resize = () => {
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
    if (observer) observer.observe(container);
    else window.addEventListener('resize', resize);
    resize();
    renderer.setAnimationLoop(() => {
      controls.update();
      renderer.render(scene, camera);
    });

    const disposeObject = root => {
      const geometries = new Set();
      const materials = new Set();
      const textures = new Set();
      root.traverse(node => {
        if (node.geometry) geometries.add(node.geometry);
        if (!node.material) return;
        for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
          materials.add(material);
          for (const value of Object.values(material)) if (value && value.isTexture) textures.add(value);
        }
      });
      for (const texture of textures) texture.dispose();
      for (const material of materials) material.dispose();
      for (const geometry of geometries) geometry.dispose();
    };
    const clearModel = () => {
      if (!currentRoot) return;
      scene.remove(currentRoot);
      try {
        if (currentRelease) currentRelease();
        else disposeObject(currentRoot);
      } finally {
        currentRoot = null;
        currentRelease = null;
        currentMaterials = new Set();
      }
    };
    const reset = () => {
      controls.target.set(0, 0, 0);
      camera.position.set(3, 2.2, 4);
      controls.update();
    };

    const orbit = (theta, phi) => {
      const offset = camera.position.clone().sub(controls.target);
      const spherical = new THREE.Spherical().setFromVector3(offset);
      spherical.theta += theta;
      spherical.phi = THREE.MathUtils.clamp(spherical.phi + phi, 0.05, Math.PI - 0.05);
      offset.setFromSpherical(spherical);
      camera.position.copy(controls.target).add(offset);
      controls.update();
    };
    const zoom = factor => {
      const offset = camera.position.clone().sub(controls.target);
      const distance = THREE.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance);
      offset.setLength(distance);
      camera.position.copy(controls.target).add(offset);
      controls.update();
    };
    const onKeyDown = event => {
      let handled = true;
      if (event.key === 'ArrowLeft') orbit(-0.12, 0);
      else if (event.key === 'ArrowRight') orbit(0.12, 0);
      else if (event.key === 'ArrowUp') orbit(0, -0.12);
      else if (event.key === 'ArrowDown') orbit(0, 0.12);
      else if (event.key === '+' || event.key === '=') zoom(0.9);
      else if (event.key === '-' || event.key === '_') zoom(1.1);
      else if (event.key === '0') reset();
      else handled = false;
      if (handled) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    renderer.domElement.tabIndex = 0;
    renderer.domElement.setAttribute('role', 'region');
    renderer.domElement.setAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight ArrowUp ArrowDown = - 0');
    renderer.domElement.setAttribute('aria-label', `${callbacks.canvasLabel || '3D model'}. ${callbacks.keyboardHelp || ''}`.trim());
    renderer.domElement.addEventListener('keydown', onKeyDown);

    const load = async ({ primary, files, urls, format }) => {
      const ticket = ++generation;
      const extension = format || extensionOf(primary.name);
      const url = urls.get(primary.name);
      if (extension !== 'blend' && !url) {
        callbacks.onError?.(failure('noUrl', `No object URL for ${primary.name}`));
        return;
      }
      callbacks.onProgress?.(0);
      const manager = new THREE.LoadingManager();
      manager.onProgress = (_url, loaded, total) => {
        if (ticket === generation && !disposed) callbacks.onProgress?.(total ? Math.round((loaded / total) * 100) : 0);
      };
      manager.setURLModifier(resource => {
        if (resource.startsWith('blob:')) return resource;
        const clean = resource.split(/[?#]/)[0];
        const rawName = clean.slice(clean.lastIndexOf('/') + 1);
        let name = rawName;
        try { name = decodeURIComponent(rawName); } catch { /* keep the raw name */ }
        return urls.get(name) || resource;
      });

      let object;
      let installed = false;
      let releaseObject = () => { if (object) disposeObject(object); };
      try {
        if (extension === 'blend') {
          const result = await parseBlendFile(primary, manager);
          object = result.scene;
          releaseObject = () => result.dispose();
        } else if (extension === 'glb' || extension === 'gltf') {
          const gltf = await new GLTFLoader(manager).loadAsync(url);
          object = gltf.scene || gltf.scenes?.[0];
          if (!object) throw failure('noScene', 'The glTF file contains no scene');
        } else if (extension === 'obj') {
          let materials;
          const mtl = files.find(file => extensionOf(file.name) === 'mtl');
          if (mtl && urls.get(mtl.name)) {
            materials = await new MTLLoader(manager).loadAsync(urls.get(mtl.name));
            materials.preload();
          }
          const loader = new OBJLoader(manager);
          if (materials) loader.setMaterials(materials);
          object = await loader.loadAsync(url);
        } else if (extension === 'stl') {
          const geometry = await new STLLoader(manager).loadAsync(url);
          object = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x8aa7ff, roughness: 0.65, metalness: 0.05 }));
        } else if (extension === 'ply') {
          const geometry = await new PLYLoader(manager).loadAsync(url);
          object = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0x8aa7ff, roughness: 0.65, metalness: 0.05 }));
        } else if (extension === 'dae') {
          const collada = await new ColladaLoader(manager).loadAsync(url);
          object = collada.scene;
          if (!object) throw failure('noScene', 'The Collada file contains no scene');
        } else if (extension === 'usdz') {
          object = await new USDLoader(manager).loadAsync(url);
        } else if (extension === 'wrl') {
          object = await new VRMLLoader(manager).loadAsync(url);
        } else if (extension === '3ds') {
          object = await new TDSLoader(manager).loadAsync(url);
        } else if (extension === 'fbx') {
          object = await new FBXLoader(manager).loadAsync(url);
        } else {
          throw failure('unsupported', `Unsupported model format: ${extension}`);
        }
        if (ticket !== generation || disposed) {
          releaseObject();
          return;
        }

        clearModel();
        const wrapper = new THREE.Group();
        wrapper.add(object);
        const box = new THREE.Box3().setFromObject(wrapper);
        if (box.isEmpty()) throw failure('empty', 'The model contains no renderable geometry');
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const largest = Math.max(size.x, size.y, size.z);
        if (!Number.isFinite(largest) || largest <= 0) throw failure('bounds', 'The model has an invalid bounding box');
        const scale = 2.4 / largest;
        wrapper.scale.setScalar(scale);
        wrapper.position.copy(center).multiplyScalar(-scale);
        scene.add(wrapper);
        currentRoot = wrapper;
        currentRelease = releaseObject;
        installed = true;
        let meshes = 0;
        wrapper.traverse(node => {
          if (!node.isMesh) return;
          meshes += 1;
          node.castShadow = true;
          node.receiveShadow = true;
          for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
            if (material) {
              currentMaterials.add(material);
              if (wireframe && 'wireframe' in material) material.wireframe = true;
            }
          }
        });
        callbacks.onReady?.({ meshes });
        reset();
      } catch (error) {
        if (ticket !== generation || disposed) {
          if (!installed) releaseObject();
          return;
        }
        if (currentRoot) clearModel();
        else if (!installed) releaseObject();
        callbacks.onError?.(error);
      }
    };

    return {
      load,
      reset,
      cancel() { generation += 1; },
      setAutoRotate(value) { controls.autoRotate = value; },
      setWireframe(value) {
        wireframe = value;
        for (const material of currentMaterials) if ('wireframe' in material) material.wireframe = value;
      },
      dispose() {
        disposed = true;
        generation += 1;
        clearModel();
        controls.dispose();
        renderer.domElement.removeEventListener('keydown', onKeyDown);
        if (observer) observer.disconnect();
        else window.removeEventListener('resize', resize);
        renderer.setAnimationLoop(null);
        renderer.dispose();
        renderer.domElement.remove();
      },
    };
  }

  function ModelPreviewBody({ t }) {
    const containerRef = useRef(null);
    const inputRef = useRef(null);
    const viewerRef = useRef(null);
    const conversionRef = useRef(null);
    const urlsRef = useRef([]);
    const [status, setStatus] = useState('idle');
    const [error, setError] = useState('');
    const [progress, setProgress] = useState(0);
    const [fileName, setFileName] = useState('');
    const [stats, setStats] = useState({ meshes: 0 });
    const [autoRotate, setAutoRotate] = useState(false);
    const [wireframe, setWireframe] = useState(false);

    const revokeUrls = useCallback(() => {
      for (const url of urlsRef.current) URL.revokeObjectURL(url);
      urlsRef.current = [];
    }, []);

    useEffect(() => {
      setStatus('idle');
      setError('');
      setFileName('');
      setStats({ meshes: 0 });
      let viewer;
      try {
        viewer = createViewer(containerRef.current, {
          canvasLabel: t('canvasLabel'),
          keyboardHelp: t('keyboardHelp'),
          onProgress: value => setProgress(value),
          onReady: value => { setStats(value); setStatus('ready'); setError(''); },
          onError: cause => { setStatus('error'); setError(errorMessage(cause, t)); },
        });
      } catch (cause) {
        setStatus('error');
        setError(errorMessage(cause, t));
        return undefined;
      }
      viewerRef.current = viewer;
      return () => {
        conversionRef.current?.abort();
        conversionRef.current = null;
        viewer.dispose();
        viewerRef.current = null;
        revokeUrls();
      };
    }, [t, revokeUrls]);

    const openFiles = useCallback(async fileList => {
      const files = Array.from(fileList || []).filter(file => file && file.name);
      if (files.length === 0) return;
      conversionRef.current?.abort();
      conversionRef.current = null;
      viewerRef.current?.cancel();
      const candidates = files.filter(file => SUPPORTED.has(extensionOf(file.name)));
      if (candidates.length === 0) {
        setStatus('error');
        setError(t('unsupported'));
        return;
      }
      if (candidates.length > 1) {
        setStatus('error');
        setError(t('multipleModels'));
        return;
      }
      const primary = candidates[0];
      const extension = extensionOf(primary.name);
      const controller = new AbortController();
      conversionRef.current = controller;
      revokeUrls();
      const urls = new Map();
      const owned = [];
      try {
        for (const file of files) {
          const url = URL.createObjectURL(file);
          owned.push(url);
          urls.set(file.name, url);
        }
      } catch (cause) {
        for (const url of owned) URL.revokeObjectURL(url);
        conversionRef.current = null;
        setStatus('error');
        setError(errorMessage(cause, t));
        return;
      }
      urlsRef.current = owned;
      setFileName(primary.name);
      setStats({ meshes: 0 });
      setProgress(0);
      setError('');
      setStatus('loading');
      try {
        if (!viewerRef.current) throw failure('conversion-failed', 'Viewer is not ready');
        let loadArguments = { primary, files, urls };
        if (HOST_CONVERT_FORMATS.has(extension)) {
          const convertedUrl = await convertWithBlender(files, primary, controller.signal);
          owned.push(convertedUrl);
          loadArguments = {
            primary,
            files: [],
            urls: new Map([[primary.name, convertedUrl]]),
            format: 'glb',
          };
        }
        if (controller.signal.aborted) return;
        await viewerRef.current.load(loadArguments);
      } catch (cause) {
        if (controller.signal.aborted) return;
        setStatus('error');
        setError(errorMessage(cause, t));
      } finally {
        if (conversionRef.current === controller) conversionRef.current = null;
        if (inputRef.current) inputRef.current.value = '';
      }
    }, [revokeUrls, t]);

    const onDrop = useCallback(event => {
      event.preventDefault();
      openFiles(event.dataTransfer?.files);
    }, [openFiles]);
    const onDragOver = useCallback(event => event.preventDefault(), []);
    const toggleAutoRotate = () => {
      const next = !autoRotate;
      setAutoRotate(next);
      viewerRef.current?.setAutoRotate(next);
    };
    const toggleWireframe = () => {
      const next = !wireframe;
      setWireframe(next);
      viewerRef.current?.setWireframe(next);
    };

    const ready = status === 'ready';
    return h('div', { className: 'dsh-blender-preview' },
      h('style', { dangerouslySetInnerHTML: { __html: CSS } }),
      h('input', {
        ref: inputRef, type: 'file', multiple: true, style: { display: 'none' },
        accept: '.blend,.glb,.gltf,.obj,.stl,.fbx,.ply,.dae,.usd,.usda,.usdc,.usdz,.abc,.otio,.spz,.vrm,.x3d,.wrl,.3ds,.bin,.mtl,.png,.jpg,.jpeg,.webp,.ktx2,.basis,.hdr,.exr',
        onChange: event => openFiles(event.target.files),
      }),
      h('div', { className: 'dsh-blender-preview__toolbar' },
        h('button', { type: 'button', className: 'dsh-blender-preview__button', onClick: () => inputRef.current?.click() }, t('openModel')),
        h('button', { type: 'button', className: 'dsh-blender-preview__button', disabled: !ready, onClick: () => viewerRef.current?.reset() }, t('resetView')),
        h('span', { className: 'dsh-blender-preview__spacer' }),
        h('button', { type: 'button', className: 'dsh-blender-preview__button', disabled: !ready, 'aria-pressed': autoRotate, onClick: toggleAutoRotate }, t('autoRotate')),
        h('button', { type: 'button', className: 'dsh-blender-preview__button', disabled: !ready, 'aria-pressed': wireframe, onClick: toggleWireframe }, t('wireframe')),
      ),
      h('div', {
        ref: containerRef, className: 'dsh-blender-preview__viewport',
        onDragOver, onDrop, 'aria-busy': status === 'loading', 'aria-label': t('canvasLabel'), title: t('keyboardHelp'),
      },
      status === 'idle' ? h('div', { className: 'dsh-blender-preview__overlay' },
        h(ModelIcon, { size: 34 }),
        h('strong', null, t('chooseTitle')),
        h('p', null, t('chooseBody')),
        h('p', null, t('keyboardHelp')),
        h('button', { type: 'button', className: 'dsh-blender-preview__button', onClick: () => inputRef.current?.click() }, t('openModel')),
      ) : null,
      status === 'loading' ? h('div', { className: 'dsh-blender-preview__overlay', role: 'status' },
        h('strong', null, t('loading')),
        h('div', { className: 'dsh-blender-preview__progress', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': progress },
          h('span', { style: { width: progress > 0 ? `${progress}%` : '35%' } })),
      ) : null,
      status === 'error' ? h('div', { className: 'dsh-blender-preview__overlay dsh-blender-preview__error', role: 'alert' },
        h('strong', null, t('loadError')),
        h('p', null, error),
        h('button', { type: 'button', className: 'dsh-blender-preview__button', onClick: () => inputRef.current?.click() }, t('openModel')),
      ) : null,
      ),
      h('div', { className: 'dsh-blender-preview__footer' },
        h('span', { className: 'dsh-blender-preview__filename', title: fileName || undefined }, fileName || t('noFile')),
        h('span', { className: 'dsh-blender-preview__stats' }, ready ? t('meshes', { count: stats.meshes }) : ''),
      ),
    );
  }

  return {
    inject: ['slots', 'locale', 'sidebarRightTabs', 'connection'],
    apply(ctx) {
      const t = ctx.locale.bind(NS);
      ctx.effect(() => ctx.locale.register(NS, dictionaries), 'blender-preview: dictionaries');
      ctx.effect(() => ctx.sidebarRightTabs.register({
        id: ID,
        kind: KIND,
        title: () => t('tabTitle'),
        guide: [{
          id: 'blender-model',
          order: 30,
          title: () => t('guideTitle'),
          description: () => t('guideDescription'),
          icon: ModelIcon,
        }],
      }), 'blender-preview: tab type');
      ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
        name: 'sidebar.right.pane.tab',
        key: ID,
        locale: NS,
        inject: () => ({ t }),
      }, ModelPreviewBody)), 'blender-preview: right-sidebar body');
    },
  };
}

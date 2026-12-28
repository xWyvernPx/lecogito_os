import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
    Box,
    ChevronDown,
    ChevronUp,
    Grid3x3,
    Layers,
    Loader2,
    RotateCcw,
    RotateCw,
    Sun,
    AlertTriangle,
} from 'lucide-react';
import {
    FLIPBOOK_3D_PRESETS,
    type Flipbook3DConfig,
    type Flipbook3DPresetId,
    type FlipbookLightingPreset,
} from '../types';
import { useResolvedFlipbookAsset } from '../store';

interface Flipbook3DFrameProps {
    config: Flipbook3DConfig;
    /** Only mount WebGL when the host page is actively visible */
    isActive: boolean;
    /** Compact mode for pinned overlays vs. full-page 3D spreads */
    compact?: boolean;
    className?: string;
}

const LIGHTING_THEMES: Record<
    FlipbookLightingPreset,
    {
        label: string;
        bg: number;
        keyColor: number;
        keyIntensity: number;
        hemiSky: number;
        hemiGround: number;
        rimColor: number;
        rimIntensity: number;
    }
> = {
    studio: {
        label: 'Studio',
        bg: 0x1b1a18,
        keyColor: 0xfff4e0,
        keyIntensity: 2.2,
        hemiSky: 0xdbeafe,
        hemiGround: 0x3b352f,
        rimColor: 0x93c5fd,
        rimIntensity: 1.1,
    },
    'warm-gallery': {
        label: 'Gallery',
        bg: 0xefe9dc,
        keyColor: 0xfff1d6,
        keyIntensity: 2.1,
        hemiSky: 0xffffff,
        hemiGround: 0xb8aa96,
        rimColor: 0xfdba74,
        rimIntensity: 0.9,
    },
    blueprint: {
        label: 'Blueprint',
        bg: 0x101828,
        keyColor: 0xe0f2fe,
        keyIntensity: 2.0,
        hemiSky: 0xbae6fd,
        hemiGround: 0x1e293b,
        rimColor: 0x38bdf8,
        rimIntensity: 1.4,
    },
};

const LIGHTING_CYCLE: FlipbookLightingPreset[] = ['studio', 'warm-gallery', 'blueprint'];

// Cached software-WebGL probe (runs once per session)
let cachedSoftwareGl: boolean | null = null;
function detectSoftwareGl(): boolean {
    if (cachedSoftwareGl !== null) return cachedSoftwareGl;
    if (typeof document === 'undefined') {
        cachedSoftwareGl = true;
        return true;
    }
    try {
        const canvas = document.createElement('canvas');
        const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
        if (!gl) {
            cachedSoftwareGl = true;
            return true;
        }
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        cachedSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
        cachedSoftwareGl = true;
    }
    return cachedSoftwareGl;
}

function createContactShadowTexture(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        const grad = ctx.createRadialGradient(
            size / 2,
            size / 2,
            size * 0.05,
            size / 2,
            size / 2,
            size * 0.5,
        );
        grad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
        grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.2)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

interface ExplodablePart {
    mesh: THREE.Object3D;
    basePos: THREE.Vector3;
    explodeOffset: THREE.Vector3;
}

/**
 * Build composite multi-part procedural 3D showcase models (6–10 parts each,
 * varied roughness/metalness, bottom-center pivot resting at y = 0).
 */
function buildProceduralPreset(
    presetId: Flipbook3DPresetId,
    isSoftwareGl: boolean,
): { group: THREE.Group; parts: ExplodablePart[]; spinner?: THREE.Object3D } {
    const group = new THREE.Group();
    const parts: ExplodablePart[] = [];
    let spinner: THREE.Object3D | undefined;

    const addPart = (
        obj: THREE.Object3D,
        base: [number, number, number],
        offset: [number, number, number],
    ) => {
        obj.position.set(base[0], base[1], base[2]);
        obj.traverse(c => {
            if ((c as THREE.Mesh).isMesh) {
                c.castShadow = !isSoftwareGl;
                c.receiveShadow = !isSoftwareGl;
            }
        });
        group.add(obj);
        parts.push({
            mesh: obj,
            basePos: new THREE.Vector3(...base),
            explodeOffset: new THREE.Vector3(...offset),
        });
    };

    if (presetId === 'architectural-pavilion') {
        const travertine = new THREE.MeshStandardMaterial({
            color: 0xe6dcc8,
            roughness: 0.78,
            metalness: 0.04,
        });
        const limestone = new THREE.MeshStandardMaterial({
            color: 0xd6cab4,
            roughness: 0.65,
            metalness: 0.06,
        });
        const brass = new THREE.MeshStandardMaterial({
            color: 0xc9963b,
            roughness: 0.24,
            metalness: 0.88,
        });
        const darkBronze = new THREE.MeshStandardMaterial({
            color: 0x2c2623,
            roughness: 0.35,
            metalness: 0.75,
        });
        const glassMat = new THREE.MeshPhysicalMaterial({
            color: 0xdbeafe,
            roughness: 0.08,
            metalness: 0.05,
            transparent: true,
            opacity: isSoftwareGl ? 0.42 : 0.65,
            transmission: isSoftwareGl ? 0 : 0.72,
            ior: 1.5,
            thickness: 0.4,
        });

        // Base plinth tier 1 & 2
        addPart(
            new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.16, 2.0), travertine),
            [0, 0.08, 0],
            [0, -0.25, 0],
        );
        addPart(
            new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 1.6), limestone),
            [0, 0.23, 0],
            [0, -0.05, 0],
        );

        // 4 fluted colonnade pillars
        const pillarCoords: [number, number][] = [
            [-0.82, -0.58],
            [0.82, -0.58],
            [-0.82, 0.58],
            [0.82, 0.58],
        ];
        pillarCoords.forEach(([px, pz]) => {
            addPart(
                new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.1, 1.15, 16), travertine),
                [px, 0.87, pz],
                [px * 0.35, 0.15, pz * 0.35],
            );
        });

        // Glazed atrium wall enclosure
        addPart(
            new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.92, 0.82), glassMat),
            [0, 0.76, 0],
            [0, 0.28, 0],
        );

        // Inner warm brass sanctuary core
        addPart(
            new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.78, 6), brass),
            [0, 0.69, 0],
            [0, 0.45, 0],
        );

        // Cantilevered dark-bronze roof slab
        addPart(
            new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.12, 2.1), darkBronze),
            [0, 1.51, 0],
            [0, 0.72, 0],
        );

        // Skylight brass bezel ring
        addPart(
            new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 14, 36), brass),
            [0, 1.62, 0],
            [0, 1.05, 0],
        );
        parts[parts.length - 1].mesh.rotation.x = Math.PI / 2;

        return { group, parts };
    }

    if (presetId === 'mechanical-gyroscope') {
        const obsidian = new THREE.MeshStandardMaterial({
            color: 0x22201e,
            roughness: 0.55,
            metalness: 0.25,
        });
        const steel = new THREE.MeshStandardMaterial({
            color: 0xd1d5db,
            roughness: 0.22,
            metalness: 0.92,
        });
        const brass = new THREE.MeshStandardMaterial({
            color: 0xd99b38,
            roughness: 0.2,
            metalness: 0.9,
        });
        const vermilion = new THREE.MeshStandardMaterial({
            color: 0xea580c,
            roughness: 0.35,
            metalness: 0.35,
        });

        // Stepped base pedestal
        addPart(
            new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.86, 0.2, 32), obsidian),
            [0, 0.1, 0],
            [0, -0.3, 0],
        );
        addPart(
            new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.38, 24), steel),
            [0, 0.36, 0],
            [0, -0.1, 0],
        );

        // Outer gimbal ring
        const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.92, 0.055, 18, 56), steel);
        addPart(outerRing, [0, 1.38, 0], [0, 0.1, 0.35]);

        // Mid brass gimbal ring (tilted)
        const midRing = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.05, 16, 48), brass);
        midRing.rotation.y = Math.PI / 3;
        addPart(midRing, [0, 1.38, 0], [0.28, 0.22, 0]);

        // Inner precision rotor assembly
        const rotorGroup = new THREE.Group();
        const flywheel = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.11, 32), brass);
        flywheel.rotation.x = Math.PI / 2;
        const rimAccent = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.032, 12, 36), vermilion);
        const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.35, 16), steel);
        const hub = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 20), steel);
        rotorGroup.add(flywheel, rimAccent, axle, hub);
        rotorGroup.rotation.z = 0.42;
        addPart(rotorGroup, [0, 1.38, 0], [0, 0.55, -0.25]);
        spinner = rotorGroup;

        // Top finial cap
        addPart(
            new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 16), vermilion),
            [0, 2.41, 0],
            [0, 0.85, 0],
        );

        return { group, parts, spinner };
    }

    // Default: 'isometric-monolith'
    const basalt = new THREE.MeshStandardMaterial({
        color: 0x1e2430,
        roughness: 0.7,
        metalness: 0.18,
    });
    const copper = new THREE.MeshStandardMaterial({
        color: 0xc87444,
        roughness: 0.26,
        metalness: 0.88,
    });
    const crystal = new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        roughness: 0.12,
        metalness: 0.15,
        clearcoat: 1.0,
        emissive: 0x0c4a6e,
        emissiveIntensity: 0.35,
    });
    const silver = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.2,
        metalness: 0.9,
    });

    // Stepped platform
    addPart(
        new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.3, 0.18, 6), basalt),
        [0, 0.09, 0],
        [0, -0.32, 0],
    );
    addPart(
        new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.95, 0.14, 6), basalt),
        [0, 0.25, 0],
        [0, -0.14, 0],
    );

    // 3 angled structural copper pylons
    for (let i = 0; i < 3; i++) {
        const angle = (i * Math.PI * 2) / 3;
        const px = Math.cos(angle) * 0.68;
        const pz = Math.sin(angle) * 0.68;
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.35, 0.11), copper);
        pylon.rotation.y = -angle;
        addPart(pylon, [px, 0.98, pz], [px * 0.55, 0.12, pz * 0.55]);
    }

    // Central faceted crystal core
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.52, 0), crystal);
    core.scale.set(0.85, 1.35, 0.85);
    addPart(core, [0, 1.28, 0], [0, 0.45, 0]);
    spinner = core;

    // Two tilted orbital telemetry rings
    const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.028, 12, 48), silver);
    ringA.rotation.set(Math.PI / 3, 0.3, 0);
    addPart(ringA, [0, 1.28, 0], [0, 0.72, 0.25]);

    const ringB = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.022, 12, 48), copper);
    ringB.rotation.set(-Math.PI / 3.2, -0.4, 0.2);
    addPart(ringB, [0, 1.28, 0], [0, 0.92, -0.25]);

    return { group, parts, spinner };
}

export const Flipbook3DFrame: React.FC<Flipbook3DFrameProps> = ({
    config,
    isActive,
    compact = false,
    className = '',
}) => {
    const mountRef = useRef<HTMLDivElement>(null);
    const { url: resolvedModelUrl, isResolving } = useResolvedFlipbookAsset(
        config.source === 'glb' ? config.modelUrl : undefined,
    );

    const [lighting, setLighting] = useState<FlipbookLightingPreset>(
        config.lighting || 'studio',
    );
    const [autoRotate, setAutoRotate] = useState<boolean>(config.autoRotate ?? true);
    const [wireframe, setWireframe] = useState<boolean>(config.wireframe ?? false);
    const [exploded, setExploded] = useState<boolean>(config.exploded ?? false);
    const [controlsOpen, setControlsOpen] = useState<boolean>(!compact);
    const [isLoadingModel, setIsLoadingModel] = useState<boolean>(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [contextLost, setContextLost] = useState<boolean>(false);

    // Sync props when config changes in Composer
    useEffect(() => {
        if (config.lighting) setLighting(config.lighting);
    }, [config.lighting]);
    useEffect(() => {
        if (typeof config.autoRotate === 'boolean') setAutoRotate(config.autoRotate);
    }, [config.autoRotate]);
    useEffect(() => {
        if (typeof config.wireframe === 'boolean') setWireframe(config.wireframe);
    }, [config.wireframe]);
    useEffect(() => {
        if (typeof config.exploded === 'boolean') setExploded(config.exploded);
    }, [config.exploded]);

    // Mutable refs read by the Three.js lifecycle without tearing down the WebGL context
    const stateRef = useRef({
        lighting,
        autoRotate,
        wireframe,
        exploded,
    });
    stateRef.current = { lighting, autoRotate, wireframe, exploded };

    const apiRef = useRef<{
        resetCamera: () => void;
        applyLighting: (preset: FlipbookLightingPreset) => void;
        applyWireframe: (flag: boolean) => void;
        requestRender: () => void;
    } | null>(null);

    const presetId: Flipbook3DPresetId =
        config.presetId && config.presetId in FLIPBOOK_3D_PRESETS
            ? config.presetId
            : 'architectural-pavilion';

    useEffect(() => {
        if (!isActive) return;
        const container = mountRef.current;
        if (!container) return;

        setErrorMessage(null);
        setContextLost(false);

        const isSoftwareGl = detectSoftwareGl();
        const width = Math.max(container.clientWidth, 180);
        const height = Math.max(container.clientHeight, 140);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
        const defaultCamPos = new THREE.Vector3(3.2, 2.35, 3.6);
        const defaultTarget = new THREE.Vector3(0, 0.95, 0);
        camera.position.copy(defaultCamPos);

        let renderer: THREE.WebGLRenderer;
        try {
            renderer = new THREE.WebGLRenderer({
                antialias: !isSoftwareGl,
                powerPreference: 'high-performance',
            });
        } catch {
            setErrorMessage('WebGL is unavailable in this browser.');
            return;
        }

        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.08;
        renderer.setPixelRatio(
            isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
        );
        renderer.setSize(width, height);
        renderer.shadowMap.enabled = !isSoftwareGl;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        container.innerHTML = '';
        container.appendChild(renderer.domElement);

        // Mandatory studio PMREM RoomEnvironment
        const pmremGenerator = new THREE.PMREMGenerator(renderer);
        const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
        scene.environment = envRT.texture;
        pmremGenerator.dispose();

        // 3-Point Warm/Cool Studio Rig
        const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3b352f, 0.95);
        scene.add(hemiLight);

        const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.2);
        keyLight.position.set(4.5, 6.5, 4.0);
        keyLight.castShadow = !isSoftwareGl;
        keyLight.shadow.mapSize.set(1024, 1024);
        keyLight.shadow.camera.near = 0.5;
        keyLight.shadow.camera.far = 20;
        keyLight.shadow.camera.left = -3;
        keyLight.shadow.camera.right = 3;
        keyLight.shadow.camera.top = 3;
        keyLight.shadow.camera.bottom = -3;
        keyLight.shadow.bias = -0.0005;
        keyLight.shadow.normalBias = 0.02;
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.1);
        rimLight.position.set(-4.5, 3.2, -3.8);
        scene.add(rimLight);

        // Soft Contact Shadow Grounding Plane
        const shadowTex = createContactShadowTexture();
        const shadowPlane = new THREE.Mesh(
            new THREE.PlaneGeometry(3.4, 3.4),
            new THREE.MeshBasicMaterial({
                map: shadowTex,
                transparent: true,
                depthWrite: false,
                opacity: 0.48,
            }),
        );
        shadowPlane.rotation.x = -Math.PI / 2;
        shadowPlane.position.y = 0.004;
        scene.add(shadowPlane);

        // Subtle Architectural Grid Floor
        const gridHelper = new THREE.GridHelper(6, 12, 0x78716c, 0x44403c);
        gridHelper.position.y = 0.001;
        const gridMats = Array.isArray(gridHelper.material)
            ? gridHelper.material
            : [gridHelper.material];
        gridMats.forEach(m => {
            m.transparent = true;
            m.opacity = 0.24;
        });
        scene.add(gridHelper);

        const applyLighting = (preset: FlipbookLightingPreset) => {
            const cfg = LIGHTING_THEMES[preset] || LIGHTING_THEMES.studio;
            scene.background = new THREE.Color(cfg.bg);
            scene.fog = new THREE.FogExp2(cfg.bg, 0.065);
            keyLight.color.setHex(cfg.keyColor);
            keyLight.intensity = cfg.keyIntensity;
            hemiLight.color.setHex(cfg.hemiSky);
            hemiLight.groundColor.setHex(cfg.hemiGround);
            rimLight.color.setHex(cfg.rimColor);
            rimLight.intensity = cfg.rimIntensity;
        };
        applyLighting(stateRef.current.lighting);

        // OrbitControls
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.target.copy(defaultTarget);
        controls.enableDamping = !isSoftwareGl;
        controls.dampingFactor = 0.08;
        controls.minDistance = 1.6;
        controls.maxDistance = 9.5;
        controls.maxPolarAngle = Math.PI * 0.49;
        controls.update();

        // Subject root container
        const subjectRoot = new THREE.Group();
        scene.add(subjectRoot);

        let explodableParts: ExplodablePart[] = [];
        let spinnerObj: THREE.Object3D | undefined;
        let mixer: THREE.AnimationMixer | null = null;
        let explodeFactor = stateRef.current.exploded ? 1 : 0;
        let resettingCamera = false;

        const applyWireframe = (flag: boolean) => {
            subjectRoot.traverse(child => {
                const mesh = child as THREE.Mesh;
                if (!mesh.isMesh) return;
                const mats = Array.isArray(mesh.material)
                    ? mesh.material
                    : [mesh.material];
                mats.forEach(m => {
                    if ('wireframe' in m) {
                        (m as THREE.MeshStandardMaterial).wireframe = flag;
                    }
                });
            });
        };

        // Load either GLB/GLTF or built-in procedural composite preset
        let disposed = false;

        if (config.source === 'glb' && resolvedModelUrl) {
            setIsLoadingModel(true);
            const loader = new GLTFLoader();
            loader.load(
                resolvedModelUrl,
                gltf => {
                    if (disposed) return;
                    const model = gltf.scene;
                    model.traverse(child => {
                        const mesh = child as THREE.Mesh;
                        if (mesh.isMesh) {
                            mesh.castShadow = !isSoftwareGl;
                            mesh.receiveShadow = !isSoftwareGl;
                        }
                    });
                    // Auto-center & normalize to ~2.1 units resting flush at y = 0
                    const box = new THREE.Box3().setFromObject(model);
                    const size = box.getSize(new THREE.Vector3());
                    const center = box.getCenter(new THREE.Vector3());
                    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
                    const scale = 2.1 / maxDim;
                    model.scale.setScalar(scale);
                    model.position.set(
                        -center.x * scale,
                        -box.min.y * scale,
                        -center.z * scale,
                    );
                    subjectRoot.add(model);

                    if (gltf.animations && gltf.animations.length > 0) {
                        mixer = new THREE.AnimationMixer(model);
                        gltf.animations.forEach(clip => {
                            mixer?.clipAction(clip).play();
                        });
                    }
                    applyWireframe(stateRef.current.wireframe);
                    setIsLoadingModel(false);
                    requestRender();
                },
                undefined,
                () => {
                    if (disposed) return;
                    setIsLoadingModel(false);
                    setErrorMessage('Could not load 3D model (.glb / .gltf). Check the URL or upload a local file.');
                },
            );
        } else {
            const built = buildProceduralPreset(presetId, isSoftwareGl);
            subjectRoot.add(built.group);
            explodableParts = built.parts;
            spinnerObj = built.spinner;
            applyWireframe(stateRef.current.wireframe);
        }

        // Render loop — on-demand coalescing + smooth pacing for software WebGL
        let frameId = 0;
        let renderBusy = false;
        let renderDirty = false;
        const clock = new THREE.Clock();
        const _tmpVec = new THREE.Vector3();

        const afterDraw = (cb: () => void) => {
            const gl = renderer.getContext() as WebGL2RenderingContext;
            if (!gl || typeof gl.fenceSync !== 'function') {
                frameId = window.setTimeout(cb, 80);
                return;
            }
            const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
            gl.flush();
            const poll = () => {
                if (disposed) return;
                const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
                if (status === gl.UNSIGNALED) {
                    frameId = window.setTimeout(poll, 5);
                } else {
                    if (sync) gl.deleteSync(sync);
                    frameId = window.setTimeout(cb, 80);
                }
            };
            frameId = window.setTimeout(poll, 5);
        };

        const needsContinuousMotion = () => {
            const targetExplode = stateRef.current.exploded ? 1 : 0;
            const explodeMoving = Math.abs(explodeFactor - targetExplode) > 0.004;
            const rotating = stateRef.current.autoRotate && !isSoftwareGl;
            return Boolean(rotating || explodeMoving || resettingCamera || mixer);
        };

        const renderFrame = () => {
            if (disposed) return;
            renderDirty = false;
            const delta = Math.min(clock.getDelta(), 0.1);

            // Smooth camera reset damping
            if (resettingCamera) {
                camera.position.x = THREE.MathUtils.damp(
                    camera.position.x,
                    defaultCamPos.x,
                    6,
                    delta,
                );
                camera.position.y = THREE.MathUtils.damp(
                    camera.position.y,
                    defaultCamPos.y,
                    6,
                    delta,
                );
                camera.position.z = THREE.MathUtils.damp(
                    camera.position.z,
                    defaultCamPos.z,
                    6,
                    delta,
                );
                controls.target.x = THREE.MathUtils.damp(
                    controls.target.x,
                    defaultTarget.x,
                    6,
                    delta,
                );
                controls.target.y = THREE.MathUtils.damp(
                    controls.target.y,
                    defaultTarget.y,
                    6,
                    delta,
                );
                controls.target.z = THREE.MathUtils.damp(
                    controls.target.z,
                    defaultTarget.z,
                    6,
                    delta,
                );
                if (
                    camera.position.distanceTo(defaultCamPos) < 0.015 &&
                    controls.target.distanceTo(defaultTarget) < 0.015
                ) {
                    camera.position.copy(defaultCamPos);
                    controls.target.copy(defaultTarget);
                    resettingCamera = false;
                }
            }

            // Smooth exploded-view damping
            const targetExplode = stateRef.current.exploded ? 1 : 0;
            if (Math.abs(explodeFactor - targetExplode) > 0.001) {
                explodeFactor = isSoftwareGl
                    ? targetExplode
                    : THREE.MathUtils.damp(explodeFactor, targetExplode, 7, delta);
                for (const part of explodableParts) {
                    _tmpVec
                        .copy(part.explodeOffset)
                        .multiplyScalar(explodeFactor)
                        .add(part.basePos);
                    part.mesh.position.copy(_tmpVec);
                }
            }

            if (stateRef.current.autoRotate && !isSoftwareGl) {
                subjectRoot.rotation.y += delta * 0.35;
                if (spinnerObj) {
                    spinnerObj.rotation.y += delta * 0.7;
                }
            }

            if (mixer) {
                mixer.update(delta);
            }

            controls.update();
            renderer.render(scene, camera);

            const done = () => {
                renderBusy = false;
                if (disposed) return;
                if (renderDirty || needsContinuousMotion()) {
                    requestRender();
                }
            };
            if (isSoftwareGl) afterDraw(done);
            else done();
        };

        function requestRender() {
            if (disposed) return;
            if (renderBusy) {
                renderDirty = true;
                return;
            }
            renderBusy = true;
            frameId = requestAnimationFrame(renderFrame);
        }

        const onControlsStart = () => {
            resettingCamera = false;
        };
        controls.addEventListener('start', onControlsStart);
        controls.addEventListener('change', requestRender);

        // Context loss handling
        const onContextLost = (e: Event) => {
            e.preventDefault();
            setContextLost(true);
        };
        const onContextRestored = () => {
            setContextLost(false);
            requestRender();
        };
        renderer.domElement.addEventListener('webglcontextlost', onContextLost);
        renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

        // Resize observer
        const resizeObserver = new ResizeObserver(entries => {
            const entry = entries[0];
            if (!entry || disposed) return;
            const w = Math.max(entry.contentRect.width, 120);
            const h = Math.max(entry.contentRect.height, 100);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
            requestRender();
        });
        resizeObserver.observe(container);

        apiRef.current = {
            resetCamera: () => {
                resettingCamera = true;
                requestRender();
            },
            applyLighting: next => {
                applyLighting(next);
                requestRender();
            },
            applyWireframe: next => {
                applyWireframe(next);
                requestRender();
            },
            requestRender,
        };

        if (!isSoftwareGl) {
            renderer.compile(scene, camera);
        }
        requestRender();

        return () => {
            disposed = true;
            apiRef.current = null;
            cancelAnimationFrame(frameId);
            clearTimeout(frameId);
            resizeObserver.disconnect();
            controls.removeEventListener('start', onControlsStart);
            controls.removeEventListener('change', requestRender);
            controls.dispose();
            renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
            renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

            scene.traverse(obj => {
                const mesh = obj as THREE.Mesh;
                if (mesh.isMesh) {
                    mesh.geometry?.dispose();
                    const mats = Array.isArray(mesh.material)
                        ? mesh.material
                        : [mesh.material];
                    mats.forEach(m => m?.dispose());
                }
            });
            shadowTex.dispose();
            envRT.dispose();
            renderer.dispose();
            if (container.contains(renderer.domElement)) {
                container.removeChild(renderer.domElement);
            }
        };
    }, [isActive, config.source, presetId, resolvedModelUrl]);

    // Propagate interactive HUD toggles to the live Three.js instance
    useEffect(() => {
        apiRef.current?.applyLighting(lighting);
    }, [lighting]);

    useEffect(() => {
        apiRef.current?.applyWireframe(wireframe);
    }, [wireframe]);

    useEffect(() => {
        apiRef.current?.requestRender();
    }, [autoRotate, exploded]);

    const cycleLighting = () => {
        const next =
            LIGHTING_CYCLE[(LIGHTING_CYCLE.indexOf(lighting) + 1) % LIGHTING_CYCLE.length];
        setLighting(next);
    };

    const isLightBg = lighting === 'warm-gallery';
    const titleLabel =
        config.title ||
        (config.source === 'preset' ? FLIPBOOK_3D_PRESETS[presetId].label : '3D Model Exhibit');

    // Lightweight preview plate when the page is not currently active (saves WebGL contexts)
    if (!isActive) {
        return (
            <div
                className={`relative w-full h-full flex flex-col items-center justify-center p-4 text-center select-none ${
                    isLightBg ? 'bg-[#efe9dc] text-stone-800' : 'bg-[#1b1a18] text-stone-200'
                } ${className}`}
            >
                <Box size={compact ? 22 : 34} className="text-os-accent mb-2" />
                <p className="font-mono text-xs font-bold truncate max-w-full">{titleLabel}</p>
                <p className="font-mono text-[10px] opacity-65 mt-0.5">Interactive 3D Exhibit</p>
            </div>
        );
    }

    return (
        <div
            onPointerDown={e => e.stopPropagation()}
            onMouseDown={e => e.stopPropagation()}
            onWheel={e => e.stopPropagation()}
            className={`relative w-full h-full overflow-hidden select-none border border-stone-800/40 ${
                isLightBg ? 'bg-[#efe9dc]' : 'bg-[#1b1a18]'
            } ${className}`}
        >
            {/* Dedicated Isolated WebGL Canvas Mount */}
            <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

            {/* Minimal Top-Left Title Plate (unobstructed center, no backdrop-filter over WebGL) */}
            <div className="absolute top-2.5 left-2.5 z-10 pointer-events-none max-w-[75%]">
                <div
                    className={`px-2.5 py-1 border ${
                        isLightBg
                            ? 'bg-[#fdfaf5]/95 border-stone-400 text-stone-900'
                            : 'bg-[#18181b]/90 border-stone-700 text-stone-100'
                    }`}
                >
                    <div className="font-mono text-[11px] font-bold truncate leading-tight">
                        {titleLabel}
                    </div>
                    {!compact && config.caption && (
                        <div className="text-[10px] opacity-75 truncate mt-0.5">
                            {config.caption}
                        </div>
                    )}
                </div>
            </div>

            {/* Loading / Error / Context Lost States */}
            {(isLoadingModel || isResolving) && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#18181b]/85 text-stone-100 font-mono text-xs gap-2">
                    <Loader2 size={22} className="animate-spin text-os-accent" />
                    <span>Loading 3D geometry…</span>
                </div>
            )}

            {(errorMessage || contextLost) && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#18181b]/95 text-stone-200 p-4 text-center font-mono">
                    <AlertTriangle size={22} className="text-os-accent mb-2" />
                    <p className="text-xs font-bold mb-1">
                        {contextLost ? '3D WebGL Context Interrupted' : '3D Exhibit Unavailable'}
                    </p>
                    <p className="text-[11px] text-stone-400 max-w-xs">
                        {errorMessage || 'Turn the page or reload to restore the 3D viewport.'}
                    </p>
                </div>
            )}

            {/* Collapsible Bottom Control Dock (Zero Center Occlusion) */}
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center max-w-[94%]">
                <button
                    type="button"
                    onClick={() => setControlsOpen(prev => !prev)}
                    aria-label={controlsOpen ? 'Hide 3D controls' : 'Show 3D controls'}
                    className="px-2 py-0.5 bg-[#18181b]/90 text-stone-300 hover:text-white border border-stone-700 border-b-0 font-mono text-[9px] flex items-center gap-1 whitespace-nowrap"
                >
                    {controlsOpen ? <ChevronDown size={10} /> : <ChevronUp size={10} />}
                    <span>{controlsOpen ? 'Hide' : '3D Controls'}</span>
                </button>

                {controlsOpen && (
                    <div className="bg-[#18181b]/95 border border-stone-700 px-1.5 py-1 flex items-center gap-1 shadow-md overflow-x-auto max-w-full">
                        <button
                            type="button"
                            onClick={() => apiRef.current?.resetCamera()}
                            title="Reset camera view"
                            className="px-2 py-1 text-[10px] font-mono text-stone-200 hover:bg-stone-800 flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                            <RotateCcw size={11} />
                            {!compact && <span>Reset</span>}
                        </button>
                        <button
                            type="button"
                            onClick={cycleLighting}
                            title="Cycle studio lighting"
                            className="px-2 py-1 text-[10px] font-mono text-stone-200 hover:bg-stone-800 flex items-center gap-1 whitespace-nowrap shrink-0"
                        >
                            <Sun size={11} className="text-os-accent" />
                            <span>{LIGHTING_THEMES[lighting].label}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setAutoRotate(v => !v)}
                            aria-pressed={autoRotate}
                            title="Toggle turntable rotation"
                            className={`px-2 py-1 text-[10px] font-mono flex items-center gap-1 whitespace-nowrap shrink-0 ${
                                autoRotate
                                    ? 'bg-os-accent text-white'
                                    : 'text-stone-300 hover:bg-stone-800'
                            }`}
                        >
                            <RotateCw size={11} />
                            {!compact && <span>Spin</span>}
                        </button>
                        {config.source === 'preset' && (
                            <button
                                type="button"
                                onClick={() => setExploded(v => !v)}
                                aria-pressed={exploded}
                                title="Toggle exploded parts inspection"
                                className={`px-2 py-1 text-[10px] font-mono flex items-center gap-1 whitespace-nowrap shrink-0 ${
                                    exploded
                                        ? 'bg-os-accent text-white'
                                        : 'text-stone-300 hover:bg-stone-800'
                                }`}
                            >
                                <Layers size={11} />
                                {!compact && <span>Explode</span>}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={() => setWireframe(v => !v)}
                            aria-pressed={wireframe}
                            title="Toggle wireframe topology"
                            className={`px-2 py-1 text-[10px] font-mono flex items-center gap-1 whitespace-nowrap shrink-0 ${
                                wireframe
                                    ? 'bg-os-accent text-white'
                                    : 'text-stone-300 hover:bg-stone-800'
                            }`}
                        >
                            <Grid3x3 size={11} />
                            {!compact && <span>Wire</span>}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
};

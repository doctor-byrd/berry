// web/src/app/components/BabylonTest.stories.tsx
//
// DESIGN NOTES — every asset is generated at runtime in JS. Nothing is
// fetched over the network (no Environment HDR presets, no CDN assets,
// no external textures/models/fonts).
//   - Lighting: HemisphericLight + two DirectionalLights + a PointLight accent,
//     plus an in-scene unlit emissive "sun" sphere for visual depth.
//   - Grounding: Procedural GridMaterial (from @babylonjs/materials) + ShadowGenerator.
//   - Motion: Procedural math bobbing/floating + delta-time rotation in onBeforeRenderObservable.
//   - Interaction: Raycasted hover/click handled via ActionManager on the TorusKnot mesh.

import React, { useEffect, useRef } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import {
  Engine,
  Scene,
  ArcRotateCamera,
  Vector3,
  Color3,
  Color4,
  HemisphericLight,
  DirectionalLight,
  PointLight,
  MeshBuilder,
  PBRMaterial,
  StandardMaterial,
  TransformNode,
  ActionManager,
  ExecuteCodeAction,
  ShadowGenerator,
} from '@babylonjs/core';
import { GridMaterial } from '@babylonjs/materials';

// ---------- Tunable props (drive the Controls panel via argTypes) ----------

export interface BabylonTestProps {
  knotColor: string;
  metalness: number;
  roughness: number;
  autoRotate: boolean;
  animate: boolean;
  showGrid: boolean;
  showContactShadows: boolean;
  wireframe: boolean;
}

// ---------- Scene Component ----------

const BabylonScene: React.FC<BabylonTestProps> = (props) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef<BabylonTestProps>(props);
  propsRef.current = props;

  const sceneRefs = useRef<{
    camera?: ArcRotateCamera;
    knotMat?: PBRMaterial;
    ground?: ReturnType<typeof MeshBuilder.CreateGround>;
    shadowGen?: ShadowGenerator;
    isHovered: boolean;
    isActive: boolean;
  }>({ isHovered: false, isActive: false });

  // 1. Initialize Engine, Scene, Lights, and Procedural Meshes once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true });
    const scene = new Scene(engine);
    scene.clearColor = new Color4(0.05, 0.06, 0.09, 1);

    // Camera (equivalent to OrbitControls)
    const camera = new ArcRotateCamera('camera', Math.PI / 2, Math.PI / 2.4, 6.5, Vector3.Zero(), scene);
    camera.attachControl(canvas, true);
    camera.wheelPrecision = 40;
    camera.lowerRadiusLimit = 2.5;
    camera.upperRadiusLimit = 18;
    camera.useAutoRotationBehavior = propsRef.current.autoRotate;
    if (camera.autoRotationBehavior) {
      camera.autoRotationBehavior.idleRotationSpeed = 0.5;
    }

    // Lighting (Hemispheric + 2 Directionals + Point accent)
    const hemiLight = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
    hemiLight.intensity = 0.45;
    hemiLight.groundColor = new Color3(0.1, 0.12, 0.18);

    const keyLight = new DirectionalLight('keyLight', new Vector3(5, -6, 6), scene);
    keyLight.position = new Vector3(-5, 6, -6);
    keyLight.intensity = 1.8;

    const rimLight = new DirectionalLight('rimLight', new Vector3(-4, -3, -5), scene);
    rimLight.intensity = 0.7;
    rimLight.diffuse = new Color3(0.55, 0.75, 1.0);

    const accentLight = new PointLight('accentLight', new Vector3(2.5, 2, 2.5), scene);
    accentLight.intensity = 1.2;
    accentLight.diffuse = new Color3(1.0, 0.82, 0.5);

    // In-scene emissive "sun" (unlit sphere)
    const sun = MeshBuilder.CreateSphere('sun', { diameter: 1.4, segments: 32 }, scene);
    sun.position = new Vector3(-5, 4, -6);
    const sunMat = new StandardMaterial('sunMat', scene);
    sunMat.emissiveColor = Color3.FromHexString('#ffd27a');
    sunMat.disableLighting = true;
    sun.material = sunMat;

    // Ground & Procedural GridMaterial
    const ground = MeshBuilder.CreateGround('ground', { width: 24, height: 24 }, scene);
    ground.position.y = -1.9;
    ground.receiveShadows = true;

    const gridMat = new GridMaterial('gridMat', scene);
    gridMat.majorUnitFrequency = 5;
    gridMat.minorUnitVisibility = 0.35;
    gridMat.gridRatio = 0.5;
    gridMat.backFaceCulling = false;
    gridMat.mainColor = new Color3(0.06, 0.07, 0.11);
    gridMat.lineColor = new Color3(0.28, 0.38, 0.55);
    gridMat.opacity = 0.85;
    ground.material = gridMat;

    // Main Torus Knot
    const knot = MeshBuilder.CreateTorusKnot(
      'torusKnot',
      {
        radius: 1,
        tube: 0.32,
        radialSegments: 220,
        tubularSegments: 36,
        p: 2,
        q: 3,
      },
      scene
    );

    const knotMat = new PBRMaterial('knotMat', scene);
    knotMat.albedoColor = Color3.FromHexString(propsRef.current.knotColor);
    knotMat.metallic = propsRef.current.metalness;
    knotMat.roughness = propsRef.current.roughness;
    knotMat.wireframe = propsRef.current.wireframe;
    knot.material = knotMat;

    // Grounding Shadows
    const shadowGen = new ShadowGenerator(1024, keyLight);
    shadowGen.useBlurExponentialShadowMap = true;
    shadowGen.blurKernel = 16;
    shadowGen.addShadowCaster(knot);

    // Raycasted Pointer Hover & Click Interaction
    knot.actionManager = new ActionManager(scene);

    knot.actionManager.registerAction(
      new ExecuteCodeAction(ActionManager.OnPointerOverTrigger, () => {
        sceneRefs.current.isHovered = true;
        document.body.style.cursor = 'pointer';
        knotMat.emissiveColor = Color3.FromHexString('#223355');
        knot.scaling.setAll(sceneRefs.current.isActive ? 1.25 : 1.1);
      })
    );

    knot.actionManager.registerAction(
      new ExecuteCodeAction(ActionManager.OnPointerOutTrigger, () => {
        sceneRefs.current.isHovered = false;
        sceneRefs.current.isActive = false;
        document.body.style.cursor = 'auto';
        knotMat.emissiveColor = Color3.Black();
        knotMat.albedoColor = Color3.FromHexString(propsRef.current.knotColor);
        knot.scaling.setAll(1);
      })
    );

    knot.actionManager.registerAction(
      new ExecuteCodeAction(ActionManager.OnPickTrigger, () => {
        sceneRefs.current.isActive = !sceneRefs.current.isActive;
        const active = sceneRefs.current.isActive;
        knot.scaling.setAll(active ? 1.25 : sceneRefs.current.isHovered ? 1.1 : 1);
        knotMat.albedoColor = Color3.FromHexString(
          active ? '#ffcf6b' : propsRef.current.knotColor
        );
      })
    );

    // Orbiting Spheres Group
    const orbitGroup = new TransformNode('orbitGroup', scene);
    const orbitPositions = [
      new Vector3(2.6, 0.4, 0),
      new Vector3(-2.6, -0.4, 0),
      new Vector3(0, 0.4, 2.6),
      new Vector3(0, -0.4, -2.6),
    ];
    const orbitColors = ['#f97316', '#22d3ee', '#a78bfa', '#4ade80'];

    orbitPositions.forEach((pos, idx) => {
      const sphere = MeshBuilder.CreateSphere(`orbitSphere_${idx}`, { diameter: 0.36, segments: 24 }, scene);
      sphere.position = pos;
      sphere.parent = orbitGroup;

      const mat = new PBRMaterial(`orbitMat_${idx}`, scene);
      mat.albedoColor = Color3.FromHexString(orbitColors[idx]);
      mat.metallic = 0.1;
      mat.roughness = 0.3;
      sphere.material = mat;
      shadowGen.addShadowCaster(sphere);
    });

    sceneRefs.current = {
      ...sceneRefs.current,
      camera,
      knotMat,
      ground,
      shadowGen,
    };

    // Frame Loop (Float math + Rotation)
    let elapsed = 0;
    scene.onBeforeRenderObservable.add(() => {
      const delta = engine.getDeltaTime() / 1000;
      elapsed += delta;

      orbitGroup.rotation.y = elapsed * 0.35;

      const floatSpeed = sceneRefs.current.isHovered ? 6 : 2;
      knot.position.y = Math.sin(elapsed * floatSpeed) * 0.18;

      if (propsRef.current.animate) {
        knot.rotation.x += delta * 0.4;
        knot.rotation.y += delta * 0.55;
      }
    });

    engine.runRenderLoop(() => {
      scene.render();
    });

    const handleResize = () => engine.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      document.body.style.cursor = 'auto';
      scene.dispose();
      engine.dispose();
    };
  }, []);

  // 2. Reactively sync Storybook Controls changes without re-mounting WebGL
  useEffect(() => {
    const { camera, knotMat, ground, shadowGen, isActive } = sceneRefs.current;
    if (knotMat) {
      knotMat.albedoColor = Color3.FromHexString(isActive ? '#ffcf6b' : props.knotColor);
      knotMat.metallic = props.metalness;
      knotMat.roughness = props.roughness;
      knotMat.wireframe = props.wireframe;
    }
    if (camera) {
      camera.useAutoRotationBehavior = props.autoRotate;
    }
    if (ground) {
      ground.setEnabled(props.showGrid);
      ground.receiveShadows = props.showContactShadows;
    }
    if (shadowGen) {
      shadowGen.setDarkness(props.showContactShadows ? 0.35 : 1.0);
    }
  }, [
    props.knotColor,
    props.metalness,
    props.roughness,
    props.autoRotate,
    props.showGrid,
    props.showContactShadows,
    props.wireframe,
  ]);

  return (
    <div style={{ width: '100%', height: '600px', position: 'relative' }}>
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%', display: 'block', outline: 'none' }}
      />
    </div>
  );
};

// ---------- Storybook Meta & Stories ----------

const meta: Meta<BabylonTestProps> = {
  title: '3D/BabylonTest',
  component: BabylonScene,
  parameters: {
    layout: 'fullscreen',
  },
  argTypes: {
    knotColor: { control: 'color' },
    metalness: { control: { type: 'range', min: 0, max: 1, step: 0.05 } },
    roughness: { control: { type: 'range', min: 0, max: 1, step: 0.05 } },
    autoRotate: { control: 'boolean' },
    animate: { control: 'boolean' },
    showGrid: { control: 'boolean' },
    showContactShadows: { control: 'boolean' },
    wireframe: { control: 'boolean' },
  },
  args: {
    knotColor: '#6366f1',
    metalness: 0.85,
    roughness: 0.2,
    autoRotate: true,
    animate: true,
    showGrid: true,
    showContactShadows: true,
    wireframe: false,
  },
};

export default meta;
type Story = StoryObj<BabylonTestProps>;

export const Default: Story = {};

export const WireframePreview: Story = {
  args: {
    wireframe: true,
    knotColor: '#22d3ee',
    autoRotate: false,
  },
};

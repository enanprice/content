#!/bin/bash
# Rebuild client/three.js: the parts of three.js (MIT) the 3D scene uses, in one self-hosted file.
set -e
D=$(mktemp -d); cd "$D"; npm init -y >/dev/null; npm i three@0.187.0 esbuild@0.25.0 --no-audit --no-fund >/dev/null
cat > in.js <<'J'
export { AnimationMixer, BackSide, Float32BufferAttribute, PointLight, CatmullRomCurve3, TubeGeometry, LoopOnce, LoopRepeat, BufferAttribute, BufferGeometry, CanvasTexture, Color, DepthTexture, DirectionalLight, DoubleSide, DynamicDrawUsage, FogExp2, Group, HalfFloatType, FloatType, UnsignedIntType, HemisphereLight, InstancedBufferAttribute, InstancedMesh, LinearFilter, NearestFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, SRGBColorSpace, NoColorSpace, NoToneMapping, Matrix4, Mesh, MeshBasicMaterial, MeshDepthMaterial, MeshStandardMaterial, MeshPhysicalMaterial, NormalBlending, AdditiveBlending, Object3D, OrthographicCamera, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Points, Quaternion, RawShaderMaterial, RepeatWrapping, RGBADepthPacking, SphereGeometry, CylinderGeometry, BoxGeometry, Scene, ShaderMaterial, Texture, TextureLoader, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget, EquirectangularReflectionMapping, GLSL3, Box3, Euler, MathUtils, ShaderChunk, CircleGeometry, ExtrudeGeometry, IcosahedronGeometry, LatheGeometry, Path, RingGeometry, Shape } from "three";
export { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
export { HDRLoader } from "three/addons/loaders/HDRLoader.js";
export { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
export { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
J
npx esbuild in.js --bundle --minify --format=esm --legal-comments=inline --outfile="$OLDPWD/client/three.js"

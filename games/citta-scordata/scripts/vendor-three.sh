#!/bin/sh
# Rebuilds vendor/three.js: only the three.js exports the game uses, minified.
# usage: scripts/vendor-three.sh <folder whose node_modules holds three and esbuild>
set -e
HERE="$(cd "$(dirname "$0")/.." && pwd)"
{ echo '/* three.js r186 (MIT, https://threejs.org/license), only the parts this game uses. See scripts/vendor-three.sh */'
  echo "export { WebGLRenderer, Scene, PerspectiveCamera, OrthographicCamera, Mesh, Points, Group, BufferGeometry, InstancedBufferGeometry, BufferAttribute, InstancedBufferAttribute, InterleavedBuffer, InstancedInterleavedBuffer, InterleavedBufferAttribute, ShaderMaterial, RawShaderMaterial, DataTexture, CanvasTexture, WebGLRenderTarget, DepthTexture, Texture, Vector2, Vector3, Vector4, Matrix3, Matrix4, Quaternion, Color, Frustum, Sphere, Box3, Plane, NearestFilter, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, ClampToEdgeWrapping, RGBAFormat, RGFormat, RedFormat, FloatType, HalfFloatType, UnsignedByteType, UnsignedShortType, UnsignedIntType, DepthFormat, LessEqualCompare, DynamicDrawUsage, StreamDrawUsage, AdditiveBlending, NormalBlending, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, FrontSide, BackSide, DoubleSide, NoToneMapping, LinearSRGBColorSpace, SRGBColorSpace, GLSL3 } from 'three';"
} > "$1/.cs-three-entry.mjs"
"$1/node_modules/.bin/esbuild" "$1/.cs-three-entry.mjs" --bundle --minify --format=esm --legal-comments=inline --outfile="$HERE/vendor/three.js"
rm "$1/.cs-three-entry.mjs"

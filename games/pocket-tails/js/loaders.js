/* Pocket Tails: thin wrappers over the vendored three.js add-ons (kept in one place so the service worker list stays short). */
import { GLTFLoader } from '../../_vendor/three-addons/GLTFLoader.js';
import * as SkeletonUtils from '../../_vendor/three-addons/SkeletonUtils.js';
export { SkeletonUtils };
const loader = new GLTFLoader();
const cache = new Map();
export function loadGLB(url) { if (!cache.has(url)) cache.set(url, loader.loadAsync(url)); return cache.get(url); }

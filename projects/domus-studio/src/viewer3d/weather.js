/**
 * Domus Studio — Live 3D Cozy Weather & Hearth Smoke Particles.
 * Supports: falling snow, gentle rain streaks, glowing night fireflies,
 * floating spring petals, and rising chimney/hearth smoke from lit fireplaces.
 */

import * as THREE from '../../../../games/_vendor/three.module.js';

export const WEATHER_MODES = [
  { id: 'auto', nameIt: 'Auto', nameEn: 'Auto' },
  { id: 'clear', nameIt: 'Sereno', nameEn: 'Clear' },
  { id: 'rain', nameIt: 'Pioggia', nameEn: 'Rain' },
  { id: 'snow', nameIt: 'Neve', nameEn: 'Snow' },
  { id: 'fireflies', nameIt: 'Lucciole', nameEn: 'Fireflies' },
  { id: 'petals', nameIt: 'Petali', nameEn: 'Petals' }
];

export function createWeatherSystem(scene) {
  const group = new THREE.Group();
  group.name = 'weather_root';
  scene.add(group);

  const COUNT = 420;
  const positions = new Float32Array(COUNT * 3);
  const phases = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 26;
    positions[i * 3 + 1] = Math.random() * 11;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 26;
    phases[i] = Math.random() * Math.PI * 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.14,
    transparent: true,
    opacity: 0.85,
    depthWrite: false
  });

  const points = new THREE.Points(geo, mat);
  points.visible = false;
  group.add(points);

  // Rising soft smoke puffs from lit fireplaces/wood stoves
  const SMOKE_COUNT = 24;
  const smokeGroup = new THREE.Group();
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xede6dc,
    transparent: true,
    opacity: 0.28,
    depthWrite: false
  });
  const smokeGeo = new THREE.SphereGeometry(0.18, 8, 6);
  const smokePuffs = [];
  for (let i = 0; i < SMOKE_COUNT; i++) {
    const m = new THREE.Mesh(smokeGeo, smokeMat.clone());
    m.visible = false;
    smokeGroup.add(m);
    smokePuffs.push({ mesh: m, age: Math.random(), sourceIndex: i });
  }
  group.add(smokeGroup);

  let currentMode = 'clear';
  let center = new THREE.Vector3(5, 0, 4);
  let smokeSources = [];

  function setCenter(vec3) {
    center.copy(vec3);
  }

  function setSmokeSources(list) {
    smokeSources = list || [];
  }

  function setMode(mode) {
    currentMode = mode || 'clear';
    if (currentMode === 'clear') {
      points.visible = false;
      return;
    }
    points.visible = true;
    if (currentMode === 'snow') {
      mat.color.setHex(0xffffff);
      mat.size = 0.18;
      mat.opacity = 0.88;
    } else if (currentMode === 'rain') {
      mat.color.setHex(0xa8cde8);
      mat.size = 0.12;
      mat.opacity = 0.58;
    } else if (currentMode === 'fireflies') {
      mat.color.setHex(0xffe07d);
      mat.size = 0.22;
      mat.opacity = 0.92;
    } else if (currentMode === 'petals') {
      mat.color.setHex(0xf7c2cd);
      mat.size = 0.2;
      mat.opacity = 0.86;
    }
  }

  function update(dt, elapsed) {
    if (points.visible) {
      const arr = geo.attributes.position.array;
      for (let i = 0; i < COUNT; i++) {
        const idx = i * 3;
        const ph = phases[i];
        if (currentMode === 'snow') {
          arr[idx + 1] -= dt * 1.15;
          arr[idx] += Math.sin(elapsed * 0.9 + ph) * dt * 0.4;
          arr[idx + 2] += Math.cos(elapsed * 0.7 + ph) * dt * 0.35;
          if (arr[idx + 1] < 0) arr[idx + 1] = 11;
        } else if (currentMode === 'rain') {
          arr[idx + 1] -= dt * 9.5;
          arr[idx] -= dt * 1.2;
          if (arr[idx + 1] < 0) {
            arr[idx + 1] = 11;
            arr[idx] = (Math.random() - 0.5) * 26;
          }
        } else if (currentMode === 'fireflies') {
          arr[idx] += Math.sin(elapsed * 0.8 + ph) * dt * 0.5;
          arr[idx + 1] += Math.sin(elapsed * 1.3 + ph * 1.7) * dt * 0.3;
          arr[idx + 2] += Math.cos(elapsed * 0.7 + ph) * dt * 0.5;
          if (arr[idx + 1] < 0.3) arr[idx + 1] = 0.5;
          if (arr[idx + 1] > 4.6) arr[idx + 1] = 4.2;
        } else if (currentMode === 'petals') {
          arr[idx + 1] -= dt * 0.9;
          arr[idx] += Math.sin(elapsed * 1.2 + ph) * dt * 0.75;
          arr[idx + 2] += Math.cos(elapsed * 1.0 + ph) * dt * 0.55;
          if (arr[idx + 1] < 0) arr[idx + 1] = 10;
        }
      }
      geo.attributes.position.needsUpdate = true;
      points.position.set(center.x, 0, center.z);
    }

    // Update soft hearth/chimney smoke puffs
    if (smokeSources.length > 0) {
      smokePuffs.forEach((puff, i) => {
        const src = smokeSources[i % smokeSources.length];
        puff.age = (puff.age + dt * 0.34) % 1;
        const t = puff.age;
        puff.mesh.visible = true;
        puff.mesh.position.set(
          src.x + Math.sin(elapsed * 0.9 + i) * 0.12 + t * 0.45,
          src.y + t * 2.1,
          src.z + Math.cos(elapsed * 0.8 + i) * 0.1
        );
        const s = 0.55 + t * 1.5;
        puff.mesh.scale.setScalar(s);
        puff.mesh.material.opacity = (1 - t) * 0.28;
      });
    } else {
      smokePuffs.forEach((puff) => {
        puff.mesh.visible = false;
      });
    }
  }

  return {
    setMode,
    setCenter,
    setSmokeSources,
    update,
    destroy() {
      geo.dispose();
      mat.dispose();
      smokeGeo.dispose();
      smokeMat.dispose();
      scene.remove(group);
    }
  };
}

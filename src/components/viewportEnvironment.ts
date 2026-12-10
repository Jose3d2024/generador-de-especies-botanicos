import * as THREE from 'three';
import { HUMAN_REFERENCE_HEIGHT_M } from '../utils/metricUnits';

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.05, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.68)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCompassRoseTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.46;

  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
  ctx.lineWidth = 2;
  for (let r = 1; r <= 4; r++) {
    const rad = (r / 4) * maxR;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();
  }

  for (let deg = 0; deg < 360; deg += 15) {
    const ang = (deg * Math.PI) / 180;
    const isMajor = deg % 90 === 0;
    const isMed = deg % 45 === 0;
    const rIn = maxR * (isMajor ? 0.91 : isMed ? 0.94 : 0.965);
    ctx.strokeStyle = isMajor ? 'rgba(52, 211, 153, 0.75)' : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = isMajor ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * rIn, cy + Math.sin(ang) * rIn);
    ctx.lineTo(cx + Math.cos(ang) * maxR, cy + Math.sin(ang) * maxR);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - maxR, cy);
  ctx.lineTo(cx + maxR, cy);
  ctx.moveTo(cx, cy - maxR);
  ctx.lineTo(cx, cy + maxR);
  ctx.stroke();

  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = '#34d399';
  ctx.fillText('N', cx, cy - maxR - 24);
  ctx.fillStyle = 'rgba(226, 232, 240, 0.65)';
  ctx.fillText('S', cx, cy + maxR + 24);
  ctx.fillText('E', cx + maxR + 24, cy);
  ctx.fillText('O', cx - maxR - 24, cy);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createHumanScaleReference(): THREE.Group {
  const refGroup = new THREE.Group();
  refGroup.name = 'HumanScaleReference_1_8m';
  const mat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    roughness: 0.4,
    metalness: 0.2,
    transparent: true,
    opacity: 0.78,
  });

  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.88, 10), mat);
  legs.position.y = 0.44;
  refGroup.add(legs);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.62, 10), mat);
  torso.position.y = 1.19;
  refGroup.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), mat);
  head.position.y = HUMAN_REFERENCE_HEIGHT_M - 0.12;
  refGroup.add(head);

  const baseRing = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.32, 24),
    new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide })
  );
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.position.y = 0.02;
  refGroup.add(baseRing);

  refGroup.position.set(2.6, 0, 0.6);
  return refGroup;
}

export function createProceduralBotanicalEnvironment(
  renderer: THREE.WebGLRenderer,
  skyHex = '#9ec5e8',
  groundHex = '#5c6642',
  sunHex = '#fff3db'
): THREE.Texture {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();

  const envScene = new THREE.Scene();

  const skyUpper = new THREE.Mesh(
    new THREE.SphereGeometry(60, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new THREE.MeshBasicMaterial({ color: skyHex, side: THREE.BackSide })
  );
  const groundLower = new THREE.Mesh(
    new THREE.SphereGeometry(60, 32, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
    new THREE.MeshBasicMaterial({ color: groundHex, side: THREE.BackSide })
  );
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(4.5, 16, 16),
    new THREE.MeshBasicMaterial({ color: sunHex })
  );
  sunDisc.position.set(30, 34, 30);

  envScene.add(skyUpper);
  envScene.add(groundLower);
  envScene.add(sunDisc);

  const renderTarget = pmremGenerator.fromScene(envScene, 0.04);

  skyUpper.geometry.dispose();
  (skyUpper.material as THREE.Material).dispose();
  groundLower.geometry.dispose();
  (groundLower.material as THREE.Material).dispose();
  sunDisc.geometry.dispose();
  (sunDisc.material as THREE.Material).dispose();
  pmremGenerator.dispose();

  return renderTarget.texture;
}

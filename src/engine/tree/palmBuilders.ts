import * as THREE from 'three';

import {
  ensureStandardAttributes,
  colorizeGeometryGradient,
} from '../foliageGenerator';

import {
  mergeSafe,
} from '../cactusGenerator';

export function buildPalmFibrousRootBole(
  basePos: THREE.Vector3,
  baseRadius: number,
  rand: () => number,
  agingLevel = 0.5
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];

  const cRootBase = new THREE.Color('#1c1510'); // Cuello oscuro húmedo
  const cRootMid = new THREE.Color('#382b21');
  const cRootTip = new THREE.Color('#635243');  // Puntas más claras tocando el suelo
  const rootCount = Math.round(145 + agingLevel * 35); // ~160 raicillas sinuosas entrelazadas

  for (let i = 0; i < rootCount; i++) {
    const angle = (i / rootCount) * Math.PI * 2 + (rand() - 0.5) * 0.32;
    const hTier = rand(); // 0 = bajas, 1 = altas en el cuello radicular
    const startY = basePos.y + 0.04 + hTier * 0.20; // 0.04 .. 0.24m sobre el suelo
    const startR = baseRadius * (0.82 + hTier * 0.16);

    const p0 = new THREE.Vector3(
      basePos.x + Math.cos(angle) * startR,
      startY,
      basePos.z + Math.sin(angle) * startR
    );

    const reach = baseRadius * (2.15 + (1 - hTier) * 1.15 + rand() * 0.65);
    const sway1 = (rand() - 0.5) * 0.34;
    const sway2 = (rand() - 0.5) * 0.42;

    const r1 = THREE.MathUtils.lerp(startR, reach, 0.34);
    const p1 = new THREE.Vector3(
      basePos.x + Math.cos(angle + sway1) * r1,
      basePos.y + (startY - basePos.y) * 0.65 + (rand() - 0.5) * 0.025,
      basePos.z + Math.sin(angle + sway1) * r1
    );

    const r2 = THREE.MathUtils.lerp(startR, reach, 0.68);
    const p2 = new THREE.Vector3(
      basePos.x + Math.cos(angle + sway2) * r2,
      basePos.y + 0.025 + (startY - basePos.y) * 0.22 + (rand() - 0.5) * 0.02,
      basePos.z + Math.sin(angle + sway2) * r2
    );

    const p3 = new THREE.Vector3(
      basePos.x + Math.cos(angle + sway2 * 1.15) * reach,
      basePos.y - 0.04,
      basePos.z + Math.sin(angle + sway2 * 1.15) * reach
    );

    const pts = [p0, p1, p2, p3];
    const radii = [
      Math.max(0.011, baseRadius * 0.052),
      Math.max(0.008, baseRadius * 0.038),
      Math.max(0.005, baseRadius * 0.022),
      0.002,
    ];
    const cols = [cRootBase, cRootMid, cRootMid, cRootTip];

    const sideDir = new THREE.Vector3(-Math.sin(angle), 0, Math.cos(angle));
    const upDir = new THREE.Vector3(0, 1, 0);
    const baseIdx = positions.length / 3;

    for (let ring = 0; ring < 4; ring++) {
      for (let s = 0; s < 3; s++) {
        const a = (s / 3) * Math.PI * 2 + ring * 0.45;
        const off = sideDir.clone().multiplyScalar(Math.cos(a)).addScaledVector(upDir, Math.sin(a));
        const v = pts[ring].clone().addScaledVector(off, radii[ring]);
        positions.push(v.x, v.y, v.z);
        uvs.push(s / 3, ring / 3);
        colors.push(cols[ring].r, cols[ring].g, cols[ring].b);
      }
    }

    for (let seg = 0; seg < 3; seg++) {
      for (let s = 0; s < 3; s++) {
        const next = (s + 1) % 3;
        const a = baseIdx + seg * 3 + s;
        const b = baseIdx + (seg + 1) * 3 + s;
        const c = baseIdx + (seg + 1) * 3 + next;
        const d = baseIdx + seg * 3 + next;
        indices.push(a, b, c, a, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return ensureStandardAttributes(geo);
}

/**
 * Construye el cogollo fibroso real en la cima del estípite (usa barkMaterial, no foliageMaterial verde):
 * - Transición cónica ajustada al radio real de la cima del tronco (sin escalones).
 * - Vainas foliares en cuña ahusada marrón-tostado (#9c7651 / #63442a).
 * - 12 tiras fibrosas curvas colgando alrededor del capitel.
 * - 2–3 racimos de cocos ovoides verde-oliva/dorado (#a8ad32 / #b89c32) colgando bajo las frondas.
 */
export function buildPalmCrownHeartAndCoconuts(
  topRadius: number,
  rand: () => number,
  isTravelersPalm: boolean
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const cFiberDark = new THREE.Color('#4f3622');
  const cFiberWarm = new THREE.Color('#8f6845');
  const cDryBract = new THREE.Color('#b58b63');
  const cCocoGold = new THREE.Color('#b8b038');
  const cCocoOlive = new THREE.Color('#8a9928');
  const cPeduncle = new THREE.Color('#9e8240');

  // 1. Núcleo cónico ajustado al radio real de la cima del estípite (sin borde saliente)
  const coreH = topRadius * 3.2;
  const coreGeo = new THREE.CylinderGeometry(topRadius * 1.12, topRadius * 0.94, coreH, 14, 4);
  coreGeo.translate(0, -coreH * 0.34, 0);
  const coreNonIdx = ensureStandardAttributes(coreGeo);
  colorizeGeometryGradient(coreNonIdx, cFiberDark, cFiberWarm, rand, 0.10);
  parts.push(coreNonIdx);

  if (!isTravelersPalm) {
    // 2. Vainas de pecíolos en cuña ahusada hacia afuera (sin tapas planas tipo cilindro)
    const bootCount = 14;
    const goldenAngle = 2.39996323;
    for (let i = 0; i < bootCount; i++) {
      const t = i / bootCount;
      const yaw = i * goldenAngle + (rand() - 0.5) * 0.22;
      const bootLen = topRadius * (1.8 + t * 1.2);
      const bootGeo = new THREE.ConeGeometry(topRadius * (0.48 - t * 0.12), bootLen, 5, 2);
      bootGeo.scale(1.0, 1.0, 0.45);
      bootGeo.translate(0, bootLen * 0.42, 0);
      const bootNonIdx = ensureStandardAttributes(bootGeo);
      const bm = new THREE.Matrix4()
        .makeRotationY(yaw)
        .multiply(new THREE.Matrix4().makeTranslation(0, -topRadius * (0.85 - t * 1.05), topRadius * 0.65))
        .multiply(new THREE.Matrix4().makeRotationX(0.45 + t * 0.55));
      bootNonIdx.applyMatrix4(bm);
      colorizeGeometryGradient(bootNonIdx, cFiberDark, cFiberWarm, rand, 0.12);
      parts.push(bootNonIdx);
    }

    // 3. 14 tiras fibrosas secas curvas colgando alrededor del cogollo (estilo foto de referencia)
    const bractCount = 14;
    for (let b = 0; b < bractCount; b++) {
      const yaw = (b / bractCount) * Math.PI * 2 + (rand() - 0.5) * 0.3;
      const segs = 5;
      const totalLen = topRadius * (3.2 + rand() * 2.4);
      const stepL = totalLen / segs;
      const pos: number[] = [];
      const uvs: number[] = [];
      const cols: number[] = [];
      const idx: number[] = [];

      let curY = topRadius * (0.1 + rand() * 0.35);
      let curR = topRadius * (0.95 + rand() * 0.25);
      let outSlope = 0.45 + rand() * 0.45;
      const baseW = topRadius * (0.28 + rand() * 0.16);

      for (let s = 0; s <= segs; s++) {
        const st = s / segs;
        const w = baseW * (1 - st * 0.88) * (0.82 + Math.sin(st * 14.0) * 0.18);
        const col = cFiberWarm.clone().lerp(cDryBract, st);
        pos.push(-w, curY, curR, w, curY, curR);
        uvs.push(0, st, 1, st);
        cols.push(col.r, col.g, col.b, col.r, col.g, col.b);
        if (s < segs) {
          const baseIdx = s * 2;
          idx.push(baseIdx, baseIdx + 1, baseIdx + 3, baseIdx, baseIdx + 3, baseIdx + 2);
        }
        curR += stepL * outSlope * (1 - st * 0.85);
        curY -= stepL * (0.55 + st * 0.65);
        outSlope *= 0.72;
      }

      const bGeo = new THREE.BufferGeometry();
      bGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      bGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      bGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      bGeo.setIndex(idx);
      bGeo.computeVertexNormals();
      const bNonIdx = ensureStandardAttributes(bGeo);
      bNonIdx.applyMatrix4(new THREE.Matrix4().makeRotationY(yaw));
      parts.push(bNonIdx);
    }

    // 4. 3 racimos colgantes con 3 cocos ovoides cada uno (9 cocos verde-oliva/dorado)
    for (let cCluster = 0; cCluster < 3; cCluster++) {
      const clusterYaw = (cCluster / 3) * Math.PI * 2 + 0.55 + (rand() - 0.5) * 0.35;
      const stalkLen = topRadius * 2.2;
      const stalkGeo = new THREE.CylinderGeometry(topRadius * 0.08, topRadius * 0.12, stalkLen, 5, 1);
      stalkGeo.translate(0, -stalkLen * 0.5, 0);
      const stalkNonIdx = ensureStandardAttributes(stalkGeo);
      stalkNonIdx.applyMatrix4(
        new THREE.Matrix4()
          .makeRotationY(clusterYaw)
          .multiply(new THREE.Matrix4().makeTranslation(0, -topRadius * 0.05, topRadius * 0.9))
          .multiply(new THREE.Matrix4().makeRotationX(0.35))
      );
      colorizeGeometryGradient(stalkNonIdx, cFiberDark, cPeduncle, rand, 0.06);
      parts.push(stalkNonIdx);

      for (let n = 0; n < 3; n++) {
        const nutR = topRadius * (0.72 + rand() * 0.18);
        const nutGeo = new THREE.SphereGeometry(nutR, 12, 10);
        nutGeo.scale(0.84, 1.20, 0.84);
        const nutNonIdx = ensureStandardAttributes(nutGeo);
        const nutCol = (cCluster + n) % 2 === 0 ? cCocoGold : cCocoOlive;
        colorizeGeometryGradient(nutNonIdx, cFiberWarm, nutCol, rand, 0.06);

        const nutYaw = clusterYaw + (n - 1) * 0.34;
        const dropY = -topRadius * (0.85 + n * 0.72);
        const outDist = topRadius * (1.65 + (n === 1 ? 0.35 : 0));
        nutNonIdx.applyMatrix4(
          new THREE.Matrix4()
            .makeRotationY(nutYaw)
            .multiply(new THREE.Matrix4().makeTranslation(0, dropY, outDist))
            .multiply(new THREE.Matrix4().makeRotationX(0.25 + rand() * 0.25))
        );
        parts.push(nutNonIdx);
      }
    }
  }

  const merged = mergeSafe(parts);
  parts.forEach((p) => p.dispose());
  return ensureStandardAttributes(merged || new THREE.BufferGeometry());
}

/**
 * Falda densa de hojas secas pajizas colgando bajo cada roseta de Cordyline / Mountain Cabbage
 */
export function buildCabbageDriedSkirt(
  topRadius: number,
  skirtLength: number,
  rand: () => number
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const cStrawDark = new THREE.Color('#785e3a');
  const cStrawMid = new THREE.Color('#a88b5a');
  const cStrawLight = new THREE.Color('#ccb382');
  const leafCount = 42;
  const goldenAngle = 2.39996323;

  for (let i = 0; i < leafCount; i++) {
    const t = i / leafCount;
    const yaw = i * goldenAngle + (rand() - 0.5) * 0.25;
    const yStart = -t * skirtLength * 0.42;
    const len = skirtLength * (0.48 + (1 - t) * 0.42 + rand() * 0.22);
    const wBase = topRadius * (0.42 + rand() * 0.22);

    const segs = 4;
    const stepL = len / segs;
    const pos: number[] = [];
    const uvs: number[] = [];
    const cols: number[] = [];
    const idx: number[] = [];

    let curY = yStart;
    let curR = topRadius * (1.02 + (1 - t) * 0.35);
    let flare = 0.28 + rand() * 0.24;

    for (let s = 0; s <= segs; s++) {
      const st = s / segs;
      const w = wBase * (1 - st * 0.88);
      const col = cStrawDark.clone().lerp(s % 2 === 0 ? cStrawMid : cStrawLight, st);
      pos.push(-w, curY, curR, w, curY, curR);
      uvs.push(0, st, 1, st);
      cols.push(col.r, col.g, col.b, col.r, col.g, col.b);
      if (s < segs) {
        const baseIdx = s * 2;
        idx.push(baseIdx, baseIdx + 1, baseIdx + 3, baseIdx, baseIdx + 3, baseIdx + 2);
      }
      curR += stepL * flare * (1 - st * 0.75);
      curY -= stepL * 0.92;
      flare *= 0.65;
    }

    const lGeo = new THREE.BufferGeometry();
    lGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    lGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    lGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    lGeo.setIndex(idx);
    lGeo.computeVertexNormals();
    const lNonIdx = ensureStandardAttributes(lGeo);
    lNonIdx.applyMatrix4(new THREE.Matrix4().makeRotationY(yaw));
    parts.push(lNonIdx);
  }

  const merged = mergeSafe(parts);
  parts.forEach((p) => p.dispose());
  return ensureStandardAttributes(merged || new THREE.BufferGeometry());
}

/**
 * Capitel en "piña" de pecíolos podados + grandes racimos colgantes de dátiles naranja-ámbar (Phoenix)
 */
export function buildDatePalmCrownCollar(
  topRadius: number,
  rand: () => number
): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const cStubDark = new THREE.Color('#4a3827');
  const cStubWarm = new THREE.Color('#7d6142');
  const cStalk = new THREE.Color('#d49a2a');

  // 1. Piña engrosada de tocones de pecíolos podados en rombo bajo la corona
  const stubCount = 26;
  const goldenAngle = 2.39996323;
  for (let i = 0; i < stubCount; i++) {
    const t = i / stubCount;
    const yaw = i * goldenAngle + (rand() - 0.5) * 0.15;
    const yOff = -topRadius * 2.2 + t * topRadius * 2.0;
    const stubGeo = new THREE.ConeGeometry(topRadius * 0.36, topRadius * 0.72, 4, 1);
    stubGeo.rotateZ(Math.PI * 0.25);
    const stubNonIdx = ensureStandardAttributes(stubGeo);
    stubNonIdx.applyMatrix4(
      new THREE.Matrix4()
        .makeRotationY(yaw)
        .multiply(new THREE.Matrix4().makeTranslation(0, yOff, topRadius * 0.92))
        .multiply(new THREE.Matrix4().makeRotationX(0.62))
    );
    colorizeGeometryGradient(stubNonIdx, cStubDark, cStubWarm, rand, 0.10);
    parts.push(stubNonIdx);
  }

  // 2. 5 largos pedúnculos curvos amarillo-dorado con escobillas de dátiles diminutos (estilo foto real)
  const cDateGold = new THREE.Color('#f5b81a');
  const cDateAmber = new THREE.Color('#e08a12');
  const cStrand = new THREE.Color('#e3b42b');

  for (let c = 0; c < 5; c++) {
    const yaw = (c / 5) * Math.PI * 2 + 0.35 + (rand() - 0.5) * 0.3;
    const dirX = Math.cos(yaw);
    const dirZ = Math.sin(yaw);

    // Pedúnculo largo arqueado que sale de la axila y cuelga separado del tronco
    const stalkSegs = 6;
    const stalkPts: THREE.Vector3[] = [];
    const stalkRadii: number[] = [];
    const cur = new THREE.Vector3(dirX * topRadius * 0.65, topRadius * 0.15, dirZ * topRadius * 0.65);
    const step = topRadius * 0.68;

    for (let s = 0; s <= stalkSegs; s++) {
      const st = s / stalkSegs;
      stalkPts.push(cur.clone());
      stalkRadii.push(topRadius * (0.075 - st * 0.03));
      const outW = (1.0 - st * 0.72) * 0.72;
      const downW = 0.25 + st * 0.95;
      cur.x += dirX * step * outW;
      cur.z += dirZ * step * outW;
      cur.y -= step * downW;
    }

    for (let s = 0; s < stalkSegs; s++) {
      const pA = stalkPts[s];
      const pB = stalkPts[s + 1];
      const segVec = new THREE.Vector3().subVectors(pB, pA);
      const segLen = segVec.length();
      const segGeo = new THREE.CylinderGeometry(stalkRadii[s + 1], stalkRadii[s], segLen * 1.05, 5, 1);
      segGeo.translate(0, segLen * 0.5, 0);
      const segNonIdx = ensureStandardAttributes(segGeo);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), segVec.clone().normalize());
      segNonIdx.applyMatrix4(new THREE.Matrix4().compose(pA, q, new THREE.Vector3(1, 1, 1)));
      colorizeGeometryGradient(segNonIdx, cStalk, cStrand, rand, 0.05);
      parts.push(segNonIdx);
    }

    // Escobilla de 10 hilos colgantes llenos de dátiles pequeños (~2cm)
    const tipOrigin = stalkPts[stalkPts.length - 1];
    const strandCount = 10;
    for (let st = 0; st < strandCount; st++) {
      const sAng = yaw + (st / (strandCount - 1) - 0.5) * 1.5;
      const spreadR = topRadius * (0.35 + rand() * 0.45);
      const dropH = topRadius * (1.25 + rand() * 0.55);

      const sEnd = new THREE.Vector3(
        tipOrigin.x + Math.cos(sAng) * spreadR,
        tipOrigin.y - dropH,
        tipOrigin.z + Math.sin(sAng) * spreadR
      );
      const sVec = new THREE.Vector3().subVectors(sEnd, tipOrigin);
      const sLen = sVec.length();
      const sGeo = new THREE.CylinderGeometry(topRadius * 0.014, topRadius * 0.022, sLen, 4, 1);
      sGeo.translate(0, sLen * 0.5, 0);
      const sNonIdx = ensureStandardAttributes(sGeo);
      const sq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), sVec.clone().normalize());
      sNonIdx.applyMatrix4(new THREE.Matrix4().compose(tipOrigin, sq, new THREE.Vector3(1, 1, 1)));
      colorizeGeometryGradient(sNonIdx, cStrand, cDateAmber, rand, 0.05);
      parts.push(sNonIdx);

      // 5 dátiles diminutos por cada hilo (50 por racimo = 250 dátiles diminutos dorados)
      for (let d = 0; d < 5; d++) {
        const dt = 0.28 + (d / 4) * 0.70;
        const dPos = tipOrigin.clone().lerp(sEnd, dt);
        const dateGeo = new THREE.SphereGeometry(topRadius * (0.044 + rand() * 0.014), 5, 4);
        dateGeo.scale(0.82, 1.35, 0.82);
        const dateNonIdx = ensureStandardAttributes(dateGeo);
        dateNonIdx.applyMatrix4(
          new THREE.Matrix4().makeTranslation(
            dPos.x + (rand() - 0.5) * topRadius * 0.06,
            dPos.y,
            dPos.z + (rand() - 0.5) * topRadius * 0.06
          )
        );
        colorizeGeometryGradient(dateNonIdx, cDateAmber, cDateGold, rand, 0.08);
        parts.push(dateNonIdx);
      }
    }
  }

  const merged = mergeSafe(parts);
  parts.forEach((p) => p.dispose());
  return ensureStandardAttributes(merged || new THREE.BufferGeometry());
}

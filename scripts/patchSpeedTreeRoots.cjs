const fs = require('fs');
const f = 'C:/Users/josei/antigravity/generador de especies botanicos/src/engine/sculptTreeBuilder.ts';
let c = fs.readFileSync(f, 'utf8');
const crlf = c.includes('\r\n');
c = c.replace(/\r\n/g, '\n');

function rep(a, b) {
  if (!c.includes(a)) {
    console.error('NOT FOUND:\n', a.slice(0, 140));
    process.exit(1);
  }
  c = c.replace(a, b);
}

// 1. Deeper valley carving under the trunk so the trunk visibly splits into roots (no flat drum!)
rep(
`  // Cresta cóncava saliente sobre cada raíz (+0.74 * baseRadius en la base, suavizando el ángulo superior)
  // y valle cóncavo hundido entre raíces (-0.42 * baseRadius).
  const crestDisp = maxLobe * 0.74 * crestFalloff;
  const valleyDisp = (1.0 - maxLobe) * 0.42 * valleyFalloff;
  return baseRadius * (crestDisp - valleyDisp);`,
`  // Cresta cóncava saliente sobre cada raíz (+0.68 * baseRadius) y valle profundo entre raíces (-0.56 * baseRadius)
  // para que el fuste se divida orgánicamente en raíces sin mostrar un cilindro plano entre ellas.
  const crestDisp = maxLobe * 0.68 * crestFalloff;
  const valleyDisp = (1.0 - maxLobe) * 0.56 * valleyFalloff;
  return baseRadius * (crestDisp - valleyDisp);`
);

// 2. Replace buildWeldedRootExtensions with True SpeedTree 3-Level Recursive Gnarled Root Generator
const startMarker = `export function buildWeldedRootExtensions(`;
const endMarker = `/**\n * SpeedTree-style Curvature-Adaptive Longitudinal Ring Sampling:`;
const idxStart = c.indexOf(startMarker);
const idxEnd = c.indexOf(endMarker);
if (idxStart < 0 || idxEnd < 0) {
  console.error('Could not locate buildWeldedRootExtensions bounds!');
  process.exit(1);
}

const newRootGenerator = `export function buildWeldedRootExtensions(
  baseOrigin: THREE.Vector3,
  baseRadius: number,
  specs: RootButtressSpec[],
  buildTubeFn: (pts: THREE.Vector3[], opts: RealisticWoodLimbOptions) => THREE.BufferGeometry,
  rand: () => number,
  thicknessMult = 1.0,
  agingLevel = 0,
  tubularSegs = 14,
  radialSegs = 8,
  tubeStyle: WeldedRootTubeStyle = {
    colBaseHex: '#4f3524',
    colSecondaryHex: '#75573e',
    roughnessAmt: 0.85,
    barkType: 'fissured',
  }
): THREE.BufferGeometry[] {
  const rootGeos: THREE.BufferGeometry[] = [];
  const effThick = THREE.MathUtils.clamp(thicknessMult, 0.3, 2.5);
  const { colBaseHex, colSecondaryHex, roughnessAmt, barkType } = tubeStyle;
  const maxRootLevel = tubularSegs >= 14 ? 2 : 1; // 3 niveles (0, 1, 2) en High/Ultra, 2 en Low

  /**
   * Generador recursivo de raíces estilo SpeedTree (Niveles 0 -> 1 -> 2):
   * - Gnarl angular orgánico en 3D (torsión y cambios de dirección naturales por segmento)
   * - Geotropismo descendente progresivo (las raíces caen en 3D hacia el suelo en lugar de correr planas)
   * - Bifurcaciones secundarias y raicillas terminales finas
   */
  const growRecursiveRoot = (
    originPt: THREE.Vector3,
    initDir: THREE.Vector3,
    rStart: number,
    totalLen: number,
    level: number,
    parentAxis: THREE.Vector3,
    parentWeldRadius: number
  ) => {
    const steps = level === 0 ? 8 : level === 1 ? 6 : 4;
    const stepLen = totalLen / steps;
    const pts: THREE.Vector3[] = [originPt.clone()];
    const curPos = originPt.clone();
    const curDir = initDir.clone().normalize();

    // Fuerza de gnarl orgánico (mayor en niveles finos y árboles más viejos)
    const gnarlStrength = (level === 0 ? 0.28 : level === 1 ? 0.38 : 0.46) * (1.0 + agingLevel * 0.40);
    let wanderSign = rand() > 0.5 ? 1 : -1;

    for (let k = 1; k <= steps; k++) {
      const t = k / steps;
      const horiz = new THREE.Vector3(curDir.x, 0, curDir.z);
      if (horiz.lengthSq() < 1e-5) horiz.set(1, 0, 0);
      horiz.normalize();
      const perp = new THREE.Vector3(-horiz.z, 0, horiz.x);

      // Cambio de dirección orgánico tipo SpeedTree Gnarl (curvas en S asimétricas + quiebros suaves)
      if (rand() < 0.42) wanderSign = -wanderSign;
      const yawJitter = (wanderSign * (0.25 + rand() * 0.55) + (rand() - 0.5) * 0.35) * gnarlStrength;
      curDir.addScaledVector(perp, yawJitter);

      // Geotropismo descendente progresivo:
      // Al inicio (t < 0.35) sigue la pendiente cóncava natural desde el tronco/madre;
      // luego baja en arco orgánico hacia y <= 0 y se clava en la tierra con pequeñas ondas.
      if (level === 0) {
        if (t < 0.38) {
          curDir.y = THREE.MathUtils.lerp(curDir.y, -0.52, 0.36);
        } else if (t < 0.72) {
          const surfaceWave = (rand() - 0.52) * 0.24;
          curDir.y = THREE.MathUtils.lerp(curDir.y, -0.22 + surfaceWave, 0.42);
        } else {
          curDir.y = THREE.MathUtils.lerp(curDir.y, -0.45, 0.48);
        }
      } else {
        // Secundarias y raicillas: caen decididamente en 3D con torsión irregular
        const dropBias = level === 1 ? -0.42 : -0.55;
        curDir.y = THREE.MathUtils.lerp(curDir.y, dropBias + (rand() - 0.5) * 0.22, 0.45);
      }

      curDir.normalize();
      curPos.addScaledVector(curDir, stepLen * (0.86 + rand() * 0.28));

      // Evitar que las puntas vuelvan a subir por encima de su punto anterior cerca del suelo
      if (t > 0.55 && curPos.y > pts[pts.length - 1].y + 0.015) {
        curPos.y = pts[pts.length - 1].y - 0.01;
      }
      pts.push(curPos.clone());
    }

    const rEnd = Math.max(0.0025, rStart * (level === 0 ? 0.06 : level === 1 ? 0.05 : 0.04));
    const rootRadii = buildRootRadiusProfile(rStart, rEnd, Math.max(6, steps + 2));
    const segsTubular =
      level === 0
        ? Math.max(14, Math.min(22, Math.round(tubularSegs * 0.95)))
        : level === 1
        ? Math.max(9, Math.min(14, Math.round(tubularSegs * 0.62)))
        : 6;
    const segsRadial =
      level === 0
        ? Math.max(9, Math.min(12, radialSegs))
        : level === 1
        ? Math.max(7, Math.min(9, radialSegs - 2))
        : 5;

    const rootGeo = buildTubeFn(pts, {
      rStart,
      rEnd,
      customRadii: rootRadii,
      tubularSegs: segsTubular,
      radialSegs: segsRadial,
      roughnessAmt: roughnessAmt * (level === 0 ? 1.15 : 1.05),
      colBaseHex,
      colSecondaryHex,
      isTrunk: false,
      isRoot: true,
      hasParentCollar: false,
      parentRadius: parentWeldRadius,
      maxParentRadius: parentWeldRadius * 0.96,
      rand,
      barkType,
    });

    applySpeedTreeWeldNormalBlend(
      rootGeo,
      originPt,
      parentWeldRadius * (level === 0 ? 1.50 : 1.40),
      parentAxis
    );
    rootGeos.push(rootGeo);

    // Recursión hacia niveles hijos (Nivel 0 -> 1 -> 2)
    if (level < maxRootLevel && rStart > 0.012 && totalLen > 0.22) {
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
      const childCount =
        level === 0
          ? 2 + (rand() < 0.65 ? 1 : 0) // 2 a 3 secundarias por cada raíz primaria
          : 1 + (rand() < 0.55 ? 1 : 0); // 1 a 2 raicillas terminales por cada secundaria

      let sideSign = rand() > 0.5 ? 1 : -1;
      for (let cIdx = 0; cIdx < childCount; cIdx++) {
        const forkT =
          level === 0
            ? THREE.MathUtils.clamp(0.24 + (cIdx / Math.max(1, childCount)) * 0.44 + (rand() - 0.5) * 0.08, 0.22, 0.72)
            : THREE.MathUtils.clamp(0.32 + (cIdx / Math.max(1, childCount)) * 0.42 + (rand() - 0.5) * 0.08, 0.28, 0.76);

        const forkPt = curve.getPointAt(forkT);
        const forkTan = curve.getTangentAt(forkT).normalize();
        const forkR = sampleRootRadiusProfile(rootRadii, forkT);
        if (forkR < 0.008) continue;

        const horizTan = new THREE.Vector3(forkTan.x, 0, forkTan.z);
        if (horizTan.lengthSq() < 1e-5) horizTan.set(1, 0, 0);
        horizTan.normalize();
        const sideVec = new THREE.Vector3(-horizTan.z, 0, horizTan.x).multiplyScalar(sideSign);
        sideSign = -sideSign;

        // Dirección divergente tipo horquilla de rama invertida (28°–52° lateral + caída hacia abajo)
        const diverge = 0.48 + rand() * 0.42;
        const childDir = forkTan
          .clone()
          .multiplyScalar(0.85)
          .addScaledVector(sideVec, diverge);
        childDir.y = Math.min(-0.22, forkTan.y - (0.14 + rand() * 0.22));
        childDir.normalize();

        const childR = Math.max(0.006, forkR * (0.58 + rand() * 0.14));
        const childLen = totalLen * (level === 0 ? 0.46 + rand() * 0.18 : 0.42 + rand() * 0.20);

        growRecursiveRoot(
          forkPt,
          childDir,
          childR,
          childLen,
          level + 1,
          forkTan,
          forkR
        );
      }
    }
  };

  for (const s of specs) {
    const dirX = Math.cos(s.angleRad);
    const dirZ = Math.sin(s.angleRad);
    const attachY = Math.max(0.08, s.startHeight * (0.78 + s.strength * 0.25));
    const buttressAtBase = evaluateTrunkButtressDeformation(0.02, s.angleRad, baseRadius, specs);
    const emergeR = baseRadius * 0.90 + buttressAtBase * 0.90;

    // Nace dentro del núcleo inferior del fuste y sale en diagonal descendente (~40°)
    const originPt = new THREE.Vector3(
      baseOrigin.x + dirX * (baseRadius * 0.16),
      baseOrigin.y + attachY * 1.18,
      baseOrigin.z + dirZ * (baseRadius * 0.16)
    );
    const initDir = new THREE.Vector3(
      dirX * 0.78,
      -0.62 - rand() * 0.14,
      dirZ * 0.78
    ).normalize();

    const rOuter = Math.max(
      0.036,
      Math.min(baseRadius * 0.46, emergeR * 0.44) * Math.min(1.18, s.strength) * effThick
    );
    const primaryLen = Math.max(baseRadius * 1.8, emergeR + s.reachRadius * 1.05);

    growRecursiveRoot(
      originPt,
      initDir,
      rOuter,
      primaryLen,
      0,
      new THREE.Vector3(0, 1, 0),
      emergeR
    );
  }

  return rootGeos;
}

`;

c = c.slice(0, idxStart) + newRootGenerator + c.slice(idxEnd);

// 3. Add rich SpeedTree underside arch AO on roots so undersides of root arches have natural 3D shadow depth
rep(
`        if (opts.isRoot) {
          // Misma corteza que el tronco en el nacimiento (t < 0.32 -> 1.0 sin costura),
          // oscureciendo suavemente solo en la parte baja que toca la tierra.
          const soilBlend = THREE.MathUtils.smoothstep(t, 0.28, 0.85);
          const rootTintR = THREE.MathUtils.lerp(1.0, 0.84, soilBlend);
          const rootTintG = THREE.MathUtils.lerp(1.0, 0.80, soilBlend);
          const rootTintB = THREE.MathUtils.lerp(1.0, 0.74, soilBlend);
          tmpCol.multiply(new THREE.Color(rootTintR, rootTintG, rootTintB));
        }`,
`        if (opts.isRoot) {
          // Misma corteza que el tronco en la cara superior del arranque (cero costura),
          // con oclusión ambiental (AO) real en la cara inferior de los arcos (estilo SpeedTree)
          // y ligero tono terroso al acercarse a las puntas enterradas.
          const undersideAO = radialDir.y < 0 ? 1.0 + radialDir.y * 0.36 : 1.0;
          const soilBlend = THREE.MathUtils.smoothstep(t, 0.30, 0.88);
          const rootTintR = THREE.MathUtils.lerp(1.0, 0.82, soilBlend) * undersideAO;
          const rootTintG = THREE.MathUtils.lerp(1.0, 0.78, soilBlend) * undersideAO;
          const rootTintB = THREE.MathUtils.lerp(1.0, 0.72, soilBlend) * undersideAO;
          tmpCol.multiply(new THREE.Color(rootTintR, rootTintG, rootTintB));
        }`
);

if (crlf) c = c.replace(/\n/g, '\r\n');
fs.writeFileSync(f, c, 'utf8');
console.log('Patched SpeedTree 3-level recursive roots successfully!');

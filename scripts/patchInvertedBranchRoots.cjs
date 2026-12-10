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

// 1. Shorter, thicker, inverted-branch root specs
rep(
`    const startHeight = baseRadius * (0.25 + rand() * 0.85);
    // Las raíces son más cortas que las ramas, pero lo suficientemente largas para leerse como ramas.
    const reachRadius = Math.max(
      0.65,
      baseRadius * (1.65 + rootSpread * 1.85) * (0.90 + rand() * 0.32)
    );`,
`    // Altura de nacimiento escalonada en el tramo inferior del tronco (como ramas invertidas)
    const startHeight = baseRadius * (0.45 + rand() * 0.65);
    // Raíces más cortas y compactas que las ramas de la copa, pero gruesas y musculosas
    const reachRadius = Math.max(
      0.48,
      baseRadius * (1.20 + rootSpread * 1.15) * (0.85 + rand() * 0.30)
    );`
);

// 2. Steeper natural taper profile for inverted-branch roots (thick at collar -> sharp pointed tip)
rep(
`function buildRootRadiusProfile(rStart: number, rEnd: number, count: number): number[] {
  const radii: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = count <= 1 ? 1 : i / (count - 1);
    const taper = THREE.MathUtils.smoothstep(t, 0.35, 1.0);
    const r = THREE.MathUtils.lerp(rStart, rEnd, Math.pow(taper, 1.40));
    const basalSwell =
      1.0 + 0.08 * Math.sin(Math.PI * THREE.MathUtils.clamp((t - 0.05) / 0.50, 0, 1));
    radii.push(Math.max(0.004, r * basalSwell));
  }
  return radii;
}`,
`function buildRootRadiusProfile(rStart: number, rEnd: number, count: number): number[] {
  const radii: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = count <= 1 ? 1 : i / (count - 1);
    // Grosor máximo en el collar del tronco que se afina progresivamente como una rama invertida
    const taper = Math.pow(t, 0.85);
    const r = THREE.MathUtils.lerp(rStart * 1.12, rEnd, taper);
    radii.push(Math.max(0.003, r));
  }
  return radii;
}`
);

// 3. Inverted-branch sweeping downward trajectory + thicker primary root + downward bifurcations
rep(
`    // P0: anclado DENTRO del fuste para evitar cualquier grieta o desprendimiento en la unión
    const p0 = new THREE.Vector3(
      baseOrigin.x + dirX * (baseRadius * 0.36),
      baseOrigin.y + attachY * 1.08,
      baseOrigin.z + dirZ * (baseRadius * 0.36)
    );

    // P1: emerge suavemente a través de la cresta del contrafuerte formando el cuello de raíz
    const p1 = new THREE.Vector3(
      baseOrigin.x + dirX * (emergeR * 0.96),
      baseOrigin.y + attachY * 0.72,
      baseOrigin.z + dirZ * (emergeR * 0.96)
    );

    // P2: rodilla exterior que cae al suelo (el "hombro" de la raíz)
    const d2 = emergeR + baseRadius * 0.56;
    const p2 = new THREE.Vector3(
      baseOrigin.x + dirX * d2 + perpX * (gnarlWave * 0.28),
      baseOrigin.y + Math.max(0.06, attachY * 0.30),
      baseOrigin.z + dirZ * d2 + perpZ * (gnarlWave * 0.28)
    );

    // P3: primer serpenteo lateral a ras de suelo
    const d3 = emergeR + s.reachRadius * 0.45;
    const p3 = new THREE.Vector3(
      baseOrigin.x + dirX * d3 - perpX * (gnarlWave * 0.85),
      baseOrigin.y + 0.018 + Math.abs(Math.sin(s.angleRad * 2.5)) * 0.012,
      baseOrigin.z + dirZ * d3 - perpZ * (gnarlWave * 0.85)
    );

    // P4: segundo giro; el lomo asoma sobre la hierba
    const d4 = emergeR + s.reachRadius * 0.78;
    const p4 = new THREE.Vector3(
      baseOrigin.x + dirX * d4 + perpX * (gnarlWave * 1.10 + s.spreadAngle * d4 * 0.20),
      baseOrigin.y - 0.010 + Math.cos(s.angleRad * 3.1) * 0.008,
      baseOrigin.z + dirZ * d4 + perpZ * (gnarlWave * 1.10 + s.spreadAngle * d4 * 0.20)
    );

    // P5: se sumerge gradualmente en la tierra
    const d5 = emergeR + s.reachRadius * 0.95;
    const p5 = new THREE.Vector3(
      baseOrigin.x + dirX * d5 + perpX * (gnarlWave * 0.35 + s.spreadAngle * d5 * 0.30),
      baseOrigin.y - 0.050,
      baseOrigin.z + dirZ * d5 + perpZ * (gnarlWave * 0.35 + s.spreadAngle * d5 * 0.30)
    );

    // P6: punta ahusada enterrada 9 cm bajo el plano del suelo
    const d6 = emergeR + s.reachRadius * 1.15;
    const p6 = new THREE.Vector3(
      baseOrigin.x + dirX * d6 + perpX * (s.spreadAngle * d6 * 0.36),
      baseOrigin.y - 0.090,
      baseOrigin.z + dirZ * d6 + perpZ * (s.spreadAngle * d6 * 0.36)
    );

    const rootPts = [p0, p1, p2, p3, p4, p5, p6];
    const rootCurve = new THREE.CatmullRomCurve3(rootPts, false, 'centripetal', 0.5);

    // Radio ~40% del fuste, con perfil que conserva el grosor durante la primera mitad
    // (cordón carnoso) y se afina suavemente hacia la punta enterrada.
    const rOuter = Math.max(
      0.030,
      Math.min(baseRadius * 0.34, emergeR * 0.34) * s.strength * effThick
    );
    const rEnd = Math.max(0.005, rOuter * 0.08);`,
`    // P0: nace alto dentro del tronco con tangente descendente (como el tronco abriéndose en ramas invertidas)
    const p0 = new THREE.Vector3(
      baseOrigin.x + dirX * (baseRadius * 0.24),
      baseOrigin.y + attachY * 1.38,
      baseOrigin.z + dirZ * (baseRadius * 0.24)
    );

    // P1: sale en arco descendente fundiéndose con el contrafuerte del fuste
    const p1 = new THREE.Vector3(
      baseOrigin.x + dirX * (emergeR * 0.90),
      baseOrigin.y + attachY * 0.80,
      baseOrigin.z + dirZ * (emergeR * 0.90)
    );

    // P2: arco musculoso hacia afuera y abajo (hombro de raíz gruesa)
    const d2 = emergeR + s.reachRadius * 0.26;
    const p2 = new THREE.Vector3(
      baseOrigin.x + dirX * d2 + perpX * (gnarlWave * 0.26),
      baseOrigin.y + Math.max(0.05, attachY * 0.34),
      baseOrigin.z + dirZ * d2 + perpZ * (gnarlWave * 0.26)
    );

    // P3: serpenteo orgánico bajando hacia el suelo (siempre descendente, nunca hacia arriba)
    const d3 = emergeR + s.reachRadius * 0.54;
    const p3 = new THREE.Vector3(
      baseOrigin.x + dirX * d3 - perpX * (gnarlWave * 0.62),
      baseOrigin.y + 0.015,
      baseOrigin.z + dirZ * d3 - perpZ * (gnarlWave * 0.62)
    );

    // P4: se clava y afina suavemente bajo la superficie
    const d4 = emergeR + s.reachRadius * 0.80;
    const p4 = new THREE.Vector3(
      baseOrigin.x + dirX * d4 + perpX * (gnarlWave * 0.45 + s.spreadAngle * d4 * 0.22),
      baseOrigin.y - 0.055,
      baseOrigin.z + dirZ * d4 + perpZ * (gnarlWave * 0.45 + s.spreadAngle * d4 * 0.22)
    );

    // P5: punta fina ahusada enterrada limpiamente bajo el terreno
    const d5 = emergeR + s.reachRadius * 1.02;
    const p5 = new THREE.Vector3(
      baseOrigin.x + dirX * d5 + perpX * (s.spreadAngle * d5 * 0.30),
      baseOrigin.y - 0.145,
      baseOrigin.z + dirZ * d5 + perpZ * (s.spreadAngle * d5 * 0.30)
    );

    const rootPts = [p0, p1, p2, p3, p4, p5];
    const rootCurve = new THREE.CatmullRomCurve3(rootPts, false, 'centripetal', 0.5);

    // Raíz primaria gruesa en la base (~55-65% del radio del fuste), afinándose como rama invertida
    const rOuter = Math.max(
      0.042,
      Math.min(baseRadius * 0.60, emergeR * 0.55) * s.strength * effThick
    );
    const rEnd = Math.max(0.004, rOuter * 0.04);`
);

// 4. Fix sub-roots so they arch smoothly DOWNWARD like inverted secondary branches (never floating upward like claws!)
rep(
`      // Nace en el eje del cordón padre: el primer anillo queda oculto dentro de él.
      const sp0 = forkPt.clone();
      const sp1 = forkPt
        .clone()
        .addScaledVector(subDir, subLen * 0.26)
        .addScaledVector(sideDir, forkR * 0.25);
      sp1.y = Math.max(0.025, forkPt.y - 0.01);
      const sp2 = forkPt
        .clone()
        .addScaledVector(subDir, subLen * 0.54)
        .addScaledVector(subPerp, side * subLen * 0.05);
      sp2.y = 0.010 + Math.sin(s.angleRad * 3.7 + side) * 0.010;
      const sp3 = forkPt
        .clone()
        .addScaledVector(subDir, subLen * 0.80)
        .addScaledVector(subPerp, side * subLen * 0.03);
      sp3.y = -0.020;
      const sp4 = forkPt.clone().addScaledVector(subDir, subLen);
      sp4.y = -0.06;

      const subRStart = Math.max(0.010, forkR * 0.48);`,
`      // Nace dentro del eje de la raíz madre y se abre en curva DESCENDENTE hacia el suelo
      const sp0 = forkPt.clone();
      const startY = forkPt.y;
      const sp1 = forkPt
        .clone()
        .addScaledVector(subDir, subLen * 0.28)
        .addScaledVector(sideDir, forkR * 0.22);
      sp1.y = startY - Math.max(0.015, Math.abs(startY) * 0.28);
      const sp2 = forkPt
        .clone()
        .addScaledVector(subDir, subLen * 0.58)
        .addScaledVector(subPerp, side * subLen * 0.08);
      sp2.y = Math.min(sp1.y - 0.02, -0.015);
      const sp3 = forkPt
        .clone()
        .addScaledVector(subDir, subLen * 0.84)
        .addScaledVector(subPerp, side * subLen * 0.04);
      sp3.y = Math.min(sp2.y - 0.035, -0.065);
      const sp4 = forkPt.clone().addScaledVector(subDir, subLen);
      sp4.y = Math.min(sp3.y - 0.05, -0.13);

      const subRStart = Math.max(0.014, forkR * 0.62);`
);

rep(
`    if (s.strength > 0.60 && s.reachRadius > baseRadius * 1.0) {
      addSubRoot(0.44 + rand() * 0.10, rand() > 0.5 ? 1 : -1, 0.62 + rand() * 0.22, 10);
    }
    if (s.strength > 0.98 && s.reachRadius > baseRadius * 1.25) {
      addSubRoot(0.58 + rand() * 0.12, rand() > 0.5 ? 1 : -1, 0.40 + rand() * 0.16, 8);
    }`,
`    if (s.strength > 0.55 && s.reachRadius > baseRadius * 0.85) {
      const s1 = rand() > 0.5 ? 1 : -1;
      addSubRoot(0.36 + rand() * 0.10, s1, 0.44 + rand() * 0.16, 8);
      if (s.strength > 0.90) {
        addSubRoot(0.50 + rand() * 0.10, -s1, 0.34 + rand() * 0.14, 7);
      }
    }`
);

// 5. Remove the 0.35 baseR pinch on roots at t < 0.14 so root collar stays thick & continuous with trunk!
rep(
`    if (opts.isRoot && t < 0.14) {
      // Tapered entry: 0.35 * rOuter at t=0 (deep inside trunk core) -> 1.00 * rOuter at t=0.14 (buttress skin)
      const rk = t / 0.14;
      const smoothEntry = rk * rk * (3 - 2 * rk);
      baseR *= THREE.MathUtils.lerp(0.35, 1.0, smoothEntry);
      verticalStretch = 1.0 + smoothEntry * 0.14;
    } else if (opts.isRoot && t < 0.38) {`,
`    if (opts.isRoot && t < 0.26) {
      // Ensanchamiento continuo en el nacimiento (como una rama gruesa invertida saliendo del tronco)
      const rk = 1.0 - t / 0.26;
      const smoothRk = rk * rk * (3 - 2 * rk);
      verticalStretch = 1.0 + smoothRk * 0.26;
      baseR *= 1.0 + smoothRk * 0.18;
    } else if (opts.isRoot && t < 0.46) {`
);

// 6. Seamless bark color transition from trunk into root (no 0.44 dark grey seam at the collar!)
rep(
`        if (opts.isRoot) {
          // Raíces viejas semienterradas: madera más oscura y terrosa que la corteza aérea.
          // El degradado se aclara hacia la punta para que el cordón no parezca uniforme.
          const tipLift = THREE.MathUtils.lerp(
            0.44,
            0.82,
            THREE.MathUtils.smoothstep(t, 0.06, 0.62)
          );
          tmpCol.multiply(
            new THREE.Color(0.96 * tipLift, 0.88 * tipLift, 0.74 * tipLift)
          );
        }`,
`        if (opts.isRoot) {
          // Misma corteza que el tronco en el nacimiento (t < 0.32 -> 1.0 sin costura),
          // oscureciendo suavemente solo en la parte baja que toca la tierra.
          const soilBlend = THREE.MathUtils.smoothstep(t, 0.28, 0.85);
          const rootTintR = THREE.MathUtils.lerp(1.0, 0.84, soilBlend);
          const rootTintG = THREE.MathUtils.lerp(1.0, 0.80, soilBlend);
          const rootTintB = THREE.MathUtils.lerp(1.0, 0.74, soilBlend);
          tmpCol.multiply(new THREE.Color(rootTintR, rootTintG, rootTintB));
        }`
);

if (crlf) c = c.replace(/\n/g, '\r\n');
fs.writeFileSync(f, c, 'utf8');
console.log('Patched inverted-branch roots successfully!');

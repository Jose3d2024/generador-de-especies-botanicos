# Benchmark Competitivo y Hoja de Ruta de Mejoras — Arborea Studio Pro

**Fecha:** 2026-11-28  
**Fuentes analizadas en el repositorio:** `Manual_Arborea_Studio_Pro.pdf`, `ARBOREA_GEM_AI_REFERENCE.md`, `src/App.tsx` (9.596 líneas), `src/components/` (`TreeViewport.tsx`, `SculptTreeDesignerPanel.tsx`, `LeafDesignerPanel.tsx`, `SpeedTreeCurvesAndForcesPanel.tsx`, `CurveEditor.tsx`, `EcosystemBaseSelector.tsx`, `SculptContourPad.tsx`).  
**Referentes analizados:** **SpeedTree 9/10**, **PlantFactory**, **OnyxTREE (Broadleaf/Conifer)** y **The Grove 3D**.

---

## 1. Comparativa Técnica: Qué herramientas clave nos faltan frente a la competencia

Arborea Studio Pro ya cuenta con una base sobresaliente para modelado web/desktop: 13 motores de crecimiento, 211+ piezas modulares, 32 cortezas PBR triplanares en Canvas, 28+ shaders tonales, visión IA → 3D, esculpido directo con collares soldados, silueta basal 2D (`SculptContourPad`), curvas `Profile/Parent` (`SpeedTreeCurvesAndForcesPanel`), hiedra adherente 3D y simulación básica de luz en copa (`groveSimulation.ts`). Sin embargo, al contrastar directamente con el estado del arte de las 4 suites líderes aparecen brechas claras por componente:

### A. `SculptTreeDesignerPanel.tsx` (Esculpido, Curvas, Nodos y Simulación)
1. **Mesh Helpers / Rigging sobre Mallas Externas (SpeedTree 10):** SpeedTree 10 permite importar mallas esculpidas o escaneos fotogramétricos (*Hero Meshes*), trazar curvas directamente sobre ellas y generar ramas hijas o pesos de viento riggeados sobre la geometría importada. Hoy `SculptTreeDesignerPanel.tsx` solo permite crear desde cero o convertir presets propios, sin importar un tronco `.GLB/.OBJ` base como guía de crecimiento.
2. **Pincel de Pintura de Atributos / Máscaras en Vértice (`Airbrush` & `Fill`, SpeedTree 10):** Además de deformar geometría (`surface_sculpt`: añadir/hundir/suavizar), SpeedTree ofrece pintura libre de atributos por vértice (peso de viento, humedad/musgo local, densidad de brotes, desplazamiento selectivo). Hoy los rasgos de `VeteranTrunkConfig` (musgo, liquen, corteza exfoliante) son globales/procedurales por altura y orientación, no pintables con pincel.
3. **Poda por Línea de Corte ("Sweep Cut") + Respuesta Biológica Anual (The Grove 3D / PlantFactory):** The Grove permite cruzar una línea de corte con el ratón para podar grupos enteros de ramas y re-simular el desvío de savia/rebrote hacia la luz (*Blue Sky Sampling*), además de doblar troncos/ramas de forma no destructiva tipo bonsái mediante simulación elástica. En Arborea la poda interactiva actúa por esferas estáticas (`TrimmedPruneSphere`) sobre la malla ya generada, sin re-crecimiento de brotes adventicios alrededor del corte.
4. **Curvas de Edad / Ciclo de Vida & Sub-grafos Nodales Reutilizables (PlantFactory):** PlantFactory conecta sub-grafos reutilizables con curvas de edad (plántula → juvenil → maduro → senescente) que gobiernan simultáneamente grosor, ángulo y apertura de copa. Aunque ya tenemos `VeteranTrunkConfig.treeAge` y `CurveEditor.tsx`, faltan curvas temporales de crecimiento exportables como secuencia y bloques nodales reutilizables.

### B. `LeafDesignerPanel.tsx` (Edición de Nodos Foliares, Hojas Cutout y Ramillas)
1. **Generador de Malla *Cutout* Optimizada & Empaquetador de Atlas (PlantFactory / SpeedTree):** En `LeafDesignerPanel.tsx` la geometría sigue siendo una rejilla rectangular parametrizada (`buildParametricBladeGrid`) o un abanico/estrella fijo. Falta un generador automático de **malla poligonal ajustada a la silueta alfa (*Cutout Mesh*)** con control de tolerancia de triángulos y padding de mipmaps para hojas complejas (palmeras, helechos, arces) con una fracción del conteo de triángulos.
2. **Editor de Ramillas Multi-Hoja ("Twig Set", The Grove 3D / SpeedTree):** En la naturaleza ninguna copa repite exactamente la misma hoja aislada. Falta un modo en `LeafDesignerPanel.tsx` para ensamblar un **set de ramilla (*Twig*)** combinando 3–5 variantes de hoja (joven, madura, dañada/mordida, otoñal) + pecíolo/yema terminal en un mismo bloque instanciable.
3. **Manejadores Tangenciales Bézier C1 y Mini-Visor 3D Integrado:** Aunque se han alineado los nodos 2D (`getLeafContourHandles2D`) a formas palmeadas/lobuladas/compuestas, los puntos interpolan con Hermite/lineal sin asas de curvatura tangencial independientes (C0 vs. C1 para puntas acuminadas o lóbulos agudos), ni existe una ventana 3D dedicada dentro del panel para inspeccionar el grosor (`thickness`) y la translucidez (`backlit_translucent`) sin encuadrar todo el árbol.

### C. `TreeViewport.tsx` (Visor, Iluminación, LODs y Flujo de Exportación)
1. **LOD Dinámico Real Multi-Nivel + Billboards / Impostors 2.5D (SpeedTree / PlantFactory / OnyxTREE):** Hoy `QualitySettings.polygonLod` reconstruye un único nivel de detalle en el visor y exporta solo ese nivel. Falta la **exportación combinada multi-LOD (`LOD0 / LOD1 / LOD2 / LOD3`)** con adelgazamiento progresivo de ramitas interiores (*spine shrinking*) y generación automática de **tarjetas Billboard / Impostors octaédricos** con mapa de normales y sombras horneadas para distancia lejana.
2. **Pipeline de Exportación VFX y Motores de Juego (`USD`, `FBX`, `Alembic .abc` y `Pivot Painter`):** `TreeViewport.tsx` exporta únicamente `.GLB`, `.OBJ` estáticos y `.PNG`. Frente a SpeedTree, PlantFactory y The Grove faltan:
   - Exportación de jerarquía/atributos de viento por vértice estilo **Pivot Painter** (pivote, eje y jerarquía por rama codificados en UV2/Vertex Colors para shaders en Unreal Engine/Unity/Godot).
   - Exportación de secuencias de viento o crecimiento temporal en **Alembic (`.abc`) / USD / glTF animado**.
3. **Iluminación del Visor, Oclusión Ambiental de Contacto y Modos de Diagnóstico PBR:** Aunque disponemos de `PMREMGenerator`, HDRI procedurales y `Sol 3D`, el visor carece de:
   - **Oclusión Ambiental en Tiempo Real (SSAO / Contact Shadows)** para dar profundidad real en horquillas, nudos, follaje denso y contacto de raíces con la base.
   - **Canales de Inspección PBR aislados** (`Albedo puro`, `Normal Map`, `Roughness`, `UV / Texel Density` y `Overdraw / Transparencia`), imprescindibles al calibrar cortezas y relieves.
   - **Tone Mapping ACES Filmic calibrado + Bloom sutil controlado** para corales bioluminiscentes y contraluz foliar (`SSS`).

---

## 2. Ideas para mejorar la Interfaz de Usuario (`src/App.tsx`)

`src/App.tsx` supera las **9.500 líneas**, concentrando estado global, catálogo, IA, historial, shaders, exportación y renderizado de las 8 pestañas en un único archivo. Esto genera fricción tanto para el mantenimiento como para el usuario final:

1. **Modularización por Fases + Estado Desacoplado:** Dividir `src/App.tsx` en subcomponentes dedicados (`phases/SpeciesPhase.tsx`, `phases/ModelPhase.tsx`, `phases/AnatomyPhase.tsx`, `phases/ShadersPhase.tsx`, `phases/SceneExportPhase.tsx`) y mover `params` / `quality` / historial a hooks o un store ligero (evitando re-renders completos de las 240+ tarjetas de especies al mover un slider de viento o relieve).
2. **Outliner Jerárquico de Escena + Inspector Unificado (estilo SpeedTree):** Sustituir las múltiples secciones `<details>` apiladas con scroll largo por un **Árbol de Escena compacto** en la parte superior del panel activo (`Base 3D → Raíces → Tronco → Ramas → Follaje/Hojas → Hiedra → Luces`), permitiendo seleccionar, aislar (`Solo`), ocultar o bloquear cualquier elemento con un clic y mostrar debajo solo sus parámetros pertinentes.
3. **Paleta de Comandos y Búsqueda Global (`Ctrl+K`) + Perfiles de Flujo ("Presets de Objetivo"):** Añadir un selector rápido de flujo en la barra superior o en `Exportar`:
   - *Videojuego Tiempo Real (<15k tris, atlas Cutout + Pivot Wind)*
   - *Cinematografía / Render HQ (Subdivisión Curva ×1/×2 + Texturas 1024px+)*
   - *Impresión 3D / CAD (Malla cerrada estanca, sin hojas sueltas de grosor cero)*
4. **Telemetría de Rendimiento y Validación Pre-Exportación:** Ampliar la píldora inferior derecha de estadísticas (`tris / verts`) con un popover rápido que muestre *Draw Calls*, memoria de texturas, proporción triángulos tronco vs. copa y alertas automáticas antes de exportar `.GLB` (ej. materiales con transparencia superpuesta o mallas abiertas).
5. **Historial Descriptivo (`Ctrl+Z` / `Ctrl+Y`) con Agrupación de Sliders:** Mostrar el nombre de la última acción en los botones de Deshacer/Rehacer (ej. `Deshacer: Relieve Corteza`) y consolidar eventos continuos de `onChange` de sliders al soltar el puntero (`onPointerUp`) para no saturar la pila de historial.

---

## 3. Top 5 Mejoras Técnicas Priorizadas (Impacto Visual × Facilidad)

| Prioridad | Mejora Técnica | Archivos Clave | Impacto Visual / Técnico | Facilidad | Justificación |
| :---: | :--- | :--- | :---: | :---: | :--- |
| **1** | **Instancing real (`THREE.InstancedMesh`) para Hojas, Acículas, Flores y Pólipos** | `TreeViewport.tsx`, `treeGenerator.ts`, `foliageGenerator.ts` | ★★★★★ | ★★★★☆ | Hoy miles de hojas se fusionan en un único `BufferGeometry` gigante (altísimo consumo de RAM y reconstrucción lenta en cada slider). Usar `InstancedMesh` con matrices por brote/hoja reducirá memoria y tiempo de reconstrucción 5–10× y permitirá copas mucho más densas a 60 FPS. |
| **2** | **Sistema de Ramilla Multi-Hoja ("Twig Set") + Cutout Mesh & Atlas Automático** | `LeafDesignerPanel.tsx`, `leafCardBaker.ts`, `customLeafBuilder.ts` | ★★★★★ | ★★★☆☆ | Pasar de una hoja única clonada a un set de 3–4 variaciones de hoja montadas en una ramilla y horneadas en un atlas Cutout PBR multiplica el fotorrealismo de árboles frondosos y coníferas reduciendo drásticamente los triángulos. |
| **3** | **Poda Interactiva con Línea de Corte ("Sweep Cut") + Rebrote Apical + Pincel de Máscaras** | `TreeViewport.tsx`, `SculptTreeDesignerPanel.tsx`, `sculptTreeBuilder.ts` | ★★★★☆ | ★★★★☆ | Aprovecha la infraestructura de raycasting/strokes ya existente en `TreeViewport.tsx` para permitir cortar ramas de un plumazo en 2D y pintar humedad/musgo localmente en vértices, elevando el flujo artístico al nivel de The Grove / SpeedTree 10. |
| **4** | **Exportador Multi-LOD en `.GLB` + Generador de Impostors 2.5D + Datos de Viento `Pivot Painter`** | `TreeViewport.tsx`, `treeGenerator.ts` | ★★★★★ | ★★★☆☆ | Convierte a Arborea en una herramienta lista para producción en Unreal/Unity/Godot: un único `.GLB` con `LOD0/LOD1/LOD2` + tarjeta Billboard final y vectores pivote de rama codificados en UV2 para viento en shader sin sobrecoste de CPU. |
| **5** | **Refactorización Modular de `App.tsx` + Canales de Inspección PBR & SSAO en Visor** | `src/App.tsx`, `TreeViewport.tsx` | ★★★★☆ | ★★★★★ | Extraer las fases de `App.tsx` acelera la UI y el desarrollo futuro; añadir modos de vista diagnósticos (`Albedo / Normal / Roughness`) y oclusión de contacto en `TreeViewport.tsx` mejora al instante la lectura volumétrica de cortezas, corales y raíces. |

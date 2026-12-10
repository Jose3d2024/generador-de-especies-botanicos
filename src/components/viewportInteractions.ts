import * as THREE from 'three';
import type { DragEvent as ReactDragEvent } from 'react';
import type { TreeViewportProps, ViewportHitPart } from './treeViewportTypes';

export function handleShaderDrop(
  e: ReactDragEvent,
  camera: THREE.Camera | null,
  canvas: HTMLCanvasElement | null,
  treeGroup: THREE.Group | null,
  onDropShader: TreeViewportProps['onDropShader']
): void {
  e.preventDefault();
  const barkId = e.dataTransfer.getData('application/arborea-bark');
  const shaderKind = e.dataTransfer.getData('application/arborea-shader-kind') || (barkId ? 'bark' : '');
  const shaderId =
    barkId ||
    e.dataTransfer.getData('application/arborea-shader-id') ||
    e.dataTransfer.getData('text/plain');
  if (!shaderId) return;

  let hitPart: ViewportHitPart | null = null;
  if (canvas && camera && treeGroup) {
    const rect = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObject(treeGroup, true);
    if (hits.length > 0) {
      const objName = (hits[0].object.name || '').toLowerCase();
      if (objName.includes('root')) {
        hitPart = 'roots';
      } else if (
        objName.includes('foliage') ||
        objName.includes('leav') ||
        objName.includes('canopy') ||
        objName.includes('flower')
      ) {
        hitPart = 'canopy';
      } else {
        hitPart = 'trunk';
      }
    }
  }

  onDropShader?.(hitPart, shaderKind, shaderId);
}

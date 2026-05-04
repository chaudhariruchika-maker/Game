import * as THREE from 'three'
import { isBedroomZoneValid } from './bedroomZone.js'

/**
 * Freestanding “unfinished patch” boards just inside the bedroom volume (does not edit building GLB).
 */
export function addBedroomInteriorPatches(scene, zone, plasterMap = null) {
  if (!isBedroomZoneValid(zone)) return
  const { minX, maxX, minZ, maxZ, floorY } = zone
  const mat = new THREE.MeshStandardMaterial({
    map: plasterMap || null,
    color: plasterMap ? 0xffffff : 0xd8d0c8,
    roughness: 0.88,
    metalness: 0,
    side: THREE.DoubleSide,
  })
  const h = 1.65
  const patchW = Math.min(1.1, (maxX - minX) * 0.22)
  const cz = (minZ + maxZ) / 2
  const y = floorY + h * 0.5

  const addPlane = (x, z, rotY) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(patchW, h), mat)
    mesh.position.set(x, y, z)
    mesh.rotation.y = rotY
    mesh.name = 'INTERIOR_UnfinishedPatch'
    scene.add(mesh)
  }

  addPlane(minX + 0.11, cz + (maxZ - minZ) * 0.12, Math.PI / 2)
  addPlane(maxX - 0.11, cz - (maxZ - minZ) * 0.08, -Math.PI / 2)
}

import * as THREE from 'three'

/**
 * Parse notes/bedroom_coordinates.txt (bundled via Vite ?raw)
 */
export function parseBedroomCoordinates(text) {
  const readNum = (key) => {
    const re = new RegExp(`^\\s*${key}\\s*=\\s*([-+]?\\d*\\.?\\d+(?:[eE][-+]?\\d+)?)\\s*$`, 'm')
    const m = text.match(re)
    if (!m) return NaN
    const v = parseFloat(m[1])
    return Number.isFinite(v) ? v : NaN
  }

  return {
    centerX: readNum('centerX'),
    centerY: readNum('centerY'),
    centerZ: readNum('centerZ'),
    minX: readNum('minX'),
    maxX: readNum('maxX'),
    minZ: readNum('minZ'),
    maxZ: readNum('maxZ'),
    floorY: readNum('floorY'),
  }
}

export function isBedroomZoneValid(z) {
  if (!z) return false
  const nums = [z.minX, z.maxX, z.minZ, z.maxZ, z.floorY]
  if (!nums.every(Number.isFinite)) return false
  if (z.maxX <= z.minX || z.maxZ <= z.minZ) return false
  return true
}

export function buildBedroomZone(parsed) {
  return {
    minX: parsed.minX,
    maxX: parsed.maxX,
    minZ: parsed.minZ,
    maxZ: parsed.maxZ,
    floorY: parsed.floorY,
  }
}

export function clampToBedroomZone(position, zone) {
  if (!isBedroomZoneValid(zone)) return position
  position.x = THREE.MathUtils.clamp(position.x, zone.minX, zone.maxX)
  position.z = THREE.MathUtils.clamp(position.z, zone.minZ, zone.maxZ)
  return position
}

export function placeOnBedroomFloor(object, x, z, zone) {
  if (!isBedroomZoneValid(zone)) return
  object.position.x = x
  object.position.z = z
  object.updateMatrixWorld(true)
  const b = new THREE.Box3().setFromObject(object)
  const dy = zone.floorY - b.min.y
  object.position.y += dy
}

/**
 * Named relative points inside the bedroom (XZ on floor plane).
 */
export function getBedroomPoint(zoneName, zone) {
  if (!isBedroomZoneValid(zone)) return new THREE.Vector3(0, 0, 0)
  const { minX, maxX, minZ, maxZ, floorY } = zone
  const cx = (minX + maxX) / 2
  const cz = (minZ + maxZ) / 2
  const w = maxX - minX
  const d = maxZ - minZ
  const p = new THREE.Vector3()
  switch (zoneName) {
    case 'center':
      p.set(cx, floorY, cz)
      break
    case 'doorSide':
      p.set(cx, floorY, minZ + d * 0.12)
      break
    case 'windowSide':
      p.set(cx, floorY, maxZ - d * 0.12)
      break
    case 'leftSide':
      p.set(minX + w * 0.15, floorY, cz)
      break
    case 'rightSide':
      p.set(maxX - w * 0.15, floorY, cz)
      break
    case 'footOfBedArea': {
      const doorZ = minZ + d * 0.12
      p.set(cx, floorY, cz + (doorZ - cz) * 0.45)
      break
    }
    case 'bedsideArea':
      p.set(minX + w * 0.22, floorY, cz + d * 0.05)
      break
    case 'wallElectricalArea':
      p.set(maxX - w * 0.1, floorY, cz)
      break
    default:
      p.set(cx, floorY, cz)
  }
  clampToBedroomZone(p, zone)
  p.y = floorY
  return p
}

/**
 * Named layout slots derived from bedroomZone (door toward minZ, window toward maxZ).
 * All XZ in world metres; used for furniture and hazards — no random globals.
 */
export function getBedroomLayout(zone) {
  if (!isBedroomZoneValid(zone)) return null
  const { minX, maxX, minZ, maxZ, floorY } = zone
  const cx = (minX + maxX) / 2
  const cz = (minZ + maxZ) / 2
  const w = maxX - minX
  const d = maxZ - minZ
  const inset = Math.min(w, d) * 0.06

  const bedCenterX = minX + w * 0.32
  const bedCenterZ = cz + d * 0.04

  return {
    floorY,
    minX,
    maxX,
    minZ,
    maxZ,
    cx,
    cz,
    w,
    d,
    bed: { x: bedCenterX, z: bedCenterZ, rotY: Math.PI / 2 },
    sideTable: { x: bedCenterX + w * 0.15, z: bedCenterZ + d * 0.12, rotY: 0.25 },
    wardrobe: { x: maxX - w * 0.11, z: maxZ - d * 0.26, rotY: Math.PI },
    studyTable: { x: cx + w * 0.08, z: minZ + d * 0.26, rotY: 0 },
    chair: { x: cx + w * 0.08, z: minZ + d * 0.17, rotY: Math.PI * 0.92 },
    rug: { x: cx, z: cz, rotY: 0 },
    tripWire: { x: bedCenterX + w * 0.1, z: cz - d * 0.2, rotY: 0.4 },
    powerStrip: { x: bedCenterX + w * 0.17, z: bedCenterZ + d * 0.13, rotY: Math.PI / 5 },
    paintBucket: { x: maxX - w * 0.13, z: minZ + d * 0.24, rotY: 0.15 },
    spillOffset: { x: 0.2, z: -0.12 },
    cautionTape: { x: cx + w * 0.05, z: maxZ - inset - d * 0.05, rotY: Math.PI / 2 },
    barrel: { x: cx - w * 0.1, z: maxZ - inset - d * 0.07, rotY: 0.08 },
    rebar: { x: cx + w * 0.16, z: maxZ - d * 0.15, rotY: 0.22 },
    warningSign: { x: cx - w * 0.04, z: maxZ - inset - d * 0.03, rotY: Math.PI },
    unsafeOutline: {
      minX: cx - w * 0.2,
      maxX: cx + w * 0.2,
      minZ: maxZ - d * 0.26,
      maxZ: maxZ - inset * 0.35,
    },
    electricalBox: { x: maxX - 0.065, y: floorY + 1.1, z: cz, rotY: -Math.PI / 2 },
  }
}

/**
 * If object bbox center is outside bedroom XZ, shift root so center lands inside (with margin).
 * @returns true if a correction was applied
 */
export function clampObjectXZIntoBedroomZone(root, zone, margin = 0.2) {
  if (!isBedroomZoneValid(zone)) return false
  root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(root)
  const c = box.getCenter(new THREE.Vector3())
  if (isPointInsideBedroomZone(c.x, c.z, zone, margin)) return false
  const tx = THREE.MathUtils.clamp(c.x, zone.minX + margin, zone.maxX - margin)
  const tz = THREE.MathUtils.clamp(c.z, zone.minZ + margin, zone.maxZ - margin)
  root.position.x += tx - c.x
  root.position.z += tz - c.z
  console.warn('[bedroomZone] Hazard center was outside zone; position clamped inside bedroomZone.')
  return true
}

/**
 * Rough heuristic: many building meshes centered in bedroom → assume Revit furniture already there.
 */
export function countBuildingMeshesInBedroomZone(buildingRoot, zone, maxMeshes = 400) {
  if (!buildingRoot || !isBedroomZoneValid(zone)) return 0
  let n = 0
  buildingRoot.traverse((o) => {
    if (!o.isMesh || n >= maxMeshes) return
    const b = new THREE.Box3().setFromObject(o)
    const c = b.getCenter(new THREE.Vector3())
    if (
      c.y >= zone.floorY + 0.35 &&
      c.y <= zone.floorY + 2.5 &&
      isPointInsideBedroomZone(c.x, c.z, zone, -0.05)
    ) {
      const sz = b.getSize(new THREE.Vector3())
      if (sz.x > 0.12 && sz.y > 0.15 && sz.z > 0.12) n++
    }
  })
  return n
}

export function isPointInsideBedroomZone(x, z, zone, margin = 0) {
  if (!isBedroomZoneValid(zone)) return false
  return (
    x >= zone.minX - margin &&
    x <= zone.maxX + margin &&
    z >= zone.minZ - margin &&
    z <= zone.maxZ + margin
  )
}

/**
 * When notes/bedroom_coordinates.txt is empty, derive a small rectangle at the building footprint
 * center so hazards/furniture still appear inside the loaded model for preview.
 */
export function deriveFallbackBedroomZoneFromBuilding(buildingRoot) {
  if (!buildingRoot) return null
  buildingRoot.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(buildingRoot)
  if (box.isEmpty()) return null
  const sx = Math.max(1e-3, box.max.x - box.min.x)
  const sz = Math.max(1e-3, box.max.z - box.min.z)
  const cx = (box.min.x + box.max.x) * 0.5
  const cz = (box.min.z + box.max.z) * 0.5
  let halfW = Math.max(2.6, sx * 0.11)
  let halfD = Math.max(2.6, sz * 0.11)
  halfW = Math.min(halfW, sx * 0.45)
  halfD = Math.min(halfD, sz * 0.45)
  return {
    minX: cx - halfW,
    maxX: cx + halfW,
    minZ: cz - halfD,
    maxZ: cz + halfD,
    floorY: box.min.y + 0.08,
  }
}

import * as THREE from 'three'

export function parseKitchenCoordinates(text) {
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

export function buildKitchenZone(parsed) {
  return {
    minX: parsed.minX,
    maxX: parsed.maxX,
    minZ: parsed.minZ,
    maxZ: parsed.maxZ,
    floorY: parsed.floorY,
  }
}

export function isKitchenZoneValid(zone) {
  if (!zone) return false
  const nums = [zone.minX, zone.maxX, zone.minZ, zone.maxZ, zone.floorY]
  if (!nums.every(Number.isFinite)) return false
  return zone.maxX > zone.minX && zone.maxZ > zone.minZ
}

export function getKitchenSpawnPoint(zone, parsedCoords) {
  if (!isKitchenZoneValid(zone)) return null

  const x = Number.isFinite(parsedCoords?.centerX)
    ? parsedCoords.centerX
    : (zone.minX + zone.maxX) * 0.5
  const z = Number.isFinite(parsedCoords?.centerZ)
    ? parsedCoords.centerZ
    : (zone.minZ + zone.maxZ) * 0.5

  return new THREE.Vector3(
    THREE.MathUtils.clamp(x, zone.minX + 0.35, zone.maxX - 0.35),
    zone.floorY + 1.6,
    THREE.MathUtils.clamp(z, zone.minZ + 0.35, zone.maxZ - 0.35),
  )
}

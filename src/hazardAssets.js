/**
 * Expected GLBs under /public/assets/hazards/ and /public/assets/furniture/
 */

export const HAZARD_GLBS = [
  'wire_bundle.glb',
  'power_strip.glb',
  'paint_bucket.glb',
  'caution_tape.glb',
  'safety_barrel.glb',
  'electrical_box.glb',
  'rebar_rods.glb',
  'extension_cord.glb',
  'construction_tools.glb',
]

export const FURNITURE_GLBS = [
  'bed.glb',
  'side_table.glb',
  'wardrobe.glb',
  'study_table.glb',
  'chair.glb',
  'rug.glb',
]

/** Optional texture roots (Poly Haven style folders); files inside vary. */
export const TEXTURE_FOLDERS = [
  'unfinished_plaster',
  'concrete_floor',
  'paint_patch',
  'wood',
  'metal',
]

const HAZARD_BASE = '/assets/hazards/'
const FURNITURE_BASE = '/assets/furniture/'
const TEXTURES_BASE = '/assets/textures/'

async function headOk(url) {
  try {
    const res = await fetch(url, { method: 'HEAD' })
    return res.ok
  } catch {
    return false
  }
}

export async function checkHazardAssets() {
  const missing = []
  for (const file of HAZARD_GLBS) {
    const url = HAZARD_BASE + file
    if (!(await headOk(url))) {
      console.warn(`Missing real asset: ${file}. Using temporary realistic placeholder (if this hazard has one).`)
      missing.push(file)
    }
  }
  return { missing: new Set(missing), basePath: HAZARD_BASE }
}

export async function checkFurnitureAssets() {
  const missing = []
  for (const file of FURNITURE_GLBS) {
    const url = FURNITURE_BASE + file
    if (!(await headOk(url))) {
      console.warn(`Missing real asset: ${file}. Using temporary realistic placeholder.`)
      missing.push(file)
    }
  }
  return { missing: new Set(missing), basePath: FURNITURE_BASE }
}

/** Returns folder names that exist (HEAD on folder index not reliable; probe diffuse name). */
export async function checkTextureFolders() {
  const present = []
  const missing = []
  for (const folder of TEXTURE_FOLDERS) {
    const candidates = [
      `${TEXTURES_BASE}${folder}/diffuse.jpg`,
      `${TEXTURES_BASE}${folder}/diffuse.png`,
      `${TEXTURES_BASE}${folder}/color.jpg`,
      `${TEXTURES_BASE}${folder}/albedo.jpg`,
    ]
    let ok = false
    for (const u of candidates) {
      if (await headOk(u)) {
        ok = true
        break
      }
    }
    if (ok) present.push(folder)
    else missing.push(folder)
  }
  if (missing.length)
    console.warn(
      `No textures found under public/assets/textures/ for: ${missing.join(', ')}. Using procedural materials.`,
    )
  return { present, missing }
}

export function hasAsset(missingSet, filename) {
  return !missingSet.has(filename)
}

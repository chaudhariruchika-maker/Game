import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { hasAsset } from './hazardAssets.js'
import { getBedroomLayout, isBedroomZoneValid, placeOnBedroomFloor } from './bedroomZone.js'
import { tryLoadTextureFolder, applyTextureToMeshes } from './roomMaterials.js'

function scaleToMaxDimension(object, maxDim) {
  const b = new THREE.Box3().setFromObject(object)
  const s = b.getSize(new THREE.Vector3())
  const m = Math.max(s.x, s.y, s.z)
  if (m > 1e-6 && m > maxDim) object.scale.multiplyScalar(maxDim / m)
}

async function loadGlb(loader, url) {
  return new Promise((resolve, reject) => {
    loader.load(url, resolve, undefined, reject)
  })
}

function bevelBox(w, h, d, color, rough = 0.65) {
  const g = new THREE.BoxGeometry(w, h, d)
  const mat = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.05 })
  return new THREE.Mesh(g, mat)
}

/** Frame + mattress + pillows + blanket — not a single cube. */
function makePlaceholderBed() {
  const g = new THREE.Group()
  g.name = 'PLACEHOLDER_BED_Level1Bedroom_MainBed'
  const frame = bevelBox(2.05, 0.38, 1.52, 0x4a3728, 0.72)
  frame.position.y = 0.19
  g.add(frame)
  const mattress = bevelBox(1.95, 0.28, 1.42, 0xd8d0c8, 0.88)
  mattress.position.y = 0.52
  g.add(mattress)
  const pillowL = bevelBox(0.42, 0.14, 0.58, 0xf2f0ea, 0.9)
  pillowL.position.set(-0.55, 0.66, 0.35)
  const pillowR = pillowL.clone()
  pillowR.position.z = -0.35
  g.add(pillowL, pillowR)
  const blanket = bevelBox(1.4, 0.06, 1.1, 0x5c6b7a, 0.75)
  blanket.position.set(0.25, 0.62, 0)
  g.add(blanket)
  const legMat = new THREE.MeshStandardMaterial({ color: 0x2a2218, roughness: 0.8 })
  for (const [lx, lz] of [
    [-0.92, 0.65],
    [0.92, 0.65],
    [-0.92, -0.65],
    [0.92, -0.65],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.14, 8), legMat)
    leg.position.set(lx, 0.07, lz)
    g.add(leg)
  }
  return g
}

function makePlaceholderSideTable() {
  const g = new THREE.Group()
  g.name = 'PLACEHOLDER_FURN_Level1Bedroom_SideTable'
  const top = bevelBox(0.52, 0.038, 0.42, 0x6b5344, 0.55)
  top.position.y = 0.58
  g.add(top)
  const legMat = new THREE.MeshStandardMaterial({ color: 0x3d3026, roughness: 0.7 })
  for (const [x, z] of [
    [-0.2, 0.15],
    [0.2, 0.15],
    [-0.2, -0.15],
    [0.2, -0.15],
  ]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.56, 8), legMat)
    leg.position.set(x, 0.28, z)
    g.add(leg)
  }
  return g
}

function makePlaceholderWardrobe() {
  const g = new THREE.Group()
  g.name = 'PLACEHOLDER_FURN_Level1Bedroom_Wardrobe'
  const body = bevelBox(1.15, 2.05, 0.58, 0x8d7a68, 0.58)
  body.position.y = 1.025
  g.add(body)
  const split = bevelBox(0.02, 1.95, 0.6, 0x2a2420, 0.65)
  split.position.set(0, 1.02, 0.01)
  g.add(split)
  const handleMat = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.5, roughness: 0.35 })
  const h1 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 8), handleMat)
  h1.rotation.z = Math.PI / 2
  h1.position.set(-0.22, 1.05, 0.3)
  const h2 = h1.clone()
  h2.position.x = 0.22
  g.add(h1, h2)
  return g
}

function makePlaceholderStudyTable() {
  const g = new THREE.Group()
  g.name = 'PLACEHOLDER_FURN_StudyTable'
  const top = bevelBox(1.1, 0.04, 0.62, 0x7a5c45, 0.5)
  top.position.y = 0.74
  g.add(top)
  const legMat = new THREE.MeshStandardMaterial({ color: 0x333029, roughness: 0.75 })
  for (const [x, z] of [
    [-0.48, 0.26],
    [0.48, 0.26],
    [-0.48, -0.26],
    [0.48, -0.26],
  ]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.72, 0.055), legMat)
    leg.position.set(x, 0.36, z)
    g.add(leg)
  }
  return g
}

function makePlaceholderChair() {
  const g = new THREE.Group()
  g.name = 'PLACEHOLDER_FURN_Chair'
  const seat = bevelBox(0.46, 0.06, 0.44, 0x4a4f56, 0.65)
  seat.position.y = 0.48
  g.add(seat)
  const back = bevelBox(0.46, 0.52, 0.06, 0x3a4048, 0.68)
  back.position.set(0, 0.78, -0.2)
  g.add(back)
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.045, 0.42, 10),
    new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.3, roughness: 0.45 }),
  )
  stem.position.y = 0.22
  g.add(stem)
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.28, 0.03, 24),
    new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.35, roughness: 0.4 }),
  )
  base.position.y = 0.015
  g.add(base)
  return g
}

function makePlaceholderRug(tex) {
  const g = new THREE.Group()
  g.name = 'PLACEHOLDER_FURN_Rug'
  const mat = new THREE.MeshStandardMaterial({
    color: 0x6d5a4a,
    roughness: 0.92,
    map: tex || null,
  })
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.4, 1, 1), mat)
  rug.rotation.x = -Math.PI / 2
  g.add(rug)
  return g
}

async function tryFurniture(loader, file, missingSet, makePh, maxDim, sceneName) {
  const url = `/assets/furniture/${file}`
  if (hasAsset(missingSet, file)) {
    try {
      const gltf = await loadGlb(loader, url)
      const root = gltf.scene
      root.name = sceneName
      scaleToMaxDimension(root, maxDim)
      const woodTex = await tryLoadTextureFolder('wood')
      if (woodTex) applyTextureToMeshes(root, woodTex, [1.2, 1.2])
      return root
    } catch {
      console.warn(`Failed to load ${file}, using placeholder.`)
    }
  }
  const ph = makePh()
  ph.name = sceneName.startsWith('FURN_') ? `PLACEHOLDER_${sceneName}` : sceneName
  scaleToMaxDimension(ph, maxDim)
  return ph
}

/**
 * Adds bedroom interior props inside bedroomZone only. Does not touch buildingRoot.
 * @param buildingMeshCountInZone from countBuildingMeshesInBedroomZone — skip bulky defaults if high.
 */
export async function loadBedroomFurniture(scene, zone, missingFurnitureSet, buildingMeshCountInZone = 0) {
  const roots = []
  if (!isBedroomZoneValid(zone)) return { roots }

  const layout = getBedroomLayout(zone)
  if (!layout) return { roots }

  const loader = new GLTFLoader()
  /** Skip duplicate bulky props only when many wall/furniture-sized meshes already sit in the zone. */
  const skipBulky = buildingMeshCountInZone >= 48

  const woodTex = await tryLoadTextureFolder('wood')
  const concreteTex = await tryLoadTextureFolder('concrete_floor')

  async function addAt(slot, file, factory, maxDim, name, applyTex = true) {
    if (skipBulky && (name === 'BED_Level1Bedroom_MainBed' || name === 'FURN_Level1Bedroom_Wardrobe'))
      return
    const root = await tryFurniture(loader, file, missingFurnitureSet, factory, maxDim, name)
    if (!root.name || root.name.startsWith('PLACEHOLDER')) root.name = name
    else if (!root.name.includes('Bedroom')) root.name = name
    placeOnBedroomFloor(root, slot.x, slot.z, zone)
    root.rotation.y = slot.rotY ?? 0
    scene.add(root)
    roots.push(root)
    if (applyTex && woodTex && name.includes('Bed')) applyTextureToMeshes(root, woodTex, [1.5, 1.5])
  }

  await addAt(layout.bed, 'bed.glb', makePlaceholderBed, 2.35, 'BED_Level1Bedroom_MainBed')
  await addAt(layout.sideTable, 'side_table.glb', makePlaceholderSideTable, 0.72, 'FURN_Level1Bedroom_SideTable')
  await addAt(layout.wardrobe, 'wardrobe.glb', makePlaceholderWardrobe, 2.2, 'FURN_Level1Bedroom_Wardrobe')
  if (!skipBulky) {
    await addAt(layout.studyTable, 'study_table.glb', makePlaceholderStudyTable, 1.05, 'FURN_Level1Bedroom_StudyTable')
    await addAt(layout.chair, 'chair.glb', makePlaceholderChair, 0.95, 'FURN_Level1Bedroom_Chair')
  }

  let rug
  if (hasAsset(missingFurnitureSet, 'rug.glb')) {
    try {
      const gltf = await loadGlb(loader, '/assets/furniture/rug.glb')
      rug = gltf.scene
      rug.name = 'FURN_Level1Bedroom_Rug'
      scaleToMaxDimension(rug, 2.6)
    } catch {
      rug = makePlaceholderRug(concreteTex)
      rug.name = 'FURN_Level1Bedroom_Rug'
    }
  } else {
    rug = makePlaceholderRug(concreteTex)
    rug.name = 'FURN_Level1Bedroom_Rug'
  }
  placeOnBedroomFloor(rug, layout.rug.x, layout.rug.z, zone)
  rug.rotation.y = layout.rug.rotY
  scene.add(rug)
  roots.push(rug)

  return { roots }
}

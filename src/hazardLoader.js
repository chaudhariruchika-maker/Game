import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { hasAsset } from './hazardAssets.js'
import {
  placeOnBedroomFloor,
  isBedroomZoneValid,
  getBedroomLayout,
  clampObjectXZIntoBedroomZone,
} from './bedroomZone.js'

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

function setHazardIdOnTree(root, id) {
  root.traverse((o) => {
    o.userData.hazardId = id
  })
}

function warnMissingThenPlaceholder(filename) {
  console.warn(`Missing real asset: ${filename}. Using temporary realistic placeholder.`)
}

/** Several loose runs + coil — not a single torus. */
function makePlaceholderTripWire() {
  const g = new THREE.Group()
  g.name = 'PLACEHOLDER_HAZARD_Level1Bedroom_TripWireBundle'
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.88, metalness: 0.02 })
  const curves = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.35, 0.012, 0.12),
      new THREE.Vector3(-0.1, 0.018, -0.08),
      new THREE.Vector3(0.15, 0.014, 0.05),
      new THREE.Vector3(0.42, 0.011, -0.02),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.28, 0.015, 0.18),
      new THREE.Vector3(0.05, 0.02, 0.02),
      new THREE.Vector3(-0.22, 0.013, -0.12),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.18, 0.014, -0.22),
      new THREE.Vector3(0.12, 0.017, -0.05),
      new THREE.Vector3(0.35, 0.012, 0.14),
    ]),
  ]
  curves.forEach((curve) => {
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.011, 7, false), rubber))
  })
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.028, 12, 36), rubber.clone())
  coil.rotation.x = Math.PI / 2
  coil.position.set(-0.08, 0.028, 0.06)
  g.add(coil)
  const coil2 = coil.clone()
  coil2.scale.setScalar(0.62)
  coil2.position.add(new THREE.Vector3(0.14, 0, -0.04))
  g.add(coil2)
  const tail = new THREE.Mesh(
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.32, 0.012, -0.06),
        new THREE.Vector3(0.52, 0.008, -0.02),
        new THREE.Vector3(0.62, 0.006, 0.1),
      ]),
      20,
      0.009,
      6,
      false,
    ),
    rubber,
  )
  g.add(tail)
  return g
}

function makePlaceholderPowerStrip() {
  const g = new THREE.Group()
  g.name = 'PLACEHOLDER_HAZARD_Level1Bedroom_OverloadedPowerStrip'
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.048, 0.095),
    new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.42, metalness: 0.08 }),
  )
  body.position.y = 0.024
  g.add(body)
  for (let i = 0; i < 5; i++) {
    const plug = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.022, 0.028),
      new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.75 }),
    )
    plug.position.set(-0.075 + i * 0.037, 0.038, 0.032)
    g.add(plug)
  }
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 0.92 })
  const draped = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.1, 0.02, 0),
    new THREE.Vector3(0.14, -0.05, 0.04),
    new THREE.Vector3(0.18, -0.22, 0.12),
    new THREE.Vector3(0.22, -0.42, 0.2),
  ])
  g.add(new THREE.Mesh(new THREE.TubeGeometry(draped, 36, 0.013, 6, false), cableMat))
  const cross = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.05, 0.02, 0),
    new THREE.Vector3(-0.2, 0.012, 0.08),
    new THREE.Vector3(-0.45, 0.01, 0.18),
  ])
  g.add(new THREE.Mesh(new THREE.TubeGeometry(cross, 28, 0.012, 6, false), cableMat))
  return g
}

function makePlaceholderPaintBucket() {
  const grp = new THREE.Group()
  grp.name = 'PLACEHOLDER_HAZARD_Level1Bedroom_PaintBucket'
  const bucketMat = new THREE.MeshStandardMaterial({
    color: 0x4a6fa8,
    roughness: 0.48,
    metalness: 0.05,
    side: THREE.DoubleSide,
  })
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.078, 0.15, 22, 1, false),
    bucketMat,
  )
  body.position.y = 0.075
  grp.add(body)
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.095, 0.009, 8, 28),
    new THREE.MeshStandardMaterial({ color: 0xb8b8b8, roughness: 0.35, metalness: 0.4 }),
  )
  rim.rotation.x = Math.PI / 2
  rim.position.y = 0.148
  grp.add(rim)
  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.055, 0.012, 8, 20, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x888888, metalness: 0.45, roughness: 0.4 }),
  )
  handle.rotation.y = Math.PI / 2
  handle.position.set(0, 0.12, 0.095)
  grp.add(handle)
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.096, 0.096, 0.035, 22, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.55, side: THREE.DoubleSide }),
  )
  band.position.y = 0.09
  grp.add(band)
  return grp
}

function makePaintSpillMesh(zone) {
  const shape = new THREE.Shape()
  const r = 0.42
  const pts = 14
  for (let i = 0; i <= pts; i++) {
    const a = (i / pts) * Math.PI * 2
    const wobble = 0.82 + 0.18 * Math.sin(i * 2.3) + 0.06 * Math.cos(i * 4.1)
    const x = Math.cos(a) * r * wobble
    const y = Math.sin(a) * r * wobble * 0.68
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  const geo = new THREE.ShapeGeometry(shape)
  const mat = new THREE.MeshStandardMaterial({
    color: 0xeaeaea,
    roughness: 0.35,
    metalness: 0.12,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.94,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.name = 'HAZARD_Level1Bedroom_SlipPaintSpill'
  mesh.position.y = zone.floorY + 0.002
  mesh.userData.hazardId = 'HAZARD_Level1Bedroom_SlipPaintSpill'
  return mesh
}

function makePlaceholderCautionTape() {
  const g = new THREE.Group()
  g.name = 'PLACEHOLDER_HAZARD_Level1Bedroom_CautionTape'
  const postMat = new THREE.MeshStandardMaterial({ color: 0x3d3026, roughness: 0.75 })
  const postGeo = new THREE.CylinderGeometry(0.018, 0.022, 0.52, 10)
  const p1 = new THREE.Mesh(postGeo, postMat)
  p1.position.set(-0.38, 0.26, 0)
  const p2 = new THREE.Mesh(postGeo, postMat)
  p2.position.set(0.38, 0.26, 0)
  g.add(p1, p2)
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#f7dc3a'
  ctx.fillRect(0, 0, 512, 96)
  ctx.fillStyle = '#111'
  const stripe = 40
  for (let x = 0; x < 512; x += stripe * 2) {
    ctx.fillRect(x, 0, stripe, 96)
  }
  ctx.strokeStyle = '#222'
  ctx.lineWidth = 3
  ctx.strokeRect(1, 1, 510, 94)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const tape = new THREE.Mesh(
    new THREE.PlaneGeometry(0.78, 0.095),
    new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, transparent: true, roughness: 0.55 }),
  )
  tape.position.y = 0.44
  g.add(tape)
  return g
}

function makePlaceholderSafetyBarrel() {
  const g = new THREE.Group()
  g.name = 'PLACEHOLDER_HAZARD_Level1Bedroom_SafetyBarrel'
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.148, 0.54, 22),
    new THREE.MeshStandardMaterial({ color: 0xff6600, roughness: 0.52, metalness: 0 }),
  )
  body.position.y = 0.27
  g.add(body)
  for (const y of [0.12, 0.42]) {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.147, 0.016, 8, 28),
      new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.38 }),
    )
    band.rotation.x = Math.PI / 2
    band.position.y = y
    g.add(band)
  }
  return g
}

function makePlaceholderElectricalBox() {
  const g = new THREE.Group()
  g.name = 'PLACEHOLDER_HAZARD_Level1Bedroom_OpenElectricalBox'
  const recess = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.24, 0.055),
    new THREE.MeshStandardMaterial({ color: 0x252525, roughness: 0.62, metalness: 0.15 }),
  )
  g.add(recess)
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.26, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: 0.55 }),
  )
  frame.position.z = -0.02
  g.add(frame)
  const cableMat = new THREE.MeshStandardMaterial({ color: 0xcc2211, roughness: 0.45 })
  const curves = [
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.05, 0.06, 0.035),
      new THREE.Vector3(0.1, -0.02, 0.06),
      new THREE.Vector3(0.02, -0.1, 0.08),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.06, 0.04, 0.04),
      new THREE.Vector3(-0.12, -0.05, 0.07),
    ]),
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.02, 0.04),
      new THREE.Vector3(0.06, -0.12, 0.09),
    ]),
  ]
  curves.forEach((c) => {
    g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 16, 0.006, 5, false), cableMat))
  })
  const yWire = new THREE.MeshStandardMaterial({ color: 0xffcc33, roughness: 0.5 })
  g.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.04, 0.08, 0.04),
          new THREE.Vector3(-0.11, 0.12, 0.07),
        ]),
        12,
        0.005,
        5,
        false,
      ),
      yWire,
    ),
  )
  return g
}

function makePlaceholderRebar() {
  const g = new THREE.Group()
  g.name = 'PLACEHOLDER_HAZARD_Level1Bedroom_ProtrudingRebar'
  const mat = new THREE.MeshStandardMaterial({ color: 0x6b3f28, roughness: 0.78, metalness: 0.35 })
  const n = 5
  for (let i = 0; i < n; i++) {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.52 + (i % 2) * 0.06, 9), mat)
    rod.position.set(-0.08 + i * 0.038, 0.26 + i * 0.012, 0)
    rod.rotation.z = (i - 2) * 0.08
    rod.rotation.x = (i - 2) * 0.05
    g.add(rod)
  }
  return g
}

function makeOpeningWarningBoard() {
  const g = new THREE.Group()
  g.name = 'HAZARD_Level1Bedroom_UnguardedOpeningWarning'
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 1024
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#f5e6a8'
  ctx.strokeStyle = '#8b0000'
  ctx.lineWidth = 14
  ctx.fillRect(0, 0, 768, 1024)
  ctx.strokeRect(10, 10, 748, 1004)
  ctx.fillStyle = '#1a1a1a'
  ctx.font = 'bold 44px system-ui,sans-serif'
  ctx.fillText('HAZARD ID:', 48, 100)
  ctx.font = 'bold 36px system-ui,sans-serif'
  const lines = [
    'MULTIPLE UNCONTROLLED RISKS',
    '',
    '- Fall Risk',
    '- Electrical Hazard',
    '- Trip Hazard',
    '',
    'OVERALL: HIGH RISK',
  ]
  let y = 200
  for (const line of lines) {
    ctx.fillText(line, 48, y)
    y += line === '' ? 36 : 56
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(0.55, 0.72),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, side: THREE.DoubleSide }),
  )
  g.add(board)
  return g
}

function makeUnsafeOpeningFloorOutline(zone, rect) {
  const y = zone.floorY + 0.025
  const pts = [
    new THREE.Vector3(rect.minX, y, rect.minZ),
    new THREE.Vector3(rect.maxX, y, rect.minZ),
    new THREE.Vector3(rect.maxX, y, rect.maxZ),
    new THREE.Vector3(rect.minX, y, rect.maxZ),
    new THREE.Vector3(rect.minX, y, rect.minZ),
  ]
  const geo = new THREE.BufferGeometry().setFromPoints(pts)
  const line = new THREE.Line(
    geo,
    new THREE.LineBasicMaterial({ color: 0xff2222, linewidth: 1, transparent: true, opacity: 0.95 }),
  )
  line.name = 'DEBUG_UnsafeOpeningOutline'
  line.userData.hazardId = undefined
  return line
}

async function tryLoadOrPlaceholder(loader, filename, missingSet, makePh, maxDim, nameReal) {
  const url = `/assets/hazards/${filename}`
  if (hasAsset(missingSet, filename)) {
    try {
      const gltf = await loadGlb(loader, url)
      const root = gltf.scene
      root.name = nameReal
      scaleToMaxDimension(root, maxDim)
      return root
    } catch {
      console.warn(`Failed to load ${filename}, using placeholder.`)
    }
  } else {
    warnMissingThenPlaceholder(filename)
  }
  const ph = makePh()
  scaleToMaxDimension(ph, maxDim)
  return ph
}

function collectRaycastMeshes(root, list) {
  root.traverse((o) => {
    if (o.isMesh) list.push(o)
  })
}

/**
 * Load construction hazards inside bedroomZone only (layout from getBedroomLayout).
 */
export async function loadBedroomHazards(scene, zone, missingSet) {
  const rootsById = new Map()
  const raycastList = []
  if (!isBedroomZoneValid(zone)) return { rootsById, raycastList }

  const layout = getBedroomLayout(zone)
  if (!layout) return { rootsById, raycastList }

  const loader = new GLTFLoader()

  const addRoot = (root, id) => {
    scene.add(root)
    setHazardIdOnTree(root, id)
    rootsById.set(id, root)
    clampObjectXZIntoBedroomZone(root, zone, 0.18)
    collectRaycastMeshes(root, raycastList)
  }

  const wire = await tryLoadOrPlaceholder(
    loader,
    'wire_bundle.glb',
    missingSet,
    makePlaceholderTripWire,
    0.48,
    'HAZARD_Level1Bedroom_TripWireBundle',
  )
  if (!wire.name.startsWith('PLACEHOLDER')) wire.name = 'HAZARD_Level1Bedroom_TripWireBundle'
  placeOnBedroomFloor(wire, layout.tripWire.x, layout.tripWire.z, zone)
  wire.rotation.y = layout.tripWire.rotY
  addRoot(wire, 'HAZARD_Level1Bedroom_TripWireBundle')

  const strip = await tryLoadOrPlaceholder(
    loader,
    'power_strip.glb',
    missingSet,
    makePlaceholderPowerStrip,
    0.32,
    'HAZARD_Level1Bedroom_OverloadedPowerStrip',
  )
  if (!strip.name.startsWith('PLACEHOLDER')) strip.name = 'HAZARD_Level1Bedroom_OverloadedPowerStrip'
  placeOnBedroomFloor(strip, layout.powerStrip.x, layout.powerStrip.z, zone)
  strip.rotation.y = layout.powerStrip.rotY
  addRoot(strip, 'HAZARD_Level1Bedroom_OverloadedPowerStrip')

  let bucket
  if (hasAsset(missingSet, 'paint_bucket.glb')) {
    try {
      const gltf = await loadGlb(loader, '/assets/hazards/paint_bucket.glb')
      bucket = gltf.scene
      bucket.name = 'HAZARD_Level1Bedroom_PaintBucket'
      scaleToMaxDimension(bucket, 0.24)
    } catch {
      warnMissingThenPlaceholder('paint_bucket.glb')
      bucket = makePlaceholderPaintBucket()
    }
  } else {
    warnMissingThenPlaceholder('paint_bucket.glb')
    bucket = makePlaceholderPaintBucket()
  }
  placeOnBedroomFloor(bucket, layout.paintBucket.x, layout.paintBucket.z, zone)
  bucket.rotation.y = layout.paintBucket.rotY
  setHazardIdOnTree(bucket, 'HAZARD_Level1Bedroom_PaintBucket')
  scene.add(bucket)
  clampObjectXZIntoBedroomZone(bucket, zone, 0.18)
  collectRaycastMeshes(bucket, raycastList)
  rootsById.set('HAZARD_Level1Bedroom_PaintBucket', bucket)

  const spill = makePaintSpillMesh(zone)
  spill.position.x = layout.paintBucket.x + layout.spillOffset.x
  spill.position.z = layout.paintBucket.z + layout.spillOffset.z
  scene.add(spill)
  clampObjectXZIntoBedroomZone(spill, zone, 0.05)
  spill.position.y = zone.floorY + 0.002
  collectRaycastMeshes(spill, raycastList)
  rootsById.set('HAZARD_Level1Bedroom_SlipPaintSpill', spill)

  const tape = await tryLoadOrPlaceholder(
    loader,
    'caution_tape.glb',
    missingSet,
    makePlaceholderCautionTape,
    0.95,
    'HAZARD_Level1Bedroom_CautionTape',
  )
  if (!tape.name.startsWith('PLACEHOLDER')) tape.name = 'HAZARD_Level1Bedroom_CautionTape'
  placeOnBedroomFloor(tape, layout.cautionTape.x, layout.cautionTape.z, zone)
  tape.rotation.y = layout.cautionTape.rotY
  addRoot(tape, 'HAZARD_Level1Bedroom_CautionTape')

  const barrel = await tryLoadOrPlaceholder(
    loader,
    'safety_barrel.glb',
    missingSet,
    makePlaceholderSafetyBarrel,
    0.68,
    'HAZARD_Level1Bedroom_SafetyBarrel',
  )
  if (!barrel.name.startsWith('PLACEHOLDER')) barrel.name = 'HAZARD_Level1Bedroom_SafetyBarrel'
  placeOnBedroomFloor(barrel, layout.barrel.x, layout.barrel.z, zone)
  barrel.rotation.y = layout.barrel.rotY
  addRoot(barrel, 'HAZARD_Level1Bedroom_SafetyBarrel')

  const sign = makeOpeningWarningBoard()
  sign.position.set(layout.warningSign.x, zone.floorY + 1.05, layout.warningSign.z)
  sign.rotation.y = layout.warningSign.rotY
  scene.add(sign)
  setHazardIdOnTree(sign, 'HAZARD_Level1Bedroom_UnguardedOpeningWarning')
  rootsById.set('HAZARD_Level1Bedroom_UnguardedOpeningWarning', sign)
  clampObjectXZIntoBedroomZone(sign, zone, 0.2)
  sign.position.y = zone.floorY + 1.05
  collectRaycastMeshes(sign, raycastList)

  const outline = makeUnsafeOpeningFloorOutline(zone, layout.unsafeOutline)
  scene.add(outline)

  const ebox = await tryLoadOrPlaceholder(
    loader,
    'electrical_box.glb',
    missingSet,
    makePlaceholderElectricalBox,
    0.38,
    'HAZARD_Level1Bedroom_OpenElectricalBox',
  )
  if (!ebox.name.startsWith('PLACEHOLDER')) ebox.name = 'HAZARD_Level1Bedroom_OpenElectricalBox'
  ebox.position.set(layout.electricalBox.x, layout.electricalBox.y, layout.electricalBox.z)
  ebox.rotation.y = layout.electricalBox.rotY
  scene.add(ebox)
  setHazardIdOnTree(ebox, 'HAZARD_Level1Bedroom_OpenElectricalBox')
  rootsById.set('HAZARD_Level1Bedroom_OpenElectricalBox', ebox)
  if (clampObjectXZIntoBedroomZone(ebox, zone, 0.12)) {
    ebox.position.y = layout.electricalBox.y
  }
  collectRaycastMeshes(ebox, raycastList)

  const rebar = await tryLoadOrPlaceholder(
    loader,
    'rebar_rods.glb',
    missingSet,
    makePlaceholderRebar,
    0.55,
    'HAZARD_Level1Bedroom_ProtrudingRebar',
  )
  if (!rebar.name.startsWith('PLACEHOLDER')) rebar.name = 'HAZARD_Level1Bedroom_ProtrudingRebar'
  placeOnBedroomFloor(rebar, layout.rebar.x, layout.rebar.z, zone)
  rebar.rotation.y = layout.rebar.rotY
  addRoot(rebar, 'HAZARD_Level1Bedroom_ProtrudingRebar')

  if (hasAsset(missingSet, 'extension_cord.glb')) {
    try {
      const gltf = await loadGlb(loader, '/assets/hazards/extension_cord.glb')
      const cord = gltf.scene
      cord.name = 'PROP_ExtensionCord_Decorative'
      scaleToMaxDimension(cord, 0.4)
      placeOnBedroomFloor(cord, layout.tripWire.x - 0.25, layout.tripWire.z + 0.12, zone)
      scene.add(cord)
    } catch {
      /* optional */
    }
  }
  if (hasAsset(missingSet, 'construction_tools.glb')) {
    try {
      const gltf = await loadGlb(loader, '/assets/hazards/construction_tools.glb')
      const tools = gltf.scene
      tools.name = 'PROP_ConstructionTools_Decorative'
      scaleToMaxDimension(tools, 0.35)
      placeOnBedroomFloor(tools, layout.paintBucket.x - 0.35, layout.paintBucket.z + 0.2, zone)
      scene.add(tools)
    } catch {
      /* optional */
    }
  }

  return { rootsById, raycastList }
}

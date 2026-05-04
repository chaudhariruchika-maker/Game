import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export function assetBase() {
  const base = import.meta.env.BASE_URL || '/'
  return base.endsWith('/') ? base : `${base}/`
}

/**
 * Browsers cannot use .ifc as a GPU mesh by themselves. We either:
 * - load **udayproject2.glb** (recommended, converted from IFC), or
 * - load **udayproject2.ifc** from `/public` using web-ifc-three (heavy; large files take a long time).
 *
 * Order: unless `?ifc=1` is in the URL, try GLB first then IFC.
 */
export async function loadBuildingRoot() {
  const base = assetBase()
  const glbUrl = `${base}udayproject2.glb`
  const ifcUrl = `${base}udayproject2.ifc`
  const params = new URLSearchParams(typeof location !== 'undefined' ? location.search : '')
  const preferIfc = params.get('ifc') === '1' || params.get('format') === 'ifc'

  const gltfLoader = new GLTFLoader()

  async function loadGlb() {
    return await new Promise((resolve, reject) => {
      gltfLoader.load(glbUrl, resolve, undefined, reject)
    })
  }

  async function loadIfc() {
    const { IFCLoader } = await import('web-ifc-three/IFCLoader.js')
    const ifcLoader = new IFCLoader()
    await ifcLoader.ifcManager.setWasmPath('https://unpkg.com/web-ifc@0.0.39/')
    return await new Promise((resolve, reject) => {
      ifcLoader.load(ifcUrl, resolve, undefined, reject)
    })
  }

  const order = preferIfc
    ? [
        ['ifc', loadIfc],
        ['glb', loadGlb],
      ]
    : [
        ['glb', loadGlb],
        ['ifc', loadIfc],
      ]

  let lastErr
  let triedIfc = false
  let ifcFailed = false
  for (const [kind, fn] of order) {
    try {
      if (kind === 'glb') {
        const gltf = await fn()
        return {
          root: gltf.scene,
          format: 'glb',
          url: glbUrl,
          usedIfcFallback: preferIfc && ifcFailed,
        }
      }
      triedIfc = true
      const model = await fn()
      return { root: model, format: 'ifc', url: ifcUrl, usedIfcFallback: false }
    } catch (e) {
      lastErr = e
      if (kind === 'ifc') ifcFailed = true
      console.warn(`[building] ${kind} failed:`, e?.message || e)
    }
  }
  throw lastErr || new Error('Could not load udayproject2.glb or udayproject2.ifc from /public/')
}

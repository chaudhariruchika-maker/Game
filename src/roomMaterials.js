import * as THREE from 'three'

/**
 * Try loading a diffuse map from public/assets/textures/<folder>/.
 * Returns null if none found (caller uses MeshStandardMaterial defaults).
 */
export async function tryLoadTextureFolder(baseFolder) {
  const loader = new THREE.TextureLoader()
  const candidates = ['diffuse.jpg', 'diffuse.png', 'color.jpg', 'albedo.jpg', 'diff_1k.jpg']
  const base = `/assets/textures/${baseFolder}/`
  for (const name of candidates) {
    try {
      const tex = await new Promise((resolve, reject) => {
        loader.load(
          base + name,
          resolve,
          undefined,
          () => reject(new Error('missing')),
        )
      })
      tex.colorSpace = THREE.SRGBColorSpace
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping
      return tex
    } catch {
      /* try next */
    }
  }
  return null
}

export function applyTextureToMeshes(root, tex, repeat = [2, 2]) {
  if (!tex) return
  tex.repeat.set(repeat[0], repeat[1])
  root.traverse((o) => {
    if (o.isMesh && o.material && !o.userData.skipTextureSwap) {
      const mat = o.material.clone?.() || o.material
      mat.map = tex
      mat.needsUpdate = true
      o.material = mat
    }
  })
}

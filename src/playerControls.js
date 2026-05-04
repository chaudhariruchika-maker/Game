import * as THREE from 'three'
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js'

/**
 * Step 9 — First-person PointerLockControls, WASD, horizontal movement, fixed eye height.
 */
export function createFirstPersonControls(camera, domElement) {
  const controls = new PointerLockControls(camera, domElement)
  const velocity = new THREE.Vector3()
  const direction = new THREE.Vector3()
  const keys = { KeyW: false, KeyA: false, KeyS: false, KeyD: false }

  const onKeyDown = (e) => {
    if (Object.prototype.hasOwnProperty.call(keys, e.code)) keys[e.code] = true
  }
  const onKeyUp = (e) => {
    if (Object.prototype.hasOwnProperty.call(keys, e.code)) keys[e.code] = false
  }

  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)

  function update(delta, eyeWorldY) {
    if (!controls.isLocked) {
      velocity.x = 0
      velocity.z = 0
      return
    }

    velocity.x -= velocity.x * 10.0 * delta
    velocity.z -= velocity.z * 10.0 * delta

    direction.z = Number(keys.KeyW) - Number(keys.KeyS)
    direction.x = Number(keys.KeyD) - Number(keys.KeyA)
    direction.normalize()

    const speed = 140
    if (keys.KeyW || keys.KeyS) velocity.z -= direction.z * speed * delta
    if (keys.KeyA || keys.KeyD) velocity.x -= direction.x * speed * delta

    controls.moveRight(-velocity.x * delta)
    controls.moveForward(-velocity.z * delta)

    camera.position.y = eyeWorldY
  }

  function dispose() {
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    controls.dispose()
  }

  return { controls, update, dispose, keys }
}

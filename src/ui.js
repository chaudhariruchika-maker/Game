import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js'

/**
 * Step 10 — Camera coordinate debug panel (top-left).
 */
export function createCameraDebugPanel() {
  const wrap = document.createElement('div')
  wrap.id = 'cam-debug'
  wrap.innerHTML = `
    <div>Camera X: <span id="cam-x">0</span></div>
    <div>Camera Y: <span id="cam-y">0</span></div>
    <div>Camera Z: <span id="cam-z">0</span></div>
  `
  document.body.appendChild(wrap)
  const elx = wrap.querySelector('#cam-x')
  const ely = wrap.querySelector('#cam-y')
  const elz = wrap.querySelector('#cam-z')
  return {
    update(camera) {
      elx.textContent = camera.position.x.toFixed(3)
      ely.textContent = camera.position.y.toFixed(3)
      elz.textContent = camera.position.z.toFixed(3)
    },
  }
}

export function createScoreHud(totalHazards = 9) {
  const el = document.createElement('div')
  el.id = 'score-hud'
  el.innerHTML = `Score: <span id="score-val">0</span><br/>Hazards found: <span id="haz-found">0</span> / <span id="haz-total">${totalHazards}</span>`
  document.body.appendChild(el)
  return {
    setScore(s, found) {
      el.querySelector('#score-val').textContent = String(s)
      el.querySelector('#haz-found').textContent = String(found)
    },
    setTotal(n) {
      el.querySelector('#haz-total').textContent = String(n)
    },
  }
}

export function createHazardInspectPanel() {
  const el = document.createElement('div')
  el.id = 'hazard-inspect'
  el.style.display = 'none'
  el.innerHTML = `
    <div id="hi-title"></div>
    <div id="hi-body"></div>
  `
  document.body.appendChild(el)
  return {
    show(meta) {
      el.style.display = 'block'
      el.querySelector('#hi-title').textContent = `Hazard: ${meta.name}`
      el.querySelector('#hi-body').innerHTML = `
        <div>Type: ${meta.type}</div>
        <div>Risk: ${meta.riskLevel}</div>
        <div>Correct action: ${meta.expectedAction}</div>
      `
    },
    hide() {
      el.style.display = 'none'
    },
  }
}

export function createCompletionBanner() {
  const el = document.createElement('div')
  el.id = 'completion-banner'
  el.style.display = 'none'
  document.body.appendChild(el)
  return {
    show(score, found, total) {
      el.style.display = 'block'
      el.innerHTML = `
        <h2>Bedroom hazard inspection complete.</h2>
        <p>Final score: ${score}</p>
        <p>Hazards found: ${found} / ${total}</p>
      `
    },
  }
}

export function createPointerHint() {
  const el = document.createElement('div')
  el.id = 'pointer-hint'
  el.textContent =
    'Click the scene to lock pointer (Esc to unlock). WASD to move. Look at a hazard and press E to inspect.'
  document.body.appendChild(el)
  return {
    setLocked(locked) {
      el.style.display = locked ? 'none' : 'block'
    },
  }
}

export function createCss2DLayer() {
  const labelRenderer = new CSS2DRenderer()
  labelRenderer.domElement.style.cssText =
    'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:1;background:transparent;'
  document.body.appendChild(labelRenderer.domElement)
  return { labelRenderer }
}

/**
 * Step 22 — floating labels above hazards (billboard via CSS2D).
 */
export function attachHazardLabel(_labelRenderer, _scene, root, text, yOffset = 0.65) {
  const div = document.createElement('div')
  div.className = 'hazard-label'
  div.textContent = text
  const obj = new CSS2DObject(div)
  obj.position.set(0, yOffset, 0)
  root.add(obj)
  return obj
}

export function setLabelRendererSize(labelRenderer, w, h) {
  labelRenderer.setSize(w, h)
}

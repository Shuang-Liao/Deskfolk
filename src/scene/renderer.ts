import * as T from 'three'

function softwareRendering(gl: WebGLRenderingContext | WebGL2RenderingContext) {
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const name = gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
  return /Basic Render Driver|WARP|SwiftShader|llvmpipe|softpipe|Software Rasterizer/i.test(name)
}

export function createRenderer(
  canvas: HTMLCanvasElement,
  onResize: (width: number, height: number) => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const software = softwareRendering(renderer.getContext())
  let high = !software
  renderer.shadowMap.enabled = high
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  function resize() {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) return
    // Bound software rasterization cost even on a large or high-DPI display.
    const ratio = high
      ? Math.min(devicePixelRatio * 1.3, 1.72)
      : software
        ? Math.min(0.85, Math.sqrt(650_000 / (width * height)))
        : 0.85
    renderer.setDrawingBufferSize(width, height, ratio)
    onResize(width, height)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  renderer.shadowMap.needsUpdate = true
  return {
    renderer,
    software,
    quality(on: boolean) {
      if (high === on) return
      high = on
      renderer.shadowMap.enabled = high
      renderer.shadowMap.needsUpdate = high
      resize()
    },
    dispose() {
      observer.disconnect()
      renderer.dispose()
    },
  }
}

export function addLights(scene: T.Scene) {
  scene.add(new T.HemisphereLight(0xfff6e9, 0xffdcc6, 1.63))
  const sun = new T.DirectionalLight(0xffedd0, 2.03)
  sun.position.set(-8, 16, 5)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, {
    left: -16,
    right: 16,
    top: 16,
    bottom: -16,
    near: 0.1,
    far: 52,
  })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.bias = -0.00025
  sun.shadow.normalBias = 0.022
  const fill = new T.DirectionalLight(0xc0e7ff, 0.84)
  fill.position.set(6, 8, -10)
  scene.add(sun, fill)
}

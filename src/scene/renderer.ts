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
  const target = new T.WebGLRenderTarget(1, 1, {
    minFilter: T.NearestFilter,
    magFilter: T.NearestFilter,
    depthTexture: new T.DepthTexture(1, 1),
  })
  const screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
  const ink = new T.ShaderMaterial({
    uniforms: {
      moonlight: { value: false },
      paint: { value: target.texture },
      depth: { value: target.depthTexture },
      stepSize: { value: new T.Vector2() },
      planes: { value: new T.Vector3() },
    },
    vertexShader: `varying vec2 pos;
      void main(){pos=uv; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      varying vec2 pos;
      uniform sampler2D paint,depth;
      uniform vec2 stepSize;
      uniform vec3 planes;
      uniform bool moonlight;
      float distanceAt(vec2 p){
        float z=texture2D(depth,p).r;
        float n=planes.x, f=planes.y;
        return planes.z>0.5 ? n*f/(f-z*(f-n)) : mix(n,f,z);
      }
      void main(){
        vec4 c=texture2D(paint,pos);
        if(c.a<0.002){gl_FragColor=vec4(0.);return;}
        vec2 x=vec2(stepSize.x,0.),y=vec2(0.,stepSize.y);
        float d=distanceAt(pos);
        float gap=max(max(distanceAt(pos+x),distanceAt(pos-x)),max(distanceAt(pos+y),distanceAt(pos-y)))-d;
        float line=smoothstep(0.09,0.38,gap);
        vec3 rgb=pow(clamp(c.rgb/c.a,0.,1.),vec3(0.4545));
        rgb=rgb*vec3(1.05,1.01,0.94)+vec3(0.04,0.008,0.045);
        rgb=mix(rgb,vec3(0.18,0.09,0.16),line*0.58);
        if (moonlight) {
          float light=smoothstep(0.67,1.,rgb.r)*smoothstep(0.08,0.38,rgb.r-rgb.b);
          vec3 cool=rgb*vec3(0.52,0.74,0.98)+vec3(0.025,0.03,0.12);
          rgb=mix(cool,rgb*vec3(1.05,0.95,0.93),light);
        }
        rgb=floor(rgb*17.+0.5)/17.;
        gl_FragColor=vec4(rgb*c.a,c.a);
      }`,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), ink)
  quad.frustumCulled = false
  let lastWidth = 0,
    lastHeight = 0,
    lastRatio = 0
  function resize() {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) return
    // Keep the output buffer and the pixel pass allocated across theme changes.
    const ratio = high
      ? Math.min(devicePixelRatio * 1.3, 1.72)
      : software
        ? Math.min(0.85, Math.sqrt(650000 / (width * height)))
        : 0.85
    if (width === lastWidth && height === lastHeight && ratio === lastRatio) return
    lastWidth = width
    lastHeight = height
    lastRatio = ratio
    renderer.setDrawingBufferSize(width, height, ratio)
    const pixelRatio = Math.min(high ? 0.69 : 0.5, (high ? 1050 : 760) / width)
    target.setSize(
      Math.max(1, Math.floor(width * pixelRatio)),
      Math.max(1, Math.floor(height * pixelRatio)),
    )
    ink.uniforms.stepSize.value.set(1 / target.width, 1 / target.height)
    onResize(width, height)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  renderer.shadowMap.needsUpdate = true
  return {
    renderer,
    software,
    draw(
      scene: T.Scene,
      camera: T.PerspectiveCamera | T.OrthographicCamera,
      night: boolean,
      classic: boolean,
    ) {
      if (classic) {
        renderer.render(scene, camera)
        return
      }
      ink.uniforms.moonlight.value = night
      ink.uniforms.planes.value.set(
        camera.near,
        camera.far,
        camera instanceof T.PerspectiveCamera ? 1 : 0,
      )
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      renderer.render(quad, screen)
    },
    quality(on: boolean) {
      if (high === on) return
      high = on
      renderer.shadowMap.enabled = high
      renderer.shadowMap.needsUpdate = high
      resize()
    },
    dispose() {
      observer.disconnect()
      target.dispose()
      quad.geometry.dispose()
      ink.dispose()
      renderer.dispose()
      // Detached canvases can retain a software swap chain until the next GC.
      renderer.forceContextLoss()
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

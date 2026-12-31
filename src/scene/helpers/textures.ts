import { watch } from 'vue'
import { town } from '../../composables/town'
import { tr } from '../../i18n'
import * as T from 'three'
import { mesh, shape, type Parent } from './geometry'

export function surface(
  w: number,
  h: number,
  paint: (v: CanvasRenderingContext2D) => void,
  scale = 1,
) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  const ctx = canvas.getContext('2d')!
  ctx.scale(canvas.width / w, canvas.height / h)
  paint(ctx)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = scale < 1 ? 1 : 4
  return tex
}
export function panel(
  p: Parent,
  tex: T.Texture,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  alpha = false,
) {
  return mesh(
    p,
    shape('plane', () => new T.PlaneGeometry()),
    new T.MeshBasicMaterial({ map: tex, transparent: alpha, depthWrite: !alpha }),
    x,
    y,
    z,
  ).scale.set(w, h, 1)
}
export function localizedSurface(
  w: number,
  h: number,
  paint: (v: CanvasRenderingContext2D) => void,
  scale = 1,
) {
  const tex = surface(w, h, paint, scale)
  const stop = watch(
    () => town.locale,
    () => {
      const ctx = (tex.image as HTMLCanvasElement).getContext('2d')!
      ctx.clearRect(0, 0, w, h)
      paint(ctx)
      tex.needsUpdate = true
    },
  )
  tex.addEventListener('dispose', stop)
  return tex
}
export function sign(
  p: Parent,
  s: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  color = '#ffffff',
) {
  panel(
    p,
    localizedSurface(
      1024,
      168,
      (v) => {
        v.font = 'bold 110px "Microsoft YaHei",Arial'
        v.fillStyle = color
        v.textAlign = 'center'
        v.textBaseline = 'middle'
        v.fillText(tr(s), 512, 87, 1000)
      },
      Math.min(1, w / 3, p.userData.lowDetail ? 0.5 : 1),
    ),
    x,
    y,
    z,
    w,
    h,
    true,
  )
}
const ao = new T.MeshBasicMaterial({
  map: surface(128, 128, (v) => {
    let g = v.createRadialGradient(64, 64, 6, 64, 64, 64)
    g.addColorStop(0, '#26103388')
    g.addColorStop(1, '#29122e00')
    v.fillStyle = g
    v.fillRect(0, 0, 128, 128)
  }),
  transparent: true,
  depthWrite: false,
})
export function shadow(p: Parent, x: number, z: number, w: number, d: number, y = 0.02) {
  const o = mesh(
    p,
    shape('plane', () => new T.PlaneGeometry()),
    ao,
    x,
    y,
    z,
  )
  o.scale.set(w, d, 1)
  o.rotation.x = -Math.PI / 2
}

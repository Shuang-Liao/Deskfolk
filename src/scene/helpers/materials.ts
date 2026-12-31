import * as T from 'three'

export type Paint = string | T.Material
const mats = new Map<string, T.Material>()
export function material(c: Paint) {
  if (typeof c !== 'string') return c
  if (!mats.has(c)) mats.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.86 }))
  return mats.get(c)!
}

export const baked = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 })
export const diffuse = new T.MeshLambertMaterial({ vertexColors: true })

export const ink = '#392b40',
  white = '#fff6dc',
  wood = '#e49852',
  leg = '#624055',
  brass = '#e6973a',
  mint = '#81ac53'

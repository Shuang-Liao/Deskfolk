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

export const ink = '#25344b',
  white = '#fff6dc',
  wood = '#f5b572',
  leg = '#384358',
  brass = '#e6973a',
  mint = '#21b9a3'

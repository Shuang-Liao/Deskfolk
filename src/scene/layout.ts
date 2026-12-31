export const boss = { x: -10.65, z: -4.48 }
export const meeting = { x: 10.53, z: -4 }
const coffee = { x: 11.4, z: 3.3 }
export function layoutFor(count: number) {
  const rows = Math.ceil(count / 4)
  const extension = Math.max(0, rows - 3) * 4
  const stations = Array.from({ length: count }, (_, i) => ({
    x: ((i % 4) - (Math.min(4, count) - 1) / 2) * 4,
    z: (Math.floor(i / 4) - Math.min(1, (rows - 1) / 2)) * 4 - 0.16,
  }))
  return { count, extension, stations, points: [...stations, boss, meeting, coffee] }
}
export type Layout = ReturnType<typeof layoutFor>

export type Obstacle = [left: number, right: number, back: number, front: number]

export function arrivalAt(index: number, { points, count }: Layout) {
  const point = points[index]
  switch (index - count) {
    case 0:
      return { x: -10.64, z: -1.21, yaw: 0, pitch: -0.12 }
    case 1:
      return { x: 10.55, z: -0.87, yaw: 0, pitch: -0.2 }
    case 2:
      return { x: 10.58, z: 5.13, yaw: 0, pitch: -0.22 }
    default:
      return {
        x: point.x - (index % 4 === 0 ? 1.69 : 1.838),
        z: point.z - 1.926,
        yaw: -Math.PI + 0.606,
        pitch: -0.148,
      }
  }
}

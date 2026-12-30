import { CAFE, MEETING_ROOM, OFFICE, STAFF_COUNT } from '../constants/studio'

export const stations = Array.from({ length: STAFF_COUNT }, (_, i) => ({
  x: ((i % 4) - 1.5) * 4,
  z: (Math.floor(i / 4) - 1) * 4 - 0.16,
}))
export const boss = { x: -10.65, z: -4.48 }
export const meeting = { x: 10.53, z: -4 }
const coffee = { x: 11.4, z: 3.3 }
export const points = [...stations, boss, meeting, coffee]

export type Obstacle = [left: number, right: number, back: number, front: number]

export function arrivalAt(index: number) {
  const point = points[index]
  switch (index) {
    case OFFICE:
      return { x: -10.64, z: -1.21, yaw: 0, pitch: -0.12 }
    case MEETING_ROOM:
      return { x: 10.55, z: -0.87, yaw: 0, pitch: -0.2 }
    case CAFE:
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

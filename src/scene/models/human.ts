import type { Gesture } from '../../types/studio'
import type { Group } from 'three'
import { roster } from '../../constants/people'
import { ball, box, cyl, group, batch, rod, type Parent } from '../helpers/geometry'
import { ink, white, brass } from '../helpers/materials'
import { mug } from './furniture'

const skinTones = ['#ffbb90', '#eaa578', '#ffcca4', '#c78458', '#ffbd8b', '#ecab80']
export function human(parent: Parent, id: number, seated: boolean) {
  const root = group(parent),
    body = group(root, 0, seated ? 0.866 : 1, 0)
  const [, , , style, cloth, hair] = roster[id],
    skin = skinTones[id % 6],
    pants = id % 3 ? '#263650' : '#545174'
  const head = group(body, 0, 0.974, 0.03),
    eyes = group(head)
  const arms: Group[] = [],
    legs: Group[] = []
  for (const i of [-1, 1]) {
    const leg = group(root, i * 0.185, seated ? 0.86 : 1, 0)
    legs.push(leg)
    if (seated) rod(leg, pants, [0, 0, 0], [0, 0, 0.54], 0.16)
    const z = seated ? 0.54 : 0,
      len = seated ? 0.67 : 0.81
    cyl(leg, pants, 0, -len / 2, z, 0.158, len, 0.128)
    box(leg, white, 0, -len - 0.024, z + 0.07, 0.33, 0.19, 0.48, 0.09)
    box(leg, ink, 0, -len - 0.097, z + 0.07, 0.34, 0.06, 0.5, 0.029)
    batch(leg)
    const arm = group(body, 0.377 * i, 0.57, 0)
    arms.push(arm)
    const elbow = [i * 0.07, -0.295, seated ? 0.18 : 0.04],
      hand = [seated ? i * -0.094 : i * 0.07, seated ? -0.03 : -0.59, seated ? 0.758 : 0.1]
    ball(arm, cloth, 0, 0, 0, 0.142)
    rod(arm, cloth, [0, 0, 0], elbow, 0.14)
    ball(arm, cloth, elbow[0], elbow[1], elbow[2], 0.14)
    rod(arm, cloth, elbow, hand, 0.115)
    ball(arm, skin, hand[0], hand[1], hand[2], 0.115, 0.076, 0.107)
    if (seated)
      for (let n = 0; n < 4; n++)
        ball(
          arm,
          skin,
          hand[0] + (n - 1.5) * 0.044,
          hand[1] - 0.023,
          hand[2] + 0.082,
          0.025,
          0.033,
          0.067,
        )
    batch(arm)
  }
  const cup = group(arms[1], -0.229, -0.115, 0.772)
  mug(cup, 0, 0, 0, white)
  batch(cup)
  cup.visible = false
  const shirt = group(body)
  box(shirt, cloth, 0, 0.32, 0, 0.774, 0.745, 0.492, 0.18)
  cyl(shirt, skin, 0, 0.756, 0, 0.146, 0.206)
  cyl(shirt, white, 0, 0.68, 0, 0.23, 0.1, 0.28)
  for (const s of [-1, 1]) rod(shirt, ink, [s * 0.19, 0.67, 0.195], [0, 0.34, 0.266], 0.019)
  box(shirt, white, 0, 0.26, 0.262, 0.138, 0.16, 0.024, 0.012)
  box(shirt, '#44bcbc', 0, 0.303, 0.28, 0.104, 0.044, 0.01)
  // Folded lapels, stitched shoulders, badge inset and a pen in the breast pocket.
  for (const s of [-1, 1]) {
    box(shirt, white, s * 0.113, 0.608, 0.24, 0.12, 0.068, 0.03).rotation.z = s * 0.47
    box(shirt, cloth, s * 0.27, 0.595, 0.235, 0.128, 0.04, 0.044)
    box(shirt, '#ffffff', s * 0.235, 0.485, 0.252, 0.032, 0.028, 0.019)
    box(shirt, ink, s * 0.238, 0.352, 0.251, 0.12, 0.025, 0.02)
  }
  box(shirt, brass, -0.243, 0.424, 0.26, 0.032, 0.124, 0.018)
  box(shirt, ink, 0, 0.249, 0.28, 0.076, 0.018, 0.012)
  batch(shirt)
  // Both faces share the employee's pose, blink and interaction animation.
  function makeFace(classic: boolean) {
    const face = group(head, 0, 0.26)
    const lids = group(eyes)
    if (classic) {
      box(face, skin, 0, 0, 0, 0.978, 0.916, 0.87, 0.345)
      for (const s of [-1, 1]) {
        ball(face, skin, s * 0.494, -0.04, 0.012, 0.09, 0.119, 0.085)
        ball(face, '#f49375', s * 0.307, -0.121, 0.402, 0.072, 0.033, 0.019)
        ball(lids, '#2d1d2c', s * 0.2, 0.24, 0.439, 0.048, 0.069, 0.025)
        ball(lids, white, s * 0.2 - 0.012, 0.265, 0.46, 0.015)
        ball(face, hair, s * 0.203, 0.115, 0.441, 0.085, 0.018, 0.012).rotation.z = s * 0.1
        if ([1, 7, 9, 11].includes(id)) {
          const color = id === 9 ? brass : ink
          for (let j = 0; j < 16; j++) {
            const a = (j * Math.PI) / 8
            rod(
              face,
              color,
              [s * 0.199 + 0.145 * Math.cos(a), -0.018 + 0.122 * Math.sin(a), 0.462],
              [
                s * 0.199 + 0.145 * Math.cos(a + Math.PI / 8),
                -0.018 + 0.122 * Math.sin(a + Math.PI / 8),
                0.462,
              ],
              0.014,
            )
          }
          rod(face, color, [s * 0.33, 0, 0.46], [s * 0.516, 0.04, 0.07], 0.015)
          box(face, color, 0, 0, 0.463, 0.11, 0.022, 0.021)
        }
        rod(face, '#843c36', [0, -0.208, 0.438], [s * 0.064, -0.186, 0.43], 0.013)
      }
      ball(face, skin, 0, -0.104, 0.44, 0.047, 0.036, 0.039)
      box(face, hair, 0, 0.188, -0.112, 1.042, 0.736, 0.82, 0.32)
      ball(face, hair, 0, 0.356, -0.005, 0.548, 0.275, 0.499)
      if (style !== '工装帽')
        for (let i = -2; i <= 2; i++) {
          const x = i * 0.186
          ball(
            face,
            hair,
            x,
            0.35 - 0.08 * Math.abs(i) + (id % 3 === 0 ? 0.08 : 0),
            0.363 - 0.029 * i * i,
            0.166,
            0.15 + 0.055 * ((i + id) % 2),
            0.123,
          ).rotation.z = -0.6
        }
      for (const s of [-1, 1]) {
        ball(face, hair, s * 0.454, 0.155, 0.126, 0.08, 0.24, 0.19)
        if (style === '长发' || style === '双髻')
          ball(face, hair, s * 0.42, -0.1, -0.18, 0.146, 0.53, 0.296)
        if (style === '双髻') ball(face, hair, s * 0.496, 0.399, -0.175, 0.204)
        if (style === '耳机') {
          for (let k = 0; k < 10; k++) {
            let a = k * 0.154
            rod(
              face,
              ink,
              [s * 0.561 * Math.cos(a), 0.638 * Math.sin(a), 0],
              [s * 0.561 * Math.cos(a + 0.16), 0.638 * Math.sin(a + 0.16), 0],
              0.053,
            )
          }
          ball(face, ink, s * 0.554, 0, 0.016, 0.119, 0.212, 0.193)
          ball(face, cloth, s * 0.618, 0, 0.016, 0.092, 0.168, 0.146)
          ball(face, white, s * 0.704, 0, 0.016, 0.013, 0.067, 0.065)
        }
      }
      if (style === '丸子头') {
        ball(face, hair, 0, 0.641, -0.182, 0.256, 0.236, 0.26)
        cyl(face, brass, 0, 0.544, -0.182, 0.25, 0.07)
      }
      if (style === '工装帽') {
        ball(face, cloth, 0, 0.395, -0.006, 0.581, 0.345, 0.584)
        ball(face, cloth, 0, 0.364, 0.421, 0.529, 0.062, 0.306)
        box(face, white, 0, 0.51, 0.551, 0.16, 0.073, 0.02)
      }
    } else {
      // Layered blocks keep the face readable from the front, sides and behind.
      const block = (
        color: string,
        x: number,
        y: number,
        z: number,
        w: number,
        h: number,
        d: number,
      ) => box(face, color, x / 16, y / 16, z / 16, w / 16, h / 16, d / 16)
      block(skin, 0, 0, 0, 15, 10, 13)
      block(skin, 0, -5, 0, 13.8, 1.5, 12.5)
      block(skin, 0, -6, 0, 12, 1.5, 12)
      block(hair, 0, 2, -4, 17, 12, 8)
      block(hair, 0, 6, 0, 17, 5, 15)
      block(hair, 0, 9, 0, 13, 1.5, 12)
      for (const s of [-1, 1]) block('#953d44', s * 1.2, -3.06, 6.6, 0.6, 0.65, 0.3)
      const accent = ['#8d5150', '#594050', '#ba7763', '#925048', '#995d43', '#625065'][id % 6]
      for (let i = -3; i <= 3; i++) {
        const len = 1 + (((i + 4 + id) * 7) % 3)
        block(hair, i * 2, 4 - len / 2, 7.15, 2.04, len, 1)
        if ((i + id) % 3 === 0) block(accent, i * 2, 7, 7.55, 2, 1, 0.2)
      }
      for (const s of [-1, 1]) {
        block(skin, s * 8, -1, 0, 1.4, 3, 3)
        block(hair, s * 7.6, 3, 3, 1.8, 7, 6)
        block('#ec8061', s * 5, -2.5, 6.55, 2.5, 1, 0.25)
        box(lids, '#352033', s * 0.21, 0.24, 0.42, 0.113, 0.177, 0.036)
        box(lids, white, s * 0.21 - 0.024, 0.293, 0.444, 0.046, 0.05, 0.012)
        block(hair, s * 3.4, 1.8, 6.65, 2.1, 0.55, 0.34)
        if ([1, 7, 9, 11].includes(id)) {
          const frame = id === 9 ? brass : ink
          for (const j of [-1, 1]) {
            block(frame, s * 3.35, -0.4 + j * 2.15, 7.35, 5.3, 0.55, 0.5)
            block(frame, s * 3.35 + j * 2.45, -0.4, 7.35, 0.52, 4.3, 0.5)
          }
          block(frame, s * 7, 0.3, 6.9, 2.6, 0.6, 0.56)
          block(frame, s * 7.98, 0.3, 4, 0.6, 0.6, 6)
        }
        if (style === '长发' || style === '双髻') {
          block(hair, s * 7.5, -2, -3, 2.5, 13, 7)
          block(hair, s * 6.8, -7, -3, 2, 6, 5)
        }
        if (style === '双髻') {
          block(hair, s * 8, 7, -1, 5, 5, 6)
          block(cloth, s * 7, 6, 2, 2, 2, 1)
        }
        if (style === '耳机') {
          block(ink, s * 8.8, 3, 0, 1, 11, 2.6)
          block(ink, s * 9, 0, 0, 2, 6, 6)
          block(cloth, s * 10, 0, 0, 1.6, 4, 4)
          block(white, s * 11, 0, 0, 0.5, 2, 2)
        }
      }
      if ([1, 7, 9, 11].includes(id)) block(ink, 0, 0, 7.4, 2, 0.55, 0.5)
      block('#953d44', 0, -3.55, 6.6, 2, 0.7, 0.28)
      block('#ffba91', 0, -1.8, 6.65, 1, 1, 0.64)
      if (style === '耳机') block(ink, 0, 9.7, 0, 16, 1.3, 2.6)
      if (style === '丸子头') {
        block(hair, 0, 11, -2, 7, 5, 7)
        block(cloth, 0, 9.7, -2, 8, 1.4, 8)
      }
      if (style === '工装帽') {
        block(cloth, 0, 7, 0, 18, 4, 16)
        block(cloth, 0, 9, 0, 14, 2, 13)
        block(cloth, 0, 5, 8, 18, 1, 5)
        block(white, 0, 7, 8.1, 3, 2, 0.45)
      }
      for (const s of [-1, 1]) {
        block('#af6657', s * 7.92, -1.25, 1.56, 0.74, 1.65, 0.29)
        block('#f7ac87', s * 4.6, -2.2, 6.76, 1.3, 0.42, 0.16)
        box(lids, '#744348', s * 0.21, 0.195, 0.441, 0.075, 0.041, 0.012)
        block(hair, s * 6.85, 2.25, 6.89, 1, 3.45, 1.26)
        block(accent, s * 6.2, 5.94, 7.64, 1.62, 0.55, 0.23)
        if (style === '长发' || style === '双髻') {
          block(brass, s * 8.1, -3.1, 1.5, 1.05, 1.7, 0.8)
          block(hair, s * 7.5, -4, 2.5, 1.3, 7, 1.5)
        }
      }
      if (style === '短发' || style === '长发' || style === '丸子头') {
        for (let j = 0; j < 4; j++) {
          const side = id % 2 === 0 ? 1 : -1
          block(hair, side * (j * 1.75 - 3), 9.22 + Math.sin(j) * 0.56, 2.6, 2.2, 1.7, 6.4)
          block(accent, side * (j * 1.75 - 3), 8.44, 6.55, 1.53, 0.7, 0.4)
        }
        if (style === '长发') {
          block(brass, 5.45, 3.22, 7.85, 3.05, 0.7, 0.51)
          block(white, 5.9, 3.27, 8.15, 0.78, 1.32, 0.27)
        }
      }
    }
    batch(face)
    batch(lids)
    return (visible: boolean) => {
      face.visible = lids.visible = visible
    }
  }
  const smoothFace = makeFace(true)
  const pixelFace = makeFace(false)
  const heart = group(head, 0.72, 0.9, 0)
  for (const side of [-1, 1]) box(heart, '#ff556e', side * 0.083, 0.1, 0, 0.108, 0.06, 0.07)
  box(heart, '#ff556e', 0, 0.03, 0, 0.36, 0.1, 0.075)
  box(heart, '#ff556e', 0, -0.043, 0, 0.24, 0.06, 0.075)
  box(heart, '#ff556e', 0, -0.102, 0, 0.12, 0.06, 0.075)
  box(heart, white, -0.09, 0.072, 0.04, 0.048, 0.048, 0.02)
  batch(heart)
  heart.visible = false
  return {
    root,
    setClassic(classic: boolean) {
      smoothFace(classic)
      pixelFace(!classic)
    },
    animate(
      t: number,
      active: boolean,
      walking = false,
      meeting = false,
      drinks = false,
      gesture?: Gesture,
      elapsed = 0,
      look = 0,
    ) {
      const a = t * 1.25 + id * 8.3
      const phase = (t + id * 4.1) % 12
      const lift = Math.max(0, Math.min(1, elapsed * 3, (2.1 - elapsed) * 2.5))
      const sip = gesture
        ? gesture === 'coffee'
          ? lift
          : 0
        : drinks && !active && !meeting
          ? Math.pow(Math.max(0, Math.sin(phase * 1.35)), 2) * (phase < 2.33 ? 1 : 0)
          : 0
      cup.visible = gesture ? gesture === 'coffee' : drinks && !active && !meeting
      body.position.y =
        (seated ? 0.866 : 1) +
        0.014 * Math.sin(a * 2) +
        (walking ? 0.052 * Math.abs(Math.sin(t * 9)) : 0)
      body.rotation.x = active ? 0.076 : 0.019 * Math.cos(a)
      head.rotation.y = active ? -0.22 + 0.09 * Math.sin(a * 1.4) : 0.38 * Math.sin(a * 0.62)
      if (meeting) head.rotation.y = 0.58 * Math.sin(a * 0.76)
      if (look && !active && !meeting && !gesture) head.rotation.y = look * (0.65 + 0.35 * Math.sin(a))
      if (cup.visible) head.rotation.y *= 1 - sip
      head.rotation.x = active
        ? 0.085 + 0.048 * Math.cos(a * 2)
        : meeting
          ? 0.09 * Math.sin(t * 6)
          : 0.046 * Math.sin(a) - sip * 0.08
      heart.visible = gesture === 'cheer' && lift > 0
      if (heart.visible) {
        heart.position.y = 0.72 + elapsed * 0.19
        heart.scale.setScalar(lift * (1 + 0.14 * Math.sin(elapsed * 10)))
      }
      head.rotation.z = 0
      if (gesture) {
        head.rotation.y = -0.52
        head.rotation.x = -0.18 - sip * 0.1
        if (gesture === 'report') head.rotation.x += 0.19 * lift * Math.sin(elapsed * 8)
        if (gesture === 'cheer') {
          head.rotation.z = 0.18 * lift
          body.position.y += 0.1 * lift * Math.abs(Math.sin(elapsed * 6))
        }
      }
      eyes.scale.y = 0.99 - 0.92 * Math.pow(Math.max(0, Math.cos(a)), 450)
      eyes.position.y = 0.24 * (1 - eyes.scale.y)
      arms.forEach((arm, j) => {
        const side = j ? 1 : -1
        arm.rotation.x = walking
          ? side * 0.46 * Math.sin(t * 9)
          : seated
            ? active
              ? 0.082 * Math.sin(t * 14 + id + j * 2)
              : 0.042 + 0.017 * Math.cos(a)
            : 0
        arm.rotation.y = arm.rotation.z = 0
        if (j === 1 && cup.visible) {
          arm.rotation.x = -0.05 - 0.65 * sip
          arm.rotation.y = -0.1 * sip
          cup.rotation.x = 0.055 + 0.38 * sip
        }
        if (meeting && !gesture)
          arm.rotation.x = -0.09 - 0.26 * Math.max(0, Math.sin(a * 2 + j * 3.1))
        if (gesture === 'wave' && !j) {
          arm.rotation.order = 'ZXY'
          arm.rotation.x -= 1.28 * lift
          arm.rotation.z = (0.55 + 0.33 * Math.sin(elapsed * 12)) * lift
        }
        if (gesture === 'cheer') {
          arm.rotation.x -= 0.95 * lift
          arm.rotation.y = side * 0.65 * lift
        }
        legs[j].rotation.x = walking ? -side * 0.5 * Math.sin(t * 9) : 0
      })
    },
  }
}

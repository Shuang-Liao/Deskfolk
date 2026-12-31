// Deterministic landscape shared by the office windows and the cutaway backdrop.
export function paintValley(v: CanvasRenderingContext2D, w: number, h: number, night = false) {
  let seed = 241
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function rect(c: string, x: number, y: number, a: number, b: number) {
    v.fillStyle = c
    v.fillRect(Math.floor(x), Math.floor(y), Math.ceil(a), Math.ceil(b))
  }
  for (let y = 0; y < h; y++) {
    const sky = night
      ? ['#1d1e4a', '#222c60', '#283e77', '#435798', '#7869ad', '#f7a29c']
      : ['#66b2d6', '#79c3df', '#8dd3e5', '#a4dfe8', '#c3e9e4', '#ffebc1']
    rect(sky[Math.min(5, Math.floor((y / h) * 14))], 0, y, w, 1)
  }
  for (let i = -10; i <= 10; i++) {
    const r = Math.round(Math.sqrt(105 - i * i))
    rect(night ? '#fff2d7' : '#fff6bf', w * 0.73 - r, h * 0.16 + i, 2 * r, 1)
  }
  for (let i = 0; i < w / 47; i++) {
    const x = random() * w,
      y = random() * h * 0.26
    if (night) {
      for (let k = 0; k < 7; k++) rect('#ffebbe', random() * w, random() * h * 0.33, 1, 1)
      continue
    }
    rect('#e1f6ec', x, y, 32, 2)
    rect('#fff9db', x + 4, y - 2, 23, 3)
    rect('#fff9db', x + 9, y - 4, 11, 3)
    rect('#fff9db', x + 12, y - 6, 6, 2)
  }
  for (let l = 0; l < 3; l++)
    for (let x = 0; x < w; x++) {
      const y =
        h * (0.34 + l * 0.115 + 0.064 * Math.sin(x / 20 + l * 3) + 0.028 * Math.sin(x / 7 + l))
      rect(['#7399b5', '#548e91', '#52805e'][l], x, y, 1, h - y)
      rect(['#a4bac6', '#7cb5a4', '#8bb862'][l], x, y, 1, 2)
    }
  rect('#97be59', 0, h * 0.66, w, h)
  for (let x = 0; x < w; x += 5 + random() * 10) {
    const y = h * 0.7 - random() * 8
    rect('#694434', x, y, 2, 6)
    for (let j = 0; j < 4; j++) {
      const a = 3 + j * 1.5
      rect('#2c6051', x - a, y - 12 + j * 4, 2 * a, 5)
      rect('#477e50', x - a, y - 12 + j * 4, a, 3)
      rect('#72a451', x - a, y - 12 + j * 4, a, 1)
    }
  }
  for (let x = 26; x < w; x += 105) {
    const y = h * 0.76
    rect('#fff0ad', x, y - 10, 18, 10)
    rect('#744237', x + 12, y - 19, 3, 9)
    for (let i = 0; i < 6; i++)
      rect(i === 5 ? '#78353b' : '#cf5f39', x + 7 - i * 2, y - 20 + 2 * i, 5 + i * 4, 2)
    rect('#75453d', x + 7, y - 6, 4, 6)
    for (const k of [2, 13]) rect('#457287', x + k, y - 7, 3, 3)
  }
  for (let i = 0; i < (w * h) / 49; i++) {
    const x = random() * w,
      y = h * (0.78 + random() * 0.22)
    rect(random() < 0.5 ? '#88b750' : '#acce60', x, y, 2 + random() * 4, 1)
    if (i % 7 === 0) {
      rect('#568e45', x, y, 1, 3)
      rect(['#ffed92', '#fffcd8', '#fd9483'][i % 3], x - 1, y - 1, 3, 2)
    }
  }
  if (night) {
    v.save()
    v.globalCompositeOperation = 'multiply'
    rect('#7063ba', 0, h * 0.33, w, h)
    v.restore()
    for (let x = 26; x < w; x += 105)
      for (const k of [2, 13]) rect('#ffd583', x + k, h * 0.76 - 7, 3, 3)
  }
}
const backgrounds = new Map<boolean, string>()
export function valleyBackground(night = false) {
  const cached = backgrounds.get(night)
  if (cached) return cached
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 288
  const pen = c.getContext('2d')!
  paintValley(pen, 512, 288, night)
  const url = 'url(' + c.toDataURL() + ')'
  backgrounds.set(night, url)
  return url
}

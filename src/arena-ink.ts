// Common primitives in 960-wide arena coordinates.
export type Pen = CanvasRenderingContext2D
export type Paint = string | CanvasGradient
export type Rand = () => number
export const TAU = Math.PI * 2
export const PAD = 32
export const WIDTH = 960 + PAD * 2

export function seed(n: number): Rand {
  return () => ((n = Math.imul(1664525, n) + 1013904223 >>> 0) / 4294967296)
}
export function ramp(c: Pen, y: number, end: number, ...colors: string[]) {
  const grad = c.createLinearGradient(0, y, 0, end)
  colors.forEach((v, i) => grad.addColorStop(i / (colors.length - 1), v))
  return grad
}
export function box(c: Pen, p: Paint, x: number, y: number, w: number, h: number) {
  c.fillStyle = p
  c.fillRect(x, y, w, h)
}
export function disk(c: Pen, p: Paint, x: number, y: number, r: number) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fillStyle = p
  c.fill()
}
export function glow(c: Pen, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  box(c, g, x-r, y-r, 2*r, 2*r)
}
export function poly(c: Pen, p: Paint, ...xy: number[]) {
  c.beginPath()
  for (let i=0; i<xy.length; i+=2) c.lineTo(xy[i], xy[i+1])
  c.closePath()
  c.fillStyle = p
  c.fill()
}
export function line(c: Pen, p: Paint, w: number, ...xy: number[]) {
  c.beginPath()
  for (let i=0; i<xy.length; i+=2) c.lineTo(xy[i], xy[i+1])
  c.lineWidth = w
  c.strokeStyle = p
  c.stroke()
}

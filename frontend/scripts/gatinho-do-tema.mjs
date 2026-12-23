#!/usr/bin/env node
/**
 * Prepara a imagem do gatinho DORMINDO para o botão de tema (tema escuro).
 *
 *   npm run tema:dormindo -- caminho/para/tema-dormindo.png
 *
 * Mesmo recorte do gatinho acordado: fica só a maior forma conectada (a cabeça; "zzz" e
 * tracinhos soltos saem), centralizada ocupando 96% do quadrado, em 32 e 64 px.
 * Grava src/assets/tema/dormindo-32.png e dormindo-64.png; o botão passa a usar sozinho
 * (enquanto não existem, o tema escuro mostra o gatinho acordado com uma luinha).
 * Só usa o Node (zlib), sem dependência. Aceita PNG de 8 bits RGB ou RGBA, sem entrelaçamento.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import zlib from 'node:zlib'

const entrada = process.argv[2]
if (!entrada) {
  console.error('Use: npm run tema:dormindo -- caminho/para/tema-dormindo.png')
  process.exit(1)
}
const destino = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'assets', 'tema')

// ---------------------------------------------------------------- PNG: ler
function lerPng(arquivo) {
  const s = readFileSync(arquivo)
  let o = 8
  let ihdr
  const idat = []
  while (o < s.length) {
    const len = s.readUInt32BE(o)
    const tipo = s.toString('ascii', o + 4, o + 8)
    const d = s.subarray(o + 8, o + 8 + len)
    if (tipo === 'IHDR') ihdr = d
    if (tipo === 'IDAT') idat.push(d)
    o += 12 + len
  }
  const w = ihdr.readUInt32BE(0)
  const h = ihdr.readUInt32BE(4)
  const [prof, cor, , , entrelacado] = [ihdr[8], ihdr[9], ihdr[10], ihdr[11], ihdr[12]]
  if (prof !== 8 || ![2, 6].includes(cor) || entrelacado) throw new Error('PNG precisa ser 8 bits, RGB ou RGBA, sem entrelaçamento')
  const bpp = cor === 6 ? 4 : 3
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const linha = w * bpp
  const px = Buffer.alloc(h * linha)
  for (let y = 0; y < h; y++) {
    const filtro = raw[y * (linha + 1)]
    for (let i = 0; i < linha; i++) {
      const v = raw[y * (linha + 1) + 1 + i]
      const a = i >= bpp ? px[y * linha + i - bpp] : 0
      const b = y ? px[(y - 1) * linha + i] : 0
      const c = y && i >= bpp ? px[(y - 1) * linha + i - bpp] : 0
      const p = a + b - c
      const pr = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c
      px[y * linha + i] = (v + [0, a, b, (a + b) >> 1, pr][filtro]) & 255
    }
  }
  // sempre RGBA
  const rgba = Buffer.alloc(w * h * 4, 255)
  for (let k = 0; k < w * h; k++) px.copy(rgba, k * 4, k * bpp, k * bpp + bpp)
  return { w, h, px: rgba }
}

// ---------------------------------------------------------------- PNG: gravar
const CRC = new Int32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c
})
const crc = (buf) => {
  let c = -1
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8)
  return (c ^ -1) >>> 0
}
function pedaco(tipo, dados) {
  const t = Buffer.from(tipo)
  const l = Buffer.alloc(4)
  l.writeUInt32BE(dados.length)
  const c = Buffer.alloc(4)
  c.writeUInt32BE(crc(Buffer.concat([t, dados])))
  return Buffer.concat([l, t, dados, c])
}
function gravarPng(arquivo, lado, px) {
  const linhas = Buffer.alloc(lado * (lado * 4 + 1))
  for (let y = 0; y < lado; y++) px.copy(linhas, y * (lado * 4 + 1) + 1, y * lado * 4, (y + 1) * lado * 4)
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(lado)
  ihdr.writeUInt32BE(lado, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  writeFileSync(
    arquivo,
    Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pedaco('IHDR', ihdr), pedaco('IDAT', zlib.deflateSync(linhas, { level: 9 })), pedaco('IEND', Buffer.alloc(0))]),
  )
}

// ---------------------------------------------------------------- recorte
const { w: W, h: H, px } = lerPng(entrada)
const opaco = (k) => px[k * 4 + 3] > 24
const rotulo = new Int32Array(W * H).fill(-1)
const tamanhos = []
for (let k = 0; k < W * H; k++) {
  if (rotulo[k] !== -1 || !opaco(k)) continue
  const n = tamanhos.length
  let cont = 0
  const fila = [k]
  rotulo[k] = n
  while (fila.length) {
    const q = fila.pop()
    cont++
    const qx = q % W
    const qy = (q / W) | 0
    for (const v of [qx > 0 ? q - 1 : -1, qx < W - 1 ? q + 1 : -1, qy > 0 ? q - W : -1, qy < H - 1 ? q + W : -1]) {
      if (v >= 0 && rotulo[v] === -1 && opaco(v)) {
        rotulo[v] = n
        fila.push(v)
      }
    }
  }
  tamanhos.push(cont)
}
const cabeca = tamanhos.indexOf(Math.max(...tamanhos))
// fora da cabeça (e longe da borda dela) fica transparente
for (let k = 0; k < W * H; k++) {
  if (rotulo[k] === cabeca) continue
  const kx = k % W
  const ky = (k / W) | 0
  let perto = false
  if (rotulo[k] === -1) {
    for (let dy = -2; dy <= 2 && !perto; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const v = (ky + dy) * W + kx + dx
        if (v >= 0 && v < W * H && rotulo[v] === cabeca) {
          perto = true
          break
        }
      }
    }
  }
  if (!perto) px[k * 4 + 3] = 0
}
let [x0, y0, x1, y1] = [W, H, 0, 0]
for (let k = 0; k < W * H; k++) {
  if (px[k * 4 + 3] <= 8) continue
  const kx = k % W
  const ky = (k / W) | 0
  x0 = Math.min(x0, kx)
  x1 = Math.max(x1, kx)
  y0 = Math.min(y0, ky)
  y1 = Math.max(y1, ky)
}
const bw = x1 - x0 + 1
const bh = y1 - y0 + 1

/** Reduz por média de área (com alfa pré-multiplicado, para a borda não escurecer). */
function reduzir(lado) {
  const escala = (lado * 0.96) / Math.max(bw, bh)
  const ox = (lado - bw * escala) / 2
  const oy = (lado - bh * escala) / 2
  const out = Buffer.alloc(lado * lado * 4)
  for (let y = 0; y < lado; y++) {
    for (let x = 0; x < lado; x++) {
      const sx0 = x0 + (x - ox) / escala
      const sy0 = y0 + (y - oy) / escala
      const sx1 = sx0 + 1 / escala
      const sy1 = sy0 + 1 / escala
      let [r, g, b, a, n] = [0, 0, 0, 0, 0]
      for (let sy = Math.floor(sy0); sy < Math.ceil(sy1); sy++) {
        for (let sx = Math.floor(sx0); sx < Math.ceil(sx1); sx++) {
          n++
          if (sx < x0 || sx > x1 || sy < y0 || sy > y1) continue
          const k = (sy * W + sx) * 4
          const al = px[k + 3] / 255
          r += px[k] * al
          g += px[k + 1] * al
          b += px[k + 2] * al
          a += al
        }
      }
      const o = (y * lado + x) * 4
      if (a > 0) {
        out[o] = Math.round(r / a)
        out[o + 1] = Math.round(g / a)
        out[o + 2] = Math.round(b / a)
        out[o + 3] = Math.round((a / n) * 255)
      }
    }
  }
  return out
}

mkdirSync(destino, { recursive: true })
for (const lado of [32, 64]) gravarPng(join(destino, `dormindo-${lado}.png`), lado, reduzir(lado))
console.log(`Pronto: ${tamanhos.length} formas, cabeça ${bw}×${bh}. Gravado em src/assets/tema/dormindo-32.png e -64.png`)

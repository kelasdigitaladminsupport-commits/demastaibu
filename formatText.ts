/** Utilitas teks berformat ringan untuk isi berita/agenda dll. (dipakai TextContent dan deskripsi SEO). Tidak menghasilkan HTML. */

/** Hanya tautan aman yang boleh diklik: http(s), mailto, dan alamat internal yang diawali satu "/". */
export function sanitizeHref(raw: string): { href: string; external: boolean } | null {
  const h = raw.trim()
  if (/^\/(?![/\\])/.test(h)) return { href: h, external: false }
  try {
    const u = new URL(h)
    if (u.protocol === 'http:' || u.protocol === 'https:' || u.protocol === 'mailto:') return { href: u.href, external: true }
  } catch { /* bukan URL valid */ }
  return null
}

/** Memisahkan tanda baca penutup yang bukan bagian dari alamat ("lihat https://a.id/x." -> alamat "https://a.id/x"). */
export function splitTrailingPunctuation(url: string): [string, string] {
  let u = url
  let tail = ''
  for (;;) {
    const last = u.slice(-1)
    const unmatchedParen = last === ')' && (u.match(/\(/g) ?? []).length < (u.match(/\)/g) ?? []).length
    if (/[.,;:!?'"\]]/.test(last) || unmatchedParen) { tail = last + tail; u = u.slice(0, -1) } else break
  }
  return [u, tail]
}

// ---------------------------------------------------------------------------------------------
// Tombol:  [button: Teks](https://alamat)   [button:rgb: Teks](https://alamat)   [button:emas,besar: Teks](https://alamat)
// Pilihan hanya dari daftar di bawah (tidak ada CSS bebas dari pengguna) sehingga aman.
// ---------------------------------------------------------------------------------------------
export type ButtonVariant = 'hijau' | 'emas' | 'merah' | 'biru' | 'hitam' | 'abu' | 'putih'
export type ButtonSize = 'sm' | 'md' | 'lg'
export interface ButtonSpec { label: string; variant: ButtonVariant; outline: boolean; size: ButtonSize; full: boolean; rgb: boolean }

const VARIANT_ALIAS: Record<string, ButtonVariant> = {
  hijau: 'hijau', green: 'hijau', emas: 'emas', gold: 'emas', kuning: 'emas', yellow: 'emas',
  merah: 'merah', red: 'merah', biru: 'biru', blue: 'biru', hitam: 'hitam', black: 'hitam',
  abu: 'abu', 'abu-abu': 'abu', gray: 'abu', grey: 'abu', putih: 'putih', white: 'putih',
}
const FLAG_ALIAS: Record<string, 'outline' | 'sm' | 'lg' | 'full' | 'rgb'> = {
  outline: 'outline', garis: 'outline', kecil: 'sm', small: 'sm', sm: 'sm', besar: 'lg', large: 'lg', lg: 'lg',
  lebar: 'full', full: 'full', penuh: 'full', rgb: 'rgb', pelangi: 'rgb', rainbow: 'rgb',
}

/** Menguraikan isi label tautan Markdown. Mengembalikan null bila bukan tombol. */
export function parseButtonSpec(raw: string): ButtonSpec | null {
  const m = /^button\s*:\s*([\s\S]*)$/i.exec(raw.trim())
  if (!m) return null
  const rest = m[1]
  const spec: ButtonSpec = { label: rest.trim(), variant: 'hijau', outline: false, size: 'md', full: false, rgb: false }

  const colon = rest.indexOf(':')
  if (colon >= 0) {
    const tokens = rest.slice(0, colon).toLowerCase().split(/[\s,+]+/).filter(Boolean)
    const known = tokens.every((t) => t in VARIANT_ALIAS || t in FLAG_ALIAS)
    if (known) {                                    // "rgb, besar" valid; "Unduh brosur: 2026" bukan pilihan -> seluruhnya dianggap label
      for (const t of tokens) {
        if (t in VARIANT_ALIAS) spec.variant = VARIANT_ALIAS[t]
        else {
          const f = FLAG_ALIAS[t]
          if (f === 'outline') spec.outline = true
          else if (f === 'sm' || f === 'lg') spec.size = f
          else if (f === 'full') spec.full = true
          else if (f === 'rgb') spec.rgb = true
        }
      }
      spec.label = rest.slice(colon + 1).trim()
    }
  }
  spec.label = spec.label.slice(0, 80)
  return spec
}

/** Teks polos untuk deskripsi pencarian/pratinjau: membuang tanda format dan alamat mentah. */
export function stripMarkdown(input: string | null | undefined): string {
  return String(input ?? '')
    .replace(/\[([^\]\n]+)\]\([^)\s]+\)/g, (_m, label: string) => parseButtonSpec(label)?.label ?? label)
    .replace(/https?:\/\/\S+/g, '')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*\s][^*]*)\*/g, '$1')
    .replace(/[*#]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

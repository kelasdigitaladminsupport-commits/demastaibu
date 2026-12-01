import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Download, ExternalLink } from 'lucide-react'
import { parseButtonSpec, sanitizeHref, splitTrailingPunctuation, type ButtonSpec, type ButtonVariant } from '../../utils/formatText'

/**
 * Menampilkan teks berformat ringan TANPA HTML mentah (bebas XSS): semua keluaran adalah elemen React.
 * Didukung:
 *   **tebal**  ·  *miring*  ·  # / ## / ### judul  ·  daftar (- butir  atau  1. butir)  ·  ---
 *   [teks](https://alamat)  ·  alamat https://… yang ditempel langsung otomatis menjadi tautan
 *   Tombol:  [button: Teks](https://alamat)  ·  [button:rgb: Teks](https://alamat)  ·  [button:emas,besar: Teks](https://alamat)
 * Tautan hanya http(s), mailto, dan alamat internal ("/…"); skema lain (javascript:, data:, dll.) ditampilkan sebagai teks biasa.
 */

const INLINE = /(\*\*[^*\n]+?\*\*)|(\*[^*\s][^*\n]*?\*)|(\[[^\]\n]+\]\([^)\s]+\))|(https?:\/\/[^\s<>"]+)/g
const LINK_CLASS = 'font-medium text-emerald-800 underline decoration-emerald-300 underline-offset-2 [overflow-wrap:anywhere] hover:text-emerald-950 hover:decoration-emerald-700'

function A({ href, children }: { href: string; children: ReactNode }) {
  const safe = sanitizeHref(href)
  if (!safe) return <>{children}</>
  if (!safe.external) return <Link to={safe.href} className={LINK_CLASS}>{children}</Link>
  const isMail = safe.href.startsWith('mailto:')
  return <a href={safe.href} {...(isMail ? {} : { target: '_blank', rel: 'noopener noreferrer' })} className={LINK_CLASS}>{children}</a>
}

// Kelas ditulis lengkap (bukan dirangkai dari input) agar Tailwind menyertakannya dan tidak ada CSS dari pengguna.
const BTN_FILLED: Record<ButtonVariant, string> = {
  hijau: 'bg-emerald-700 text-white hover:bg-emerald-800',
  emas: 'bg-gold text-emerald-950 hover:bg-gold-dark hover:text-white',
  merah: 'bg-red-600 text-white hover:bg-red-700',
  biru: 'bg-sky-600 text-white hover:bg-sky-700',
  hitam: 'bg-slate-900 text-white hover:bg-slate-700',
  abu: 'bg-slate-200 text-slate-900 hover:bg-slate-300',
  putih: 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-50',
}
const BTN_OUTLINE: Record<ButtonVariant, string> = {
  hijau: 'border-2 border-emerald-700 text-emerald-800 hover:bg-emerald-50',
  emas: 'border-2 border-gold-dark text-gold-dark hover:bg-amber-50',
  merah: 'border-2 border-red-600 text-red-700 hover:bg-red-50',
  biru: 'border-2 border-sky-600 text-sky-700 hover:bg-sky-50',
  hitam: 'border-2 border-slate-900 text-slate-900 hover:bg-slate-100',
  abu: 'border-2 border-slate-400 text-slate-700 hover:bg-slate-100',
  putih: 'border-2 border-slate-300 text-slate-700 hover:bg-slate-50',
}
const BTN_SIZE = { sm: 'px-3 py-1.5 text-xs', md: 'px-5 py-2.5 text-sm', lg: 'px-7 py-3.5 text-base' } as const

function ActionButton({ spec, href }: { spec: ButtonSpec; href: string }) {
  const safe = sanitizeHref(href)
  if (!safe) return <>{spec.label}</>                                        // alamat tidak aman: tampil sebagai teks saja
  const host = (() => { try { return new URL(safe.href).hostname.replace(/^www\./, '') } catch { return '' } })()
  const label = spec.label || host || 'Buka tautan'
  const colors = spec.rgb
    ? 'btn-rgb border border-white/15 bg-slate-900 font-bold tracking-wide hover:bg-black'   // RGB: latar gelap, warna tulisan berganti terus
    : spec.outline ? BTN_OUTLINE[spec.variant] : BTN_FILLED[spec.variant]
  const cls = `${spec.full ? 'flex w-full' : 'inline-flex mb-2 mr-2 align-middle'} max-w-full items-center justify-center gap-2 rounded-xl font-semibold no-underline transition ${BTN_SIZE[spec.size]} ${colors}`
  const Icon = /\.(pdf|docx?|xlsx?|pptx?|zip|rar)(\?|#|$)/i.test(safe.href) ? Download : ExternalLink
  const inner = <><Icon className="size-4 shrink-0" aria-hidden /><span className="[overflow-wrap:anywhere]">{label}</span></>
  if (!safe.external) return <Link to={safe.href} className={cls}>{inner}</Link>
  const mail = safe.href.startsWith('mailto:')
  return (
    <a href={safe.href} {...(mail ? {} : { target: '_blank', rel: 'noopener noreferrer' })} className={cls}>
      {inner}{!mail && <span className="sr-only"> (tab baru)</span>}
    </a>
  )
}

function inline(text: string, depth = 0): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0
  let key = 0
  for (const m of text.matchAll(INLINE)) {
    const start = m.index ?? 0
    if (start > last) out.push(text.slice(last, start))
    const [whole, bold, italic, mdLink, bare] = m
    const k = `${depth}-${key++}`
    if (bold) out.push(<strong key={k} className="font-semibold text-slate-900">{depth < 3 ? inline(bold.slice(2, -2), depth + 1) : bold.slice(2, -2)}</strong>)
    else if (italic) out.push(<em key={k}>{depth < 3 ? inline(italic.slice(1, -1), depth + 1) : italic.slice(1, -1)}</em>)
    else if (mdLink) {
      const [, label, url] = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(mdLink) ?? []
      const spec = parseButtonSpec(label)
      out.push(spec ? <ActionButton key={k} spec={spec} href={url} /> : <A key={k} href={url}>{label}</A>)
    } else if (bare) {
      const [url, tail] = splitTrailingPunctuation(bare)
      out.push(<Fragment key={k}><A href={url}>{url}</A>{tail}</Fragment>)
    } else out.push(whole)
    last = start + whole.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

const HEADING = /^\s{0,3}(#{1,3})\s+(.+?)\s*#*\s*$/
const UL = /^\s*[-*•]\s+(.*)$/
const OL = /^\s*(\d{1,3})[.)]\s+(.*)$/
const INDENTED = /^\s{2,}\S/
const HR = /^\s*([-*_])(\s*\1){2,}\s*$/
const STANDALONE_URL = /^https?:\/\/\S+$/
const HEADING_CLASS = ['font-display text-2xl font-bold text-emerald-950', 'font-display text-xl font-bold text-emerald-950', 'font-display text-lg font-semibold text-emerald-900']

/** Alamat yang berdiri sendiri pada satu paragraf ditampilkan sebagai tombol yang jelas (mis. tautan formulir pendaftaran). */
function LinkCard({ url }: { url: string }) {
  const safe = sanitizeHref(url)
  if (!safe) return <p className="[overflow-wrap:anywhere]">{url}</p>
  let host = url
  try { host = new URL(safe.href).hostname.replace(/^www\./, '') } catch { /* tetap */ }
  return (
    <p>
      <a href={safe.href} target="_blank" rel="noopener noreferrer" aria-label={`Buka tautan di ${host} (tab baru): ${url}`} title={url}
        className="inline-flex max-w-full items-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white no-underline transition hover:bg-emerald-800">
        <ExternalLink className="size-4 shrink-0" aria-hidden />
        <span className="truncate">Buka tautan · {host}</span>
      </a>
    </p>
  )
}

export function TextContent({ text, className = '' }: { text: string; className?: string }) {
  const blocks = text.replace(/\r\n?/g, '\n').split(/\n{2,}/).map((b) => b.trim()).filter(Boolean)
  const nodes: ReactNode[] = []
  let k = 0

  for (const block of blocks) {
    let para: string[] = []
    let list: { ordered: boolean; start: number; items: string[] } | null = null

    const flushPara = () => {
      if (!para.length) return
      const joined = para.join('\n')
      if (para.length === 1 && STANDALONE_URL.test(joined.trim())) nodes.push(<LinkCard key={k++} url={joined.trim()} />)
      else nodes.push(<p key={k++} className="whitespace-pre-line [overflow-wrap:anywhere]">{inline(joined)}</p>)
      para = []
    }
    const flushList = () => {
      if (!list) return
      const Tag = list.ordered ? 'ol' : 'ul'
      nodes.push(
        <Tag key={k++} {...(list.ordered ? { start: list.start } : {})} className={`${list.ordered ? 'list-decimal' : 'list-disc'} space-y-1.5 pl-6`}>
          {list.items.map((it, i) => <li key={i} className="whitespace-pre-line [overflow-wrap:anywhere]">{inline(it)}</li>)}
        </Tag>,
      )
      list = null
    }

    for (const line of block.split('\n')) {
      const h = HEADING.exec(line)
      const ul = UL.exec(line)
      const ol = OL.exec(line)
      if (HR.test(line)) { flushPara(); flushList(); nodes.push(<hr key={k++} className="border-slate-200" />) }
      else if (h) {
        flushPara(); flushList()
        const level = h[1].length                                   // # -> h2, ## -> h3, ### -> h4 (h1 dipakai judul halaman)
        const Tag = (['h2', 'h3', 'h4'] as const)[level - 1]
        nodes.push(<Tag key={k++} className={`${HEADING_CLASS[level - 1]} !mt-6`}>{inline(h[2])}</Tag>)
      } else if (ul || ol) {
        flushPara()
        const ordered = Boolean(ol) && !ul
        if (list && list.ordered !== ordered) flushList()
        // Angka awal dipertahankan: daftar yang dipisah baris kosong ("1." lalu "2.") tetap bernomor benar.
        list = list ?? { ordered, start: ordered && ol ? Number(ol[1]) : 1, items: [] }
        list.items.push(ordered && ol ? ol[2] : (ul as RegExpExecArray)[1])
      } else if (list && INDENTED.test(line)) {
        list.items[list.items.length - 1] += `\n${line.trim()}`    // baris lanjutan berindentasi menjadi bagian butir
      } else { flushList(); para.push(line) }
    }
    flushPara(); flushList()
  }

  return <div className={`space-y-4 leading-relaxed text-slate-700 ${className}`}>{nodes}</div>
}

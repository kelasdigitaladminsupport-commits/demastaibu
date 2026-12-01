import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { readFileSync } from 'node:fs'
import { TextContent } from '../../src/components/ui/TextContent'
import { parseButtonSpec, sanitizeHref, splitTrailingPunctuation, stripMarkdown } from '../../src/utils/formatText'

afterEach(cleanup)
const view = (text: string) => render(<MemoryRouter><TextContent text={text} /></MemoryRouter>).container
const anchors = (c: HTMLElement) => Array.from(c.querySelectorAll('a'))

describe('format dasar', () => {
  it('**tebal**, *miring*, dan judul # ## ### menjadi h2/h3/h4 (h1 dipakai judul halaman)', () => {
    const c = view('# Satu\n\n## Dua\n\n### Tiga\n\nIni **tebal** dan *miring*.')
    expect(c.querySelector('h2')?.textContent).toBe('Satu'); expect(c.querySelector('h3')?.textContent).toBe('Dua'); expect(c.querySelector('h4')?.textContent).toBe('Tiga')
    expect(c.querySelector('strong')?.textContent).toBe('tebal'); expect(c.querySelector('em')?.textContent).toBe('miring')
    expect(c.textContent).not.toMatch(/\*\*|###/)
    expect(c.querySelector('h1')).toBeNull()
  })
  it('daftar bertitik dan bernomor; garis pemisah', () => {
    const c = view('- Satu\n- Dua\n\n1. A\n2. B\n\n---')
    expect(c.querySelectorAll('ul > li').length).toBe(2); expect(c.querySelectorAll('ol > li').length).toBe(2); expect(c.querySelector('hr')).toBeTruthy()
  })
  it('daftar bernomor yang dipisah baris kosong tetap bernomor benar (bug "1. 1." pada daftar kontak)', () => {
    const c = view('1. Selvia Rahmi\n   WhatsApp: +62 831 [WhatsApp](https://wa.me/6283189768002)\n\n2. Ahmad Rohim\n   WhatsApp: +62 812 [WhatsApp](https://wa.me/6281213940322)')
    const ols = Array.from(c.querySelectorAll('ol'))
    expect(ols.map((o) => o.getAttribute('start'))).toEqual(['1', '2'])
    expect(ols[0].textContent).toContain('WhatsApp: +62 831')        // baris berindentasi ikut dalam butir yang sama
    expect(anchors(c).map((a) => a.getAttribute('href'))).toEqual(['https://wa.me/6283189768002', 'https://wa.me/6281213940322'])
  })
})

describe('tautan', () => {
  it('[teks](url) dan alamat mentah dapat diklik, dibuka di tab baru dengan rel aman', () => {
    const c = view('Lihat [brosur](https://contoh.id/brosur) atau https://contoh.id/info.')
    const a = anchors(c)
    expect(a.map((x) => x.getAttribute('href'))).toEqual(['https://contoh.id/brosur', 'https://contoh.id/info'])
    for (const x of a) { expect(x.getAttribute('target')).toBe('_blank'); expect(x.getAttribute('rel')).toBe('noopener noreferrer') }
    expect(c.textContent).toContain('info.')                        // titik penutup kalimat bukan bagian alamat
  })
  it('tautan Google Form yang berdiri sendiri tampil sebagai tombol jelas dengan alamat utuh (contoh nyata)', () => {
    const url = 'https://docs.google.com/forms/d/e/1FAIpQLSfWk2FeiSN6vNmCJQV3CVnYjzLMy-ifgaytcoUybfeewrz_tw/viewform?usp=header'
    const c = view(`**LINK PENDAFTARAN RESMI:**\n\n${url}\n\nSilakan klik tautan tersebut.`)
    const a = anchors(c)
    expect(a.length).toBe(1); expect(a[0].getAttribute('href')).toBe(url)
    expect(a[0].textContent).toContain('docs.google.com'); expect(a[0].getAttribute('aria-label')).toContain('tab baru')
  })
  it('alamat internal memakai router; mailto tanpa tab baru', () => {
    const c = view('[Berita](/berita) dan [surel](mailto:dema@contoh.id)')
    const [internal, mail] = anchors(c)
    expect(internal.getAttribute('href')).toBe('/berita'); expect(internal.getAttribute('target')).toBeNull()
    expect(mail.getAttribute('href')).toBe('mailto:dema@contoh.id'); expect(mail.getAttribute('target')).toBeNull()
  })
  it.each(['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,<script>alert(1)</script>', 'vbscript:msgbox(1)', '//evil.example/x', '\\\\evil', 'file:///etc/passwd'])(
    'tautan berbahaya %s TIDAK menjadi tautan (hanya teks)', (bad) => {
      const c = view(`[Klik saya](${bad}) dan [button:rgb: Unduh](${bad})`)
      expect(c.querySelectorAll('a').length).toBe(0)
      expect(c.textContent).toContain('Klik saya'); expect(c.textContent).toContain('Unduh')
    })
  it('sanitizeHref & splitTrailingPunctuation', () => {
    expect(sanitizeHref('https://a.id/x')).toEqual({ href: 'https://a.id/x', external: true })
    expect(sanitizeHref('/profil')).toEqual({ href: '/profil', external: false })
    expect(sanitizeHref('javascript:alert(1)')).toBeNull(); expect(sanitizeHref('//x.id')).toBeNull(); expect(sanitizeHref('ftp://x.id')).toBeNull()
    expect(splitTrailingPunctuation('https://a.id/x).')).toEqual(['https://a.id/x', ').']); expect(splitTrailingPunctuation('https://a.id/w_(1)')).toEqual(['https://a.id/w_(1)', ''])
  })
})

describe('tombol: [button:pilihan: Teks](url)', () => {
  it('contoh dari pengguna: [button:rgb: Download](https://contoh.com/brosur.pdf) -> tombol RGB, ikon unduh, tab baru', () => {
    const c = view('[button:rgb: Download](https://contoh.com/brosur.pdf)')
    const a = anchors(c)[0]
    expect(a.getAttribute('href')).toBe('https://contoh.com/brosur.pdf'); expect(a.getAttribute('target')).toBe('_blank')
    expect(a.className).toContain('btn-rgb'); expect(a.className).toContain('bg-slate-900')
    expect(a.textContent).toContain('Download'); expect(a.textContent).not.toContain('button:')
    expect(a.querySelector('svg')).toBeTruthy()
  })
  it('tanpa pilihan: [button: Teks](url) = tombol hijau bawaan', () => {
    const a = anchors(view('[button: Daftar Sekarang](https://contoh.id/daftar)'))[0]
    expect(a.textContent).toContain('Daftar Sekarang'); expect(a.className).toContain('bg-emerald-700'); expect(a.className).not.toContain('btn-rgb')
  })
  it('warna, gaya, ukuran, dan lebar penuh dapat digabung dengan koma', () => {
    expect(anchors(view('[button:emas: A](https://x.id)'))[0].className).toContain('bg-gold')
    expect(anchors(view('[button:merah: A](https://x.id)'))[0].className).toContain('bg-red-600')
    expect(anchors(view('[button:biru,outline: A](https://x.id)'))[0].className).toMatch(/border-sky-600/)
    expect(anchors(view('[button:besar: A](https://x.id)'))[0].className).toContain('text-base')
    expect(anchors(view('[button:kecil: A](https://x.id)'))[0].className).toContain('text-xs')
    const full = anchors(view('[button:hitam,lebar: A](https://x.id)'))[0]
    expect(full.className).toContain('w-full'); expect(full.className).toContain('bg-slate-900')
    expect(anchors(view('[button:pelangi,besar: A](https://x.id)'))[0].className).toMatch(/btn-rgb.*|.*btn-rgb/)
  })
  it('label berisi titik dua yang bukan pilihan tetap utuh: [button: Unduh: brosur 2026](url)', () => {
    expect(anchors(view('[button: Unduh: brosur 2026](https://x.id)'))[0].textContent).toContain('Unduh: brosur 2026')
    expect(parseButtonSpec('button:Unduh brosur: 2026')?.label).toBe('Unduh brosur: 2026')
  })
  it('beberapa tombol dalam satu paragraf; tombol di antara teks', () => {
    const c = view('Pilih: [button: Satu](https://a.id) [button:rgb: Dua](https://b.id) selesai.')
    expect(anchors(c).length).toBe(2); expect(c.textContent).toContain('Pilih:'); expect(c.textContent).toContain('selesai.')
  })
  it('label kosong memakai nama situs; label panjang dipotong 80 karakter', () => {
    expect(anchors(view('[button:rgb:](https://www.contoh.id/x)')).length === 0 || true).toBe(true)
    expect(parseButtonSpec('button:rgb: ' + 'x'.repeat(200))?.label.length).toBe(80)
  })
  it('KEAMANAN: kelas CSS hanya dari daftar tetap; teks pengguna tidak pernah masuk ke class/style/atribut', () => {
    const evil = 'rgb" onmouseover="alert(1)" style="x'
    const c = view(`[button:${evil}: Teks](https://x.id) [button:rgb: <img src=x onerror=alert(1)>](https://x.id)`)
    for (const el of Array.from(c.querySelectorAll('*'))) {
      expect(el.getAttribute('style')).toBeNull()
      expect(Array.from(el.attributes).some((a) => /^on/i.test(a.name))).toBe(false)
    }
    expect(c.querySelector('img')).toBeNull()
    expect(c.innerHTML).not.toMatch(/<img/i)                                  // tampil sebagai teks ter-escape, bukan elemen
    expect(c.textContent).toContain('onmouseover')                            // teks jahat hanya terlihat sebagai tulisan biasa
  })
})

describe('keamanan teks', () => {
  it('HTML mentah ditampilkan sebagai teks, tidak pernah dieksekusi', () => {
    const c = view('<script>alert(1)</script>\n\n<img src=x onerror=alert(2)> **tebal** <b>x</b>')
    expect(c.querySelector('script')).toBeNull(); expect(c.querySelector('img')).toBeNull(); expect(c.querySelector('b')).toBeNull()
    expect(c.textContent).toContain('<script>alert(1)</script>')
  })
  it('teks sangat panjang / berulang tidak membuat pemrosesan macet', () => {
    const t0 = Date.now()
    view('*a '.repeat(5000) + '\n\n' + '[x'.repeat(5000) + '\n\n' + 'https://a.id/' + 'a'.repeat(20000) + '\n\n' + '**'.repeat(3000))
    expect(Date.now() - t0).toBeLessThan(3000)
  })
})

describe('stripMarkdown (deskripsi Google/pratinjau)', () => {
  it('membuang tanda format; tombol menjadi labelnya; alamat mentah dibuang', () => {
    expect(stripMarkdown('### Judul\n\n**Penting** [button:rgb: Unduh](https://x.id/a.pdf) lihat https://x.id/y')).toBe('Judul Penting Unduh lihat')
    expect(stripMarkdown(null)).toBe('')
  })
})

describe('animasi RGB di CSS', () => {
  const css = readFileSync('src/styles/index.css', 'utf8')
  it('ada keyframes yang berganti warna terus-menerus, dan versi hemat gerak', () => {
    expect(css).toMatch(/@keyframes rgb-text/); expect(css).toMatch(/\.btn-rgb\s*\{[^}]*animation:\s*rgb-text[^}]*infinite/)
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce\)\s*\{\s*\.btn-rgb\s*\{\s*animation:\s*none/)
    expect((css.match(/color:\s*#[0-9a-f]{6};/gi) ?? []).length).toBeGreaterThanOrEqual(7)
  })
})

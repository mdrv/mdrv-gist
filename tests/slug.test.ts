import { expect, test } from 'bun:test'
import { join } from 'node:path'
import { fileSlug, renderFolder } from '../src/render.ts'

test('fileSlug matches real Gist anchors (verified on gist.github.com)', () => {
	expect(fileSlug('analisiskode-01.md')).toBe('file-analisiskode-01-md')
	expect(fileSlug('0-osnk2027-analisiskode.md')).toBe('file-0-osnk2027-analisiskode-md')
	expect(fileSlug('a.b.c.md')).toBe('file-a-b-c-md')
	expect(fileSlug('UPPER.MD')).toBe('file-upper-md')
})

const fixture = join(import.meta.dir, 'fixture')
const result = renderFolder(fixture)

test('renders files in sorted (gist) order', () => {
	expect(result.files.map((f) => f.name)).toEqual(['0-overview.md', 'bagian-satu.md', 'sol.cpp'])
})

test('non-markdown files get gist file anchors too', () => {
	expect(result.files[2].slug).toBe('file-sol-cpp')
	expect(result.files[2].headingIds).toEqual([])
	expect(result.files[0].links.find((l) => l.href === '#file-sol-cpp')?.ok).toBe(true)
})

test('audits every link: 7 total, 2 broken', () => {
	expect(result.totalLinks).toBe(7)
	expect(result.brokenLinks).toBe(2)
})

test('broken anchor gets a did-you-mean suggestion', () => {
	const overview = result.files[0]
	const broken = overview.links.find((l) => l.href === '#file-bagian-dua-md')
	expect(broken?.ok).toBe(false)
	expect(broken?.suggestion).toBe('file-bagian-satu-md')
})

test('relative link is flagged as broken (gists cannot resolve them)', () => {
	const overview = result.files[0]
	const rel = overview.links.find((l) => l.href === 'bagian-satu.md')
	expect(rel?.ok).toBe(false)
	expect(rel?.kind).toBe('relative')
})

test('external links pass, heading anchors resolve', () => {
	const overview = result.files[0]
	expect(overview.links.find((l) => l.href.startsWith('https://'))?.ok).toBe(true)
	const satu = result.files[1]
	expect(satu.headingIds).toContain('catatan-teknis')
	expect(satu.links.find((l) => l.href === '#catatan-teknis')?.ok).toBe(true)
	expect(satu.links.find((l) => l.href === '#file-0-overview-md')?.ok).toBe(true)
})

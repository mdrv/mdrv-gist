import GithubSlugger from 'github-slugger'
import hljs from 'highlight.js'
import { Marked, type Tokens } from 'marked'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * The anchor GitHub Gist generates for a file:
 * `analisiskode-01.md` → `#file-analisiskode-01-md`.
 * Verified against live gist.github.com pages.
 */
export function fileSlug(name: string): string {
	return `file-${name.toLowerCase().replaceAll('.', '-')}`
}

export type LinkKind = 'anchor' | 'external' | 'relative'

export interface LinkInfo {
	href: string
	ok: boolean
	kind: LinkKind
	/** Closest known anchor, for "did you mean" hints on broken links. */
	suggestion?: string
}

export interface RenderedFile {
	name: string
	slug: string
	lines: number
	html: string
	headingIds: string[]
	links: LinkInfo[]
}

export interface RenderResult {
	dir: string
	files: RenderedFile[]
	totalLinks: number
	brokenLinks: number
}

export const escapeHtml = (s: string): string =>
	s
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')

function highlightCode(text: string, lang: string): string {
	try {
		if (lang && hljs.getLanguage(lang)) return hljs.highlight(text, { language: lang }).value
		return hljs.highlightAuto(text).value
	} catch {
		return escapeHtml(text)
	}
}

function makeMarked(slugger: GithubSlugger, headingIds: string[]) {
	const md = new Marked({ gfm: true })
	md.use({
		renderer: {
			code(token: Tokens.Code): string {
				const lang = (token.lang ?? '').trim().split(/\s+/)[0] ?? ''
				return `<pre><code class="hljs language-${escapeHtml(lang || 'plaintext')}">${
					highlightCode(token.text, lang)
				}</code></pre>`
			},
			heading(token: Tokens.Heading): string {
				// biome-ignore lint/suspicious/noExplicitAny: marked's object-renderer `this` typing
				const inner = (this as any).parser.parseInline(token.tokens) as string
				const id = slugger.slug(inner.replace(/<[^>]*>/g, ''))
				headingIds.push(id)
				return `<h${token.depth} id="${id}">${inner}</h${token.depth}>`
			},
		} as any,
	})
	return md
}

function levenshtein(a: string, b: string): number {
	if (Math.abs(a.length - b.length) > 8) return Number.POSITIVE_INFINITY
	let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
	for (let i = 1; i <= a.length; i++) {
		const cur = [i]
		for (let j = 1; j <= b.length; j++) {
			cur[j] = Math.min(
				prev[j] + 1,
				cur[j - 1] + 1,
				prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
			)
		}
		prev = cur
	}
	return prev[b.length] ?? 0
}

function closestAnchor(target: string, pool: Set<string>): string | undefined {
	let best: string | undefined
	let bestDist = Number.POSITIVE_INFINITY
	for (const candidate of pool) {
		const dist = levenshtein(target, candidate)
		if (dist < bestDist) {
			bestDist = dist
			best = candidate
		}
	}
	return bestDist <= 6 ? best : undefined
}

/** highlight.js language for a file extension, for non-markdown gist files. */
const EXT_LANG: Record<string, string> = {
	c: 'c',
	cc: 'cpp',
	cpp: 'cpp',
	css: 'css',
	cxx: 'cpp',
	go: 'go',
	h: 'cpp',
	hpp: 'cpp',
	java: 'java',
	js: 'javascript',
	json: 'json',
	mjs: 'javascript',
	py: 'python',
	rs: 'rust',
	rb: 'ruby',
	sh: 'bash',
	ts: 'typescript',
}

function extLanguage(name: string): string {
	const ext = name.split('.').pop()?.toLowerCase() ?? ''
	return EXT_LANG[ext] ?? 'plaintext'
}

/**
 * Render every file in `dir` the way a gist page would (all files, sorted by
 * name): `.md` files as markdown, everything else as a highlighted code block.
 * Audit every link found in the rendered HTML.
 */
export function renderFolder(dir: string): RenderResult {
	const names = readdirSync(dir, { withFileTypes: true })
		.filter((e) => e.isFile() && !e.name.startsWith('.'))
		.map((e) => e.name)
		.sort()
	const files: RenderedFile[] = []
	const knownAnchors = new Set<string>(['readme'])

	for (const name of names) {
		const raw = readFileSync(join(dir, name), 'utf8')
		const slug = fileSlug(name)
		knownAnchors.add(slug)
		const slugger = new GithubSlugger()
		const headingIds: string[] = []
		let html: string
		if (name.toLowerCase().endsWith('.md')) {
			html = makeMarked(slugger, headingIds).parse(raw, { async: false }) as string
		} else {
			const lang = extLanguage(name)
			html = `<pre><code class="hljs language-${lang}">${highlightCode(raw, lang)}</code></pre>`
		}
		for (const id of headingIds) knownAnchors.add(id)
		files.push({ name, slug, lines: raw.split('\n').length, html, headingIds, links: [] })
	}

	let totalLinks = 0
	let brokenLinks = 0
	for (const file of files) {
		const hrefs = [...file.html.matchAll(/href="([^"]*)"/g)].map((m) => m[1])
		for (const href of hrefs) {
			totalLinks++
			if (/^(https?:|mailto:)/i.test(href)) {
				file.links.push({ href, ok: true, kind: 'external' })
			} else if (href.startsWith('#')) {
				const target = href.slice(1)
				if (knownAnchors.has(target)) {
					file.links.push({ href, ok: true, kind: 'anchor' })
				} else {
					brokenLinks++
					file.links.push({
						href,
						ok: false,
						kind: 'anchor',
						suggestion: closestAnchor(target, knownAnchors),
					})
				}
			} else {
				// Bare relative links cannot resolve on a gist page: GitHub serves the
				// page from /user/<id>, so `foo.md` would navigate away and 404.
				brokenLinks++
				file.links.push({ href, ok: false, kind: 'relative' })
			}
		}
	}

	return { dir, files, totalLinks, brokenLinks }
}

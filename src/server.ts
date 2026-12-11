import { getLogger } from '@logtape/logtape'
import { watch } from 'node:fs'
import { buildPage, type Theme } from './page.ts'
import { renderFolder } from './render.ts'

const OPENERS: Record<string, string[]> = {
	darwin: ['open'],
	win32: ['cmd', '/c', 'start'],
	linux: ['xdg-open'],
}

export interface ServeOptions {
	dir: string
	port: number
	open?: boolean
}

/**
 * Serve the folder as a gist-style page on localhost with SSE live reload.
 * Resolves once the server is listening; the process stays alive on the
 * server handle until Ctrl-C (crustjs maps SIGINT to exit 130).
 */
export async function servePreview(opts: ServeOptions): Promise<{ url: string }> {
	const log = getLogger(['mdrv-gist', 'serve'])
	const clients = new Set<ReadableStreamController<string>>()
	let timer: ReturnType<typeof setTimeout> | undefined

	const watcher = watch(opts.dir, (_event, fileName) => {
		if (fileName && !fileName.toLowerCase().endsWith('.md')) return
		if (timer) clearTimeout(timer)
		timer = setTimeout(() => {
			log.info('markdown change detected — reloading {clients} client(s)', {
				clients: clients.size,
			})
			for (const client of clients) {
				try {
					client.enqueue('data: reload\n\n')
				} catch {
					clients.delete(client)
				}
			}
		}, 120)
	})
	watcher.ref()

	// SSE connections sit idle between edits; a periodic comment line keeps
	// proxies and Bun's idle timeout from closing them.
	const heartbeat = setInterval(() => {
		for (const client of clients) {
			try {
				client.enqueue(': ping\n\n')
			} catch {
				clients.delete(client)
			}
		}
	}, 15_000)
	heartbeat.unref()

	const server = Bun.serve({
		port: opts.port,
		idleTimeout: 255,
		async fetch(req) {
			const url = new URL(req.url)
			if (url.pathname === '/events') {
				let controller: ReadableStreamController<string> | undefined
				const body = new ReadableStream({
					start(c) {
						controller = c
						clients.add(c)
						c.enqueue('data: connected\n\n')
					},
					cancel() {
						if (controller) clients.delete(controller)
					},
				})
				return new Response(body, {
					headers: {
						'content-type': 'text/event-stream',
						'cache-control': 'no-store',
						connection: 'keep-alive',
					},
				})
			}
			if (url.pathname !== '/') return new Response('not found', { status: 404 })
			const themeParam = url.searchParams.get('theme')
			const theme: Theme = themeParam === 'dark' || themeParam === 'light' ? themeParam : 'auto'
			// Re-render per request so edits between reloads are always picked up.
			const result = renderFolder(opts.dir)
			const page = buildPage(result, { dir: opts.dir, theme })
			return new Response(page, {
				headers: {
					'content-type': 'text/html; charset=utf-8',
					'cache-control': 'no-store',
				},
			})
		},
	})

	const url = `http://localhost:${server.port}`
	const initial = renderFolder(opts.dir)
	log.info(
		'previewing {dir}: {files} file(s), {links} link(s), {broken} broken — live at {url}',
		{
			dir: opts.dir,
			files: initial.files.length,
			links: initial.totalLinks,
			broken: initial.brokenLinks,
			url,
		},
	)
	if (initial.brokenLinks > 0) {
		log.warn('{broken} broken anchor(s) — the top-bar badge is red; run "mdrv-gist check" for a per-link report', {
			broken: initial.brokenLinks,
		})
	}
	if (opts.open) {
		const opener = OPENERS[process.platform]
		if (opener) {
			void Bun.spawn({ cmd: [...opener, url], stdout: 'ignore', stderr: 'ignore' }).exited
		} else {
			log.warn('no known browser opener on {platform} — open {url} manually', {
				platform: process.platform,
				url,
			})
		}
	}
	return { url }
}

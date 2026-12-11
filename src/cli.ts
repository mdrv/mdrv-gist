#!/usr/bin/env bun
import { Crust, defineCommand } from '@crustjs/core'
import { didYouMean, help, version } from '@crustjs/extensions'
import { basename, join, resolve } from 'node:path'
import packageJson from '../package.json' with { type: 'json' }
import { descFlag, dryRunFlag, openFlag, portFlag, publicFlag } from './flags.ts'
import { configureLogging } from './log.ts'
import type { RenderResult } from './render.ts'

// Peek at --debug before parsing so logging covers every code path.
await configureLogging({
	verbose: process.argv.includes('--debug') || process.argv.includes('-d'),
})

interface Loaded {
	dir: string
	result: RenderResult
}

/** Resolve + validate the folder; on failure print to stderr and ask for exit 1. */
async function loadFolder(
	folder: string | undefined,
	stderr: (text: string) => void,
	exit: (code: number) => void,
): Promise<Loaded | null> {
	const dir = resolve(folder ?? '.')
	const { renderFolder } = await import('./render.ts')
	let result: RenderResult
	try {
		result = renderFolder(dir)
	} catch (err) {
		stderr(`mdrv-gist: cannot read ${dir} — ${err instanceof Error ? err.message : String(err)}`)
		exit(1)
		return null
	}
	if (result.files.length === 0) {
		stderr(`mdrv-gist: no .md files found in ${dir}`)
		exit(1)
		return null
	}
	return { dir, result }
}

const checkCommand = defineCommand(
	'check',
	{
		description: 'Verify every link resolves against real Gist anchors (exit 1 on broken links)',
	},
	(cmd) =>
		cmd
			.args({
				name: 'folder',
				type: 'string',
				description: 'Folder of .md files to check (default: current directory)',
			})
			.action(async ({ args, stdout, stderr, exitCode }) => {
				const loaded = await loadFolder(args.folder, stderr, exitCode)
				if (!loaded) return
				const { result, dir } = loaded
				stdout(`mdrv-gist check · ${dir} (${result.files.length} files, ${result.totalLinks} links)`)
				for (const file of result.files) {
					const broken = file.links.filter((l) => !l.ok)
					if (broken.length === 0) {
						stdout(`  ✓ ${file.name} — ${file.links.length}/${file.links.length} link(s) ok`)
						continue
					}
					stdout(`  ✗ ${file.name} — ${broken.length} broken:`)
					for (const link of broken) {
						const hint = link.kind === 'relative'
							? 'bare relative links cannot resolve on a gist page — use #file-<name-with-dots-as-dashes>'
							: link.suggestion
							? `anchor not found (did you mean #${link.suggestion}?)`
							: 'anchor not found'
						stdout(`      ✗ ${link.href} → ${hint}`)
					}
				}
				if (result.brokenLinks > 0) {
					stderr(`mdrv-gist: ${result.brokenLinks} broken link(s)`)
					exitCode(1)
				} else {
					stdout('all links resolve ✓')
				}
			}),
)

const publishCommand = defineCommand(
	'publish',
	{
		description: 'Create a GitHub gist from the folder via gh (secret by default) — one clean revision',
	},
	(cmd) =>
		cmd
			.args({
				name: 'folder',
				type: 'string',
				description: 'Folder of .md files to publish (default: current directory)',
			})
			.flags({ public: publicFlag, desc: descFlag, 'dry-run': dryRunFlag })
			.action(async ({ args, flags, stdout, stderr, exitCode }) => {
				const loaded = await loadFolder(args.folder, stderr, exitCode)
				if (!loaded) return
				const gh = Bun.which('gh')
				if (!gh) {
					stderr('mdrv-gist: gh CLI not found on PATH — install https://cli.github.com first')
					exitCode(1)
					return
				}
				const paths = loaded.result.files.map((f) => join(loaded.dir, f.name))
				const description = flags.desc ?? basename(loaded.dir)
				const visibility = flags.public === true ? 'public' : 'secret'
				const cmdArgs = [
					gh,
					'gist',
					'create',
					...paths,
					'--desc',
					description,
					...(flags.public === true ? ['--public'] : []),
				]
				if (flags['dry-run'] === true) {
					stdout(cmdArgs.map((a) => (a.includes(' ') ? JSON.stringify(a) : a)).join(' '))
					stdout(`${paths.length} file(s) · ${visibility}`)
					return
				}
				stdout(`creating ${visibility} gist with ${paths.length} file(s)…`)
				const proc = Bun.spawn({ cmd: cmdArgs, stdout: 'pipe', stderr: 'pipe' })
				const [out, err, code] = await Promise.all([
					new Response(proc.stdout).text(),
					new Response(proc.stderr).text(),
					proc.exited,
				])
				const urlLine = out.split('\n').find((l) => l.startsWith('https://'))
				if (code === 0 && urlLine) {
					stdout(`published: ${urlLine.trim()}`)
					stdout(
						'revisions start clean (one revision). to change content later: edit locally, check, then delete + publish again.',
					)
				} else {
					stderr(err.trim() || `gh exited with code ${code}`)
					exitCode(1)
				}
			}),
)

const app = new Crust('mdrv-gist', {
	description: 'Preview a folder of Markdown files as a GitHub Gist page — locally, offline, before uploading.',
	version: packageJson.version,
})
	.args({
		name: 'folder',
		type: 'string',
		description: 'Folder of .md files to preview (default: current directory)',
	})
	.flags({ port: portFlag, open: openFlag })
	.action(async ({ args, flags, stdout, stderr, exitCode }) => {
		const loaded = await loadFolder(args.folder, stderr, exitCode)
		if (!loaded) return
		const { servePreview } = await import('./server.ts')
		const { url } = await servePreview({
			dir: loaded.dir,
			port: flags.port ?? 6173,
			open: flags.open === true,
		})
		stdout(url)
	})
	.add(checkCommand)
	.add(publishCommand)
	.extend(help(), version(), didYouMean())

await app.execute()

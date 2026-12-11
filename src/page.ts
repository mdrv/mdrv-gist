import { readFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { escapeHtml, type RenderResult } from './render.ts'

export type Theme = 'auto' | 'light' | 'dark'

const nodeModules = join(dirname(fileURLToPath(import.meta.url)), '..', 'node_modules')

function readThemeCss(theme: Theme): string {
	const dir = join(nodeModules, 'github-markdown-css')
	const file = theme === 'light'
		? 'github-markdown-light.css'
		: theme === 'dark'
		? 'github-markdown-dark.css'
		: 'github-markdown.css'
	return readFileSync(join(dir, file), 'utf8')
}

const hljsLightCss = readFileSync(
	join(nodeModules, 'highlight.js', 'styles', 'github.css'),
	'utf8',
)

/** GitHub-dark token palette for highlight.js — light comes from the stock theme. */
const HLJS_DARK = `
.hljs{color:#e6edf3}
.hljs-comment,.hljs-quote{color:#8b949e}
.hljs-keyword,.hljs-selector-tag,.hljs-literal,.hljs-section,.hljs-doctag,.hljs-type,.hljs-name,.hljs-selector-id{color:#ff7b72}
.hljs-string,.hljs-regexp,.hljs-addition,.hljs-attribute,.hljs-meta .hljs-string{color:#a5d6ff}
.hljs-number,.hljs-symbol,.hljs-bullet,.hljs-variable,.hljs-template-variable,.hljs-link,.hljs-selector-attr,.hljs-attr,.hljs-property{color:#79c0ff}
.hljs-title,.hljs-title.function_,.hljs-title.class_,.hljs-title.class_.inherited__{color:#d2a8ff}
.hljs-built_in{color:#ffa657}
.hljs-meta,.hljs-deletion,.hljs-variable.language_{color:#ffa198}
.hljs-emphasis{font-style:italic}
.hljs-strong{font-weight:600}
`

const CHROME_LIGHT =
	':root{color-scheme:light;--cg-bg:#ffffff;--cg-fg:#1f2328;--cg-header:#f6f8fa;--cg-border:#d1d9e0;--cg-muted:#59636e;--cg-accent:#0969da;--cg-ok:#1a7f37;--cg-bad:#cf222e;--cg-chip:#f6f8fa}'
const CHROME_DARK =
	':root{color-scheme:dark;--cg-bg:#0d1117;--cg-fg:#f0f6fc;--cg-header:#151b23;--cg-border:#3d444d;--cg-muted:#9198a1;--cg-accent:#4493f8;--cg-ok:#3fb950;--cg-bad:#f85149;--cg-chip:#151b23}'

const CHROME_RULES = `
*{box-sizing:border-box}
body{margin:0;background:var(--cg-bg);color:var(--cg-fg);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI","Noto Sans",Helvetica,Arial,sans-serif,"Apple Color Emoji","Segoe UI Emoji"}
.topbar{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:10px;padding:10px 16px;background:var(--cg-header);border-bottom:1px solid var(--cg-border);flex-wrap:wrap}
.brand{font-weight:600;white-space:nowrap}
.brand span{color:var(--cg-muted);font-weight:400}
.path{color:var(--cg-muted);font-family:ui-monospace,SFMono-Regular,SF Mono,Menlo,Consolas,monospace;font-size:12px;max-width:38vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.badge{font-size:12px;font-weight:600;padding:2px 10px;border-radius:999px;border:1px solid currentColor;white-space:nowrap}
.badge.ok{color:var(--cg-ok)}
.badge.bad{color:var(--cg-bad)}
.spacer{flex:1}
.topbar select{background:var(--cg-chip);color:var(--cg-fg);border:1px solid var(--cg-border);border-radius:6px;padding:4px 8px;font-size:12px}
.wrap{max-width:1012px;margin:0 auto;padding:24px 16px 40px}
	.file{margin-bottom:8px;border:1px solid var(--cg-border);border-radius:6px;background:var(--cg-bg)}
	.file-header{display:flex;align-items:center;gap:10px;padding:10px 16px;background:var(--cg-header);border-bottom:1px solid var(--cg-border)}
	.file-name{font-weight:600;color:var(--cg-accent);text-decoration:none;font-family:ui-monospace,SFMono-Regular,SF Mono,Menlo,Consolas,monospace;font-size:12px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
	.file-name:hover{text-decoration:underline}
	.file-name .octicon{fill:var(--cg-muted);margin-right:6px;vertical-align:-3px}
.file-meta{color:var(--cg-muted);font-size:12px;white-space:nowrap}
.slug-chip{margin-left:auto;cursor:pointer;font-family:ui-monospace,SFMono-Regular,monospace;font-size:11px;color:var(--cg-muted);background:var(--cg-chip);border:1px solid var(--cg-border);border-radius:6px;padding:2px 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:52%}
.slug-chip:hover{color:var(--cg-accent);border-color:var(--cg-accent)}
.slug-chip.copied{color:var(--cg-ok);border-color:var(--cg-ok)}
	.markdown-body{padding:40px;font-size:16px}
	.markdown-body .hljs{background:transparent;color:inherit}
a.broken-link{color:var(--cg-bad)!important;text-decoration:underline wavy var(--cg-bad)!important;text-underline-offset:3px}
.foot{max-width:1012px;margin:0 auto;padding:8px 16px 40px;color:var(--cg-muted);font-size:12px}
.foot code{font-family:ui-monospace,SFMono-Regular,monospace}
	@media (max-width:640px){.markdown-body{padding:16px}.slug-chip{display:none}.path{display:none}}
`

/** Overrides emitted after github-markdown-css to track GitHub's live styling. */
const CHROME_AFTER = `
	.markdown-body hr{height:1px}
`

const CLIENT_JS = `
(function () {
  var params = new URLSearchParams(location.search);
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    var id = decodeURIComponent(a.getAttribute('href').slice(1));
    if (!id || !document.getElementById(id)) {
      a.classList.add('broken-link');
      a.title = 'mdrv-gist: anchor not found anywhere on this page';
    }
  });
  document.querySelectorAll('.slug-chip').forEach(function (b) {
    b.addEventListener('click', function () {
      var q = params.toString();
      var url = location.origin + location.pathname + (q ? '?' + q : '') + '#' + b.dataset.slug;
      navigator.clipboard.writeText(url).then(function () {
        b.classList.add('copied');
        var old = b.textContent;
        b.textContent = 'copied ✓';
        setTimeout(function () { b.classList.remove('copied'); b.textContent = old; }, 900);
      });
    });
  });
  var jump = document.getElementById('jump');
  if (jump) jump.addEventListener('change', function () { if (jump.value) location.hash = jump.value; });
  var theme = document.getElementById('theme');
  if (theme) theme.addEventListener('change', function () {
    location.search = theme.value === 'auto' ? '' : '?theme=' + theme.value;
  });
  var es = new EventSource('/events');
  es.onmessage = function (e) {
    if (e.data === 'reload') {
      sessionStorage.setItem('mdrv-scroll', String(scrollY));
      location.reload();
    }
  };
  var y = sessionStorage.getItem('mdrv-scroll');
  if (y) {
    sessionStorage.removeItem('mdrv-scroll');
    addEventListener('load', function () { scrollTo(0, Number(y)); });
  }
})();
`

function pageCss(theme: Theme): string {
	const chromeBase = theme === 'dark'
		? CHROME_DARK
		: theme === 'light'
		? CHROME_LIGHT
		: `${CHROME_LIGHT}\n@media (prefers-color-scheme: dark){${CHROME_DARK}}`
	const hljsDark = theme === 'light'
		? ''
		: theme === 'dark'
		? HLJS_DARK
		: `@media (prefers-color-scheme: dark){${HLJS_DARK}}`
	return `${chromeBase}\n${CHROME_RULES}\n${readThemeCss(theme)}\n${hljsLightCss}\n${hljsDark}\n${CHROME_AFTER}`
}

export function buildPage(
	result: RenderResult,
	opts: { dir: string; theme?: Theme },
): string {
	const theme = opts.theme ?? 'auto'
	const badge = result.brokenLinks === 0
		? `<span class="badge ok" title="Every anchor used by a link exists on this page">✓ ${result.totalLinks} link ok</span>`
		: `<span class="badge bad" title="Some anchors are missing — run: mdrv-gist check ${
			escapeHtml(opts.dir)
		}">⚠ ${result.brokenLinks}/${result.totalLinks} link broken</span>`
	const jumpOptions = result.files
		.map((f) => `<option value="${f.slug}">${escapeHtml(f.name)}</option>`)
		.join('')
	const themeSelect = `<select id="theme" aria-label="Color theme">
  <option value="auto"${theme === 'auto' ? ' selected' : ''}>theme: auto</option>
  <option value="light"${theme === 'light' ? ' selected' : ''}>theme: light</option>
  <option value="dark"${theme === 'dark' ? ' selected' : ''}>theme: dark</option>
</select>`
	const sections = result.files
		.map(
			(f) =>
				`<article class="file" id="${f.slug}">
  <header class="file-header">
    <a class="file-name" href="#${f.slug}"><svg class="octicon octicon-code" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="m11.28 3.22 4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.749.749 0 0 1-1.275-.326.749.749 0 0 1 .215-.734L13.94 8l-3.72-3.72a.749.749 0 0 1 .326-1.275.749.749 0 0 1 .734.215Zm-6.56 0a.751.751 0 0 1 1.042.018.751.751 0 0 1 .018 1.042L2.06 8l3.72 3.72a.749.749 0 0 1-.018 1.042.751.751 0 0 1-1.042.018L.47 8.53a.75.75 0 0 1 0-1.06Z"/></svg>${
					escapeHtml(f.name)
				}</a>
    <span class="file-meta">${f.lines} lines</span>
    <button class="slug-chip" data-slug="${f.slug}" title="Click to copy the gist anchor link">#${f.slug}</button>
  </header>
  <div class="markdown-body">
${f.html}
  </div>
</article>`,
		)
		.join('\n')
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(basename(opts.dir))} · mdrv-gist</title>
<style>
${pageCss(theme)}
</style>
</head>
<body>
<header class="topbar">
  <span class="brand">mdrv-gist <span>· local preview</span></span>
  <span class="path" title="${escapeHtml(opts.dir)}">${escapeHtml(opts.dir)}</span>
  ${badge}
  <span class="spacer"></span>
  <select id="jump" aria-label="Jump to file"><option value="" disabled selected>jump to file…</option>${jumpOptions}</select>
  ${themeSelect}
</header>
<main class="wrap">
${sections}
</main>
<footer class="foot">Nothing is uploaded. Anchors use real Gist slugs: <code>#file-&lt;name-with-dots-as-dashes&gt;</code>. Click a chip to copy its anchor. Edit any .md file and the page reloads itself.</footer>
<script>${CLIENT_JS}</script>
</body>
</html>
`
}

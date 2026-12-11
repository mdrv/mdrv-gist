# mdrv-gist

> Preview a folder of Markdown files as a **GitHub Gist page** — locally, offline, before uploading.

![Bun](https://img.shields.io/badge/runtime-Bun-000000?logo=bun) ![license](https://img.shields.io/badge/license-MIT-blue.svg)

**GitHub gists keep every revision forever.** Edit a published gist and anyone with the URL can open the _Revisions_ tab and diff your drafts — typos, "Topik 2" placeholders, embarrassing first takes, all of it. mdrv-gist exists so you never have to publish a draft:

1. write the gist **as a folder of `.md` files** locally,
2. preview it looking like a gist (all files stacked, gist file headers, GitHub light/dark theme),
3. verify every hash link against **real Gist anchor slugs**,
4. `publish` once — the gist starts with a **single, clean revision**.

## Quick start

```sh
bun install

# preview (auto-reloads on every .md change)
bun run dev /path/to/gist-folder

# audit every link; exit 1 if any is broken (CI-friendly)
bun run check /path/to/gist-folder

# one-shot publish via gh (secret by default) — starts with ONE revision
bun run src/cli.ts publish /path/to/gist-folder --desc "My gist"
bun run src/cli.ts publish /path/to/gist-folder --dry-run   # preview the gh command
```

or after `bun link` / global install: `mdrv-gist <folder>`, `mdrv-gist check <folder>`, `mdrv-gist publish <folder>`.

The preview serves `http://localhost:6173` (change with `--port`), opens with `--open`, and never touches the network.

## The anchor rules (the part that actually breaks)

Gist turns a file name into its anchor by lowercasing it and replacing every dot with a dash. These are the only cross-file links that work on gist.github.com:

| File name                    | Gist anchor                        |
| ---------------------------- | ---------------------------------- |
| `analisiskode-01.md`         | `#file-analisiskode-01-md`         |
| `0-osnk2027-analisiskode.md` | `#file-0-osnk2027-analisiskode-md` |
| `a.b.c.md`                   | `#file-a-b-c-md`                   |

Slugs produced by this tool were verified character-by-character against live gist pages. mdrv-gist resolves your links against exactly these slugs (plus heading anchors), so a green badge means the links work **on GitHub**, not just locally.

Broken links are flagged three ways:

- the top-bar badge turns red (`⚠ 2/84 link broken`),
- each broken link gets a wavy red underline in the page itself,
- `mdrv-gist check` prints a per-link report with _did-you-mean_ hints:

```text
mdrv-gist check · /tmp/gist (3 files, 6 links)
  ✓ 0-contoh.md — 4/4 link(s) ok
  ✗ contoh-2.md — 2 broken:
      ✗ #file-contoh-1.md → anchor not found (did you mean #file-contoh-1-md?)
      ✗ contoh-1.md → bare relative links cannot resolve on a gist page — use #file-<name-with-dots-as-dashes>
```

## Commands

| Command                      | What it does                                                         |
| ---------------------------- | -------------------------------------------------------------------- |
| `mdrv-gist [folder]`         | Preview at `localhost:6173`, live reload, link badge, theme menu     |
| `mdrv-gist check [folder]`   | Link audit report; exit code 1 on broken links                       |
| `mdrv-gist publish [folder]` | `gh gist create` with every `.md` in sorted order; secret by default |

Flags: `--port/-p`, `--open`, `-d/--debug` (LogTape debug logging on stderr), and for `publish`: `--public`, `--desc`, `--dry-run`.

The page footer and top bar include a per-file anchor chip (`#file-…-md`) — click it to copy a ready-to-paste link target, and a jump menu for quick navigation in long gists.

## How it differs from the alternatives

- **`grip` / `gh-markdown-preview` / VS Code previews** render _one file_ like a README page. They cannot show a multi-file gist page, don't know gist anchor slugs, and can't tell you that `#file-contoh-1.md` is broken.
- **GitHub's own gist editor** has a Markdown preview, but it only exists _inside_ a gist you are editing — every save is a permanent revision. That is precisely what mdrv-gist avoids.
- **[mdrvserve](https://github.com/mdrv/mdrvserve)** is a great reading server for markdown (single files + sidebar, many renderers). mdrv-gist is narrower and opinionated: it reproduces the _gist publishing target_ — stacked files, exact file slugs, link audit, one-shot publish. Use mdrvserve to read, mdrv-gist to ship gists.

Rendering fidelity: local GFM via `marked` + `github-markdown-css` + `highlight.js`. Not pixel-identical to GitHub (no GitHub API, works offline), but structure, spacing, tables, code blocks, light/dark palettes and all anchor semantics match. If you need 100% exact rendering for a single file, that's grip's niche — for multi-file gist links, it's this tool's.

## The workflow that motivated this tool

Maintaining solution gists for olympiad training modules (20+ files each):

```sh
modul/plain/gist-02/          # working copy of gist files, next to the module sources
├── 0-osnk2027-analisiskode.md   # overview + table of 📝 links
├── analisiskode-01.md           # one file per problem …
└── analisiskode-20.md
```

```sh
bun run dev /path/to/modul/plain/gist-02   # write + watch
bun run check /path/to/modul/plain/gist-02 # all green?
bun run src/cli.ts publish /path/to/modul/plain/gist-02 --desc "Persiapan OSN-K 2027 – Analisis Kode"
```

To change a published gist later: edit the local folder, `check`, then delete the old gist and publish again — history stays clean. (GitHub provides no way to hide or purge a gist's revisions.)

## Development

```sh
bun install
bun test        # unit tests incl. slug rules verified against live gists
bun run check example   # example/ has one intentional broken link
```

```text
src/
├── cli.ts      # Crust CLI: preview (root), check, publish
├── server.ts   # Bun.serve + SSE live reload + fs.watch
├── render.ts   # markdown → HTML, gist slugs, link audit
├── page.ts     # page shell: GitHub light/dark chrome, broken-link marking
├── log.ts      # LogTape on stderr (stdout stays data-clean)
└── flags.ts    # `as const` flag definitions
```

> [!NOTE]
> This codebase is largely LLM-assisted, like its sibling [mdrvserve](https://github.com/mdrv/mdrvserve). It works and is tested, but inspect before you rely on it.

## License

[MIT](LICENSE)

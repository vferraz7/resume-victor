# vferraz.me

Personal site of Victor Ferraz, senior back-end and integration engineer.

Plain static HTML and CSS, served by GitHub Pages straight from the `main` branch (Settings → Pages → Deploy from a branch). No framework, no runtime JavaScript dependencies, no CI step needed to publish.

## How it works

Content lives in two JSON files. A small Node script with zero dependencies turns them into the HTML pages, which are committed so Pages can serve them as they are.

```
content/
  en.json            English content (single source of truth)
  pt.json            Portuguese content
scripts/
  build.mjs          Generator: content/*.json -> **/index.html
styles/main.css      All styles; light by default, dark via prefers-color-scheme
assets/
  main.js            Progressive enhancement only (footer year)
  fonts/             Roboto Condensed variable, self-hosted (OFL)
  images/            Photo and icons
  *.pdf              Résumé downloads (EN and PT)

index.html, work/, resume/        Generated English pages
pt/, pt/work/, pt/resume/         Generated Portuguese pages
```

## Editing

```bash
# 1. Change the text in content/en.json and content/pt.json
# 2. Regenerate the pages (Node 18+)
npm run build
# 3. Preview locally (optional)
npm run serve
# 4. Commit content and generated HTML together, then push
```

Never edit the generated `index.html` files by hand; the next build overwrites them.

## Conventions

- Facts only. Client figures carry their public source (BEES: AB InBev, Q3 2024). The 99.9% figure is an internal SLA.
- Both languages must stay in sync: every company, project and skill exists in both JSON files.
- When the résumé changes, replace the PDFs in `assets/` with the same file names.
- Accessibility floor: semantic landmarks, visible focus, `prefers-reduced-motion` respected, contrast checked in both themes.

#!/usr/bin/env node
// Static site generator for vferraz.me. Zero dependencies (Node 18+).
// Reads content/{en,pt}.json and writes plain HTML that GitHub Pages serves straight from the branch.
// Usage: npm run build

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LANGS = ["en", "pt"];
const PAGES = ["home", "work", "resume"];
const PAGE_DIR = { home: "", work: "work/", resume: "resume/" };

/** Short content hash appended to asset URLs, so browsers fetch a fresh copy whenever the file changes. */
const version = (file) => createHash("sha256").update(readFileSync(join(ROOT, file))).digest("hex").slice(0, 8);
const V = { css: version("styles/main.css"), js: version("assets/main.js") };

/** Escape text for HTML element and attribute contexts. */
const esc = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

const list = (items, render) => items.map(render).join("");

/**
 * Render a content string with proof links. "[text](#anchor)" becomes a link to that project on the Work page.
 * Text is escaped first, so content can never inject markup.
 */
const prose = (value, workHref) =>
  esc(value).replace(/\[([^\]]+)\]\(#([a-z0-9-]+)\)/g, (_, text, id) => `<a class="proof" href="${workHref}#${id}">${text}</a>`);

/** Relative path from a page back to the site root, e.g. "../../". */
const rootFrom = (lang, page) => {
  const depth = (lang === "pt" ? 1 : 0) + (page === "home" ? 0 : 1);
  return depth === 0 ? "./" : "../".repeat(depth);
};
const pathOf = (lang, page) => `${lang === "pt" ? "pt/" : ""}${PAGE_DIR[page]}`;
/**
 * Link to another page with an explicit index.html, so navigation also works when the site is opened
 * straight from disk (file://), where browsers do not resolve a folder to its index.html.
 */
const linkTo = (root, lang, page) => `${root}${pathOf(lang, page)}index.html`;

const icon = {
  arrowDown:
    '<svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14"><path d="M8 2.5v9M4 8l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

// ---------- Partials ----------

function head(t, lang, page) {
  const root = rootFrom(lang, page);
  const meta = t.meta[page];
  const url = `${t.site.url}/${pathOf(lang, page)}`;
  const alt = (l) => `${t.site.url}/${pathOf(l, page)}`;
  const person =
    page === "home"
      ? `<script type="application/ld+json">${JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Person",
          name: "Victor Ferraz Pereira do Nascimento",
          alternateName: "Victor Ferraz",
          jobTitle: "Senior Back-End and Integration Engineer",
          email: `mailto:${t.site.email}`,
          url: t.site.url,
          sameAs: [t.site.linkedin, t.site.github],
          address: { "@type": "PostalAddress", addressLocality: "São Sebastião", addressRegion: "SP", addressCountry: "BR" },
        })}</script>`
      : "";
  return `<!DOCTYPE html>
<html lang="${t.lang}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(meta.title)}</title>
  <meta name="description" content="${esc(meta.description)}">
  <link rel="canonical" href="${url}">
  <link rel="alternate" hreflang="en" href="${alt("en")}">
  <link rel="alternate" hreflang="pt-BR" href="${alt("pt")}">
  <link rel="alternate" hreflang="x-default" href="${alt("en")}">
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#fffcf4" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#0e0f10" media="(prefers-color-scheme: dark)">
  <meta property="og:type" content="profile">
  <meta property="og:title" content="${esc(meta.title)}">
  <meta property="og:description" content="${esc(meta.description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${t.site.url}/assets/images/victor-ferraz.png">
  <meta property="og:locale" content="${t.locale}">
  <link rel="icon" type="image/png" href="${root}assets/images/favicon.png">
  <link rel="apple-touch-icon" href="${root}assets/images/apple-touch-icon.png">
  <link rel="preload" href="${root}assets/fonts/roboto-condensed-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="${root}styles/main.css?v=${V.css}">
  <script src="${root}assets/main.js?v=${V.js}" defer></script>
  ${person}
</head>`;
}

function header(t, lang, page) {
  const root = rootFrom(lang, page);
  const here = (p) => (p === page ? ' aria-current="page"' : "");
  const to = (l, p) => linkTo(root, l, p);
  const navLink = (p) => `<a class="nav__link" href="${to(lang, p)}"${here(p)}>${esc(t.nav[p])}</a>`;
  return `
<body>
  <div class="grid-bg" aria-hidden="true"></div>
  <a class="skip" href="#main">${esc(t.nav.skip)}</a>
  <header class="site-header">
    <div class="shell site-header__in">
      ${page === "home" ? `<span class="wordmark wordmark--ghost" aria-hidden="true">Victor Ferraz</span>` : `<a class="wordmark" href="${to(lang, "home")}">Victor Ferraz</a>`}
      <nav class="nav" aria-label="${esc(t.nav.main)}">
        ${navLink("work")}
        ${navLink("resume")}
        <span class="social">
          <a class="social__link" href="${t.site.linkedin}" rel="me noopener" target="_blank" aria-label="LinkedIn" title="LinkedIn"><svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 4.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg></a>
          <a class="social__link" href="${t.site.github}" rel="me noopener" target="_blank" aria-label="GitHub" title="GitHub"><svg aria-hidden="true" viewBox="0 0 16 16" width="17" height="17" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg></a>
        </span>
        <span class="lang" role="group" aria-label="${esc(t.nav.language)}">
          <a class="lang__opt" href="${to("en", page)}" hreflang="en" lang="en"${lang === "en" ? ' aria-current="true"' : ""}>EN</a>
          <a class="lang__opt" href="${to("pt", page)}" hreflang="pt-BR" lang="pt-BR"${lang === "pt" ? ' aria-current="true"' : ""}>PT</a>
        </span>
      </nav>
    </div>
  </header>
  <main id="main">`;
}

function footer(t, lang, page) {
  const root = rootFrom(lang, page);
  const to = (p) => linkTo(root, lang, p);
  return `
  </main>
  <footer class="site-footer">
    <div class="shell site-footer__in">
      <p>&copy; Victor Ferraz</p>
      <nav class="site-footer__links" aria-label="Footer">
        <a href="${to("work")}">${esc(t.nav.work)}</a>
        <a href="${to("resume")}">${esc(t.nav.resume)}</a>
        <a href="${t.site.linkedin}" rel="me noopener" target="_blank">LinkedIn</a>
        <a href="${t.site.github}" rel="me noopener" target="_blank">GitHub</a>
      </nav>
    </div>
  </footer>
</body>
</html>
`;
}

// ---------- Pages ----------

function home(t, lang) {
  const root = rootFrom(lang, "home");
  const h = t.home;
  const companies = list(
    t.companies,
    (c) => `
          <li class="row">
            <a class="row__link" href="${linkTo(root, lang, "work")}#${c.id}">
              <span class="row__name">${esc(c.name)}</span>
              <span class="row__role">${esc(c.role)}</span>
              <span class="row__clients">${esc(c.clients)}</span>
              <time class="row__dates">${esc(c.dates)}</time>
            </a>
          </li>`
  );
  return `
    <section class="intro shell" aria-labelledby="intro-title">
      <h1 id="intro-title" class="intro__title">${esc(h.headline)}</h1>
      <p class="signature">
        <span>${esc(h.signature)}</span>
      </p>
      <div class="intro__body">${list(h.intro, (p) => `<p>${prose(p, linkTo(root, lang, "work"))}</p>`)}</div>
      <p class="status"><span class="status__dot" aria-hidden="true"></span>${esc(h.status)}</p>
      <div class="actions">
        <a class="btn" href="mailto:${t.site.email}">${esc(h.cta_contact)}</a>
        <a class="btn btn--quiet" href="${linkTo(root, lang, "resume")}">${esc(h.cta_resume)}</a>
      </div>
    </section>

    <section class="block shell" aria-labelledby="exp-title">
      <h2 id="exp-title" class="block__title">${esc(h.experience_title)}</h2>
      <ul class="rows">${companies}
      </ul>
      <p class="more"><a class="link" href="${linkTo(root, lang, "work")}">${esc(h.experience_more)}</a></p>
    </section>

    <section id="contact" class="block shell" aria-labelledby="contact-title">
      <h2 id="contact-title" class="block__title">${esc(h.contact_title)}</h2>
      <p class="contact__body">${esc(h.contact_body)}</p>
      <a class="contact__email" href="mailto:${t.site.email}">${esc(t.site.email)}</a>
    </section>`;
}

function work(t) {
  const project = (p) => `
          <article class="case" id="${p.id}">
            <header class="case__head">
              <h3 class="case__name">${esc(p.name)}</h3>
              <p class="case__meta"><span>${esc(p.client)}</span>${p.dates ? `<time>${esc(p.dates)}</time>` : ""}</p>
            </header>
            <p class="case__about">${esc(p.about)}</p>
            <ul class="case__did">${list(p.did, (x) => `<li>${esc(x)}</li>`)}</ul>
            <p class="case__stack"><span class="sr-only">${esc(t.work.stack)}: </span>${list(p.stack, (s) => `<span>${esc(s)}</span>`)}</p>
          </article>`;
  const company = (c) => `
      <section class="company" id="${c.id}" aria-labelledby="${c.id}-title">
        <header class="company__head">
          <h2 id="${c.id}-title" class="company__name">${esc(c.name)}</h2>
          <p class="company__role">${esc(c.role)}</p>
          <p class="company__meta"><time>${esc(c.dates)}</time><span>${esc(c.place)}</span></p>
          <p class="company__intro">${esc(c.intro)}</p>
        </header>
        <div class="company__cases">${list(c.projects, project)}
        </div>
      </section>`;
  return `
    <section class="page-head shell" aria-labelledby="page-title">
      <h1 id="page-title" class="page-head__title">${esc(t.work.title)}</h1>
      <p class="page-head__intro">${esc(t.work.intro)}</p>
    </section>
    <div class="shell">${list(t.companies, company)}
    </div>`;
}

function resume(t, lang) {
  const root = rootFrom(lang, "resume");
  const r = t.resume;
  const job = (c) => `
        <li class="job">
          <div class="job__line"><h3>${esc(c.role)}, ${esc(c.name)}</h3><time>${esc(c.dates)}</time></div>
          <p class="job__clients">${esc(r.clients)}: ${esc(c.clients)}</p>
          <p class="job__more"><a class="link" href="${linkTo(root, lang, "work")}#${c.id}">${esc(r.details)}</a></p>
        </li>`;
  return `
    <section class="page-head shell" aria-labelledby="page-title">
      <h1 id="page-title" class="page-head__title">${esc(r.title)}</h1>
      <a class="btn" href="${root}${r.pdf}" download>${icon.arrowDown}<span>${esc(r.download)}</span></a>
    </section>
    <div class="shell resume">
      <section aria-labelledby="sum-title">
        <h2 id="sum-title" class="block__title">${esc(r.summary_title)}</h2>
        <p class="resume__summary">${esc(r.summary)}</p>
      </section>
      <section aria-labelledby="rexp-title">
        <h2 id="rexp-title" class="block__title">${esc(r.experience_title)}</h2>
        <ul class="jobs">${list(t.companies, job)}
        </ul>
      </section>
      <section aria-labelledby="skills-title">
        <h2 id="skills-title" class="block__title">${esc(r.skills_title)}</h2>
        <dl class="defs">${list(t.skills, (s) => `<div><dt>${esc(s.group)}</dt><dd>${esc(s.items)}</dd></div>`)}</dl>
      </section>
      <section aria-labelledby="edu-title">
        <h2 id="edu-title" class="block__title">${esc(r.education_title)}</h2>
        <dl class="defs">${list(t.education, (e) => `<div><dt>${esc(e.title)}</dt><dd>${esc(e.where)}. ${esc(e.note)}</dd></div>`)}</dl>
      </section>
      <section aria-labelledby="lang-title">
        <h2 id="lang-title" class="block__title">${esc(r.languages_title)}</h2>
        <dl class="defs">${list(t.languages, (l) => `<div><dt>${esc(l.name)}</dt><dd>${esc(l.level)}</dd></div>`)}</dl>
      </section>
    </div>`;
}

const RENDER = { home, work, resume };

// ---------- Build ----------

/** Fail the build if the two languages drift apart (missing company, project or skill group). */
function assertInSync(content) {
  const shape = (t) =>
    JSON.stringify({
      companies: t.companies.map((c) => [c.id, c.projects.map((p) => p.id)]),
      skills: t.skills.length,
      education: t.education.length,
      languages: t.languages.length,
    });
  const [first, ...rest] = LANGS;
  for (const lang of rest) {
    if (shape(content[lang]) !== shape(content[first])) {
      throw new Error(`content/${lang}.json is out of sync with content/${first}.json`);
    }
  }
}

async function build() {
  let count = 0;
  const content = {};
  for (const lang of LANGS) content[lang] = JSON.parse(await readFile(join(ROOT, "content", `${lang}.json`), "utf8"));
  assertInSync(content);
  for (const lang of LANGS) {
    const t = content[lang];
    for (const page of PAGES) {
      const html = head(t, lang, page) + header(t, lang, page) + RENDER[page](t, lang) + footer(t, lang, page);
      const out = join(ROOT, pathOf(lang, page), "index.html");
      await mkdir(dirname(out), { recursive: true });
      await writeFile(out, html);
      count++;
    }
  }
  console.log(`Built ${count} pages.`);
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});

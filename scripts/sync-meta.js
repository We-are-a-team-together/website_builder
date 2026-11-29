// Writes link-preview (Open Graph) tags into each page from file.json, since social crawlers don't run JavaScript.
'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const config = JSON.parse(fs.readFileSync(path.join(root, 'file.json'), 'utf8'));

const repo = process.env.GITHUB_REPOSITORY || '';
const [owner, repoName] = repo.split('/');
const defaultUrl = owner ? `https://${owner.toLowerCase()}.github.io/${repoName}/` : '';
const siteUrl = ((process.env.SITE_URL || (config.brand && config.brand.siteUrl) || defaultUrl)).replace(/\/?$/, '/');
if (!/^https?:\/\//.test(siteUrl)) throw new Error('Set SITE_URL or brand.siteUrl in file.json');

const pages = { 'index.html': 'home' };
['services', 'projects', 'gallery', 'about', 'accreditations', 'clients', 'contact', 'legals']
  .forEach(id => { pages[`${id}.html`] = id; });

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const brand = config.brand || {};
const brandName = brand.name || 'Website';
const logo = brand.logoUrl ? new URL(brand.logoUrl, siteUrl).href : '';

for (const [file, id] of Object.entries(pages)) {
  const filePath = path.join(root, file);
  if (!fs.existsSync(filePath)) continue;

  const seo = (config.pages && config.pages[id] && config.pages[id].seo) || {};
  const title = id === 'home' ? brandName : (seo.title ? `${seo.title.split('|')[0].trim()} | ${brandName}` : brandName);
  const description = seo.description || brand.tagline || '';
  const url = new URL(id === 'home' ? '' : file, siteUrl).href;

  const tags = [
    '<meta property="og:type" content="website" />',
    `<meta property="og:site_name" content="${esc(brandName)}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    description && `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    logo && `<meta property="og:image" content="${esc(logo)}" />`,
    '<meta name="twitter:card" content="summary" />'
  ].filter(Boolean).map(t => `  ${t}`).join('\n');

  let html = fs.readFileSync(filePath, 'utf8');
  html = html.replace(/[ \t]*<meta (?:property="og:|name="twitter:)[^>]*>\r?\n?/g, '');
  html = html.replace(/(<\/title>)/, `$1\n${tags}`);
  fs.writeFileSync(filePath, html);
}

console.log('Link-preview tags synced from file.json');

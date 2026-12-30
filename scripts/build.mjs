import { copyFile, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'dist');
const documents = ['index.html', 'style.css', 'app.js'];
const sources = await Promise.all(documents.map((name) => readFile(path.join(root, name), 'utf8')));
const content = sources.join('\n');
const files = new Set(documents);

async function include(relative) {
  const normalized = relative.replace(/^\.\//, '');
  const full = path.resolve(root, normalized);
  if (!full.startsWith(`${root}${path.sep}`)) throw new Error(`Chemin hors projet ${relative}`);
  if (!(await stat(full)).isFile()) throw new Error(`Ressource invalide ${relative}`);
  files.add(normalized);
}

// Collecte les références des fichiers HTML, CSS et JavaScript, y compris les bases de vidéo.
for (const match of content.matchAll(/assets\/[a-zA-Z0-9_/.+-]+/g)) {
  const relative = match[0].replace(/[.]+$/, '');
  if (relative.endsWith('/') || relative.endsWith('-')) continue;
  if (path.extname(relative)) {
    await include(relative);
  } else {
    const directory = path.dirname(relative);
    const prefix = `${path.basename(relative)}.`;
    const candidates = (await readdir(path.join(root, directory))).filter((name) => name.startsWith(prefix));
    if (!candidates.length) throw new Error(`Ressource introuvable ${relative}`);
    for (const candidate of candidates) await include(`${directory}/${candidate}`);
  }
}

// Les vidéos de démonstration sont choisies par le nom porté par data-film.
for (const match of content.matchAll(/data-film=["']([a-zA-Z0-9_-]+)["']/g)) {
  await include(`assets/${match[1]}.mp4`);
}

for (const match of content.matchAll(/data-screen=["']([a-zA-Z0-9_-]+)["']/g)) {
  await include(`assets/app-${match[1]}-2026-10.webp`);
}

// Conserve les notices des médias et les licences des polices réellement utilisées.
await include('assets/credits.txt');
for (const relative of [...files]) {
  if (relative.startsWith('assets/fonts/') && relative.endsWith('.woff2')) {
    const family = path.basename(relative).split('-latin')[0];
    await include(`assets/fonts/${family}-license.txt`);
  }
}

await mkdir(output, { recursive: true });
// Garde le lien Vercel local pour les déploiements suivants.
for (const name of await readdir(output)) {
  if (name !== '.vercel') await rm(path.join(output, name), { recursive: true, force: true });
}
for (const relative of files) {
  const destination = path.join(output, relative);
  await mkdir(path.dirname(destination), { recursive: true });
  await copyFile(path.join(root, relative), destination);
}
const deployment = JSON.parse(await readFile(path.join(root, 'vercel.json'), 'utf8'));
delete deployment.buildCommand;
delete deployment.outputDirectory;
await writeFile(path.join(output, 'vercel.json'), `${JSON.stringify(deployment, null, 2)}\n`);
let bytes = 0;
for (const relative of files) bytes += (await stat(path.join(output, relative))).size;
console.log(`Build prêt dans dist — ${files.size} fichiers, ${(bytes / 1024 / 1024).toFixed(2)} Mo.`);

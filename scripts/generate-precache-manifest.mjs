import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const BUILD_ID_PLACEHOLDER = '__KULV_BUILD_ID__';

/**
 * Generates dist/precache-manifest.json (assets + local fonts) and stamps a deterministic
 * BUILD_ID into dist/sw.js without mutating tracked files in public/.
 */
export function generatePrecacheArtifacts(distDir = join(process.cwd(), 'dist')) {
  if (!existsSync(distDir)) {
    throw new Error(`Build output directory not found: ${distDir}`);
  }

  const assetFiles = [];

  const LAZY_ONLY_CHUNK_PREFIXES = [
    'vendor-firebase-',
    'vendor-recharts-',
    'GardenBinderPrintDialog-',
    'BlogScreen-',
    'blogArticles-',
    'SettingsModal-',
    'PlantDetailDialog-',
    'SoilCompostCarePanel-',
    'OrchardPerennialCarePanel-',
    'SeedTransplantShoppingPanel-',
    'CropRotationTimeline-',
    'BedDetailDrawer-',
    'GardenCanvasScreen-'
  ];

  const distAssetsDir = join(distDir, 'assets');
  if (existsSync(distAssetsDir)) {
    const files = readdirSync(distAssetsDir)
      .filter(
        (file) =>
          (file.endsWith('.js') || file.endsWith('.css')) &&
          !LAZY_ONLY_CHUNK_PREFIXES.some((prefix) => file.startsWith(prefix))
      )
      .sort();
    for (const file of files) {
      assetFiles.push(`assets/${file}`);
    }
  }

  const distFontsDir = join(distDir, 'fonts');
  if (existsSync(distFontsDir)) {
    const fontFiles = readdirSync(distFontsDir)
      .filter((file) => file.endsWith('.woff2'))
      .sort();
    for (const file of fontFiles) {
      assetFiles.push(`fonts/${file}`);
    }
  }

  const manifestJson = JSON.stringify(assetFiles, null, 2);
  const distManifestFile = join(distDir, 'precache-manifest.json');
  writeFileSync(distManifestFile, manifestJson, 'utf8');

  const hash = createHash('sha256');
  const indexHtmlPath = join(distDir, 'index.html');
  if (existsSync(indexHtmlPath)) {
    hash.update(readFileSync(indexHtmlPath, 'utf8'));
  }
  hash.update(manifestJson);
  const buildId = hash.digest('hex').slice(0, 12);

  const distSwFile = join(distDir, 'sw.js');
  let stampedSw = false;
  if (existsSync(distSwFile)) {
    const swContent = readFileSync(distSwFile, 'utf8');
    if (swContent.includes(BUILD_ID_PLACEHOLDER)) {
      const updatedSw = swContent.replaceAll(BUILD_ID_PLACEHOLDER, buildId);
      writeFileSync(distSwFile, updatedSw, 'utf8');
      stampedSw = true;
    }
  }

  return {
    buildId,
    assetFiles,
    manifestPath: distManifestFile,
    swPath: distSwFile,
    stampedSw
  };
}

const isDirectExecution =
  typeof process !== 'undefined' &&
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  try {
    const result = generatePrecacheArtifacts();
    console.log(
      `[PWA Build Hook] Generated dist/precache-manifest.json (${result.assetFiles.length} entries) and stamped BUILD_ID=${result.buildId} (swStamped=${result.stampedSw})`
    );
  } catch (err) {
    console.error('[PWA Build Hook] Error generating precache artifacts:', err);
    process.exitCode = 1;
  }
}

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const LOCKFILE_PATH = path.join(ROOT_DIR, 'package-lock.json');
const PKG_JSON_PATH = path.join(ROOT_DIR, 'package.json');
const OUTPUT_PATH = path.join(ROOT_DIR, 'public', 'THIRD_PARTY_NOTICES.txt');

const HEADER = [
  'E-Sprawozdania — Informacje o licencjach komponentów zewnętrznych (THIRD-PARTY NOTICES)',
  '====================================================================================',
  '',
  'Poniższe teksty licencji zostały skopiowane bezpośrednio z plików LICENSE zainstalowanych',
  'pakietów (zależności produkcyjne oraz fonty dołączane lokalnie do paczki produkcyjnej).',
  '',
].join('\n');

function extractPackageName(lockKey) {
  const parts = lockKey.split('node_modules/');
  return parts[parts.length - 1] || lockKey;
}

function normalizeLicense(rawLicense) {
  if (!rawLicense) return 'Nieokreślona';
  if (typeof rawLicense === 'string') return rawLicense;
  if (typeof rawLicense === 'object' && typeof rawLicense.type === 'string') {
    return rawLicense.type;
  }
  return String(rawLicense);
}

function normalizeRepository(pkgMeta) {
  const repo = pkgMeta?.repository;
  let raw = '';
  if (typeof repo === 'string') {
    raw = repo.trim();
  } else if (repo && typeof repo === 'object' && typeof repo.url === 'string') {
    raw = repo.url.trim();
  }

  if (raw) {
    raw = raw.replace(/^git\+/, '');
    if (raw.startsWith('git://')) {
      raw = `https://${raw.slice('git://'.length)}`;
    }
    if (raw.startsWith('ssh://git@github.com/')) {
      raw = `https://github.com/${raw.slice('ssh://git@github.com/'.length)}`;
    }
    if (raw.startsWith('github:')) {
      raw = `https://github.com/${raw.slice('github:'.length)}`;
    }
    if (/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(raw)) {
      raw = `https://github.com/${raw}`;
    }
    return raw;
  }

  if (typeof pkgMeta?.homepage === 'string' && pkgMeta.homepage.trim()) {
    return pkgMeta.homepage.trim();
  }
  return '[brak adresu repozytorium]';
}

function findLicenseFiles(pkgDir, licenseStr) {
  if (!fs.existsSync(pkgDir)) return [];
  const entries = fs.readdirSync(pkgDir, { withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => entry.name);

  const referenced = new Set();
  const seeMatches = licenseStr.matchAll(/SEE\s+LICEN[CS]E\s+IN\s+([^\s)]+)/gi);
  for (const m of seeMatches) {
    if (m[1]) referenced.add(m[1].toLowerCase());
  }

  const matched = files.filter((name) => {
    const lower = name.toLowerCase();
    if (referenced.has(lower)) return true;
    return /^(licen[cs]e|copying)(\b|[._-]|$)/i.test(name);
  });

  matched.sort((a, b) => {
    const rank = (fileName) => {
      const lower = fileName.toLowerCase();
      if (/^licen[cs]e(\.(md|txt))?$/.test(lower)) return 0;
      if (/^copying(\.(md|txt))?$/.test(lower)) return 1;
      if (/^licen[cs]e/.test(lower)) return 2;
      return 3;
    };
    const rDiff = rank(a) - rank(b);
    if (rDiff !== 0) return rDiff;
    return a.localeCompare(b, 'en');
  });

  return matched.map((name) => ({
    name,
    content: fs.readFileSync(path.join(pkgDir, name), 'utf8').trim(),
  }));
}

function main() {
  const rootPkg = JSON.parse(fs.readFileSync(PKG_JSON_PATH, 'utf8'));
  const lockfile = JSON.parse(fs.readFileSync(LOCKFILE_PATH, 'utf8'));
  const packages = lockfile.packages || {};
  const directProd = new Set(Object.keys(rootPkg.dependencies || {}));

  const selected = Object.entries(packages)
    .filter(([lockKey, entry]) => {
      if (!lockKey || !entry || typeof entry !== 'object') return false;
      const pkgName = extractPackageName(lockKey);
      return !entry.dev || pkgName.startsWith('@fontsource/');
    })
    .map(([lockKey, entry]) => {
      const pkgName = extractPackageName(lockKey);
      return { lockKey, pkgName, entry };
    });

  selected.sort((a, b) => {
    const groupRank = (item) => {
      if (item.pkgName.startsWith('@fontsource/')) return 2;
      if (directProd.has(item.pkgName)) return 0;
      return 1;
    };
    const gDiff = groupRank(a) - groupRank(b);
    if (gDiff !== 0) return gDiff;
    const nameDiff = a.pkgName.localeCompare(b.pkgName, 'en');
    if (nameDiff !== 0) return nameDiff;
    return a.lockKey.localeCompare(b.lockKey, 'en');
  });

  const sections = selected.map(({ lockKey, pkgName, entry }) => {
    const pkgDir = path.join(ROOT_DIR, lockKey);
    const pkgJsonPath = path.join(pkgDir, 'package.json');
    let pkgMeta = {};
    if (fs.existsSync(pkgJsonPath)) {
      pkgMeta = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
    }

    const version = pkgMeta.version || entry.version || 'nieznana';
    const license = normalizeLicense(pkgMeta.license || entry.license);
    const repository = normalizeRepository(pkgMeta);
    const licenseFiles = findLicenseFiles(pkgDir, license);

    let licenseBody;
    if (licenseFiles.length === 0) {
      licenseBody = '[brak pliku licencji w pakiecie]';
    } else if (licenseFiles.length === 1) {
      licenseBody = licenseFiles[0].content;
    } else {
      licenseBody = licenseFiles
        .map((file) => `=== ${file.name} ===\n${file.content}`)
        .join('\n\n');
    }

    return [
      '------------------------------------------------------------------------------------',
      `Package: ${pkgName}@${version}`,
      `License: ${license}`,
      `Repository: ${repository}`,
      '------------------------------------------------------------------------------------',
      licenseBody,
    ].join('\n');
  });

  const output = `${HEADER}\n${sections.join('\n\n')}\n`;
  fs.writeFileSync(OUTPUT_PATH, output, 'utf8');
  console.log(`Generated ${OUTPUT_PATH} with ${selected.length} packages.`);
}

main();

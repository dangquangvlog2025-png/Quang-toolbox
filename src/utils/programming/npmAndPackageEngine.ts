import { parseJsonWithPosition } from './jsonAndDataEngine';

export interface PackageJsonIssue {
  severity: 'error' | 'warning' | 'info';
  field: string;
  message: string;
}

export interface PackageJsonValidationResult {
  validJson: boolean;
  validManifest: boolean;
  issues: PackageJsonIssue[];
  stats: {
    name: string;
    version: string;
    depCount: number;
    devDepCount: number;
    peerDepCount: number;
    scriptCount: number;
    isPrivate: boolean;
  } | null;
  cleanedJson: string;
}

const NPM_NAME_RE = /^(?:@[a-z0-9-~][a-z0-9-._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/;
const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const COMMON_SPDX = new Set([
  'MIT', 'Apache-2.0', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'GPL-3.0', 'GPL-3.0-only',
  'LGPL-3.0', 'MPL-2.0', 'Unlicense', 'CC0-1.0', 'UNLICENSED',
]);

export function validatePackageJson(raw: string): PackageJsonValidationResult {
  const parsed = parseJsonWithPosition(raw);
  if (!parsed.ok) {
    return {
      validJson: false,
      validManifest: false,
      issues: [{ severity: 'error', field: '$', message: parsed.error.message }],
      stats: null,
      cleanedJson: '',
    };
  }

  if (!parsed.value || typeof parsed.value !== 'object' || Array.isArray(parsed.value)) {
    return {
      validJson: true,
      validManifest: false,
      issues: [{ severity: 'error', field: '$', message: 'package.json root must be a JSON object.' }],
      stats: null,
      cleanedJson: '',
    };
  }

  const pkg = parsed.value as Record<string, unknown>;
  const issues: PackageJsonIssue[] = [];

  if (typeof pkg.name !== 'string' || !pkg.name.trim()) {
    issues.push({ severity: 'error', field: 'name', message: 'Required field "name" is missing or not a string.' });
  } else {
    if (pkg.name.length > 214) {
      issues.push({ severity: 'error', field: 'name', message: 'Package name exceeds NPM 214-character limit.' });
    }
    if (!NPM_NAME_RE.test(pkg.name)) {
      issues.push({ severity: 'error', field: 'name', message: `Invalid NPM package name "${pkg.name}". Must be lowercase URL-safe characters.` });
    }
  }

  if (typeof pkg.version !== 'string' || !pkg.version.trim()) {
    if (pkg.private !== true) {
      issues.push({ severity: 'error', field: 'version', message: 'Required field "version" is missing (required for publishable packages).' });
    } else {
      issues.push({ severity: 'info', field: 'version', message: 'No "version" specified (acceptable because private: true).' });
    }
  } else if (!SEMVER_RE.test(pkg.version)) {
    issues.push({ severity: 'error', field: 'version', message: `Version "${pkg.version}" is not strict SemVer (MAJOR.MINOR.PATCH).` });
  }

  if (!pkg.description || typeof pkg.description !== 'string') {
    issues.push({ severity: 'warning', field: 'description', message: 'Missing "description" improves discoverability in registries and tooling.' });
  }

  if (!pkg.license) {
    issues.push({ severity: 'warning', field: 'license', message: 'Missing "license" field (e.g. "MIT" or "Apache-2.0").' });
  } else if (typeof pkg.license === 'string' && !COMMON_SPDX.has(pkg.license) && !/^SEE LICENSE IN /.test(pkg.license)) {
    issues.push({ severity: 'info', field: 'license', message: `Verify "${pkg.license}" is a valid SPDX expression.` });
  }

  if (!pkg.type) {
    issues.push({ severity: 'info', field: 'type', message: 'Consider setting "type": "module" or "commonjs" explicitly for Node.js module resolution.' });
  } else if (pkg.type !== 'module' && pkg.type !== 'commonjs') {
    issues.push({ severity: 'error', field: 'type', message: `"type" must be either "module" or "commonjs", received "${String(pkg.type)}".` });
  }

  const checkDepMap = (fieldName: string) => {
    const val = pkg[fieldName];
    if (val === undefined) return 0;
    if (!val || typeof val !== 'object' || Array.isArray(val)) {
      issues.push({ severity: 'error', field: fieldName, message: `"${fieldName}" must be a JSON object mapping package names to version ranges.` });
      return 0;
    }
    const entries = Object.entries(val as Record<string, unknown>);
    for (const [dep, range] of entries) {
      if (typeof range !== 'string' || !range.trim()) {
        issues.push({ severity: 'error', field: `${fieldName}.${dep}`, message: `Version specifier for "${dep}" must be a non-empty string.` });
      } else if (range === '*' || range === 'latest') {
        issues.push({ severity: 'warning', field: `${fieldName}.${dep}`, message: `Floating version range "${range}" for "${dep}" breaks reproducible installs.` });
      }
    }
    return entries.length;
  };

  const depCount = checkDepMap('dependencies');
  const devDepCount = checkDepMap('devDependencies');
  const peerDepCount = checkDepMap('peerDependencies');

  const scriptCount = pkg.scripts && typeof pkg.scripts === 'object' && !Array.isArray(pkg.scripts) ? Object.keys(pkg.scripts).length : 0;
  if (pkg.scripts !== undefined && (typeof pkg.scripts !== 'object' || Array.isArray(pkg.scripts))) {
    issues.push({ severity: 'error', field: 'scripts', message: '"scripts" must be a JSON object of command strings.' });
  }

  // Overlap check between dependencies and devDependencies
  if (pkg.dependencies && pkg.devDependencies && typeof pkg.dependencies === 'object' && typeof pkg.devDependencies === 'object') {
    for (const k of Object.keys(pkg.dependencies as Record<string, unknown>)) {
      if (Object.prototype.hasOwnProperty.call(pkg.devDependencies, k)) {
        issues.push({ severity: 'warning', field: `dependencies.${k}`, message: `"${k}" appears in both dependencies and devDependencies.` });
      }
    }
  }

  // Non-destructive cleaned JSON with sorted dependency maps
  const clone: Record<string, unknown> = { ...pkg };
  for (const mapField of ['dependencies', 'devDependencies', 'peerDependencies']) {
    if (clone[mapField] && typeof clone[mapField] === 'object' && !Array.isArray(clone[mapField])) {
      const sorted: Record<string, unknown> = {};
      for (const k of Object.keys(clone[mapField] as Record<string, unknown>).sort()) {
        sorted[k] = (clone[mapField] as Record<string, unknown>)[k];
      }
      clone[mapField] = sorted;
    }
  }

  const hasErrors = issues.some((i) => i.severity === 'error');
  return {
    validJson: true,
    validManifest: !hasErrors,
    issues,
    stats: {
      name: typeof pkg.name === 'string' ? pkg.name : '(unnamed)',
      version: typeof pkg.version === 'string' ? pkg.version : '—',
      depCount,
      devDepCount,
      peerDepCount,
      scriptCount,
      isPrivate: pkg.private === true,
    },
    cleanedJson: JSON.stringify(clone, null, 2),
  };
}

export interface DependencyEntry {
  name: string;
  declaredRange: string;
  scope: 'dependencies' | 'devDependencies' | 'peerDependencies';
  latestVersion?: string;
  license?: string;
  deprecated?: string;
  directDepsCount?: number;
  status: 'pending' | 'checked' | 'not-found' | 'error';
  outdatedNote?: string;
}

export function extractDependenciesFromPackageJson(raw: string): {
  ok: boolean;
  packageName: string;
  entries: DependencyEntry[];
  error?: string;
} {
  const parsed = parseJsonWithPosition(raw);
  if (!parsed.ok) return { ok: false, packageName: '', entries: [], error: parsed.error.message };
  if (!parsed.value || typeof parsed.value !== 'object' || Array.isArray(parsed.value)) {
    return { ok: false, packageName: '', entries: [], error: 'Root of package.json must be an object.' };
  }

  const pkg = parsed.value as Record<string, unknown>;
  const entries: DependencyEntry[] = [];
  for (const scope of ['dependencies', 'devDependencies', 'peerDependencies'] as const) {
    const map = pkg[scope];
    if (map && typeof map === 'object' && !Array.isArray(map)) {
      for (const [name, ver] of Object.entries(map as Record<string, unknown>)) {
        if (typeof ver === 'string') {
          entries.push({ name, declaredRange: ver, scope, status: 'pending' });
        }
      }
    }
  }

  return {
    ok: true,
    packageName: typeof pkg.name === 'string' ? pkg.name : 'package.json',
    entries,
  };
}

export async function inspectNpmPackageLive(entry: DependencyEntry): Promise<DependencyEntry> {
  try {
    const encoded = encodeURIComponent(entry.name).replace('%40', '@');
    const resp = await fetch(`https://registry.npmjs.org/${encoded}`, {
      signal: AbortSignal.timeout(6000),
    });
    if (resp.status === 404) return { ...entry, status: 'not-found' };
    if (!resp.ok) return { ...entry, status: 'error' };
    const reg = (await resp.json()) as {
      'dist-tags'?: { latest?: string };
      license?: string;
      versions?: Record<string, { license?: string | { type?: string }; deprecated?: string; dependencies?: Record<string, string> }>;
    };
    const latest = reg['dist-tags']?.latest || 'Unknown';
    const meta = latest ? reg.versions?.[latest] : undefined;
    const license =
      typeof reg.license === 'string'
        ? reg.license
        : typeof meta?.license === 'string'
        ? meta.license
        : meta?.license?.type || 'Unknown';
    const directDepsCount = meta?.dependencies ? Object.keys(meta.dependencies).length : 0;
    const declaredCleaned = entry.declaredRange.replace(/^[\^~>=<\s]+/, '');
    const outdatedNote =
      latest !== 'Unknown' && declaredCleaned && declaredCleaned !== latest && !entry.declaredRange.includes('*')
        ? `Latest ${latest} (declared ${entry.declaredRange})`
        : 'Matches latest';

    return {
      ...entry,
      latestVersion: latest,
      license,
      deprecated: meta?.deprecated,
      directDepsCount,
      outdatedNote,
      status: 'checked',
    };
  } catch {
    return { ...entry, status: 'error' };
  }
}

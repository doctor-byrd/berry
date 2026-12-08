import { Directory, File, Paths } from 'expo-file-system';
import * as ed from '@noble/ed25519';
import { sha256, sha512 } from '@noble/hashes/sha2.js';
import { strFromU8, unzipSync } from 'fflate';
import { MiniAppLaunchBundle, MiniAppManifestSchema } from '@project/miniapp-sdk';

// Configure synchronous SHA-512 for @noble/ed25519 under React Native / Hermes
ed.hashes.sha512 = (...msgs: Uint8Array[]) => {
  const h = sha512.create();
  for (const msg of msgs) h.update(msg);
  return h.digest();
};

export interface PreparedMiniAppBundle {
  appId: string;
  version: string;
  /** Directory URI ending with `/` (used for iOS allowingReadAccessToURL) */
  bundleDirUri: string;
  /** Full file:// URI to the verified HTML entrypoint */
  entryPointUri: string;
  /** Allowed external domains declared in manifest.json */
  allowedDomains: string[];
}

function getMiniAppsRootDir(): Directory {
  return new Directory(Paths.document, 'miniapps');
}

function getMiniAppsCacheDir(): Directory {
  return new Directory(Paths.cache, 'miniapps');
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64.replace(/\s+/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Extracts the raw 32-byte Ed25519 public key from an SPKI PEM string
 * returned by MiniappSignerService.getPublicKeyPem().
 */
function spkiPemToRawEd25519Key(pem: string): Uint8Array {
  const b64 = pem
    .replace(/-----BEGIN PUBLIC KEY-----/g, '')
    .replace(/-----END PUBLIC KEY-----/g, '')
    .replace(/\s+/g, '');
  const der = base64ToBytes(b64);
  if (der.length === 44) return der.slice(12);
  if (der.length === 32) return der;
  throw new Error(`Unsupported Ed25519 public key length: ${der.length}`);
}

function pruneOldVersions(appId: string, keepVersion: string): void {
  const appDir = new Directory(getMiniAppsRootDir(), appId);
  if (!appDir.exists) return;

  for (const item of appDir.list()) {
    if (item.name !== keepVersion) {
      item.delete();
    }
  }
}

/**
 * Downloads, cryptographically verifies (SHA-256 + Ed25519), and extracts
 * a Mini App .zip bundle into an isolated per-app/version directory.
 */
export async function prepareMiniAppBundle(
  launch: MiniAppLaunchBundle,
): Promise<PreparedMiniAppBundle> {
  const {
    app,
    version,
    bundleDownloadUrl,
    bundleSha256,
    manifestSignature,
    signingPublicKey,
  } = launch;

  const bundleDir = new Directory(getMiniAppsRootDir(), app.id, version);
  const bundleDirUri = bundleDir.uri.endsWith('/')
    ? bundleDir.uri
    : `${bundleDir.uri}/`;
  const verifiedMarker = new File(bundleDir, '.verified');

  // 1. Check local verified cache first
  if (verifiedMarker.exists) {
    try {
      const cachedMeta = JSON.parse(await verifiedMarker.text()) as {
        sha256: string;
        entryPoint: string;
        allowedDomains?: string[];
      };

      if (cachedMeta.sha256 === bundleSha256) {
        const entryFile = new File(bundleDir, cachedMeta.entryPoint);
        if (entryFile.exists) {
          return {
            appId: app.id,
            version,
            bundleDirUri,
            entryPointUri: entryFile.uri,
            allowedDomains: cachedMeta.allowedDomains ?? [],
          };
        }
      }
    } catch {
      // Corrupted marker — fall through to clean re-download
    }
  }

  // 2. Download .zip archive to temporary cache directory
  const cacheDir = getMiniAppsCacheDir();
  cacheDir.create({ intermediates: true, idempotent: true });
  const tempZip = new File(cacheDir, `${app.id}-${version}-${Date.now()}.zip`);

  try {
    await File.downloadFileAsync(bundleDownloadUrl, tempZip, {
      idempotent: true,
    });

    // 3. Verify SHA-256 digest directly over raw binary bytes
    const zipBytes = await tempZip.bytes();
    const binarySha256Hex = Array.from(sha256(zipBytes))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    if (binarySha256Hex.toLowerCase() !== bundleSha256.toLowerCase()) {
      throw new Error(
        'BUNDLE_HASH_MISMATCH: Downloaded bundle SHA-256 does not match manifest',
      );
    }

    // 4. Verify Ed25519 signature over `${app.id}:${version}:${bundleSha256}`
    const signedPayload = new TextEncoder().encode(
      `${app.id}:${version}:${bundleSha256}`,
    );
    const sigBytes = base64ToBytes(manifestSignature);
    const pubKeyBytes = spkiPemToRawEd25519Key(signingPublicKey);

    const isValidSig = ed.verify(sigBytes, signedPayload, pubKeyBytes);
    if (!isValidSig) {
      throw new Error(
        'BUNDLE_SIGNATURE_INVALID: Ed25519 manifest signature verification failed',
      );
    }

    // 5. Extract archive safely into clean target directory
    if (bundleDir.exists) {
      bundleDir.delete();
    }
    bundleDir.create({ intermediates: true, idempotent: true });

    const entries = unzipSync(zipBytes);
    const manifestRaw = entries['manifest.json'];
    if (!manifestRaw) {
      throw new Error('BUNDLE_INVALID: Missing root manifest.json');
    }

    const parsedManifest = MiniAppManifestSchema.parse(
      JSON.parse(strFromU8(manifestRaw)),
    );

    for (const [entryPath, fileBytes] of Object.entries(entries)) {
      if (entryPath.endsWith('/')) continue;

      if (
        entryPath.includes('..') ||
        entryPath.startsWith('/') ||
        entryPath.includes('\\')
      ) {
        throw new Error(
          `BUNDLE_UNSAFE_PATH: Disallowed zip entry "${entryPath}"`,
        );
      }

      const targetFile = new File(bundleDir, entryPath);
      targetFile.parentDirectory.create({ intermediates: true, idempotent: true });
      targetFile.write(fileBytes);
    }

    const entryFile = new File(bundleDir, parsedManifest.entryPoint);
    if (!entryFile.exists) {
      throw new Error(
        `BUNDLE_INVALID: Declared entryPoint "${parsedManifest.entryPoint}" missing`,
      );
    }

    // 6. Write .verified marker and clean up older versions
    verifiedMarker.write(
      JSON.stringify({
        sha256: bundleSha256,
        entryPoint: parsedManifest.entryPoint,
        allowedDomains: parsedManifest.allowedDomains,
        verifiedAt: new Date().toISOString(),
      }),
    );

    pruneOldVersions(app.id, version);

    return {
      appId: app.id,
      version,
      bundleDirUri,
      entryPointUri: entryFile.uri,
      allowedDomains: parsedManifest.allowedDomains,
    };
  } finally {
    if (tempZip.exists) {
      tempZip.delete();
    }
  }
}
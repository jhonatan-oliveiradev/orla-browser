export const repo = 'https://github.com/jhonatan-oliveiradev/orla-browser';
/* Installers are published in a separate repository. */
export const releasesRepo = 'https://github.com/jhonatan-oliveiradev/orla-releases';
export const releasesPage = releasesRepo + '/releases/latest';

/**
 * Where "Get Orla" sends people.
 *
 * Set ORLA_DOWNLOAD_URL to the installer asset of a GitHub Release, for example
 * https://github.com/jhonatan-oliveiradev/orla-releases/releases/download/v0.1.0/Orla.Browser_0.1.0_x64-setup.exe
 * Release assets don't expire and don't ask visitors to sign in, unlike Actions artifacts.
 * Without it, the button opens the latest release page of orla-releases instead.
 *
 * ORLA_DOWNLOAD_VERSION and ORLA_DOWNLOAD_SIZE are optional labels shown next to the button
 * (for example "0.1.0" and "6.8 MB").
 */
export function downloadInfo() {
  const raw = process.env.ORLA_DOWNLOAD_URL?.trim();
  const direct = raw && /^https:\/\//.test(raw) && !raw.includes('/actions/') ? raw : undefined;
  return {
    href: direct ?? releasesPage,
    direct: Boolean(direct),
    version: process.env.ORLA_DOWNLOAD_VERSION?.trim() || undefined,
    size: process.env.ORLA_DOWNLOAD_SIZE?.trim() || undefined,
  };
}

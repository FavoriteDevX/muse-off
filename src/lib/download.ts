/** Offered by claude.ai when the Atlas runs as an artifact, where ordinary downloads are blocked. */
interface ArtifactHost {
  use(name: 'downloads'): Promise<{ save(file: { filename: string; data: Blob }): Promise<unknown> } | null>;
}

const host = (globalThis as { claude?: ArtifactHost }).claude;
// Requested at load, so that it is ready when the user clicks.
const artifactDownloads = host?.use('downloads').catch(() => null);

/** Resolves to false when the file could not be offered. Declining is the user's choice, not a failure. */
export async function downloadText(filename: string, type: string, text: string): Promise<boolean> {
  const data = new Blob([text], { type });
  const downloads = await artifactDownloads;
  if (downloads) {
    return downloads.save({ filename, data }).then(() => true, (error: { code?: string }) => error?.code === 'declined');
  }
  if (host) return false;
  const url = URL.createObjectURL(data);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  // Some browsers read the blob after the click returns.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}

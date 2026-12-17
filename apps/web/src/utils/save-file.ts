/** Hands a generated file to the browser's download manager. */
export function saveFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Some browsers start reading the file only after this task ends.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Keeps letters of every script and drops what file systems object to. */
export function toFileName(...parts: string[]): string {
  const name = parts
    .join(' ')
    .replace(/[\\/:*?"<>|\p{Cc}]/gu, ' ')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 120);
  return name || 'CV';
}

/** Read a selected CSV with the native Blob API or the FileReader fallback. */
export function readCsvFileText(file: File) {
  if ('text' in file && typeof file.text === 'function') {
    return file.text();
  }

  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('load', () => resolve(String(reader.result ?? '')));
    reader.addEventListener('error', () => reject(reader.error));
    reader.readAsText(file);
  });
}

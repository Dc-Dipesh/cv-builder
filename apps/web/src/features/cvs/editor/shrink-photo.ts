const LARGE_ENOUGH = 1200;
const SMALL_ENOUGH_BYTES = 1_000_000;

/**
 * Phone photos can be 10 MB, which is slow to upload and more than the server takes. A CV shows
 * the photo at about 3 cm, so a smaller copy loses nothing. If the browser cannot read the file it
 * is sent as it is, and the server explains what is wrong with it.
 */
export async function shrinkPhoto(file: File): Promise<File> {
  if (file.size <= SMALL_ENOUGH_BYTES) return file;
  try {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, LARGE_ENOUGH / Math.min(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.9),
    );
    return blob && blob.size < file.size ? new File([blob], 'photo.jpg', { type: blob.type }) : file;
  } catch {
    return file;
  }
}

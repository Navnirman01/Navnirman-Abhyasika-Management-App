/** Student photos are kept tiny: a 4:5 passport-style JPEG of about 15–25 KB, so the database and the free Supabase quota are never strained. */
export const PHOTO_W = 280;
export const PHOTO_H = 350;
export const PHOTO_MAX_BYTES = 25 * 1024;

export interface PhotoResult { blob: Blob; width: number; height: number; bytes: number; }

const toBlob = (c: HTMLCanvasElement, q: number): Promise<Blob> =>
  new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('Could not process the photo.'))), 'image/jpeg', q));

async function openImage(file: Blob): Promise<{ src: CanvasImageSource; w: number; h: number; close: () => void }> {
  // createImageBitmap applies the phone's rotation (EXIF) so portraits are not turned sideways
  try {
    const bm = await createImageBitmap(file, { imageOrientation: 'from-image' });
    return { src: bm, w: bm.width, h: bm.height, close: () => bm.close() };
  } catch { /* older browser – fall back to an <img> element */ }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Could not open this image. Please choose a JPG or PNG photo.')); i.src = url; });
    return { src: img, w: img.naturalWidth, h: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (e) { URL.revokeObjectURL(url); throw e; }
}

/** Crop to a 4:5 portrait (face area is kept – the crop leans towards the top), shrink and compress until the file is at most 25 KB. */
export async function compressPhoto(file: Blob): Promise<PhotoResult> {
  if (file.type && !file.type.startsWith('image/')) throw new Error('Please choose an image (photo) file.');
  const im = await openImage(file);
  try {
    if (!im.w || !im.h) throw new Error('Could not open this image.');
    const ratio = PHOTO_W / PHOTO_H;
    const sw = Math.min(im.w, im.h * ratio), sh = sw / ratio;
    const sx = (im.w - sw) / 2, sy = (im.h - sh) * 0.3;
    let last: PhotoResult | null = null;
    for (const scale of [1, 0.9, 0.8, 0.7, 0.62]) {
      const w = Math.round(PHOTO_W * scale), h = Math.round(PHOTO_H * scale);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(im.src, sx, sy, sw, sh, 0, 0, w, h);
      for (const q of [0.86, 0.78, 0.7, 0.62, 0.54, 0.46, 0.38]) {
        const blob = await toBlob(c, q);
        last = { blob, width: w, height: h, bytes: blob.size };
        if (blob.size <= PHOTO_MAX_BYTES) return last;
      }
    }
    return last!;
  } finally { im.close(); }
}

export const blobToDataUrl = (b: Blob): Promise<string> =>
  new Promise((res, rej) => { const r = new FileReader(); r.onerror = () => rej(new Error('Could not read the photo.')); r.onload = () => res(String(r.result)); r.readAsDataURL(b); });

/** Photo chosen in a form → small JPEG data URL (used in demo mode, and as a fallback when online storage is not set up). */
export async function fileToPhoto(file: File): Promise<string> {
  return blobToDataUrl((await compressPhoto(file)).blob);
}

export const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });

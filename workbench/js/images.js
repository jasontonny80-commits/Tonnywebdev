// Small-picture helpers. Everything is shrunk on the phone BEFORE upload, so the cloud only ever stores tiny files
// (avatars about 10-30 KB, build pictures about 20-60 KB). Supabase's free plan has no server-side resizing.
export const AVATAR = { size: 256, maxBytes: 40 * 1024 };
export const PICTURE = { w: 480, h: 270, maxBytes: 60 * 1024 };
const MAX_INPUT = 15 * 1024 * 1024;          // refuse huge originals before decoding them

async function decode(file) {
  if (!file || !/^image\//.test(file.type)) throw new Error('Choose a picture file (JPG, PNG or WebP).');
  if (file.size > MAX_INPUT) throw new Error('That picture is too large. Choose one under 15 MB.');
  try { return await createImageBitmap(file); }       // also applies the phone's rotation (EXIF)
  catch {
    return await new Promise((ok, no) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); ok(img); };
      img.onerror = () => { URL.revokeObjectURL(url); no(new Error('That file is not a picture this device can read.')); };
      img.src = url;
    });
  }
}
// Fill a w x h canvas with the picture, cropping the edges ("cover").
function cover(src, w, h) {
  const sw = src.width, sh = src.height, k = Math.max(w / sw, h / sh), dw = sw * k, dh = sh * k;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  g.drawImage(src, (w - dw) / 2, (h - dh) / 2, dw, dh);
  return c;
}
const toBlob = (canvas, type, q) => new Promise(ok => canvas.toBlob(ok, type, q));

// WebP when the browser can write it, otherwise JPEG. Lowers quality (then size) until the file fits.
export async function canvasToBlob(canvas, maxBytes) {
  let c = canvas;
  for (let shrink = 0; shrink < 4; shrink++) {
    for (const q of [0.8, 0.7, 0.6, 0.5, 0.4]) {
      let b = await toBlob(c, 'image/webp', q);
      if (!b || b.type !== 'image/webp') b = await toBlob(c, 'image/jpeg', q);
      if (b && b.size <= maxBytes) return b;
    }
    c = cover(c, Math.round(c.width * 0.8), Math.round(c.height * 0.8));
  }
  throw new Error('Could not make this picture small enough.');
}
export const avatarBlob = async file => canvasToBlob(cover(await decode(file), AVATAR.size, AVATAR.size), AVATAR.maxBytes);
export const pictureBlob = async file => canvasToBlob(cover(await decode(file), PICTURE.w, PICTURE.h), PICTURE.maxBytes);

export const blobToDataURL = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
export const dataUrlToBlob = url => fetch(url).then(r => r.blob());

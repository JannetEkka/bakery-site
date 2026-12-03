// Shrink a phone photo to at most 1200 px (WebP, or JPEG where WebP isn't supported) before upload,
// so it stays small in the database and loads fast for customers.
export async function shrink(file, max = 1200) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.82));
  if (blob && blob.type === 'image/webp' && blob.size < 880 * 1024) return blob;
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.8));
}

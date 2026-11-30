// Fixed 3 × 2 texture sheets. Callers retain their native rendering until an image has decoded.
export function localImage(path, ready) {
  const image = new Image();
  if (ready) image.onload = ready;
  image.src = './art/' + path + '.webp';
  return image;
}

export function stamp(ctx, sheet, cell, x, y, width, height = width) {
  if (!sheet.complete || !sheet.naturalWidth) return false;
  const w = sheet.naturalWidth / 3;
  const h = sheet.naturalHeight / 2;
  ctx.drawImage(sheet, cell % 3 * w, Math.floor(cell / 3) * h, w, h, x, y, width, height);
  return true;
}

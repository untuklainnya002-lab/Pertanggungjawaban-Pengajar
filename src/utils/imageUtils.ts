const ACCEPTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png']);
const ACCEPTED_IMAGE_EXT = /\.(jpe?g|png)$/i;

export function isSupportedImageFile(file: File): boolean {
  return ACCEPTED_IMAGE_TYPES.has(file.type.toLowerCase()) || ACCEPTED_IMAGE_EXT.test(file.name);
}

export function isPdfFile(file: File): boolean {
  return file.type.toLowerCase() === 'application/pdf' || /\.pdf$/i.test(file.name);
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error(`Berkas "${file.name}" tidak dapat dibaca sebagai gambar.`));
      }
    };
    reader.onerror = () => {
      reject(new Error(`Gagal membaca berkas "${file.name}". Pastikan berkas tidak rusak.`));
    };
    reader.readAsDataURL(file);
  });
}

export function loadImageElement(src: string, fileName = 'gambar'): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth === 0 || img.naturalHeight === 0) {
        reject(new Error(`Dimensi "${fileName}" tidak valid.`));
        return;
      }
      resolve(img);
    };
    img.onerror = () => {
      reject(new Error(`Berkas "${fileName}" gagal dimuat sebagai gambar JPG/PNG yang valid.`));
    };
    img.src = src;
  });
}

export interface LoadedImageInfo {
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Safely reads a JPG/PNG file and normalizes orientation & JPEG compression if huge.
 */
export async function loadImageFile(file: File, maxDimension = 2200): Promise<LoadedImageInfo> {
  if (!isSupportedImageFile(file)) {
    throw new Error(`Format "${file.name}" tidak didukung. Gunakan berkas JPG atau PNG.`);
  }
  if (file.size === 0) {
    throw new Error(`Berkas "${file.name}" kosong (0 byte).`);
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl, file.name);

  let targetW = img.naturalWidth;
  let targetH = img.naturalHeight;

  if (targetW > maxDimension || targetH > maxDimension) {
    const scale = maxDimension / Math.max(targetW, targetH);
    targetW = Math.round(targetW * scale);
    targetH = Math.round(targetH * scale);
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error(`Browser gagal memproses kanvas untuk "${file.name}".`);
  }

  // Fill white behind transparent PNGs when exporting to JPEG
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  const isPng = file.type === 'image/png' || /\.png$/i.test(file.name);
  const mime = isPng && targetW * targetH <= 1600 * 1600 ? 'image/png' : 'image/jpeg';
  const dataUrl = mime === 'image/png' ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.9);

  return { dataUrl, width: targetW, height: targetH };
}

/**
 * Reads a JPG/PNG file and creates a clean 4:3 center-cropped JPEG (no distortion).
 */
export async function loadAndCropPhoto4x3(file: File): Promise<{
  dataUrl: string;
  rawWidth: number;
  rawHeight: number;
}> {
  if (!isSupportedImageFile(file)) {
    throw new Error(`Format "${file.name}" tidak didukung. Gunakan foto JPG atau PNG.`);
  }
  if (file.size === 0) {
    throw new Error(`Berkas "${file.name}" kosong (0 byte).`);
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl, file.name);

  const targetRatio = 4 / 3;
  const srcW = img.naturalWidth;
  const srcH = img.naturalHeight;
  const srcRatio = srcW / srcH;

  let sx = 0;
  let sy = 0;
  let sW = srcW;
  let sH = srcH;

  if (srcRatio > targetRatio) {
    // Wider than 4:3 -> crop left/right
    sW = Math.round(srcH * targetRatio);
    sx = Math.round((srcW - sW) / 2);
  } else if (srcRatio < targetRatio) {
    // Taller than 4:3 -> crop top/bottom
    sH = Math.round(srcW / targetRatio);
    sy = Math.round((srcH - sH) / 2);
  }

  const outW = 1200;
  const outH = 900; // exact 4:3
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error(`Gagal memproses foto "${file.name}".`);
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, outW, outH);
  ctx.drawImage(img, sx, sy, sW, sH, 0, 0, outW, outH);

  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.88),
    rawWidth: srcW,
    rawHeight: srcH,
  };
}

/**
 * Generates a lightweight thumbnail dataURL from an already loaded dataURL.
 */
export async function createThumbnailDataUrl(
  dataUrl: string,
  maxWidth = 360,
): Promise<{ thumbnailUrl: string; width: number; height: number }> {
  const img = await loadImageElement(dataUrl, 'halaman');
  const scale = Math.min(1, maxWidth / img.naturalWidth);
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { thumbnailUrl: dataUrl, width: img.naturalWidth, height: img.naturalHeight };
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  return {
    thumbnailUrl: canvas.toDataURL('image/jpeg', 0.8),
    width: img.naturalWidth,
    height: img.naturalHeight,
  };
}

export interface GridChoice {
  cols: number;
  rows: number;
  cellW: number;
  cellH: number;
  gap: number;
}

/**
 * Chooses the (cols, rows) layout that maximizes total rendered slide area inside
 * an A4 Landscape printable canvas without distorting any image.
 */
export function computeOptimalGrid(
  aspectRatios: number[],
  canvasW: number,
  canvasH: number,
  padding = 0,
): GridChoice {
  const count = aspectRatios.length;
  if (count <= 0) {
    return { cols: 1, rows: 1, cellW: canvasW, cellH: canvasH, gap: 0 };
  }

  const gap = count === 1 ? 0 : count <= 4 ? 28 : count <= 9 ? 22 : count <= 16 ? 16 : 12;
  const innerW = canvasW - padding * 2;
  const innerH = canvasH - padding * 2;

  let bestScore = -1;
  let bestCols = 1;
  let bestRows = count;
  let bestCellW = innerW;
  let bestCellH = innerH;

  for (let cols = 1; cols <= count; cols++) {
    const rows = Math.ceil(count / cols);
    const cellW = (innerW - gap * (cols - 1)) / cols;
    const cellH = (innerH - gap * (rows - 1)) / rows;
    if (cellW <= 0 || cellH <= 0) continue;

    let totalArea = 0;
    for (const ratio of aspectRatios) {
      const safeRatio = ratio > 0 ? ratio : 16 / 9;
      let drawW = cellW;
      let drawH = drawW / safeRatio;
      if (drawH > cellH) {
        drawH = cellH;
        drawW = drawH * safeRatio;
      }
      totalArea += drawW * drawH;
    }

    // Tiny penalty for unused trailing slots to prefer neat grids on near-ties
    const emptySlots = cols * rows - count;
    const score = totalArea * (1 - emptySlots * 0.008);

    if (score > bestScore) {
      bestScore = score;
      bestCols = cols;
      bestRows = rows;
      bestCellW = cellW;
      bestCellH = cellH;
    }
  }

  return {
    cols: bestCols,
    rows: bestRows,
    cellW: bestCellW,
    cellH: bestCellH,
    gap,
  };
}

export interface MergeSlideInput {
  dataUrl: string;
  width: number;
  height: number;
}

/**
 * Merges selected slide images into a single crisp JPG matched to the A4 Landscape
 * printable area (277mm x 190mm aspect ratio).
 */
export async function mergeSlidesToLandscapeJpg(slides: MergeSlideInput[]): Promise<{
  dataUrl: string;
  width: number;
  height: number;
  cols: number;
  rows: number;
}> {
  if (slides.length === 0) {
    throw new Error('Tidak ada halaman materi yang dipilih.');
  }

  // Exact ratio of A4 Landscape minus 10mm margins: 277mm x 190mm
  const canvasW = 2770;
  const canvasH = 1900;
  const padding = 0;

  const ratios = slides.map((s) => (s.height > 0 ? s.width / s.height : 16 / 9));
  const grid = computeOptimalGrid(ratios, canvasW, canvasH, padding);

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser gagal membuat kanvas penggabungan materi.');
  }

  // Clean white background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvasW, canvasH);

  const images = await Promise.all(slides.map((s, idx) => loadImageElement(s.dataUrl, `slide ${idx + 1}`)));

  const totalSlots = slides.length;
  for (let i = 0; i < totalSlots; i++) {
    const img = images[i];
    const row = Math.floor(i / grid.cols);
    const col = i % grid.cols;

    // Center the last row if partially filled
    const itemsInRow =
      row === grid.rows - 1 ? totalSlots - row * grid.cols : grid.cols;
    const rowTotalWidth = itemsInRow * grid.cellW + (itemsInRow - 1) * grid.gap;
    const rowOffsetX = (canvasW - rowTotalWidth) / 2;

    const cellX = rowOffsetX + col * (grid.cellW + grid.gap);
    const cellY = padding + row * (grid.cellH + grid.gap);

    const ratio = img.naturalWidth / img.naturalHeight;
    let drawW = grid.cellW;
    let drawH = drawW / ratio;
    if (drawH > grid.cellH) {
      drawH = grid.cellH;
      drawW = drawH * ratio;
    }

    const drawX = cellX + (grid.cellW - drawW) / 2;
    const drawY = cellY + (grid.cellH - drawH) / 2;

    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    // Subtle hairline border so white-background slides remain clearly delineated
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = totalSlots > 9 ? 1.5 : 2;
    ctx.strokeRect(drawX + 0.5, drawY + 0.5, Math.max(0, drawW - 1), Math.max(0, drawH - 1));
  }

  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.91),
    width: canvasW,
    height: canvasH,
    cols: grid.cols,
    rows: grid.rows,
  };
}

export function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function getImageTypeFromDataUrl(dataUrl: string): 'jpg' | 'png' {
  if (dataUrl.startsWith('data:image/png')) return 'png';
  return 'jpg';
}

/**
 * Fits an image (imgW x imgH) proportionally inside a box (maxW x maxH).
 */
export function fitRectContain(
  imgW: number,
  imgH: number,
  maxW: number,
  maxH: number,
): { width: number; height: number } {
  if (imgW <= 0 || imgH <= 0) {
    return { width: maxW, height: maxH };
  }
  const ratio = imgW / imgH;
  let width = maxW;
  let height = width / ratio;
  if (height > maxH) {
    height = maxH;
    width = height * ratio;
  }
  return { width, height };
}

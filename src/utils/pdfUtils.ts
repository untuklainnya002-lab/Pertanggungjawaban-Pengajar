import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { MaterialSlide } from '../types/report';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

function mapPdfError(error: unknown, fileName: string): Error {
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (/password/i.test(message)) {
    return new Error(
      `Berkas PDF "${fileName}" terkunci kata sandi. Hapus kata sandi terlebih dahulu lalu unggah ulang.`,
    );
  }
  if (/invalid pdf/i.test(message) || /unexpected/i.test(message)) {
    return new Error(
      `Berkas "${fileName}" bukan PDF yang valid atau berkas rusak.`,
    );
  }
  return new Error(
    `Gagal membaca berkas PDF "${fileName}". Pastikan berkas tidak rusak atau terenkripsi.`,
  );
}

async function openPdfDocument(
  bytes: Uint8Array,
  fileName: string,
): Promise<{ pdf: pdfjsLib.PDFDocumentProxy; dispose: () => Promise<void> }> {
  // Always pass a copy because pdf.js may transfer/detach the underlying ArrayBuffer
  const loadingTask = pdfjsLib.getDocument({
    data: bytes.slice(),
    useSystemFonts: true,
  });
  try {
    const pdf = await loadingTask.promise;
    return {
      pdf,
      dispose: async () => {
        try {
          await loadingTask.destroy();
        } catch {
          // Ignore cleanup errors after rendering completes
        }
      },
    };
  } catch (err) {
    try {
      await loadingTask.destroy();
    } catch {
      // Ignore cleanup errors on failed load
    }
    throw mapPdfError(err, fileName);
  }
}

async function renderPageToCanvas(
  pdf: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  targetLongSide: number,
): Promise<{ dataUrl: string; width: number; height: number }> {
  const page = await pdf.getPage(pageNumber);
  const baseViewport = page.getViewport({ scale: 1 });
  const longest = Math.max(baseViewport.width, baseViewport.height, 1);
  const scale = Math.min(3.2, Math.max(0.4, targetLongSide / longest));
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error(`Browser gagal menyiapkan kanvas untuk halaman ${pageNumber}.`);
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvas,
    canvasContext: ctx,
    viewport,
  }).promise;

  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  return {
    dataUrl,
    width: canvas.width,
    height: canvas.height,
  };
}

export async function readFileAsUint8Array(file: File): Promise<Uint8Array> {
  if (file.size === 0) {
    throw new Error(`Berkas "${file.name}" kosong (0 byte).`);
  }
  try {
    const buffer = await file.arrayBuffer();
    return new Uint8Array(buffer);
  } catch {
    throw new Error(`Gagal membaca berkas "${file.name}".`);
  }
}

/**
 * Reads a CV PDF file using pdf.js and renders the chosen page (default page 1) at high resolution.
 */
export async function renderCvPdfPage(
  bytes: Uint8Array,
  fileName: string,
  pageNumber = 1,
): Promise<{
  dataUrl: string;
  width: number;
  height: number;
  totalPdfPages: number;
  selectedPdfPage: number;
}> {
  const { pdf, dispose } = await openPdfDocument(bytes, fileName);
  try {
    if (pdf.numPages < 1) {
      throw new Error(`PDF "${fileName}" tidak memiliki halaman.`);
    }
    const safePage = Math.min(Math.max(1, pageNumber), pdf.numPages);
    const rendered = await renderPageToCanvas(pdf, safePage, 1900);
    return {
      ...rendered,
      totalPdfPages: pdf.numPages,
      selectedPdfPage: safePage,
    };
  } finally {
    await dispose();
  }
}

/**
 * Loads a Material PDF file and renders lightweight thumbnails for every page.
 */
export async function extractMaterialPdfThumbnails(
  file: File,
  onProgress?: (current: number, total: number) => void,
): Promise<{
  slides: MaterialSlide[];
  pdfBytes: Uint8Array;
}> {
  const bytes = await readFileAsUint8Array(file);
  const { pdf, dispose } = await openPdfDocument(bytes, file.name);
  try {
    const total = pdf.numPages;
    if (total < 1) {
      throw new Error(`PDF materi "${file.name}" tidak memiliki halaman.`);
    }

    const slides: MaterialSlide[] = [];
    for (let p = 1; p <= total; p++) {
      onProgress?.(p, total);
      const thumb = await renderPageToCanvas(pdf, p, 380);
      slides.push({
        pageNumber: p,
        label: `Hal. ${p}`,
        sourceType: 'pdf',
        thumbnailUrl: thumb.dataUrl,
        width: thumb.width,
        height: thumb.height,
      });
    }

    return { slides, pdfBytes: bytes };
  } finally {
    await dispose();
  }
}

/**
 * Renders only the selected pages of a Material PDF at crisp resolution for grid merging.
 */
export async function renderSelectedPdfPages(
  pdfBytes: Uint8Array,
  fileName: string,
  pageNumbers: number[],
): Promise<Array<{ dataUrl: string; width: number; height: number }>> {
  const { pdf, dispose } = await openPdfDocument(pdfBytes, fileName);
  try {
    // Scale per-slide resolution smartly so many slides don't blow memory
    const count = pageNumbers.length;
    const targetLongSide = count === 1 ? 2400 : count <= 4 ? 1500 : count <= 9 ? 1100 : 820;

    const results: Array<{ dataUrl: string; width: number; height: number }> = [];
    for (const num of pageNumbers) {
      if (num < 1 || num > pdf.numPages) continue;
      const rendered = await renderPageToCanvas(pdf, num, targetLongSide);
      results.push(rendered);
    }
    return results;
  } finally {
    await dispose();
  }
}

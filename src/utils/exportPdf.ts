import { jsPDF } from 'jspdf';
import type { ActivityData, CvState, MaterialState, PhotoSlot } from '../types/report';
import {
  formatTanggalIndonesia,
  formatWaktuWib,
  sanitizeFileName,
  triggerBlobDownload,
} from './formatters';
import { fitRectContain, getImageTypeFromDataUrl } from './imageUtils';

function pdfImgFormat(dataUrl: string): 'JPEG' | 'PNG' {
  return getImageTypeFromDataUrl(dataUrl) === 'png' ? 'PNG' : 'JPEG';
}

function drawFormCvPage(doc: jsPDF, cv: CvState, namaPengajar: string): void {
  const pageW = 210;
  const marginX = 18;
  const contentW = pageW - marginX * 2;
  let y = 20;

  // Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(30, 58, 95);
  doc.text('DAFTAR RIWAYAT HIDUP', marginX, y);
  y += 3.5;

  doc.setDrawColor(30, 58, 95);
  doc.setLineWidth(0.7);
  doc.line(marginX, y, pageW - marginX, y);
  y += 9;

  // Pas Foto on top-right
  const photoBoxW = 30;
  const photoBoxH = 40;
  const photoX = pageW - marginX - photoBoxW;
  const photoY = y;

  if (cv.form.pasFotoDataUrl) {
    const fitted = fitRectContain(
      cv.form.pasFotoWidth || 3,
      cv.form.pasFotoHeight || 4,
      photoBoxW,
      photoBoxH,
    );
    const dx = photoX + (photoBoxW - fitted.width) / 2;
    const dy = photoY + (photoBoxH - fitted.height) / 2;
    doc.addImage(
      cv.form.pasFotoDataUrl,
      pdfImgFormat(cv.form.pasFotoDataUrl),
      dx,
      dy,
      fitted.width,
      fitted.height,
    );
  } else {
    doc.setDrawColor(203, 210, 220);
    doc.setLineWidth(0.3);
    doc.rect(photoX, photoY, photoBoxW, photoBoxH);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 130, 145);
    doc.text('Pas Foto', photoX + photoBoxW / 2, photoY + photoBoxH / 2 + 1, {
      align: 'center',
    });
  }

  // Identity rows beside photo
  const leftW = contentW - photoBoxW - 8;
  const labelW = 42;
  const valueX = marginX + labelW + 3;
  const valueW = leftW - labelW - 3;

  const identityRows: Array<[string, string]> = [
    ['Nama Lengkap', namaPengajar.trim() || '-'],
    ['Tempat, Tanggal Lahir', cv.form.tempatTanggalLahir.trim() || '-'],
    ['Jabatan / Instansi', cv.form.jabatanInstansi.trim() || '-'],
  ];

  doc.setFontSize(10.5);
  let rowY = y + 6;
  for (const [label, value] of identityRows) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(75, 85, 101);
    doc.text(label, marginX, rowY);
    doc.text(':', marginX + labelW, rowY);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(18, 24, 38);
    const wrapped = doc.splitTextToSize(value, valueW);
    doc.text(wrapped, valueX, rowY);
    rowY += Math.max(10, wrapped.length * 5.2 + 4.5);
  }

  y = Math.max(photoY + photoBoxH + 10, rowY + 6);

  // Helper section renderer
  const drawSection = (title: string, body: string) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(30, 58, 95);
    doc.text(title, marginX, y);
    y += 2.5;
    doc.setDrawColor(210, 216, 224);
    doc.setLineWidth(0.35);
    doc.line(marginX, y, pageW - marginX, y);
    y += 6.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.2);
    doc.setTextColor(30, 38, 50);

    const paragraphs = (body.trim() || '-').split(/\r?\n/);
    for (const para of paragraphs) {
      if (y > 276) break;
      const text = para.trim();
      if (!text) {
        y += 3.5;
        continue;
      }
      const lines = doc.splitTextToSize(text, contentW);
      doc.text(lines, marginX, y);
      y += lines.length * 5 + 2.2;
    }

    y += 7;
  };

  drawSection('Pendidikan', cv.form.pendidikan);
  drawSection('Pengalaman', cv.form.pengalaman);
}

export async function exportReportToPdf(
  cv: CvState,
  activity: ActivityData,
  photos: PhotoSlot[],
  materials: MaterialState,
): Promise<void> {
  // Page 1: A4 Portrait — CV
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  if (cv.mode === 'upload' && cv.upload) {
    const margin = 12;
    const maxW = 210 - margin * 2;
    const maxH = 297 - margin * 2;
    const fitted = fitRectContain(cv.upload.width, cv.upload.height, maxW, maxH);
    const x = (210 - fitted.width) / 2;
    const y = (297 - fitted.height) / 2;
    doc.addImage(
      cv.upload.dataUrl,
      pdfImgFormat(cv.upload.dataUrl),
      x,
      y,
      fitted.width,
      fitted.height,
    );
  } else {
    drawFormCvPage(doc, cv, activity.namaPengajar);
  }

  // Page 2: A4 Portrait — Data Kegiatan & Tabel 6 Foto (2x3, rasio 4:3)
  doc.addPage('a4', 'portrait');
  const p2MarginX = 15;
  const p2Top = 16;
  const p2ContentW = 210 - p2MarginX * 2;
  let y = p2Top;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(30, 58, 95);
  doc.text('DOKUMENTASI KEGIATAN', 105, y, { align: 'center' });
  y += 4;
  doc.setDrawColor(30, 58, 95);
  doc.setLineWidth(0.6);
  doc.line(p2MarginX, y, 210 - p2MarginX, y);
  y += 7;

  const tanggalFormatted = formatTanggalIndonesia(activity.tanggal);
  const waktuFormatted = formatWaktuWib(activity.jamMulai, activity.jamSelesai);

  const metaRows: Array<[string, string]> = [
    ['Judul Pelatihan', activity.judulPelatihan.trim() || '-'],
    ['Instansi Penyelenggara', activity.instansiPenyelenggara.trim() || '-'],
    ['Tahun Anggaran', activity.tahunAnggaran.trim() || '-'],
    ['Hari / Tanggal', tanggalFormatted || '-'],
    ['Waktu', waktuFormatted || '-'],
    ['Nama Pengajar', activity.namaPengajar.trim() || '-'],
  ];

  const metaLabelW = 46;
  const metaValueX = p2MarginX + metaLabelW + 4;
  const metaValueW = p2ContentW - metaLabelW - 4;

  doc.setFontSize(10);
  for (const [label, value] of metaRows) {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(75, 85, 101);
    doc.text(label, p2MarginX, y);
    doc.text(':', p2MarginX + metaLabelW, y);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(18, 24, 38);
    const wrapped = doc.splitTextToSize(value, metaValueW);
    doc.text(wrapped, metaValueX, y);
    y += Math.max(5.8, wrapped.length * 4.7 + 1.6);
  }

  y += 5;

  // Dynamic 2x3 4:3 photo grid strictly constrained to remaining height of page 2
  const bottomMargin = 14;
  const remainingH = 297 - bottomMargin - y;
  const colGap = 5;
  const rowGap = 5;

  const maxCellWByWidth = (p2ContentW - colGap) / 2;
  const maxCellHByHeight = (remainingH - rowGap * 2) / 3;
  const cellW = Math.min(maxCellWByWidth, maxCellHByHeight * (4 / 3));
  const cellH = cellW * (3 / 4);

  const totalGridW = cellW * 2 + colGap;
  const gridStartX = (210 - totalGridW) / 2;

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 2; col++) {
      const idx = row * 2 + col;
      const slot = photos[idx];
      const cellX = gridStartX + col * (cellW + colGap);
      const cellY = y + row * (cellH + rowGap);

      if (slot?.dataUrl) {
        doc.addImage(slot.dataUrl, 'JPEG', cellX, cellY, cellW, cellH);
        doc.setDrawColor(203, 210, 220);
        doc.setLineWidth(0.25);
        doc.rect(cellX, cellY, cellW, cellH);
      } else {
        doc.setFillColor(246, 247, 249);
        doc.setDrawColor(203, 210, 220);
        doc.setLineWidth(0.25);
        doc.rect(cellX, cellY, cellW, cellH, 'FD');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(130, 140, 155);
        doc.text(`Foto ${idx + 1}`, cellX + cellW / 2, cellY + cellH / 2 + 1, {
          align: 'center',
        });
      }
    }
  }

  // Page 3: A4 Landscape — Gambar Materi penuh di dalam margin, tanpa distorsi, tanpa judul
  doc.addPage('a4', 'landscape');
  const p3Margin = 10;
  const p3MaxW = 297 - p3Margin * 2;
  const p3MaxH = 210 - p3Margin * 2;

  if (materials.mergedJpgDataUrl) {
    const fitted = fitRectContain(
      materials.mergedWidth || 2770,
      materials.mergedHeight || 1900,
      p3MaxW,
      p3MaxH,
    );
    const x = (297 - fitted.width) / 2;
    const my = (210 - fitted.height) / 2;
    doc.addImage(materials.mergedJpgDataUrl, 'JPEG', x, my, fitted.width, fitted.height);
  } else {
    doc.setDrawColor(203, 210, 220);
    doc.setLineWidth(0.3);
    doc.rect(p3Margin, p3Margin, p3MaxW, p3MaxH);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(130, 140, 155);
    doc.text('Belum ada halaman materi yang dipilih.', 297 / 2, 210 / 2, {
      align: 'center',
    });
  }

  const fileName = `${sanitizeFileName(
    `Pertanggungjawaban_${activity.namaPengajar || 'Pengajar'}_${activity.tahunAnggaran || ''}`.replace(/_+$/, ''),
  )}.pdf`;
  const blob = doc.output('blob');
  triggerBlobDownload(blob, fileName);
}

import {
  AlignmentType,
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  PageOrientation,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from 'docx';
import type { ActivityData, CvState, MaterialState, PhotoSlot } from '../types/report';
import {
  formatTanggalIndonesia,
  formatWaktuWib,
  sanitizeFileName,
  triggerBlobDownload,
} from './formatters';
import {
  dataUrlToUint8Array,
  fitRectContain,
  getImageTypeFromDataUrl,
} from './imageUtils';

// Conversion helpers: Word uses twips (1 mm = 56.6929 twips) and docx ImageRun uses 96 DPI px (1 mm = 3.779528 px)
const MM_TO_TWIP = 56.6929133858;
const MM_TO_PX = 3.7795275591;

const mmToTwip = (mm: number) => Math.round(mm * MM_TO_TWIP);
const mmToPx = (mm: number) => Math.round(mm * MM_TO_PX);

const A4_WIDTH_TWIP = 11906; // 210 mm
const A4_HEIGHT_TWIP = 16838; // 297 mm

const NO_BORDER = {
  style: BorderStyle.NONE,
  size: 0,
  color: 'FFFFFF',
};

const HAIRLINE_BORDER = {
  style: BorderStyle.SINGLE,
  size: 4,
  color: 'CBD2DC',
};

function makeTextLines(text: string, sizeHalfPt = 21, color = '1E2632'): Paragraph[] {
  const raw = text.trim() || '-';
  return raw.split(/\r?\n/).map((line) => {
    const trimmed = line.trim();
    return new Paragraph({
      spacing: { after: trimmed ? 80 : 120, line: 276 },
      children: [
        new TextRun({
          text: trimmed || ' ',
          size: sizeHalfPt,
          color,
          font: 'Calibri',
        }),
      ],
    });
  });
}

function buildFormCvChildren(cv: CvState, namaPengajar: string): Array<Paragraph | Table> {
  const children: Array<Paragraph | Table> = [];

  children.push(
    new Paragraph({
      spacing: { after: 180 },
      border: {
        bottom: {
          style: BorderStyle.SINGLE,
          size: 12,
          color: '1E3A5F',
          space: 6,
        },
      },
      children: [
        new TextRun({
          text: 'DAFTAR RIWAYAT HIDUP',
          bold: true,
          size: 32,
          color: '1E3A5F',
          font: 'Calibri',
        }),
      ],
    }),
  );

  // Identity table (left info + right pas foto)
  const identityRows: Array<[string, string]> = [
    ['Nama Lengkap', namaPengajar.trim() || '-'],
    ['Tempat, Tanggal Lahir', cv.form.tempatTanggalLahir.trim() || '-'],
    ['Jabatan / Instansi', cv.form.jabatanInstansi.trim() || '-'],
  ];

  const innerInfoTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: NO_BORDER,
      bottom: NO_BORDER,
      left: NO_BORDER,
      right: NO_BORDER,
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
    },
    rows: identityRows.map(
      ([label, value]) =>
        new TableRow({
          children: [
            new TableCell({
              width: { size: 32, type: WidthType.PERCENTAGE },
              margins: { top: 60, bottom: 100, left: 0, right: 60 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: label,
                      bold: true,
                      size: 21,
                      color: '4B5565',
                      font: 'Calibri',
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 4, type: WidthType.PERCENTAGE },
              margins: { top: 60, bottom: 100, left: 0, right: 0 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: ':',
                      bold: true,
                      size: 21,
                      color: '4B5565',
                      font: 'Calibri',
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 64, type: WidthType.PERCENTAGE },
              margins: { top: 60, bottom: 100, left: 40, right: 60 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: value,
                      size: 21,
                      color: '121826',
                      font: 'Calibri',
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
    ),
  });

  const pasFotoBoxMm = { w: 30, h: 40 };
  const pasFotoParagraph = cv.form.pasFotoDataUrl
    ? (() => {
        const fitted = fitRectContain(
          cv.form.pasFotoWidth || 3,
          cv.form.pasFotoHeight || 4,
          pasFotoBoxMm.w,
          pasFotoBoxMm.h,
        );
        return new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [
            new ImageRun({
              type: getImageTypeFromDataUrl(cv.form.pasFotoDataUrl),
              data: dataUrlToUint8Array(cv.form.pasFotoDataUrl),
              transformation: {
                width: mmToPx(fitted.width),
                height: mmToPx(fitted.height),
              },
            }),
          ],
        });
      })()
    : new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 400, after: 400 },
        children: [
          new TextRun({
            text: 'Pas Foto',
            size: 16,
            color: '667085',
            font: 'Calibri',
          }),
        ],
      });

  const headerLayoutTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: NO_BORDER,
      bottom: NO_BORDER,
      left: NO_BORDER,
      right: NO_BORDER,
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
    },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 78, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.TOP,
            margins: { top: 40, bottom: 40, left: 0, right: 120 },
            children: [innerInfoTable],
          }),
          new TableCell({
            width: { size: 22, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            borders: cv.form.pasFotoDataUrl
              ? { top: NO_BORDER, bottom: NO_BORDER, left: NO_BORDER, right: NO_BORDER }
              : {
                  top: HAIRLINE_BORDER,
                  bottom: HAIRLINE_BORDER,
                  left: HAIRLINE_BORDER,
                  right: HAIRLINE_BORDER,
                },
            margins: { top: 40, bottom: 40, left: 40, right: 40 },
            children: [pasFotoParagraph],
          }),
        ],
      }),
    ],
  });

  children.push(headerLayoutTable);

  const appendSection = (heading: string, content: string) => {
    children.push(
      new Paragraph({
        spacing: { before: 320, after: 100 },
        border: {
          bottom: {
            style: BorderStyle.SINGLE,
            size: 6,
            color: 'CBD2DC',
            space: 4,
          },
        },
        children: [
          new TextRun({
            text: heading,
            bold: true,
            size: 23,
            color: '1E3A5F',
            font: 'Calibri',
          }),
        ],
      }),
    );
    children.push(...makeTextLines(content, 21, '1E2632'));
  };

  appendSection('Pendidikan', cv.form.pendidikan);
  appendSection('Pengalaman', cv.form.pengalaman);

  return children;
}

export async function exportReportToDocx(
  cv: CvState,
  activity: ActivityData,
  photos: PhotoSlot[],
  materials: MaterialState,
): Promise<void> {
  // Section 1: Page 1 (A4 Portrait) — CV
  const section1Children: Array<Paragraph | Table> = [];
  if (cv.mode === 'upload' && cv.upload) {
    const maxW = 210 - 24; // 186 mm
    const maxH = 297 - 24; // 273 mm
    const fitted = fitRectContain(cv.upload.width, cv.upload.height, maxW, maxH);
    section1Children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 0, after: 0 },
        children: [
          new ImageRun({
            type: getImageTypeFromDataUrl(cv.upload.dataUrl),
            data: dataUrlToUint8Array(cv.upload.dataUrl),
            transformation: {
              width: mmToPx(fitted.width),
              height: mmToPx(fitted.height),
            },
          }),
        ],
      }),
    );
  } else {
    section1Children.push(...buildFormCvChildren(cv, activity.namaPengajar));
  }

  // Section 2: Page 2 (A4 Portrait) — Data Kegiatan + Tabel 6 Foto (2x3, rasio 4:3)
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

  const metaTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    borders: {
      top: NO_BORDER,
      bottom: NO_BORDER,
      left: NO_BORDER,
      right: NO_BORDER,
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
    },
    rows: metaRows.map(
      ([label, value]) =>
        new TableRow({
          children: [
            new TableCell({
              width: { size: 28, type: WidthType.PERCENTAGE },
              margins: { top: 30, bottom: 30, left: 0, right: 40 },
              children: [
                new Paragraph({
                  spacing: { after: 20, line: 240 },
                  children: [
                    new TextRun({
                      text: label,
                      bold: true,
                      size: 20,
                      color: '4B5565',
                      font: 'Calibri',
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 3, type: WidthType.PERCENTAGE },
              margins: { top: 30, bottom: 30, left: 0, right: 0 },
              children: [
                new Paragraph({
                  spacing: { after: 20, line: 240 },
                  children: [
                    new TextRun({
                      text: ':',
                      bold: true,
                      size: 20,
                      color: '4B5565',
                      font: 'Calibri',
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: 69, type: WidthType.PERCENTAGE },
              margins: { top: 30, bottom: 30, left: 40, right: 0 },
              children: [
                new Paragraph({
                  spacing: { after: 20, line: 240 },
                  children: [
                    new TextRun({
                      text: value,
                      size: 20,
                      color: '121826',
                      font: 'Calibri',
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
    ),
  });

  // 2 columns x 3 rows, exact 4:3 image size (78 mm x 58.5 mm) so Page 2 never overflows onto Page 3
  const photoWmm = 78;
  const photoHmm = 58.5; // exact 4:3

  const photoTableRows: TableRow[] = [];
  for (let row = 0; row < 3; row++) {
    const cells: TableCell[] = [];
    for (let col = 0; col < 2; col++) {
      const idx = row * 2 + col;
      const slot = photos[idx];

      const cellChild = slot?.dataUrl
        ? new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 0 },
            children: [
              new ImageRun({
                type: 'jpg',
                data: dataUrlToUint8Array(slot.dataUrl),
                transformation: {
                  width: mmToPx(photoWmm),
                  height: mmToPx(photoHmm),
                },
              }),
            ],
          })
        : new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 1200, after: 1200 },
            children: [
              new TextRun({
                text: `Foto ${idx + 1}`,
                size: 18,
                color: '667085',
                font: 'Calibri',
              }),
            ],
          });

      cells.push(
        new TableCell({
          width: { size: 50, type: WidthType.PERCENTAGE },
          verticalAlign: VerticalAlign.CENTER,
          borders: {
            top: HAIRLINE_BORDER,
            bottom: HAIRLINE_BORDER,
            left: HAIRLINE_BORDER,
            right: HAIRLINE_BORDER,
          },
          margins: { top: 60, bottom: 60, left: 60, right: 60 },
          children: [cellChild],
        }),
      );
    }
    photoTableRows.push(new TableRow({ cantSplit: true, children: cells }));
  }

  const photoTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    layout: TableLayoutType.FIXED,
    rows: photoTableRows,
  });

  const section2Children: Array<Paragraph | Table> = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 140 },
      border: {
        bottom: {
          style: BorderStyle.SINGLE,
          size: 12,
          color: '1E3A5F',
          space: 6,
        },
      },
      children: [
        new TextRun({
          text: 'DOKUMENTASI KEGIATAN',
          bold: true,
          size: 28,
          color: '1E3A5F',
          font: 'Calibri',
        }),
      ],
    }),
    metaTable,
    new Paragraph({ spacing: { before: 120, after: 0 }, children: [] }),
    photoTable,
  ];

  // Section 3: Page 3 (A4 Landscape) — Separate Word section! Full inside margin, no distortion, no title
  const p3MaxW = 297 - 20; // 277 mm
  const p3MaxH = 210 - 20; // 190 mm

  const section3Children: Paragraph[] = materials.mergedJpgDataUrl
    ? (() => {
        const fitted = fitRectContain(
          materials.mergedWidth || 2770,
          materials.mergedHeight || 1900,
          p3MaxW,
          p3MaxH,
        );
        return [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 0, after: 0 },
            children: [
              new ImageRun({
                type: 'jpg',
                data: dataUrlToUint8Array(materials.mergedJpgDataUrl),
                transformation: {
                  width: mmToPx(fitted.width),
                  height: mmToPx(fitted.height),
                },
              }),
            ],
          }),
        ];
      })()
    : [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 4200, after: 0 },
          children: [
            new TextRun({
              text: 'Belum ada halaman materi yang dipilih.',
              size: 22,
              color: '667085',
              font: 'Calibri',
            }),
          ],
        }),
      ];

  const doc = new Document({
    creator: 'Pertanggungjawaban Pengajar',
    title: activity.judulPelatihan.trim() || 'Pertanggungjawaban Pengajar',
    description: 'Dokumen pertanggungjawaban pengajar 3 halaman A4.',
    sections: [
      {
        properties: {
          page: {
            size: {
              width: A4_WIDTH_TWIP,
              height: A4_HEIGHT_TWIP,
              orientation: PageOrientation.PORTRAIT,
            },
            margin: {
              top: mmToTwip(12),
              bottom: mmToTwip(12),
              left: mmToTwip(cv.mode === 'upload' ? 12 : 18),
              right: mmToTwip(cv.mode === 'upload' ? 12 : 18),
            },
          },
        },
        children: section1Children,
      },
      {
        properties: {
          page: {
            size: {
              width: A4_WIDTH_TWIP,
              height: A4_HEIGHT_TWIP,
              orientation: PageOrientation.PORTRAIT,
            },
            margin: {
              top: mmToTwip(14),
              bottom: mmToTwip(12),
              left: mmToTwip(15),
              right: mmToTwip(15),
            },
          },
        },
        children: section2Children,
      },
      {
        // Note: docx swaps width/height automatically when orientation is LANDSCAPE.
        properties: {
          page: {
            size: {
              width: A4_WIDTH_TWIP,
              height: A4_HEIGHT_TWIP,
              orientation: PageOrientation.LANDSCAPE,
            },
            margin: {
              top: mmToTwip(10),
              bottom: mmToTwip(10),
              left: mmToTwip(10),
              right: mmToTwip(10),
            },
          },
        },
        children: section3Children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const fileName = `${sanitizeFileName(
    `Pertanggungjawaban_${activity.namaPengajar || 'Pengajar'}_${activity.tahunAnggaran || ''}`.replace(/_+$/, ''),
  )}.docx`;
  triggerBlobDownload(blob, fileName);
}

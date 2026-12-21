export type AppStep = 'cv' | 'kegiatan' | 'foto' | 'materi' | 'pratinjau';

export type CvMode = 'upload' | 'form';

export interface CvFormData {
  tempatTanggalLahir: string;
  jabatanInstansi: string;
  pendidikan: string;
  pengalaman: string;
  pasFotoDataUrl: string | null;
  pasFotoName: string | null;
  pasFotoWidth: number;
  pasFotoHeight: number;
}

export interface CvUploadData {
  fileName: string;
  fileType: 'image' | 'pdf';
  dataUrl: string;
  width: number;
  height: number;
  totalPdfPages?: number;
  selectedPdfPage?: number;
}

export interface CvState {
  mode: CvMode;
  upload: CvUploadData | null;
  form: CvFormData;
  error: string | null;
}

export interface ActivityData {
  judulPelatihan: string;
  instansiPenyelenggara: string;
  tahunAnggaran: string;
  tanggal: string; // YYYY-MM-DD
  jamMulai: string; // HH:MM
  jamSelesai: string; // HH:MM
  namaPengajar: string;
}

export interface PhotoSlot {
  index: number; // 0..5
  fileName: string | null;
  dataUrl: string | null; // Already center-cropped to 4:3
  rawWidth: number;
  rawHeight: number;
  error: string | null;
}

export type MaterialSourceType = 'pdf' | 'images';

export interface MaterialSlide {
  pageNumber: number; // 1-based
  label: string;
  sourceType: MaterialSourceType;
  thumbnailUrl: string;
  width: number;
  height: number;
  /** For image uploads, keep full-res dataUrl directly */
  fullDataUrl?: string;
}

export interface MaterialState {
  sourceType: MaterialSourceType | null;
  sourceName: string | null;
  slides: MaterialSlide[];
  pageRangeInput: string;
  selectedPages: number[]; // Sorted unique 1-based numbers
  outOfRangeNumbers: number[];
  invalidTokens: string[];
  mergedJpgDataUrl: string | null;
  mergedWidth: number;
  mergedHeight: number;
  gridCols: number;
  gridRows: number;
  fileErrors: string[];
  /** Reference to loaded PDF ArrayBuffer bytes so pages can be rendered high-res on merge */
  pdfBytes: Uint8Array | null;
}

export interface ValidationIssue {
  id: string;
  step: AppStep;
  severity: 'error' | 'warning';
  section: string;
  message: string;
}

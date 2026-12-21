import type {
  ActivityData,
  CvState,
  MaterialState,
  PhotoSlot,
  ValidationIssue,
} from '../types/report';
import { isTimeRangeInvalid } from './formatters';

export function validateReport(
  cv: CvState,
  activity: ActivityData,
  photos: PhotoSlot[],
  materials: MaterialState,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  // 1. Berkas gagal dibaca (error)
  if (cv.error) {
    issues.push({
      id: 'cv-file-error',
      step: 'cv',
      severity: 'error',
      section: 'CV',
      message: cv.error,
    });
  }

  for (const photo of photos) {
    if (photo.error) {
      issues.push({
        id: `photo-error-${photo.index}`,
        step: 'foto',
        severity: 'error',
        section: 'Foto Kegiatan',
        message: `Slot ${photo.index + 1}: ${photo.error}`,
      });
    }
  }

  materials.fileErrors.forEach((msg, idx) => {
    issues.push({
      id: `material-file-error-${idx}`,
      step: 'materi',
      severity: 'error',
      section: 'Materi',
      message: msg,
    });
  });

  // 2. Data kegiatan (F2)
  if (!activity.namaPengajar.trim()) {
    issues.push({
      id: 'activity-nama',
      step: 'kegiatan',
      severity: 'warning',
      section: 'Data Kegiatan',
      message: 'Nama pengajar belum diisi (dipakai juga di halaman CV).',
    });
  }
  if (!activity.judulPelatihan.trim()) {
    issues.push({
      id: 'activity-judul',
      step: 'kegiatan',
      severity: 'warning',
      section: 'Data Kegiatan',
      message: 'Judul pelatihan belum diisi.',
    });
  }
  if (!activity.instansiPenyelenggara.trim()) {
    issues.push({
      id: 'activity-instansi',
      step: 'kegiatan',
      severity: 'warning',
      section: 'Data Kegiatan',
      message: 'Instansi penyelenggara belum diisi.',
    });
  }
  if (!activity.tahunAnggaran.trim()) {
    issues.push({
      id: 'activity-tahun',
      step: 'kegiatan',
      severity: 'warning',
      section: 'Data Kegiatan',
      message: 'Tahun anggaran belum diisi.',
    });
  }
  if (!activity.tanggal.trim()) {
    issues.push({
      id: 'activity-tanggal',
      step: 'kegiatan',
      severity: 'warning',
      section: 'Data Kegiatan',
      message: 'Tanggal kegiatan belum diisi.',
    });
  }
  if (!activity.jamMulai.trim() || !activity.jamSelesai.trim()) {
    issues.push({
      id: 'activity-jam',
      step: 'kegiatan',
      severity: 'warning',
      section: 'Data Kegiatan',
      message: 'Jam mulai dan jam selesai (WIB) belum lengkap.',
    });
  } else if (isTimeRangeInvalid(activity.jamMulai, activity.jamSelesai)) {
    issues.push({
      id: 'activity-jam-invalid',
      step: 'kegiatan',
      severity: 'error',
      section: 'Data Kegiatan',
      message: 'Jam selesai harus lebih akhir dari jam mulai.',
    });
  }

  // 3. CV (F1)
  if (cv.mode === 'upload') {
    if (!cv.upload) {
      issues.push({
        id: 'cv-upload-missing',
        step: 'cv',
        severity: 'warning',
        section: 'CV',
        message: 'Berkas CV (JPG, PNG, atau PDF) belum diunggah.',
      });
    }
  } else {
    const missingCv: string[] = [];
    if (!cv.form.tempatTanggalLahir.trim()) missingCv.push('tempat/tanggal lahir');
    if (!cv.form.jabatanInstansi.trim()) missingCv.push('jabatan/instansi');
    if (!cv.form.pendidikan.trim()) missingCv.push('pendidikan');
    if (!cv.form.pengalaman.trim()) missingCv.push('pengalaman');
    if (missingCv.length > 0) {
      issues.push({
        id: 'cv-form-missing',
        step: 'cv',
        severity: 'warning',
        section: 'CV',
        message: `Data formulir CV belum lengkap: ${missingCv.join(', ')}.`,
      });
    }
    if (!cv.form.pasFotoDataUrl) {
      issues.push({
        id: 'cv-pasfoto-missing',
        step: 'cv',
        severity: 'warning',
        section: 'CV',
        message: 'Pas foto CV belum ditambahkan.',
      });
    }
  }

  // 4. Foto kegiatan (F3)
  const filledPhotos = photos.filter((p) => Boolean(p.dataUrl)).length;
  if (filledPhotos < 6) {
    issues.push({
      id: 'photos-missing',
      step: 'foto',
      severity: 'warning',
      section: 'Foto Kegiatan',
      message: `Baru ${filledPhotos} dari 6 foto kegiatan terisi (${6 - filledPhotos} slot masih kosong).`,
    });
  }

  // 5. Materi (F4)
  if (materials.slides.length === 0) {
    issues.push({
      id: 'materials-missing',
      step: 'materi',
      severity: 'warning',
      section: 'Materi',
      message: 'Berkas materi (PDF atau gambar JPG/PNG) belum diunggah.',
    });
  } else {
    if (materials.outOfRangeNumbers.length > 0) {
      issues.push({
        id: 'materials-out-of-range',
        step: 'materi',
        severity: 'error',
        section: 'Materi',
        message: `Nomor halaman di luar jumlah (${materials.slides.length} hal.): ${materials.outOfRangeNumbers.join(', ')}.`,
      });
    }
    if (materials.invalidTokens.length > 0) {
      issues.push({
        id: 'materials-invalid-tokens',
        step: 'materi',
        severity: 'error',
        section: 'Materi',
        message: `Format pemilihan halaman tidak valid: ${materials.invalidTokens.join(', ')}.`,
      });
    }
    if (materials.selectedPages.length === 0) {
      issues.push({
        id: 'materials-none-selected',
        step: 'materi',
        severity: 'warning',
        section: 'Materi',
        message: 'Belum ada halaman materi yang dipilih untuk digabungkan ke halaman 3.',
      });
    }
  }

  return issues;
}

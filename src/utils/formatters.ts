const HARI_ID = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

/**
 * Formats YYYY-MM-DD into "Senin, 12 Mei 2026" using local calendar date to avoid timezone shifts.
 */
export function formatTanggalIndonesia(dateStr: string): string {
  if (!dateStr) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) return dateStr;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);
  if (Number.isNaN(date.getTime())) return dateStr;
  const hari = HARI_ID[date.getDay()];
  const bulan = BULAN_ID[date.getMonth()];
  return `${hari}, ${day} ${bulan} ${year}`;
}

export function formatWaktuWib(jamMulai: string, jamSelesai: string): string {
  const start = jamMulai.trim();
  const end = jamSelesai.trim();
  if (!start && !end) return '';
  if (start && end) return `${start} – ${end} WIB`;
  return `${start || end} WIB`;
}

export function isTimeRangeInvalid(jamMulai: string, jamSelesai: string): boolean {
  if (!jamMulai || !jamSelesai) return false;
  return jamSelesai <= jamMulai;
}

const naturalCollator = new Intl.Collator('id', {
  numeric: true,
  sensitivity: 'base',
});

export function sortFilesByName(files: File[]): File[] {
  return [...files].sort((a, b) => naturalCollator.compare(a.name, b.name));
}

export interface ParsedPageRange {
  selectedPages: number[];
  outOfRangeNumbers: number[];
  invalidTokens: string[];
}

/**
 * Parses free-form page selections like "1-9", "2,4,7-13", or "1 - 3, 5".
 */
export function parsePageRange(input: string, maxPages: number): ParsedPageRange {
  const trimmed = input.trim();
  if (!trimmed) {
    return { selectedPages: [], outOfRangeNumbers: [], invalidTokens: [] };
  }

  const selectedSet = new Set<number>();
  const outOfRangeSet = new Set<number>();
  const invalidTokens: string[] = [];

  const tokens = trimmed.split(/[,;]+/).map((t) => t.trim()).filter(Boolean);

  for (const token of tokens) {
    // Range format: e.g. "1-9" or "2 - 5" (also accept en-dash)
    const rangeMatch = /^(\d+)\s*[-–]\s*(\d+)$/.exec(token);
    if (rangeMatch) {
      let start = Number(rangeMatch[1]);
      let end = Number(rangeMatch[2]);
      if (start > end) {
        const tmp = start;
        start = end;
        end = tmp;
      }
      if (start < 1) {
        outOfRangeSet.add(start);
        start = 1;
      }
      if (maxPages > 0 && end > maxPages) {
        // Record the upper bound or each out-of-range number (cap huge numbers cleanly)
        const limit = Math.min(end, maxPages + 25);
        for (let n = Math.max(start, maxPages + 1); n <= limit; n++) {
          outOfRangeSet.add(n);
        }
        if (end > limit) {
          outOfRangeSet.add(end);
        }
      }
      for (let n = start; n <= Math.min(end, maxPages); n++) {
        if (n >= 1 && n <= maxPages) selectedSet.add(n);
      }
      continue;
    }

    // Single page number
    const singleMatch = /^(\d+)$/.exec(token);
    if (singleMatch) {
      const num = Number(singleMatch[1]);
      if (num < 1 || num > maxPages) {
        outOfRangeSet.add(num);
      } else {
        selectedSet.add(num);
      }
      continue;
    }

    invalidTokens.push(token);
  }

  return {
    selectedPages: Array.from(selectedSet).sort((a, b) => a - b),
    outOfRangeNumbers: Array.from(outOfRangeSet).sort((a, b) => a - b),
    invalidTokens,
  };
}

/**
 * Formats sorted page numbers into compact ranges, e.g. [1,2,3,5,7,8] -> "1-3, 5, 7-8".
 */
export function formatPageRange(pages: number[]): string {
  const sorted = Array.from(new Set(pages)).filter((n) => n >= 1).sort((a, b) => a - b);
  if (sorted.length === 0) return '';

  const parts: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];

  for (let i = 1; i <= sorted.length; i++) {
    const curr = sorted[i];
    if (curr === prev + 1) {
      prev = curr;
      continue;
    }
    if (start === prev) {
      parts.push(String(start));
    } else {
      parts.push(`${start}-${prev}`);
    }
    start = curr;
    prev = curr;
  }

  return parts.join(', ');
}

export function sanitizeFileName(raw: string, fallback = 'Pertanggungjawaban_Pengajar'): string {
  const cleaned = raw
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1F]+/g, '')
    .replace(/\s+/g, '_')
    .slice(0, 70);
  return cleaned || fallback;
}

export function triggerBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function triggerDataUrlDownload(dataUrl: string, fileName: string): void {
  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

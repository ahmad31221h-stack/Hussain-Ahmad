export function todayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonthKey(): string {
  return todayKey().slice(0, 7);
}

export function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + Math.max(0, days - 1));
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Shifts a YYYY-MM-DD date string forward or backward by `offset` calendar days.
 * Positive offsets move forward; negative offsets move backward.
 */
export function shiftDays(dateStr: string, offset: number): string {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + offset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function sanitizeId(raw: string): string {
  return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
}

export function generateQrToken(employeeId: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  const clean = sanitizeId(employeeId).toUpperCase();
  return `MP-${clean}-${rand}`;
}

export function formatAed(amount: number): string {
  return `AED ${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Compresses an uploaded image file to a JPEG data URL under maxBytes length
 * so KYC documents stay compact inside the isolated workers/{id}/private/kyc document.
 */
export function compressImageFile(
  file: File,
  maxWidth = 720,
  quality = 0.68,
  maxChars = 160000
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPG, PNG, or WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        let q = quality;
        let dataUrl = canvas.toDataURL('image/jpeg', q);
        while (dataUrl.length > maxChars && q > 0.25) {
          q -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', q);
        }
        if (dataUrl.length > maxChars) {
          const smallCanvas = document.createElement('canvas');
          smallCanvas.width = Math.round(w * 0.65);
          smallCanvas.height = Math.round(h * 0.65);
          const sctx = smallCanvas.getContext('2d');
          sctx?.drawImage(img, 0, 0, smallCanvas.width, smallCanvas.height);
          dataUrl = smallCanvas.toDataURL('image/jpeg', 0.52);
        }
        if (dataUrl.length > maxChars) {
          reject(new Error('Image is still too large after compression. Please use a smaller photo.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function exportToCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function getSuggestedMealType(): 'breakfast' | 'lunch' | 'dinner' {
  const hour = new Date().getHours();
  if (hour < 11) return 'breakfast';
  if (hour < 17) return 'lunch';
  return 'dinner';
}

function parseTimeToMinutes(value?: string): number | null {
  if (!value || !/^\d{1,2}:\d{2}$/.test(value.trim())) return null;
  const [h, m] = value.trim().split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

export function getSuggestedMealTypeFromSettings(settings?: {
  autoDetectMealType?: boolean;
  breakfastStart?: string;
  breakfastEnd?: string;
  lunchStart?: string;
  lunchEnd?: string;
  dinnerStart?: string;
  dinnerEnd?: string;
}): 'breakfast' | 'lunch' | 'dinner' {
  if (settings && settings.autoDetectMealType === false) {
    return 'lunch';
  }
  if (!settings) return getSuggestedMealType();
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const bStart = parseTimeToMinutes(settings.breakfastStart);
  const bEnd = parseTimeToMinutes(settings.breakfastEnd);
  const lStart = parseTimeToMinutes(settings.lunchStart);
  const lEnd = parseTimeToMinutes(settings.lunchEnd);
  const dStart = parseTimeToMinutes(settings.dinnerStart);
  const dEnd = parseTimeToMinutes(settings.dinnerEnd);
  if (bStart !== null && bEnd !== null && mins >= bStart && mins <= bEnd) return 'breakfast';
  if (lStart !== null && lEnd !== null && mins >= lStart && mins <= lEnd) return 'lunch';
  if (dStart !== null && dEnd !== null && mins >= dStart && mins <= dEnd) return 'dinner';
  return getSuggestedMealType();
}

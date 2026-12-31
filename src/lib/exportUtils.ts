import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export function exportToExcel(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: (string | number)[][]
) {
  const data = [headers, ...rows];
  const worksheet = XLSX.utils.aoa_to_sheet(data);
  worksheet['!cols'] = headers.map((h, colIdx) => {
    const maxLen = Math.max(
      h.length,
      ...rows.slice(0, 100).map((r) => String(r[colIdx] ?? '').length)
    );
    return { wch: Math.min(40, Math.max(12, maxLen + 2)) };
  });
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  const safeName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(workbook, safeName);
}

export function exportToPdf(params: {
  filename: string;
  title: string;
  subtitle?: string;
  headers: string[];
  rows: (string | number)[][];
  summary?: { label: string; value: string }[];
  landscape?: boolean;
}) {
  const doc = new jsPDF({
    orientation: params.landscape ? 'landscape' : 'portrait',
    unit: 'pt',
    format: 'a4',
  });

  // Enterprise Header
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 56, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('MesaPro Catering ERP', 36, 28);
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(`Generated: ${new Date().toLocaleString()}`, 36, 44);

  // Report title
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(14);
  doc.text(params.title, 36, 82);

  let startY = 98;
  if (params.subtitle) {
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(params.subtitle, 36, 98);
    startY = 114;
  }

  if (params.summary && params.summary.length > 0) {
    doc.setFontSize(9);
    let x = 36;
    params.summary.forEach((item) => {
      doc.setTextColor(100, 116, 139);
      doc.text(`${item.label}:`, x, startY);
      doc.setTextColor(15, 118, 110);
      doc.text(item.value, x, startY + 12);
      x += 125;
    });
    startY += 28;
  }

  autoTable(doc, {
    startY,
    head: [params.headers],
    body: params.rows.map((r) => r.map((v) => String(v ?? ''))),
    styles: {
      fontSize: 8,
      cellPadding: 5,
      textColor: [30, 41, 59],
    },
    headStyles: {
      fillColor: [15, 118, 110],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    margin: { left: 36, right: 36 },
  });

  const safeName = params.filename.endsWith('.pdf') ? params.filename : `${params.filename}.pdf`;
  doc.save(safeName);
}

import { getProduct, type DigitalDownload } from "@/lib/catalog";

/**
 * Placeholder PDFs until the definitive HYROX resources are dropped in.
 * Each file is a one-page PDF generated at request time so the download
 * route works without committing binary assets.
 */

function pdfEscape(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

export function buildPlaceholderPdf(title: string, body: string): Uint8Array {
  const lines = [
    "BT",
    "/F1 18 Tf",
    "50 780 Td",
    `(${pdfEscape(title)}) Tj`,
    "0 -28 Td",
    "/F1 11 Tf",
    `(${pdfEscape(body)}) Tj`,
    "0 -18 Td",
    "(Social Gym - Centro Oficial HYROX Training Club) Tj",
    "0 -18 Td",
    "(Este archivo es un marcador. El PDF definitivo se enlazara aqui.) Tj",
    "ET",
  ];
  const stream = lines.join("\n");
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
    `4 0 obj << /Length ${String(stream.length)} >> stream\n${stream}\nendstream endobj\n`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
  ];

  let offset = 9; // "%PDF-1.1\n"
  const offsets = [0];
  let bodyPdf = "%PDF-1.1\n";
  for (const object of objects) {
    offsets.push(offset);
    bodyPdf += object;
    offset += object.length;
  }
  const xrefStart = offset;
  let xref = `xref\n0 6\n0000000000 65535 f \n`;
  for (let i = 1; i <= 5; i += 1) {
    xref += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  const trailer = `trailer << /Size 6 /Root 1 0 R >>\nstartxref\n${String(xrefStart)}\n%%EOF\n`;
  return new TextEncoder().encode(bodyPdf + xref + trailer);
}

export function downloadsForProduct(productId: string): DigitalDownload[] {
  const product = getProduct(productId);
  if (product?.type !== "digital") return [];
  return [...(product.downloads ?? [])];
}

export function findDownload(
  productId: string,
  fileId: string,
): DigitalDownload | undefined {
  return downloadsForProduct(productId).find((file) => file.id === fileId);
}

import { readFile } from "node:fs/promises";
import path from "node:path";

import { getProduct, type DigitalDownload } from "@/lib/catalog";

const DIGITAL_DIR = path.join(process.cwd(), "private", "digital");

/**
 * Reads the real commercial PDF from `private/digital/`.
 * Validates the filename to prevent path traversal.
 */
export async function readDigitalPdf(filename: string): Promise<Buffer> {
  const safeName = path.basename(filename);
  if (safeName !== filename || !safeName.endsWith(".pdf")) {
    throw new Error(`Invalid digital filename: ${filename}`);
  }
  const fullPath = path.join(DIGITAL_DIR, safeName);
  return readFile(fullPath);
}

export function downloadsForProduct(productId: string): DigitalDownload[] {
  const product = getProduct(productId);
  if (product?.downloads === undefined) return [];
  return [...product.downloads];
}

export function findDownload(
  productId: string,
  fileId: string,
): DigitalDownload | undefined {
  return downloadsForProduct(productId).find((file) => file.id === fileId);
}

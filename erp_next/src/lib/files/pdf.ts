/**
 * Small PDF writer for simple documents (text, lines, boxes) using the built-in Helvetica fonts,
 * so no font files or packages are needed. Text is limited to Latin-1 characters; anything else prints as "?".
 */
export type PdfTextOptions = { size?: number; bold?: boolean; align?: "left" | "right" | "center"; gray?: number };

// Helvetica glyph widths (1/1000 em) for ASCII 32..126.
const WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778,
  667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556,
  556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584,
];

const toLatin1 = (text: string) =>
  Array.from(text, (ch) => {
    const code = ch.charCodeAt(0);
    return code >= 32 && code <= 255 ? ch : "?";
  }).join("");

export function textWidth(text: string, size: number): number {
  let total = 0;
  for (const ch of toLatin1(text)) {
    const code = ch.charCodeAt(0);
    total += code >= 32 && code <= 126 ? WIDTHS[code - 32] : 556;
  }
  return (total * size) / 1000;
}

const escapeText = (text: string) => toLatin1(text).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
const num = (n: number) => (Math.round(n * 100) / 100).toString();

export class PdfDocument {
  private pages: string[][] = [];

  /** A4 portrait, in points. Origin is the bottom-left corner. */
  readonly width = 595;
  readonly height = 842;

  addPage(): void {
    this.pages.push([]);
  }

  private ops(): string[] {
    if (this.pages.length === 0) this.addPage();
    return this.pages[this.pages.length - 1];
  }

  text(x: number, y: number, text: string, { size = 10, bold = false, align = "left", gray = 0 }: PdfTextOptions = {}): void {
    const width = textWidth(text, size);
    const left = align === "right" ? x - width : align === "center" ? x - width / 2 : x;
    this.ops().push(`BT /${bold ? "F2" : "F1"} ${num(size)} Tf ${num(gray)} g ${num(left)} ${num(y)} Td (${escapeText(text)}) Tj ET`);
  }

  line(x1: number, y1: number, x2: number, y2: number, width = 0.5, gray = 0.6): void {
    this.ops().push(`${num(gray)} G ${num(width)} w ${num(x1)} ${num(y1)} m ${num(x2)} ${num(y2)} l S`);
  }

  rect(x: number, y: number, w: number, h: number, { fill, stroke }: { fill?: number; stroke?: number } = {}): void {
    const parts: string[] = [];
    if (fill !== undefined) parts.push(`${num(fill)} g`);
    if (stroke !== undefined) parts.push(`${num(stroke)} G 0.5 w`);
    parts.push(`${num(x)} ${num(y)} ${num(w)} ${num(h)} re`);
    parts.push(fill !== undefined && stroke !== undefined ? "B" : fill !== undefined ? "f" : "S");
    this.ops().push(parts.join(" "));
  }

  build(): Uint8Array {
    if (this.pages.length === 0) this.addPage();
    const objects: string[] = [];
    // 1 = catalog, 2 = page tree, 3 and 4 = fonts, then a page + content stream per page.
    const pageIds = this.pages.map((_, i) => 5 + i * 2);
    objects[1] = `<< /Type /Catalog /Pages 2 0 R >>`;
    objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${this.pages.length} >>`;
    objects[3] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`;
    objects[4] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>`;
    this.pages.forEach((ops, i) => {
      const pageId = 5 + i * 2;
      const stream = ops.join("\n");
      objects[pageId] =
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.width} ${this.height}] ` +
        `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${pageId + 1} 0 R >>`;
      objects[pageId + 1] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
    });

    let out = "%PDF-1.4\n";
    const offsets: number[] = [];
    for (let id = 1; id < objects.length; id += 1) {
      offsets[id] = out.length;
      out += `${id} 0 obj\n${objects[id]}\nendobj\n`;
    }
    const xrefAt = out.length;
    out += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
    for (let id = 1; id < objects.length; id += 1) out += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
    out += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefAt}\n%%EOF`;

    // Every character is Latin-1 at this point, so one byte per character.
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i += 1) bytes[i] = out.charCodeAt(i) & 0xff;
    return bytes;
  }
}

/** Opens the browser print dialog for a PDF (client components only). Falls back to a new tab. */
export function printPdf(data: Uint8Array): void {
  const url = URL.createObjectURL(new Blob([data as BlobPart], { type: "application/pdf" }));
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  frame.src = url;
  frame.onload = () => {
    try {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    } catch {
      window.open(url, "_blank");
    }
    setTimeout(() => {
      frame.remove();
      URL.revokeObjectURL(url);
    }, 60_000);
  };
  document.body.appendChild(frame);
}

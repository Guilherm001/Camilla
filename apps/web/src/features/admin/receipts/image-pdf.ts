// PDF de uma página com uma imagem JPEG ocupando a página inteira.
// Um PDF assim é pequeno o bastante para montar "na mão", sem instalar biblioteca:
// são 5 objetos (catálogo, páginas, página, imagem e o desenho) + o índice (xref).

const encoder = new TextEncoder();

/**
 * @param jpeg bytes do JPEG (ex.: canvas.toBlob(..., 'image/jpeg'))
 * @param width largura da imagem em pixels
 * @param height altura da imagem em pixels
 * @param pageWidth largura da página em pontos (1/72 pol.); a altura segue a proporção
 */
export function jpegToPdf(jpeg: Uint8Array, width: number, height: number, pageWidth = 420) {
  const pageHeight = Math.round((pageWidth * height) / width);
  const drawing = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Im0 Do Q`;

  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (chunk: string | Uint8Array) => {
    const bytes = typeof chunk === 'string' ? encoder.encode(chunk) : chunk;
    parts.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, body: string | Uint8Array[]) => {
    offsets[id] = length;
    push(`${id} 0 obj\n`);
    if (typeof body === 'string') push(body);
    else body.forEach(push);
    push('\nendobj\n');
  };

  push('%PDF-1.4\n%âãÏÓ\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  object(
    3,
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] ` +
      '/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>',
  );
  object(4, [
    encoder.encode(
      `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
    ),
    jpeg,
    encoder.encode('\nendstream'),
  ]);
  object(5, `<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream`);

  const xref = length;
  push(`xref\n0 6\n0000000000 65535 f \n`);
  for (let id = 1; id <= 5; id++) push(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}

import { describe, expect, it } from 'vitest';
import { jpegToPdf } from './image-pdf';

describe('PDF com imagem', () => {
  it('monta um PDF válido com o índice apontando para cada objeto', async () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
    const blob = jpegToPdf(jpeg, 1080, 1920);
    expect(blob.type).toBe('application/pdf');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const text = new TextDecoder('latin1').decode(bytes);

    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text.trimEnd().endsWith('%%EOF')).toBe(true);
    // Página na proporção da imagem (420 de largura)
    expect(text).toContain('/MediaBox [0 0 420 747]');
    expect(text).toContain('/Width 1080 /Height 1920');
    expect(text).toContain(`/Length ${jpeg.length}`);

    // Cada entrada do xref aponta exatamente para "N 0 obj"
    const xrefAt = Number(/startxref\n(\d+)/.exec(text)![1]);
    expect(text.slice(xrefAt, xrefAt + 4)).toBe('xref');
    const entries = text.slice(xrefAt).split('\n').slice(3, 8);
    entries.forEach((entry, i) => {
      const offset = Number(entry.slice(0, 10));
      expect(text.slice(offset, offset + 8)).toBe(`${i + 1} 0 obj\n`);
    });
  });
});

import { describe, expect, it } from 'vitest';
import {
  extractTextFromResumeFile,
  MAX_RESUME_UPLOAD_BYTES,
  ResumeExtractError,
} from '@/lib/resume-extract';
import { parseResumeText } from '@/lib/resume-parser';

// Minimal valid synthetic DOCX containing "Rohan Kulkarni", email, phone, Bengaluru, CGPA 8.7/10, and skills.
const SYNTHETIC_DOCX_BASE64 =
  'UEsDBBQAAAAIAOBznF3MVIwQ4AAAAJwBAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbH2Qy07DMBBFf8XyFsUTukAIJekCyhJYlA+w7Eli4Zc8bil/z6QtXaDC0r6PM7rd+hC82GMhl2Ivb1UrBUaTrItTL9+3z829XA/d9isjCbZG6uVca34AIDNj0KRSxsjKmErQlZ9lgqzNh54QVm17BybFirE2demQQ/eEo975KjYH/j5hC3qS4vFkXFi91Dl7Z3RlHfbR/qI0Z4Li5NFDs8t0wwYJVwmL8jfgnHvlHYqzKN50qS86sAs+U7Fgk9kFTqr/a67cmcbRGbzkl7ZckkEiHjh4dVGCdvHnfjjOPXwDUEsDBBQAAAAIAOBznF02V97cogAAABgBAAALAAAAX3JlbHMvLnJlbHONzzsOwjAMBuCrRN6pCwNCqGkXhNQVlQNEiZtGNA8l4XV7MjBQxMBo+/dnuekedmY3isl4x2Fd1cDISa+M0xzOw3G1g65tTjSLXBJpMiGxsuIShynnsEdMciIrUuUDuTIZfbQilzJqDEJehCbc1PUW46cBS5P1ikPs1RrY8Az0j+3H0Ug6eHm15PKPE1+JIouoKXO4+6hQvdtVYQHbBhcvti9QSwMEFAAAAAgA4HOcXVtC9OgJAQAArAEAABEAAAB3b3JkL2RvY3VtZW50LnhtbIWQS0/DMBCE/8oqV0qcBEjTqA+a8jhwqZoizsZZmih+yXZIK/HjsSshJITUy+zu7Og7zHx1FBw+0dhOyUWUxkkEKJlqOnlYRK/7p+siWi3nY9koNgiUDnxe2nJcRK1zuiTEshYFtbHSKP3vQxlBnT/NgYzKNNoohtZ6nOAkS5KcCNrJKCDfVXMKUwcxQdxyp1oq4WXgPTWym5PgBTVn1X/jJsTj/h6PVGiOMVMCvuBqlsKsmOZ3cHuTpYl3KpQHygczXCRW8R5ZC5v6ESrq/JYlWe4Jm+ftuoQinpI0uQip+45zW8L25FolJ7BDytwE9ieNNTOd9vuDYj2aCazf6n9w5Kcd8tv88htQSwECFAMUAAAACADgc5xdzFSMEOAAAACcAQAAEwAAAAAAAAAAAAAAgAEAAAAAW0NvbnRlbnRfVHlwZXNdLnhtbFBLAQIUAxQAAAAIAOBznF02V97cogAAABgBAAALAAAAAAAAAAAAAACAAREBAABfcmVscy8ucmVsc1BLAQIUAxQAAAAIAOBznF1bQvToCQEAAKwBAAARAAAAAAAAAAAAAACAAdwBAAB3b3JkL2RvY3VtZW50LnhtbFBLBQYAAAAAAwADALkAAAAUAwAAAAA=';

function buildMinimalPdf(lines: string[]): Uint8Array {
  const escaped = lines.map((l) => l.replace(/[()\\]/g, '\\$&'));
  const streamLines = ['BT', '/F1 12 Tf', '50 750 Td', '16 TL'];
  escaped.forEach((line, idx) => {
    if (idx === 0) streamLines.push(`(${line}) Tj`);
    else streamLines.push(`T* (${line}) Tj`);
  });
  streamLines.push('ET');
  const stream = streamLines.join('\n');

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(stream, 'utf8')} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${obj}\n`;
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(pdf, 'utf8'));
}

describe('resume-extract binary & text upload validation', () => {
  it('rejects empty files and files exceeding 5 MB', async () => {
    await expect(
      extractTextFromResumeFile('resume.txt', 'text/plain', new Uint8Array())
    ).rejects.toMatchObject({ status: 400 });

    const oversized = new Uint8Array(MAX_RESUME_UPLOAD_BYTES + 1);
    oversized.fill(0x41);
    await expect(
      extractTextFromResumeFile('big.txt', 'text/plain', oversized)
    ).rejects.toMatchObject({ status: 413 });
  });

  it('rejects unsupported extensions and spoofed PDF/DOCX magic bytes', async () => {
    await expect(
      extractTextFromResumeFile('malware.exe', 'application/octet-stream', new Uint8Array([1, 2, 3, 4]))
    ).rejects.toMatchObject({ status: 415 });

    await expect(
      extractTextFromResumeFile('fake.pdf', 'application/pdf', new Uint8Array(Buffer.from('not a real pdf document at all')))
    ).rejects.toBeInstanceOf(ResumeExtractError);

    await expect(
      extractTextFromResumeFile(
        'fake.docx',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        new Uint8Array(Buffer.from('not a zip container at all'))
      )
    ).rejects.toMatchObject({ status: 400 });

    const binaryTxt = new Uint8Array(Buffer.from('hello\x00world this has null bytes inside it'));
    await expect(
      extractTextFromResumeFile('notes.txt', 'text/plain', binaryTxt)
    ).rejects.toMatchObject({ status: 400 });
  });

  it('extracts text from a valid .txt resume', async () => {
    const raw = 'Ananya Rao\nananya@example.com | Pune\nSkills: Python, React, PostgreSQL';
    const result = await extractTextFromResumeFile(
      'ananya.txt',
      'text/plain',
      new Uint8Array(Buffer.from(raw, 'utf8'))
    );
    expect(result.format).toBe('text');
    expect(result.text).toContain('Ananya Rao');
  });

  it('extracts text from a real binary .pdf resume and parses fields', async () => {
    const pdfBytes = buildMinimalPdf([
      'Meera Nair',
      'meera.nair@example.com | Hyderabad',
      'B.Tech CSE Batch 2026 | CGPA: 8.8/10',
      'Skills: TypeScript, React, Docker, AWS',
    ]);
    const extracted = await extractTextFromResumeFile('meera.pdf', 'application/pdf', pdfBytes);
    expect(extracted.format).toBe('pdf');
    expect(extracted.text).toContain('Meera Nair');

    const parsed = parseResumeText(extracted.text);
    expect(parsed.email).toBe('meera.nair@example.com');
    expect(parsed.city).toBe('Hyderabad');
    expect(parsed.cgpa).toBe('8.8/10');
    expect(parsed.skills).toEqual(expect.arrayContaining(['TypeScript', 'React', 'Docker', 'AWS']));
  });

  it('extracts text from a real binary .docx resume and parses fields', async () => {
    const docxBytes = new Uint8Array(Buffer.from(SYNTHETIC_DOCX_BASE64, 'base64'));
    const extracted = await extractTextFromResumeFile(
      'rohan.docx',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      docxBytes
    );
    expect(extracted.format).toBe('docx');
    expect(extracted.text).toContain('Rohan Kulkarni');

    const parsed = parseResumeText(extracted.text);
    expect(parsed.name).toBe('Rohan Kulkarni');
    expect(parsed.email).toBe('rohan.k@example.com');
    expect(parsed.city).toBe('Bengaluru');
    expect(parsed.cgpa).toBe('8.7/10');
    expect(parsed.skills).toEqual(expect.arrayContaining(['Python', 'React', 'TypeScript', 'Docker', 'AWS']));
  });
});

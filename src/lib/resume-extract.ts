export const MAX_RESUME_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_RESUME_EXTENSIONS = ['.pdf', '.docx', '.txt', '.md'] as const;

export type ResumeFileFormat = 'pdf' | 'docx' | 'text';

export class ResumeExtractError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = 'ResumeExtractError';
    this.status = status;
  }
}

export interface ExtractedResumeText {
  text: string;
  format: ResumeFileFormat;
}

function getExtension(fileName: string): string {
  const lower = fileName.trim().toLowerCase();
  const dot = lower.lastIndexOf('.');
  return dot >= 0 ? lower.slice(dot) : '';
}

function hasPdfMagicBytes(bytes: Uint8Array): boolean {
  // "%PDF-"
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

function hasZipMagicBytes(bytes: Uint8Array): boolean {
  // "PK\x03\x04" (DOCX is an OOXML ZIP container)
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Validates size, extension, and magic bytes before extracting plain text
 * from an uploaded resume (.pdf, .docx, .txt, .md).
 */
export async function extractTextFromResumeFile(
  fileName: string,
  mimeType: string,
  bytes: Uint8Array
): Promise<ExtractedResumeText> {
  if (!bytes || bytes.length === 0) {
    throw new ResumeExtractError('Uploaded file is empty.', 400);
  }
  if (bytes.length > MAX_RESUME_UPLOAD_BYTES) {
    throw new ResumeExtractError('File exceeds the 5 MB upload limit.', 413);
  }

  const ext = getExtension(fileName);
  const lowerMime = mimeType.toLowerCase();

  const isPdf = ext === '.pdf' || (!ext && lowerMime === 'application/pdf');
  const isDocx =
    ext === '.docx' ||
    (!ext &&
      lowerMime ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  const isText =
    ext === '.txt' ||
    ext === '.md' ||
    (!ext && (lowerMime === 'text/plain' || lowerMime === 'text/markdown'));

  if (!isPdf && !isDocx && !isText) {
    throw new ResumeExtractError(
      'Unsupported file type. Upload a .pdf, .docx, .txt, or .md resume.',
      415
    );
  }

  if (isPdf) {
    if (!hasPdfMagicBytes(bytes)) {
      throw new ResumeExtractError('Invalid PDF file (missing %PDF- header).', 400);
    }
    try {
      const { extractText } = await import('unpdf');
      const result = await extractText(new Uint8Array(bytes), { mergePages: true });
      const text = normalizeExtractedText(
        Array.isArray(result.text) ? result.text.join('\n') : String(result.text ?? '')
      );
      if (text.length < 20) {
        throw new ResumeExtractError(
          'Could not extract selectable text from this PDF (it may be scanned/image-only). Paste your resume text instead.',
          400
        );
      }
      return { text, format: 'pdf' };
    } catch (err) {
      if (err instanceof ResumeExtractError) throw err;
      throw new ResumeExtractError(
        'Unable to read PDF file. Ensure it is not password-protected or corrupted.',
        400
      );
    }
  }

  if (isDocx) {
    if (!hasZipMagicBytes(bytes)) {
      throw new ResumeExtractError('Invalid DOCX file (missing OOXML ZIP header).', 400);
    }
    try {
      const mammoth = await import('mammoth');
      const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
      const text = normalizeExtractedText(result.value ?? '');
      if (text.length < 20) {
        throw new ResumeExtractError(
          'Could not extract enough text from this DOCX file. Paste your resume text instead.',
          400
        );
      }
      return { text, format: 'docx' };
    } catch (err) {
      if (err instanceof ResumeExtractError) throw err;
      throw new ResumeExtractError(
        'Unable to read DOCX file. Ensure it is a valid Word (.docx) document.',
        400
      );
    }
  }

  // Reject binary payloads disguised as .txt / .md
  const sampleLen = Math.min(bytes.length, 4096);
  for (let i = 0; i < sampleLen; i += 1) {
    if (bytes[i] === 0x00) {
      throw new ResumeExtractError('Invalid text file (binary bytes detected).', 400);
    }
  }

  const text = normalizeExtractedText(new TextDecoder('utf-8', { fatal: false }).decode(bytes));
  if (text.length < 20) {
    throw new ResumeExtractError(
      'Uploaded text file is too short — include at least 20 characters of resume text.',
      400
    );
  }
  return { text, format: 'text' };
}

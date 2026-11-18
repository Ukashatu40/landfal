import { BadRequestException } from '@nestjs/common';

/** Leading bytes that identify each accepted upload format. */
const SIGNATURES: Record<string, number[][]> = {
  'application/pdf': [[0x25, 0x50, 0x44, 0x46, 0x2d]], // %PDF-
  'image/jpeg': [[0xff, 0xd8, 0xff]],
  'image/jpg': [[0xff, 0xd8, 0xff]],
  'image/png': [[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  // Legacy .doc is an OLE2 compound file; .docx is a ZIP container.
  'application/msword': [[0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [
    [0x50, 0x4b, 0x03, 0x04],
  ],
};

/**
 * The multipart `Content-Type` is client-controlled, so confirm the file's
 * actual bytes match what it claims to be before it is stored.
 */
export function assertFileSignature(file: Express.Multer.File): void {
  const expected = SIGNATURES[file.mimetype];
  const matches =
    !!file.buffer &&
    !!expected &&
    expected.some((sig) => sig.every((byte, i) => file.buffer[i] === byte));

  if (!matches) {
    throw new BadRequestException(
      'File content does not match its declared type.',
    );
  }
}

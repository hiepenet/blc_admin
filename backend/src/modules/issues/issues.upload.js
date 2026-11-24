import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import multer from 'multer';
import { AppError } from '../../errors/AppError.js';

export const ISSUE_UPLOADS_DIR = path.resolve(process.cwd(), 'uploads', 'issues');
export const MAX_ISSUE_IMAGES = 3;
export const MAX_ISSUE_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB
export const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
]);
export const SAFE_UPLOAD_FILENAME_REGEX =
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|png|gif|webp)$/;
export const LOCAL_UPLOAD_URL_PREFIX = '/api/v1/issues/uploads/';

export function detectImageTypeFromMagicBytes(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 3) {
    return null;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }

  // GIF: GIF87a or GIF89a
  if (buffer.length >= 6) {
    const header6 = buffer.subarray(0, 6).toString('ascii');
    if (header6 === 'GIF87a' || header6 === 'GIF89a') {
      return { ext: 'gif', mime: 'image/gif' };
    }
  }

  // WebP: RIFF....WEBP
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }

  return null;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_ISSUE_IMAGE_SIZE,
    files: MAX_ISSUE_IMAGES,
    parts: 10,
  },
  fileFilter: (req, file, cb) => {
    if (!ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      return cb(
        new AppError(
          'Chỉ chấp nhận file ảnh định dạng JPEG, PNG, GIF hoặc WebP',
          400,
          'INVALID_FILE_TYPE'
        )
      );
    }
    return cb(null, true);
  },
});

const uploadArrayMiddleware = upload.array('images', MAX_ISSUE_IMAGES);

export function handleIssueImagesUpload(req, res, next) {
  uploadArrayMiddleware(req, res, (err) => {
    if (!err) {
      return next();
    }

    if (err instanceof AppError) {
      return next(err);
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new AppError('Mỗi ảnh không được vượt quá 10MB', 400, 'FILE_TOO_LARGE'));
      }
      if (
        err.code === 'LIMIT_FILE_COUNT' ||
        (err.code === 'LIMIT_UNEXPECTED_FILE' && err.field === 'images')
      ) {
        return next(
          new AppError('Tối đa 3 ảnh minh chứng mỗi lần tải lên', 400, 'TOO_MANY_FILES')
        );
      }
      return next(
        new AppError('Dữ liệu tải ảnh không hợp lệ', 400, 'INVALID_FILE_TYPE')
      );
    }

    return next(err);
  });
}

export function resolveUploadFilePath(filename) {
  if (typeof filename !== 'string' || !SAFE_UPLOAD_FILENAME_REGEX.test(filename)) {
    return null;
  }

  const resolved = path.resolve(ISSUE_UPLOADS_DIR, filename);
  const dirWithSep = ISSUE_UPLOADS_DIR.endsWith(path.sep)
    ? ISSUE_UPLOADS_DIR
    : `${ISSUE_UPLOADS_DIR}${path.sep}`;

  if (!resolved.startsWith(dirWithSep)) {
    return null;
  }

  return resolved;
}

export async function saveValidatedImages(files) {
  if (!Array.isArray(files) || files.length === 0) {
    throw new AppError('Vui lòng chọn ít nhất 1 ảnh để tải lên', 400, 'NO_FILES_UPLOADED');
  }

  if (files.length > MAX_ISSUE_IMAGES) {
    throw new AppError('Tối đa 3 ảnh minh chứng mỗi lần tải lên', 400, 'TOO_MANY_FILES');
  }

  const prepared = [];
  for (const file of files) {
    if (!file || !ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      throw new AppError(
        'Chỉ chấp nhận file ảnh định dạng JPEG, PNG, GIF hoặc WebP',
        400,
        'INVALID_FILE_TYPE'
      );
    }

    if (!Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
      throw new AppError('File ảnh rỗng hoặc không hợp lệ', 400, 'INVALID_FILE_TYPE');
    }

    if (file.buffer.length > MAX_ISSUE_IMAGE_SIZE) {
      throw new AppError('Mỗi ảnh không được vượt quá 10MB', 400, 'FILE_TOO_LARGE');
    }

    const detected = detectImageTypeFromMagicBytes(file.buffer);
    if (!detected) {
      throw new AppError(
        'Nội dung file không phải là ảnh hợp lệ (JPEG, PNG, GIF, WebP)',
        400,
        'INVALID_FILE_TYPE'
      );
    }

    const filename = `${crypto.randomUUID()}.${detected.ext}`;
    const filePath = resolveUploadFilePath(filename);
    if (!filePath) {
      throw new AppError('Không thể tạo đường dẫn lưu ảnh hợp lệ', 500, 'UPLOAD_PATH_ERROR');
    }

    prepared.push({ filename, filePath, buffer: file.buffer });
  }

  await fs.mkdir(ISSUE_UPLOADS_DIR, { recursive: true });

  const writtenPaths = [];
  try {
    for (const item of prepared) {
      await fs.writeFile(item.filePath, item.buffer, { flag: 'wx' });
      writtenPaths.push(item.filePath);
    }
  } catch (error) {
    await Promise.all(writtenPaths.map((p) => fs.unlink(p).catch(() => {})));
    throw error;
  }

  return prepared.map((item) => `${LOCAL_UPLOAD_URL_PREFIX}${item.filename}`);
}

export async function deleteLocalUploadFiles(urls) {
  if (!Array.isArray(urls) || urls.length === 0) {
    return;
  }

  await Promise.all(
    urls.map(async (url) => {
      if (typeof url !== 'string' || !url.startsWith(LOCAL_UPLOAD_URL_PREFIX)) {
        return;
      }
      const filename = url.slice(LOCAL_UPLOAD_URL_PREFIX.length);
      const filePath = resolveUploadFilePath(filename);
      if (!filePath) {
        return;
      }
      await fs.unlink(filePath).catch(() => {});
    })
  );
}

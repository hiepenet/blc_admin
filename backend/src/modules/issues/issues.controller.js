import fs from 'node:fs/promises';
import path from 'node:path';
import { AppError } from '../../errors/AppError.js';
import {
  listIssuesQuerySchema,
  mineQuerySchema,
  issueIdParamSchema,
  createIssueSchema,
  updateIssueSchema,
} from './issues.validator.js';
import {
  saveValidatedImages,
  resolveUploadFilePath,
} from './issues.upload.js';
import * as issuesService from './issues.service.js';

const EXT_TO_MIME = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
};

export async function serveUploadedImage(req, res, next) {
  try {
    const filename = req.params.filename;
    const filePath = resolveUploadFilePath(filename);

    if (!filePath) {
      return next(new AppError('Tên file ảnh không hợp lệ', 400, 'INVALID_FILENAME'));
    }

    try {
      await fs.access(filePath);
    } catch {
      return next(new AppError('Không tìm thấy file ảnh', 404, 'FILE_NOT_FOUND'));
    }

    const ext = path.extname(filename).toLowerCase();
    const contentType = EXT_TO_MIME[ext] || 'application/octet-stream';

    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=86400');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');

    return res.sendFile(filePath, (err) => {
      if (err && !res.headersSent) {
        next(new AppError('Không tìm thấy file ảnh', 404, 'FILE_NOT_FOUND'));
      }
    });
  } catch (error) {
    return next(error);
  }
}

export async function uploadIssueImages(req, res, next) {
  try {
    const urls = await saveValidatedImages(req.files);

    return res.status(201).json({
      success: true,
      data: { urls },
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}

export async function listIssues(req, res, next) {
  try {
    const validatedQuery = listIssuesQuerySchema.parse(req.query);
    const { items, meta } = await issuesService.listIssues(validatedQuery, req.user.id);

    return res.status(200).json({
      success: true,
      data: { items },
      meta,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getIssueById(req, res, next) {
  try {
    const { id } = issueIdParamSchema.parse(req.params);
    const issue = await issuesService.getIssueById(id);

    return res.status(200).json({
      success: true,
      data: { issue },
      meta: {},
    });
  } catch (error) {
    return next(error);
  }
}

export async function createIssue(req, res, next) {
  try {
    const { mine } = mineQuerySchema.parse(req.query);
    const validatedData = createIssueSchema.parse(req.body);
    const { issue, statusCounts, monthlySystemCounts } = await issuesService.createIssue(
      req.user.id,
      validatedData,
      { mine }
    );

    return res.status(201).json({
      success: true,
      data: { issue },
      meta: { statusCounts, monthlySystemCounts },
    });
  } catch (error) {
    return next(error);
  }
}

export async function updateIssue(req, res, next) {
  try {
    const { id } = issueIdParamSchema.parse(req.params);
    const { mine } = mineQuerySchema.parse(req.query);
    const validatedData = updateIssueSchema.parse(req.body);
    const { issue, statusCounts, monthlySystemCounts } = await issuesService.updateIssue(
      id,
      validatedData,
      req.user,
      { mine }
    );

    return res.status(200).json({
      success: true,
      data: { issue },
      meta: { statusCounts, monthlySystemCounts },
    });
  } catch (error) {
    return next(error);
  }
}

export async function deleteIssue(req, res, next) {
  try {
    const { id } = issueIdParamSchema.parse(req.params);
    const { mine } = mineQuerySchema.parse(req.query);
    const { message, id: deletedId, statusCounts, monthlySystemCounts } =
      await issuesService.deleteIssue(id, req.user, { mine });

    return res.status(200).json({
      success: true,
      data: { message, id: deletedId },
      meta: { statusCounts, monthlySystemCounts },
    });
  } catch (error) {
    return next(error);
  }
}

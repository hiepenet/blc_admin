import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { AppError } from '../../errors/AppError.js';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { requireActiveUser } from '../../middlewares/activeUser.middleware.js';
import { handleIssueImagesUpload } from './issues.upload.js';
import * as issuesController from './issues.controller.js';

const router = Router();

const issueUploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  keyGenerator: (req) => req.user?.id || req.ip,
  handler: (req, res) => {
    res.status(429).json({
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Bạn tải ảnh quá nhiều lần liên tiếp. Vui lòng thử lại sau ít phút.',
        details: [],
      },
    });
  },
});

// Serve uploaded issue images by unguessable UUIDv4 filename (validated & nosniff)
router.get('/uploads/:filename', issuesController.serveUploadedImage);
router.get('/uploads/*', (req, res, next) =>
  next(new AppError('Tên file ảnh không hợp lệ', 400, 'INVALID_FILENAME'))
);

// Authenticated routes
router.use(authenticate, requireActiveUser);

router.post(
  '/uploads',
  issueUploadLimiter,
  handleIssueImagesUpload,
  issuesController.uploadIssueImages
);
router.get('/', issuesController.listIssues);
router.get('/:id', issuesController.getIssueById);
router.post('/', issuesController.createIssue);
router.put('/:id', issuesController.updateIssue);
router.delete('/:id', issuesController.deleteIssue);

export default router;

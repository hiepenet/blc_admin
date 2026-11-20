import { loginSchema, changePasswordSchema } from './auth.validator.js';
import * as authService from './auth.service.js';

export async function login(req, res, next) {
  try {
    const validatedData = loginSchema.parse(req.body);
    const { user, token } = await authService.login(validatedData);

    // Set secure HttpOnly cookie
    res.cookie('accessToken', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000, // 1 day
    });

    return res.status(200).json({
      success: true,
      data: {
        user,
        token,
      },
      meta: {},
    });
  } catch (error) {
    next(error);
  }
}

export async function getMe(req, res, next) {
  try {
    const user = await authService.getCurrentUser(req.user.id);
    return res.status(200).json({
      success: true,
      data: {
        user,
      },
      meta: {},
    });
  } catch (error) {
    next(error);
  }
}

export async function logout(req, res) {
  res.clearCookie('accessToken');
  return res.status(200).json({
    success: true,
    data: { message: 'Đăng xuất thành công' },
    meta: {},
  });
}

export async function changePassword(req, res, next) {
  try {
    const validatedData = changePasswordSchema.parse(req.body);
    const result = await authService.changePassword(req.user.id, validatedData);

    return res.status(200).json({
      success: true,
      data: result,
      meta: {},
    });
  } catch (error) {
    next(error);
  }
}

import { toast } from 'sonner';

export const TOAST_SUCCESS_DURATION_MS = 1000;
export const TOAST_ERROR_DURATION_MS = 2000;

export function configureToastDurations(targetToast = toast) {
  if (!targetToast || targetToast.__blcDurationsConfigured) {
    return targetToast;
  }

  const origSuccess = targetToast.success?.bind(targetToast);
  const origError = targetToast.error?.bind(targetToast);

  if (typeof origSuccess === 'function') {
    targetToast.success = (message, data) =>
      origSuccess(message, { duration: TOAST_SUCCESS_DURATION_MS, ...data });
  }
  if (typeof origError === 'function') {
    targetToast.error = (message, data) =>
      origError(message, { duration: TOAST_ERROR_DURATION_MS, ...data });
  }

  Object.defineProperty(targetToast, '__blcDurationsConfigured', {
    value: true,
    configurable: true,
  });
  return targetToast;
}

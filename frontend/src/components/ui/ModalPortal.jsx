import { createPortal } from 'react-dom';

/**
 * Renders modal children into a DOM portal (document.body by default)
 * to escape ancestor stacking contexts such as headers or drawers.
 * Falls back to inline rendering if no container is available (e.g. SSR or container={null}).
 */
export function ModalPortal({ children, container }) {
  const targetContainer =
    container !== undefined
      ? container
      : typeof document !== 'undefined'
      ? document.body
      : null;

  if (!targetContainer) {
    return children;
  }

  return createPortal(children, targetContainer);
}

export default ModalPortal;

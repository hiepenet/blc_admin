import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { ModalPortal } from './ModalPortal.jsx';

describe('ModalPortal', () => {
  it('renders children directly into document.body outside the parent React container', () => {
    const { container, unmount } = render(
      <div data-testid="parent-wrapper">
        <ModalPortal>
          <div data-testid="portal-content">Inside Portal</div>
        </ModalPortal>
      </div>
    );

    const parentWrapper = screen.getByTestId('parent-wrapper');
    const portalContent = screen.getByTestId('portal-content');

    expect(parentWrapper).toBeEmptyDOMElement();
    expect(portalContent.parentElement).toBe(document.body);
    expect(container.contains(portalContent)).toBe(false);

    unmount();
    expect(screen.queryByTestId('portal-content')).not.toBeInTheDocument();
  });

  it('supports rendering into a custom container element and falls back when container is null', () => {
    const customTarget = document.createElement('div');
    document.body.appendChild(customTarget);

    try {
      const { rerender } = render(
        <ModalPortal container={customTarget}>
          <span data-testid="custom-child">Custom Target</span>
        </ModalPortal>
      );

      expect(customTarget.contains(screen.getByTestId('custom-child'))).toBe(true);

      rerender(
        <div data-testid="fallback-parent">
          <ModalPortal container={null}>
            <span data-testid="fallback-child">Fallback Inline</span>
          </ModalPortal>
        </div>
      );

      expect(
        screen.getByTestId('fallback-parent').contains(screen.getByTestId('fallback-child'))
      ).toBe(true);
    } finally {
      customTarget.remove();
    }
  });
});

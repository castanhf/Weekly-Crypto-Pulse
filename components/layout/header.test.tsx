import { describe, test, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';

const mockUsePathname = vi.hoisted(() => vi.fn<() => string>());

vi.mock('next/navigation', () => ({
  usePathname: mockUsePathname
}));

vi.mock('next/link', () => ({
  default: ({ href, children, className, onClick, 'aria-current': ariaCurrent }: {
    href: string;
    children: React.ReactNode;
    className?: string;
    onClick?: () => void;
    'aria-current'?: 'page' | undefined;
  }) => (
    <a aria-current={ariaCurrent} className={className} href={href} onClick={onClick}>
      {children}
    </a>
  )
}));

import { Header } from '@/components/layout/header';

describe('Header', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('regular nav items', () => {
    test('marks Reports as active when on /reports', () => {
      mockUsePathname.mockReturnValue('/reports');
      render(<Header />);
      const link = screen.getByRole('link', { name: 'Reports' });
      expect(link).toHaveAttribute('aria-current', 'page');
    });

    test('marks Reports as inactive on homepage', () => {
      mockUsePathname.mockReturnValue('/');
      render(<Header />);
      const link = screen.getByRole('link', { name: 'Reports' });
      expect(link).not.toHaveAttribute('aria-current');
    });

    test('marks Reports as active on a nested /reports/... path', () => {
      mockUsePathname.mockReturnValue('/reports/2025-01-06-some-report');
      render(<Header />);
      const link = screen.getByRole('link', { name: 'Reports' });
      expect(link).toHaveAttribute('aria-current', 'page');
    });
  });

  describe('secondary menu', () => {
    const SECONDARY_LABELS = ['Methodology', 'Disclaimer', 'Contact', 'Privacy', 'Terms'];

    test('keeps only Reports and Pro visible until the menu is opened', () => {
      mockUsePathname.mockReturnValue('/reports');
      render(<Header />);
      expect(screen.getByRole('link', { name: 'Reports' })).toBeVisible();
      expect(screen.getByRole('link', { name: 'Pro' })).toBeVisible();
      for (const label of SECONDARY_LABELS) {
        expect(screen.queryByRole('link', { name: label })).not.toBeInTheDocument();
      }

      const button = screen.getByRole('button', { name: 'Open menu' });
      expect(button).toHaveAttribute('aria-expanded', 'false');
      fireEvent.click(button);
      expect(screen.getByRole('button', { name: 'Close menu' })).toHaveAttribute('aria-expanded', 'true');
      for (const label of SECONDARY_LABELS) {
        expect(screen.getByRole('link', { name: label })).toBeVisible();
      }
    });

    test('closes with Escape and returns focus to the button', () => {
      mockUsePathname.mockReturnValue('/reports');
      render(<Header />);
      fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(screen.queryByRole('link', { name: 'Contact' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Open menu' })).toHaveFocus();
    });

    test('closes when pressing outside', () => {
      mockUsePathname.mockReturnValue('/reports');
      render(<Header />);
      fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
      fireEvent.pointerDown(document.body);
      expect(screen.queryByRole('link', { name: 'Contact' })).not.toBeInTheDocument();
    });

    test('is closed after navigating to another page', () => {
      mockUsePathname.mockReturnValue('/reports');
      const { rerender } = render(<Header />);
      fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
      mockUsePathname.mockReturnValue('/contact');
      rerender(<Header />);
      expect(screen.queryByRole('link', { name: 'Contact' })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
      expect(screen.getByRole('link', { name: 'Contact' })).toHaveAttribute('aria-current', 'page');
    });
  });

  describe('Pro nav item (emphasized)', () => {
    test('Pro link receives ring classes when on /pro', () => {
      mockUsePathname.mockReturnValue('/pro');
      render(<Header />);
      const link = screen.getByRole('link', { name: 'Pro' });
      expect(link.className).toContain('ring-2');
    });

    test('Pro link does not have ring classes when not on /pro', () => {
      mockUsePathname.mockReturnValue('/');
      render(<Header />);
      const link = screen.getByRole('link', { name: 'Pro' });
      expect(link.className).not.toContain('ring-2');
    });

    test('Pro link has aria-current="page" when on /pro', () => {
      mockUsePathname.mockReturnValue('/pro');
      render(<Header />);
      const link = screen.getByRole('link', { name: 'Pro' });
      expect(link).toHaveAttribute('aria-current', 'page');
    });
  });
});

import { render, rerender, fireEvent, screen } from '@testing-library/react';
import App from '../App';
import fs from 'fs';
import path from 'path';

// Regression guard for issue #520: switching tabs should always show the
// library view for that tab, not a detail view left open from a previous
// interaction. Components unmount/remount on tab switch, so the detail-view
// state must reset.
test('switching tabs resets to library view instead of showing a detail view (issue #520)', () => {
  render(<App />);

  // Open Songs tab and select a song to reveal its detail view
  fireEvent.click(screen.getByRole('button', { name: 'Navigate to Songs' }));
  fireEvent.click(screen.getByText('Somewhere Over the Rainbow'));
  expect(screen.getByText(/Back to Songs/)).toBeTruthy();

  // Switch to Tuner, then back to Songs
  fireEvent.click(screen.getByRole('button', { name: 'Navigate to Tuner' }));
  fireEvent.click(screen.getByRole('button', { name: 'Navigate to Songs' }));

  // Back on Songs: library list should be shown, not the detail view
  expect(screen.queryByText(/Back to Songs/)).toBeNull();
  expect(screen.getAllByText('Somewhere Over the Rainbow').length).toBeGreaterThan(0);
});

// Regression guard for issue #723: the document title must be plain text
// (no emojis) so screen readers announce a clean title instead of
// "Guitar Musical Notes Guitar & Ukulele Learning App".
// The title is defined in public/index.html, so assert against that source.
test('document title contains no emojis (issue #723)', () => {
  const html = fs.readFileSync(path.resolve(__dirname, '../../public/index.html'), 'utf8');
  const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/);
  const title = titleMatch ? titleMatch[1] : '';
  expect(title).not.toContain('🐴');
  expect(title).not.toContain('🎸');
  expect(title).not.toContain('🎵');
  expect(title).toBe('Guitar & Ukulele Learning App');
});

// Regression guard for issue #747: when the ErrorBoundary recovers (Try
// Again) the App remounts, so the active tab must be persisted in storage
// and restored instead of always defaulting back to the Tuner.
test('restores the active tab after App remounts (issue #747)', () => {
  const { rerender } = render(<App />);
  // Switch to the Songs tab and persist it.
  fireEvent.click(screen.getByRole('button', { name: 'Navigate to Songs' }));
  expect(screen.getAllByText('Somewhere Over the Rainbow').length).toBeGreaterThan(0);
  // Simulate ErrorBoundary recovery: App remounts with a new key. The active
  // tab must be restored (Songs), not reset to the default Tuner.
  rerender(<App key="remounted" />);
  expect(screen.getAllByText('Somewhere Over the Rainbow').length).toBeGreaterThan(0);
  const tunerBtn = screen.getByRole('button', { name: 'Navigate to Tuner' });
  expect(tunerBtn.getAttribute('aria-current')).not.toBe('page');
  const songsBtn = screen.getByRole('button', { name: 'Navigate to Songs' });
  expect(songsBtn.getAttribute('aria-current')).toBe('page');
});

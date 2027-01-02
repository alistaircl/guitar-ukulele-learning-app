import { render, fireEvent, screen, waitFor } from '@testing-library/react';
import SongLibrary from '../components/SongLibrary';
import { PRACTICE_SONGS } from '../components/PracticeMode';
import { getChordByInstrument } from '../data/chords';
import { ToastProvider } from '../components/Toast';

test('renders SongLibrary with song cards', () => {
  render(<SongLibrary />);
  const cards = document.querySelectorAll('.song-card');
  console.log('SONG_CARD_COUNT=' + cards.length);
  const titles = Array.from(document.querySelectorAll('.song-title')).map(el => el.textContent);
  console.log('TITLES=' + JSON.stringify(titles));
  expect(cards.length).toBeGreaterThan(0);
});

// Regression guard for issue #480: searching the Song Library filters the
// displayed songs to those matching title or artist.
// Also covers issue #588 (Song Library text search doesn't filter results).
test('song library search filters results', () => {
  render(<SongLibrary />);
  const input = screen.getByPlaceholderText(/Search by title or artist/);
  fireEvent.change(input, { target: { value: 'Rainbow' } });
  expect(screen.getByText('Somewhere Over the Rainbow')).toBeTruthy();
  expect(screen.queryByText('You Are My Sunshine')).toBeNull();
});

// Regression guard for issue #516: filtering by difficulty shows only songs
// of the selected difficulty (Beginner songs are excluded).
// Also covers issue #591 (Song Library difficulty/key filters don't filter).
test('difficulty filter filters results (issue #516)', () => {
  localStorage.clear();
  render(<SongLibrary />);
  const select = screen.getByLabelText(/Filter by difficulty/);
  fireEvent.change(select, { target: { value: 'Intermediate' } });
  expect(screen.getByText('House of Gold')).toBeTruthy();
  expect(screen.getByText('Stand By Me')).toBeTruthy();
  expect(screen.queryByText('Somewhere Over the Rainbow')).toBeNull();
});

// Regression guard for issue #517: filtering by key shows only songs in the
// selected key (songs in other keys are excluded).
// Also covers issue #591 (Song Library difficulty/key filters don't filter).
test('key filter filters results (issue #517)', () => {
  localStorage.clear();
  render(<SongLibrary />);
  const select = screen.getByLabelText(/Filter by key/);
  fireEvent.change(select, { target: { value: 'G' } });
  expect(screen.getByText('House of Gold')).toBeTruthy();
  expect(screen.getByText('Thinking Out Loud')).toBeTruthy();
  expect(screen.queryByText('Somewhere Over the Rainbow')).toBeNull();
});

// Regression guard for issue #487: every chord used in a practice song must
// resolve to a diagram in the chord library (ukulele or guitar) so the Song
// Detail view never renders "Diagram not in library".
test('all practice-song chords resolve to a chord-library diagram', () => {
  const missing = [];
  for (const song of PRACTICE_SONGS) {
    for (const name of song.chords) {
      if (!getChordByInstrument(name, 'ukulele') && !getChordByInstrument(name, 'guitar')) {
        missing.push(`${song.title}: ${name}`);
      }
    }
  }
  expect(missing).toEqual([]);
});

// Regression guard for issue #670: Song Library filters must actually
// filter the displayed song list (difficulty + key combined).
test('combined difficulty + key filter filters results (issue #670)', () => {
  localStorage.clear();
  render(<SongLibrary />);
  // Select Intermediate difficulty AND key G: should show Thinking Out Loud
  // (Intermediate, key G) but not House of Gold (Intermediate, key G? actually
  // House of Gold is key G too). Let's use Beginner + key C:
  // Somewhere Over the Rainbow is Beginner, key C. Let It Be is Beginner, key C.
  const difficultySelect = screen.getByLabelText(/Filter by difficulty/);
  fireEvent.change(difficultySelect, { target: { value: 'Beginner' } });
  expect(screen.getByText('Somewhere Over the Rainbow')).toBeTruthy();
  expect(screen.getByText('You Are My Sunshine')).toBeTruthy();
  expect(screen.getByText('Let It Be')).toBeTruthy();
  expect(screen.queryByText('House of Gold')).toBeNull();

  // Now also filter by key C: still shows Beginner songs in key C
  const keySelect = screen.getByLabelText(/Filter by key/);
  fireEvent.change(keySelect, { target: { value: 'C' } });
  expect(screen.getByText('Somewhere Over the Rainbow')).toBeTruthy();
  expect(screen.getByText('Let It Be')).toBeTruthy();
  // You Are My Sunshine is key C too, beginner
  expect(screen.getByText('You Are My Sunshine')).toBeTruthy();
  // Sweet Caroline is key G, should be filtered out
  expect(screen.queryByText('Sweet Caroline')).toBeNull();
});

// Regression guard for issue #839: corrupted song-filters localStorage is
// detected, the user is notified via toast, and filters reset to defaults.
test('corrupted song-filters storage notifies the user and resets (issue #839)', async () => {
  const key = 'guitar-ukulele-song-filters';
  localStorage.setItem(key, '{not valid json');
  try {
    render(
      <ToastProvider>
        <SongLibrary />
      </ToastProvider>
    );
    await waitFor(() =>
      expect(screen.getByText(/corrupted and have been reset/i)).toBeTruthy()
    );
  } finally {
    localStorage.removeItem(key);
  }
});

import { render, fireEvent, waitFor, screen, act } from '@testing-library/react';
import PracticeMode from '../components/PracticeMode';
import { ToastProvider } from '../components/Toast';

// Mock AudioContext so chord playback does not throw in jsdom, which has no
// Web Audio API. Practice mode must keep working (timer + streak/countdown)
// even when audio is unavailable (issues #155, #206, #387).
global.AudioContext = class {
  constructor() {
    this.state = 'running';
    this.destination = {};
  }
  resume() {
    return Promise.resolve();
  }
  createOscillator() {
    return {
      connect: () => {},
      type: '',
      frequency: { value: 0 },
      start: () => {},
      stop: () => {},
    };
  }
  createGain() {
    return {
      connect: () => {},
      gain: {
        setValueAtTime: () => {},
        exponentialRampToValueAtTime: () => {},
      },
    };
  }
  close() {
    return Promise.resolve();
  }
};

test('renders PracticeMode without crashing', () => {
  render(<PracticeMode />);
});

test('streak resets to 0 on Missed instead of decrementing (issue #388)', () => {
  const { getByText, getByLabelText } = render(<PracticeMode />);
  const gotIt = getByLabelText('Mark as correct');
  const missed = getByLabelText('Mark as missed');

  // Two correct lines -> streak 2
  fireEvent.click(gotIt);
  fireEvent.click(gotIt);
  expect(getByText('🔥 2')).toBeDefined();

  // One miss -> streak resets to 0 (not 1)
  fireEvent.click(missed);
  expect(getByText('🔥 0')).toBeDefined();
});

test('Start begins the countdown even when AudioContext.resume() never resolves (issue #387)', async () => {
  // Simulate a browser/device where resume() stays pending (no audio output,
  // strict autoplay). The countdown must still start — audio is optional.
  const NeverResumingAudioContext = class {
    constructor() {
      this.state = 'suspended';
      this.destination = {};
    }
    resume() {
      return new Promise(() => {}); // never resolves
    }
    createOscillator() {
      return {
        connect: () => {},
        type: '',
        frequency: { value: 0 },
        start: () => {},
        stop: () => {},
      };
    }
    createGain() {
      return {
        connect: () => {},
        gain: {
          setValueAtTime: () => {},
          exponentialRampToValueAtTime: () => {},
        },
      };
    }
    close() {
      return Promise.resolve();
    }
  };
  const OriginalAudioContext = global.AudioContext;
  global.AudioContext = NeverResumingAudioContext;

  try {
    const { getByText } = render(<PracticeMode />);
    fireEvent.click(getByText('▶ Start'));

    // Countdown overlay appears immediately; it is not blocked behind resume()
    await waitFor(() => expect(getByText('3')).toBeDefined(), { timeout: 5000 });
  } finally {
    global.AudioContext = OriginalAudioContext;
  }
});

// Regression guard for issue #458: clicking Start initiates a practice session
// (countdown begins and the Start button gives way to playback controls).
// Also covers issue #592 (Practice mode control buttons have no visible effect).
test('Start button initiates a practice session', async () => {
  const { getByText, queryByText } = render(<PracticeMode />);
  fireEvent.click(getByText('▶ Start'));
  // Countdown begins: Start button gives way to playback controls once the
  // countdown is underway. Key off Start disappearing rather than bare '3'
  // text, since the chord diagram now also renders while not playing
  // (issue #728) and its finger dots emit digits too.
  await waitFor(() => expect(queryByText('▶ Start')).toBeNull(), { timeout: 5000 });
});

// Regression guard for issue #536: Reset requires explicit confirmation
// before clearing saved practice progress for all songs.
test('Reset requires confirmation before clearing all progress (issue #536)', () => {
  localStorage.clear();
  const { getByText, queryByText } = render(<PracticeMode />);

  // First click opens the confirmation instead of resetting immediately
  fireEvent.click(getByText('Reset All Progress'));
  expect(queryByText('Reset All Progress')).toBeNull();
  expect(getByText(/cannot be undone/i)).toBeTruthy();

  // Cancel aborts the reset
  fireEvent.click(getByText('Cancel'));
  expect(queryByText(/cannot be undone/i)).toBeNull();
  expect(getByText('Reset All Progress')).toBeTruthy();

  // Confirm performs the reset and surfaces an info message
  fireEvent.click(getByText('Reset All Progress'));
  fireEvent.click(getByText('Confirm Reset'));
  expect(getByText(/Progress reset for all songs/i)).toBeTruthy();
});

// Regression guard for issue #519: clicking Next during playback should
// advance to the next line and KEEP the session going, not reset it back to
// the Start screen (which happens when goToLine stops playback and
// beginPlayback restarts from index 0).
// Also covers issue #592 (Practice mode control buttons have no visible effect).
test('Next button advances to next line without resetting the session (issue #519)', async () => {
  const { getByText, queryByText } = render(<PracticeMode />);
  fireEvent.click(getByText('▶ Start'));
  // Wait for playback to genuinely begin: Start button gone AND the chord
  // diagram rendering (only shown while isPlaying is true).
  await waitFor(() => expect(queryByText('▶ Start')).toBeNull(), { timeout: 8000 });
  await waitFor(() => expect(screen.queryByRole('img', { name: /Chord diagram for/ })).toBeTruthy(), { timeout: 8000 });
  fireEvent.click(getByText('Next →'));
  // Session must NOT reset: Start button stays gone (isPlaying stays true)
  expect(queryByText('▶ Start')).toBeNull();
  // The line counter should have advanced past the line that was playing
  await waitFor(() => expect(screen.queryByText(/\d \//)).toBeTruthy(), { timeout: 5000 });
});

// Regression guard for issue #600: clicking Start begins the practice session
// (countdown runs and chord playback/highlighting starts for the selected song).
test('Start button starts the practice session (issue #600)', async () => {
  const { getByText, queryByText } = render(<PracticeMode />);
  fireEvent.click(getByText('▶ Start'));
  // Countdown begins -> Start gives way to playback controls. Key off Start
  // disappearing rather than bare '3' text, since finger numbers in the chord
  // diagram (now rendered while not playing, issue #728) also emit digits.
  await waitFor(() => expect(queryByText('▶ Start')).toBeNull(), { timeout: 5000 });
  // Playback begins: current chord diagram is rendered
  await waitFor(() => expect(screen.queryByRole('img', { name: /Chord diagram for/ })).toBeTruthy(), { timeout: 8000 });
});

// Regression guard for issue #671: selecting a different song from the
// Practice mode dropdown updates the displayed song (chords, lyrics, BPM).
test('song selector dropdown changes the displayed song (issue #671)', () => {
  const { getByText, getByLabelText, queryByText } = render(<PracticeMode />);

  // Default song is Somewhere Over the Rainbow (id: 1, BPM 66)
  expect(getByText(/66 BPM/)).toBeTruthy();
  expect(queryByText('79 BPM')).toBeNull(); // Thinking Out Loud not shown

  // Select 'Thinking Out Loud' from the dropdown
  const selector = getByLabelText(/Select song to practice/);
  fireEvent.change(selector, { target: { value: '7' } });

  // Displayed song should now be Thinking Out Loud (id: 7, BPM 79)
  expect(getByText(/79 BPM/)).toBeTruthy();
  expect(queryByText(/66 BPM/)).toBeNull();
  // Lyrics should reflect the new song (verse appears at least once)
  expect(
    screen.getAllByText("When your legs don't work like they used to before").length
  ).toBeGreaterThanOrEqual(1);
});

// Regression guard for issue #727: Practice Mode has an instrument toggle
// button so users can switch guitar/ukulele without leaving the tab.
test('instrument toggle requests guitar/ukulele switch (issue #727)', () => {
  const setInstrument = jest.fn();
  const { getByRole } = render(<PracticeMode instrument="ukulele" setInstrument={setInstrument} />);
  const toggle = getByRole('button', { name: /Current instrument: ukulele/ });
  expect(toggle).toBeTruthy();
  fireEvent.click(toggle);
  expect(setInstrument).toHaveBeenCalledWith('guitar');
});

// Regression guard for issue #827: when the browser's autoplay policy blocks
// the AudioContext, clicking "Play chord sound" must surface a clear error
// toast instead of failing silently, and the button should indicate audio is
// unavailable once a playback attempt has failed.
test('Play chord sound shows a clear toast when AudioContext is blocked by autoplay policy (issue #827)', async () => {
  const originalAudioContext = window.AudioContext;
  const originalWebkitAudioContext = window.webkitAudioContext;
  window.AudioContext = undefined;
  window.webkitAudioContext = undefined;
  try {
    render(
      <ToastProvider>
        <PracticeMode />
      </ToastProvider>
    );
    const playButton = screen.getByRole('button', { name: /Play chord sound/ });
    expect(playButton).toBeTruthy();
    expect(playButton.disabled).toBe(false);

    fireEvent.click(playButton);
    await act(async () => {});

    // A user-visible toast explains the autoplay block and how to recover.
    expect(screen.getByText(/autoplay policy is blocking audio/i)).toBeTruthy();
    // The button is disabled after the failed attempt so the user can't keep
    // clicking a control that cannot produce sound.
    expect(playButton.disabled).toBe(true);
  } finally {
    window.AudioContext = originalAudioContext;
    window.webkitAudioContext = originalWebkitAudioContext;
  }
});

// Regression guard for issue #839: corrupted practice-progress localStorage
// is detected, the user is notified via toast, and progress resets to defaults.
test('corrupted practice-progress storage notifies the user and resets (issue #839)', async () => {
  const { PRACTICE_SONGS } = require('../components/PracticeMode');
  const songId = PRACTICE_SONGS[0].id;
  const key = `practice-progress-${songId}`;
  localStorage.setItem(key, '{not valid json');
  try {
    render(
      <ToastProvider>
        <PracticeMode />
      </ToastProvider>
    );
    await waitFor(() =>
      expect(screen.getByText(/corrupted and has been reset/i)).toBeTruthy()
    );
  } finally {
    localStorage.removeItem(key);
  }
});

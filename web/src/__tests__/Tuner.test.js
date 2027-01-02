
import { render, fireEvent, screen, act, waitFor } from '@testing-library/react';
import Tuner from '../components/Tuner';

test('renders Tuner without crashing', () => {
  render(<Tuner />);
  // We can add more specific assertions here
});

test('shows an error message when microphone permission is denied (issue #486)', async () => {
  const originalAudioContext = window.AudioContext;
  const originalMediaDevices = navigator.mediaDevices;
  // Mock an available AudioContext so startTuner proceeds to getUserMedia
  window.AudioContext = class {
    constructor() { this.state = 'running'; }
  };
  navigator.mediaDevices = {
    getUserMedia: jest.fn(() => {
      const err = new Error('Permission denied');
      err.name = 'NotAllowedError';
      return Promise.reject(err);
    }),
  };
  try {
    render(<Tuner />);
    fireEvent.click(screen.getByText('Start'));
    // Flush the async getUserMedia rejection + React re-render
    await act(async () => {});
    expect(screen.getByText(/Microphone access denied/i)).toBeTruthy();
  } finally {
    window.AudioContext = originalAudioContext;
    navigator.mediaDevices = originalMediaDevices;
  }
});

// Regression guard for issue #729: a 'No microphone found' (NotFoundError)
// error shows a 'Retry microphone access' button so users can retry after
// connecting a microphone.
test('shows a retry button when no microphone is found (issue #729)', async () => {
  const originalAudioContext = window.AudioContext;
  const originalMediaDevices = navigator.mediaDevices;
  window.AudioContext = class {
    constructor() { this.state = 'running'; }
  };
  navigator.mediaDevices = {
    getUserMedia: jest.fn(() => {
      const err = new Error('No microphone found');
      err.name = 'NotFoundError';
      return Promise.reject(err);
    }),
  };
  try {
    render(<Tuner />);
    fireEvent.click(screen.getByText('Start'));
    await act(async () => {});
    expect(screen.getByText(/No microphone found/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Retry microphone access/i })).toBeTruthy();
  } finally {
    window.AudioContext = originalAudioContext;
    navigator.mediaDevices = originalMediaDevices;
  }
});

// Regression guard for issue #538: starting the tuner shows a loading state
// (and disables Start) while microphone permission and the audio context are
// being initialized, instead of leaving the user with no feedback.
test('shows a loading state while tuner microphone access initializes (issue #538)', async () => {
  const originalAudioContext = window.AudioContext;
  const originalMediaDevices = navigator.mediaDevices;
  let resolveStream;
  window.AudioContext = class {
    constructor() {
      this.state = 'running';
    }
    createAnalyser() {
      return {
        fftSize: 0,
        getFloatTimeDomainData: () => {},
        connect: () => {},
      };
    }
    createMediaStreamSource() {
      return { connect: () => {} };
    }
    close() {
      return Promise.resolve();
    }
  };
  navigator.mediaDevices = {
    getUserMedia: jest.fn(() => new Promise((resolve) => { resolveStream = resolve; })),
  };

  try {
    const { getByText, getByRole } = render(<Tuner />);
    fireEvent.click(getByText('Start'));

    // Loading state appears immediately and Start is disabled while in flight
    await waitFor(() => expect(getByText(/Requesting microphone access/i)).toBeTruthy());
    expect(getByRole('button', { name: /Start/ }).disabled).toBe(true);

    // Grant microphone access -> calibration completes -> Listening
    resolveStream({ getTracks: () => [] });
    await act(async () => {});
    await waitFor(() => expect(getByText(/Listening/i)).toBeTruthy());
    expect(getByText('Stop').disabled).toBe(false);

    fireEvent.click(getByText('Stop'));
    await act(async () => {});
  } finally {
    window.AudioContext = originalAudioContext;
    navigator.mediaDevices = originalMediaDevices;
  }
});

// Regression guard for issue #599: clicking 'Start' activates the tuner
// (the button becomes 'Stop' and the display begins listening).
test('Start button activates the tuner (issue #599)', async () => {
  const originalAudioContext = window.AudioContext;
  const originalMediaDevices = navigator.mediaDevices;
  let resolveStream;
  window.AudioContext = class {
    constructor() { this.state = 'running'; }
    createAnalyser() {
      return { fftSize: 0, getFloatTimeDomainData: () => {}, connect: () => {} };
    }
    createMediaStreamSource() { return { connect: () => {} }; }
    close() { return Promise.resolve(); }
  };
  navigator.mediaDevices = {
    getUserMedia: jest.fn(() => new Promise((resolve) => { resolveStream = resolve; })),
  };
  try {
    const { getByText, getByRole } = render(<Tuner />);
    fireEvent.click(getByText('Start'));
    // Tuner begins initializing microphone access
    await waitFor(() => expect(getByText(/Requesting microphone access/i)).toBeTruthy(), { timeout: 5000 });
    // Grant microphone access so getUserMedia resolves
    resolveStream({ getTracks: () => [] });
    await act(async () => {});
    await waitFor(() => expect(getByText(/Listening/i)).toBeTruthy(), { timeout: 5000 });
    expect(getByRole('button', { name: /Stop/ })).toBeTruthy();
  } finally {
    window.AudioContext = originalAudioContext;
    navigator.mediaDevices = originalMediaDevices;
  }
});

// Regression guard for issue #828: reference tone buttons are disabled
// (and visually dimmed) when the Web Audio API is unavailable, instead of
// showing an error only after the user clicks them.
test('reference tone buttons are disabled when Web Audio API is unavailable (issue #828)', () => {
  const originalAudioContext = window.AudioContext;
  const originalWebkit = window.webkitAudioContext;
  window.AudioContext = undefined;
  window.webkitAudioContext = undefined;
  try {
    render(<Tuner />);
    // Select a tuning to reveal its reference-tone buttons
    fireEvent.click(screen.getByRole('button', { name: /Standard \(GCEA\) tuning/i }));
    const toneButtons = screen.getAllByRole('button', { name: /Play reference tone for /i });
    expect(toneButtons.length).toBeGreaterThan(0);
    toneButtons.forEach((btn) => {
      expect(btn.disabled).toBe(true);
    });
  } finally {
    window.AudioContext = originalAudioContext;
    window.webkitAudioContext = originalWebkit;
  }
});

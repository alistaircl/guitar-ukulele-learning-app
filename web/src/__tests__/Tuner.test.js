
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
    createAnalyser() { return { fftSize: 0, getFloatTimeDomainData: () => {}, connect: () => {} }; }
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

// Regression guard for issue #746: stopping the tuner (and re-starting /
// stopping again) must not throw "Cannot close a closed AudioContext".
// close() is guarded against an already-closed context so the ErrorBoundary
// is never triggered by AudioContext teardown.
test('stopping and re-starting the tuner does not throw (issue #746)', async () => {
  const originalAudioContext = window.AudioContext;
  const originalMediaDevices = navigator.mediaDevices;
  let resolveStream;
  window.AudioContext = class {
    constructor() { this.state = 'running'; }
    createAnalyser() { return { fftSize: 0, getFloatTimeDomainData: () => {}, connect: () => {} }; }
    createMediaStreamSource() { return { connect: () => {} }; }
    close() { return Promise.resolve(); }
  };
  navigator.mediaDevices = {
    getUserMedia: jest.fn(() => new Promise((resolve) => { resolveStream = resolve; })),
  };
  const errors = [];
  const originalError = console.error;
  console.error = (...args) => { errors.push(args); };
  try {
    const { getByText } = render(<Tuner />);
    for (let cycle = 0; cycle < 2; cycle++) {
      fireEvent.click(getByText('Start'));
      resolveStream({ getTracks: () => [] });
      await waitFor(() => expect(getByText(/Listening/i)).toBeTruthy(), { timeout: 5000 });
      fireEvent.click(getByText('Stop'));
      await act(async () => {});
      expect(getByText('Press Start to begin')).toBeTruthy();
    }
    // No React/AudioContext teardown errors may have been logged.
    const teardownErrors = errors.filter(([msg]) =>
      typeof msg === 'string' && (msg.includes('closed') || msg.includes('InvalidStateError'))
    );
    expect(teardownErrors).toEqual([]);
  } finally {
    console.error = originalError;
    window.AudioContext = originalAudioContext;
    navigator.mediaDevices = originalMediaDevices;
  }
});

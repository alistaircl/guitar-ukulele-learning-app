import React, { useState, useEffect, useRef } from 'react';
import { safeStorageGet, safeStorageSet } from '../utils/safeStorage';
import { useToast } from './Toast';

const TUNINGS = {
  // Ukulele tunings
  'G4 C4 E4 A4': { name: 'Standard (GCEA)', instrument: 'ukulele', notes: ['G4', 'C4', 'E4', 'A4'], freq: [392, 261.63, 329.63, 440] },
  'G3 C4 E4 A4': { name: 'Low G (GCEA)', instrument: 'ukulele', notes: ['G3', 'C4', 'E4', 'A4'], freq: [196.0, 261.63, 329.63, 440] },
  'D3 G3 B3 E4': { name: 'Baritone (DGBE)', instrument: 'ukulele', notes: ['D3', 'G3', 'B3', 'E4'], freq: [146.83, 196, 246.94, 329.63] },
  // Guitar tunings
  'E2 A2 D3 G3 B3 E4': { name: 'Standard (EADGBE)', instrument: 'guitar', notes: ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'], freq: [82.41, 110.0, 146.83, 196.0, 246.94, 329.63] },
  'D2 A2 D3 G3 B3 E4': { name: 'Drop D (DADGBE)', instrument: 'guitar', notes: ['D2', 'A2', 'D3', 'G3', 'B3', 'E4'], freq: [73.42, 110.0, 146.83, 196.0, 246.94, 329.63] },
  'D2 A2 D3 G3 A3 D4': { name: 'DADGAD', instrument: 'guitar', notes: ['D2', 'A2', 'D3', 'G3', 'A3', 'D4'], freq: [73.42, 110.0, 146.83, 196.0, 220.0, 293.66] },
  'D2 G2 D3 G3 B3 D4': { name: 'Open G (DGDGBD)', instrument: 'guitar', notes: ['D2', 'G2', 'D3', 'G3', 'B3', 'D4'], freq: [73.42, 98.0, 146.83, 196.0, 246.94, 293.66] },
  'D2 A2 D3 F#3 A3 D4': { name: 'Open D (DADF#AD)', instrument: 'guitar', notes: ['D2', 'A2', 'D3', 'F#3', 'A3', 'D4'], freq: [73.42, 110.0, 146.83, 185.0, 220.0, 293.66] },
  'D#2 G#2 D#3 G#3 A#3 D#4': { name: 'Half-step down (Eb Ab Db Gb Bb Eb)', instrument: 'guitar', notes: ['D#2', 'G#2', 'C#3', 'F#3', 'A#3', 'D#4'], freq: [77.78, 103.83, 138.59, 185.0, 233.08, 311.13] },
};

// Map instrument -> ordered list of tuning keys, so the selector can render
// only the tunings for the active instrument (issue #187).
const TUNINGS_BY_INSTRUMENT = Object.keys(TUNINGS).reduce((acc, key) => {
  const inst = TUNINGS[key].instrument;
  if (!acc[inst]) acc[inst] = [];
  acc[inst].push(key);
  return acc;
}, {});

// Single shared instrument preference key so Tuner, Chord Library and Song
// Detail all reflect one instrument choice (issue #370).
const INSTRUMENT_PREFERENCE_KEY = 'guitar-ukulele-instrument';
// Per-instrument tuning preference keys
const tuningStorageKey = (instrument) => `${instrument}-tuner-tuning`;

const NOTE_FREQ_MAP = {
  // Lower octaves needed for guitar tunings (low E2 = 82.41 Hz, A2 = 110 Hz).
  // Without these, getNearestNote() would silently misidentify low guitar
  // strings by matching them to the nearest higher note (issue #187).
  'C2': 65.41, 'C#2': 69.30, 'D2': 73.42, 'D#2': 77.78, 'E2': 82.41, 'F2': 87.31, 'F#2': 92.50, 'G2': 98.0, 'G#2': 103.83, 'A2': 110.0, 'A#2': 116.54, 'B2': 123.47,
  'C3': 130.81, 'C#3': 138.59, 'D3': 146.83, 'D#3': 155.56, 'E3': 164.81, 'F3': 174.61, 'F#3': 185.0, 'G3': 196.0, 'G#3': 207.65, 'A3': 220.0, 'A#3': 233.08, 'B3': 246.94,
  'C4': 261.63, 'C#4': 277.18, 'D4': 293.66, 'D#4': 311.13, 'E4': 329.63, 'F4': 349.23, 'F#4': 369.99, 'G4': 392.0, 'G#4': 415.3, 'A4': 440.0, 'A#4': 466.16, 'B4': 493.88,
  'C5': 523.25, 'C#5': 554.37, 'D5': 587.33, 'D#5': 622.25, 'E5': 659.26, 'F5': 698.46, 'F#5': 739.99, 'G5': 783.99, 'G#5': 830.61, 'A5': 880.0, 'A#5': 932.33, 'B5': 987.77,
  'C6': 1046.5, 'C#6': 1108.73, 'D6': 1174.66, 'D#6': 1244.51, 'E6': 1318.51, 'F6': 1396.91, 'F#6': 1479.98, 'G6': 1567.98, 'G#6': 1661.22, 'A6': 1760.0, 'A#6': 1864.66, 'B6': 1975.53,
  // Flat (enharmonic) equivalents at the same pitch so the tuner can show both
  // spellings of black keys (issue #635).
  'Db2': 69.30, 'Eb2': 77.78, 'Gb2': 92.50, 'Ab2': 103.83, 'Bb2': 116.54,
  'Db3': 138.59, 'Eb3': 155.56, 'Gb3': 185.0, 'Ab3': 207.65, 'Bb3': 233.08,
  'Db4': 277.18, 'Eb4': 311.13, 'Gb4': 369.99, 'Ab4': 415.3, 'Bb4': 466.16,
  'Db5': 554.37, 'Eb5': 622.25, 'Gb5': 739.99, 'Ab5': 830.61, 'Bb5': 932.33,
  'Db6': 1108.73, 'Eb6': 1244.51, 'Gb6': 1479.98, 'Ab6': 1661.22, 'Bb6': 1864.66,
};

function getNearestNote(freq) {
  let nearest = '?';
  let minDiff = Infinity;
  let signedDiff = 0;
  let targetFreq = 0;
  for (const [note, f] of Object.entries(NOTE_FREQ_MAP)) {
    const diff = Math.abs(freq - f);
    if (diff < minDiff) {
      minDiff = diff;
      nearest = note;
      signedDiff = freq - f;
      targetFreq = f;
    }
  }
  // Calculate cents: 1200 * log2(detectedFreq / targetFreq)
  const cents = (targetFreq > 0 && freq > 0 && isFinite(freq) && isFinite(targetFreq))
    ? Math.round(1200 * Math.log2(freq / targetFreq))
    : 0;
  // Collect enharmonic equivalents (same pitch, different spelling) so the
  // display can show both, e.g. "C#4/Db4" (issue #635).
  const enharmonics = [];
  for (const [note, f] of Object.entries(NOTE_FREQ_MAP)) {
    if (f === targetFreq && note !== nearest) {
      enharmonics.push(note);
    }
  }
  const noteLabel = enharmonics.length > 0 ? `${nearest}/${enharmonics[0]}` : nearest;
  return { note: nearest, noteLabel, diff: signedDiff, freq, targetFreq, cents };
}

function Tuner({ instrument: instrumentProp, setInstrument: setInstrumentProp } = {}) {
  const { add: addToast } = useToast();
  // Active instrument — persisted across sessions via the safe storage helpers.
  // Defaults to ukulele to stay backwards-compatible with existing users.
  const [instrument, setInstrument] = useState(() => {
    const { value: saved, error } = safeStorageGet(INSTRUMENT_PREFERENCE_KEY);
    if (error) {
      addToast(`Unable to read your saved instrument preference: ${error.message}`);
    }
    if (saved === 'guitar' || saved === 'ukulele') {
      return saved;
    }
    // Backwards compatibility: migrate the old single localStorage key so users
    // who previously selected a guitar tuning under `ukulele-tuner-tuning` keep
    // their choice when we split the keys by instrument.
    const { value: oldSaved, error: oldError } = safeStorageGet('ukulele-tuner-tuning');
    if (oldError) {
      addToast(`Unable to read your saved tuner tuning: ${oldError.message}`);
    }
    if (oldSaved && TUNINGS[oldSaved] && TUNINGS[oldSaved].instrument === 'guitar') {
      return 'guitar';
    }
    return 'ukulele';
  });
  // When a parent (App) supplies the instrument prop, this component is
  // controlled by it so Tuner, Chord Library and Song Detail stay in sync
  // (issue #370). Otherwise fall back to the persisted preference.
  const activeInstrument = instrumentProp !== undefined ? instrumentProp : instrument;
  const setActiveInstrument = (next) => {
    setInstrument(next);
    setInstrumentProp?.(next);
  };
  const [tuning, setTuning] = useState(() => {
    const inst = (() => {
      const { value: saved, error } = safeStorageGet(INSTRUMENT_PREFERENCE_KEY);
      if (error) {
        addToast(`Unable to read your saved instrument preference: ${error.message}`);
      }
      if (saved === 'guitar' || saved === 'ukulele') return saved;
      const { value: oldSaved, error: oldError } = safeStorageGet('ukulele-tuner-tuning');
      if (oldError) {
        addToast(`Unable to read your saved tuner tuning: ${oldError.message}`);
      }
      if (oldSaved && TUNINGS[oldSaved] && TUNINGS[oldSaved].instrument === 'guitar') return 'guitar';
      return 'ukulele';
    })();
    let saved = null;
    let readError = null;
    const { value: v1, error: e1 } = safeStorageGet(tuningStorageKey(inst));
    if (v1 !== null) {
      saved = v1;
    } else if (e1) {
      readError = e1;
    }
    const { value: v2, error: e2 } = safeStorageGet('ukulele-tuner-tuning');
    if (saved === null && v2 !== null) {
      saved = v2;
    } else if (e2 && !readError) {
      readError = e2;
    }
    if (readError) {
      addToast(`Unable to read your saved tuner tuning: ${readError.message}`);
    }
    if (saved && TUNINGS[saved] && TUNINGS[saved].instrument === inst) {
      return saved;
    }
    // Default to the first tuning of the active instrument
    return TUNINGS_BY_INSTRUMENT[inst][0];
  });
  const [isListening, setIsListening] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [detectedNote, setDetectedNote] = useState(null);
  const [error, setError] = useState(null);
  const [micPermissionDenied, setMicPermissionDenied] = useState(false);
  const [referenceToneError, setReferenceToneError] = useState(null);
  const [isCalibrating, setIsCalibrating] = useState(false);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);
  const referenceCtxRef = useRef(null); // Reused AudioContext for reference tones (issue #658)
  const silenceThresholdRef = useRef(0.01); // Default threshold, will be calibrated
  const [playingToneNote, setPlayingToneNote] = useState(null);

  const startTuner = async () => {
    // Check if AudioContext is supported
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) {
      setError('Your browser does not support the Web Audio API. This tuner requires a modern browser with audio capabilities.');
      return;
    }
    // Guard against double-clicks: don't start a new flow while one is in
    // flight or while the tuner is already listening.
    if (isListening || isStarting) return;

    setIsStarting(true);
    setError(null);
    // Declared outside try so error/cleanup paths can close a partially
    // initialized AudioContext instead of leaking it (issue #577).
    let audioCtx = null;
    setMicPermissionDenied(false);
    try {
      // Check if mediaDevices is available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        const error = new Error('Browser does not support microphone access.');
        error.name = 'NotSupportedError';
        throw error;
      }

      // getUserMedia() is the authoritative microphone check — it surfaces its
      // own clear error (NotFoundError) if no microphone is available, so we
      // proceed straight to it rather than gating on enumerateDevices() (which
      // can return an empty list in headless/restricted environments, issue #454).
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();

      // Ensure the AudioContext is active. Some browsers start it in 'suspended' state
      // and reject resume() under mobile Safari's strict autoplay policy. Wrap in its
      // own try/catch so a resume failure surfaces a clear, actionable message instead
      // of falling through to the generic catch block (issue #166).
      if (audioCtx.state === 'suspended') {
        try {
          await audioCtx.resume();
        } catch (resumeErr) {
          console.error('Failed to resume AudioContext for tuner:', resumeErr);
          // Clean up partial resources before surfacing the failure
          stream.getTracks().forEach(t => t.stop());
          // Close the AudioContext so we don't leak it when init fails (issue #577)
          audioCtx.close();
          audioCtx = null;
          throw new Error('Audio could not be initialized. Tap Start again to retry.');
        }
      }
      // Guard: refuse to start pitch detection on a suspended context, since the
      // analyser would never produce meaningful data and the user hears nothing.
      if (audioCtx.state !== 'running') {
        stream.getTracks().forEach(t => t.stop());
        // Close the AudioContext so we don't leak it when init fails (issue #577)
        audioCtx.close();
        audioCtx = null;
        throw new Error('Audio context could not be activated. Tap Start again to retry.');
      }

      audioCtxRef.current = audioCtx;
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 4096;
      analyserRef.current = analyser;
      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);
      setIsListening(true);
      setError(null);
      // Calibrate threshold before starting pitch detection
      await calibrateThreshold();
      detectPitch();
    } catch (err) {
      // Close a locally-created AudioContext that wasn't yet stored in the ref
      // (initialization failed partway through) to avoid leaking it (issue #577).
      if (audioCtx && audioCtxRef.current !== audioCtx) {
        audioCtx.close();
        audioCtx = null;
      }
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setError('Microphone access denied. Enable microphone permissions in your browser settings, then click Retry below.');
        setMicPermissionDenied(true);
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setError('No microphone found. Please connect a microphone, then click Retry below.');
        setMicPermissionDenied(true);
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        setError('Microphone is in use by another app or is not responding. Please close other apps, then click Retry below.');
        setMicPermissionDenied(true);
      } else if (err.name === 'NotSupportedError') {
        setError('Browser does not support microphone access. Please try a modern browser with microphone support.');
      } else {
        setError(`Microphone error: ${err.message || 'Unknown error'}. Please check your mic and click Retry below.`);
        setMicPermissionDenied(true);
      }
    } finally {
      // Always clear the starting flag, whether the flow succeeded or failed,
      // so the Start button re-enables and the loading state clears.
      setIsStarting(false);
    }
  };

  const stopTuner = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => {
        track.stop();
      });
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    setIsListening(false);
    setDetectedNote(null);
  };

  const playReferenceTone = async (freq, noteName) => {
    // Check if AudioContext is supported
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) {
      setReferenceToneError('Your browser does not support the Web Audio API.');
      return;
    }

    // Set visual feedback state before playing (issue #610)
    setPlayingToneNote(noteName);

    // Reuse a single AudioContext for reference tones instead of creating a new
    // one on every call (issue #658). This avoids resource waste and race
    // conditions when the user clicks multiple tones in rapid succession.
    let audioCtx = referenceCtxRef.current;
    if (!audioCtx) {
      audioCtx = new AudioContext();
      referenceCtxRef.current = audioCtx;
    }

    // AudioContexts start in 'suspended' state on most browsers and MUST be
    // resumed on a user gesture (the click that triggered this call) before any
    // scheduled audio is audible (issue #166). Reusing the context means resume
    // is only needed once; after that it stays running.
    if (audioCtx.state === 'suspended') {
      try {
        await audioCtx.resume();
      } catch (resumeErr) {
        console.error('Failed to resume AudioContext for reference tone:', resumeErr);
        setReferenceToneError('Could not start audio. Please interact with the page first, then try again.');
        return;
      }
    }

    // Even if resume() resolved without flipping state to 'running' (some
    // browsers do this), attempt playback anyway — the user gesture (click)
    // authorizes audio, and some contexts produce output despite the state.
    if (audioCtx.state !== 'running') {
      console.warn(
        'AudioContext is ' + audioCtx.state + ' (not "running"); attempting reference tone playback anyway.'
      );
    }

    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(freq, audioCtx.currentTime);

    gainNode.gain.setValueAtTime(0, audioCtx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.2, audioCtx.currentTime + 0.1);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 1);

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.start();
    oscillator.stop(audioCtx.currentTime + 1);

    // Let the visual feedback fade out once the tone finishes; keep the
    // AudioContext alive so the next tone plays immediately (issue #658).
    setTimeout(() => {
      setPlayingToneNote(null);
    }, 1100);
  };

  // Calibrate silence threshold by measuring ambient noise
  const calibrateThreshold = async () => {
    setIsCalibrating(true);
    const samples = [];
    const numSamples = 30; // ~500ms at 60fps
    
    for (let i = 0; i < numSamples; i++) {
      const buffer = new Float32Array(analyserRef.current.fftSize);
      analyserRef.current.getFloatTimeDomainData(buffer);
      
      let rms = 0;
      for (let j = 0; j < buffer.length; j++) {
        rms += buffer[j] * buffer[j];
      }
      rms = Math.sqrt(rms / buffer.length);
      samples.push(rms);
      
      await new Promise(resolve => setTimeout(resolve, 16)); // ~60fps
    }
    
    // Calculate average noise floor
    const avgNoise = samples.reduce((a, b) => a + b, 0) / samples.length;
    // Set threshold at 1.5x noise floor, with minimum floor of 0.005
    silenceThresholdRef.current = Math.max(0.005, avgNoise * 1.5);
    setIsCalibrating(false);
  };

  const autoCorrelate = (buffer, sampleRate) => {
    let SIZE = buffer.length;
    let rms = 0;
    for (let i = 0; i < SIZE; i++) {
      rms += buffer[i] * buffer[i];
    }
    rms = Math.sqrt(rms / SIZE);
    if (rms < silenceThresholdRef.current) return -1;

    let r1 = 0, r2 = SIZE - 1;
    const thresh = 0.2;
    for (let i = 0; i < SIZE / 2; i++) {
      if (Math.abs(buffer[i]) < thresh) {
        r1 = i;
        break;
      }
    }
    for (let i = 1; i < SIZE / 2; i++) {
      if (Math.abs(buffer[SIZE - i]) < thresh) {
        r2 = SIZE - i;
        break;
      }
    }

    const buf = buffer.slice(r1, r2);
    const c = new Array(buf.length).fill(0);
    for (let i = 0; i < buf.length; i++) {
      for (let j = 0; j < buf.length - i; j++) {
        c[i] = c[i] + buf[j] * buf[j + i];
      }
    }

    let d = 0;
    while (c[d] > c[d + 1]) d++;

    let maxVal = -1, maxPos = -1;
    for (let i = d; i < buf.length; i++) {
      if (c[i] > maxVal) {
        maxVal = c[i];
        maxPos = i;
      }
    }

    let T0 = maxPos;
    // Guard: T0 === 0 means no reliable periodic peak was found. Returning
    // sampleRate / T0 here would divide by zero (Infinity), and falling
    // through to the interpolation would access c[-1] (undefined). Return -1
    // so callers treat it as "no pitch detected" (issue #660).
    if (T0 < 1 || T0 >= buf.length - 1) return -1;

    // Interpolate for better accuracy
    let x1 = c[T0 - 1], x2 = c[T0], x3 = c[T0 + 1];
    let a = (x1 + x3 - 2 * x2) / 2;
    let b = (x3 - x1) / 2;
    if (a !== 0) {
      T0 = T0 - b / (2 * a);
    }

    return sampleRate / T0;
  };

  const detectPitch = () => {
    // Guard: if the AudioContext was torn down (e.g. user switched tabs while
    // the tuner was initializing), bail out instead of crashing on a null ref
    // (issue #672).
    if (!audioCtxRef.current || !analyserRef.current) return;
    const buffer = new Float32Array(analyserRef.current.fftSize);
    analyserRef.current.getFloatTimeDomainData(buffer);
    const freq = autoCorrelate(buffer, audioCtxRef.current.sampleRate);
    if (isFinite(freq) && freq > 50 && freq < 2000) {
      setDetectedNote(getNearestNote(freq));
    }
    rafRef.current = requestAnimationFrame(detectPitch);
  };

  // Cleanup on component unmount - ensures microphone is stopped when leaving Tuner tab
  useEffect(() => {
    return () => {
      stopTuner();
      // Close the reference-tone AudioContext on unmount (issue #658)
      if (referenceCtxRef.current) {
        referenceCtxRef.current.close();
        referenceCtxRef.current = null;
      }
    };
  }, []);

  // Save tuning preference to available storage when it changes (per instrument).
  // Only persist a tuning that is valid for the active instrument, so switching
  // instruments doesn't write a now-invalid tuning and then rewrite it once the
  // correction effect fixes it to a valid value (issue #581).
  useEffect(() => {
    if (!TUNINGS_BY_INSTRUMENT[activeInstrument].includes(tuning)) {
      return;
    }
    const result = safeStorageSet(tuningStorageKey(activeInstrument), tuning);
    if (!result.success) {
      addToast(`Unable to save your tuner tuning: ${result.error.message}`);
    }
  }, [tuning, activeInstrument, addToast]);

  // Ensure tuning is always valid for the currently displayed instrument.
  // If the stored tuning doesn't belong to activeInstrument (e.g. after an
  // instrument switch where the prop changed but local state hadn't caught up),
  // fall back to the first tuning of the active instrument. This guarantees
  // the active class / aria-pressed is only ever true for one button at a time
  // (issue #455).
  useEffect(() => {
    if (!TUNINGS_BY_INSTRUMENT[activeInstrument].includes(tuning)) {
      setTuning(TUNINGS_BY_INSTRUMENT[activeInstrument][0]);
    }
  }, [activeInstrument, tuning]);

  // Persist the active instrument so it survives refresh / revisit.
  // When parent-controlled (instrumentProp provided), the parent owns
  // persistence so we don't write here.
  useEffect(() => {
    if (instrumentProp !== undefined) {
      return;
    }
    const result = safeStorageSet(INSTRUMENT_PREFERENCE_KEY, instrument);
    if (!result.success) {
      addToast(`Unable to save your instrument preference: ${result.error.message}`);
    }
  }, [instrument, instrumentProp, addToast]);

  // Switch instrument, and restore that instrument's saved tuning if one
  // exists; otherwise fall back to the instrument's first tuning so the
  // selector never shows a tuning that doesn't belong to the active instrument.
  // Previously this always reset to the first tuning AND clobbered the saved
  // per-instrument preference (issue #416).
  const toggleInstrument = () => {
    const next = activeInstrument === 'ukulele' ? 'guitar' : 'ukulele';
    setActiveInstrument(next);
    const { value: saved } = safeStorageGet(tuningStorageKey(next));
    setTuning(saved && TUNINGS[saved] && TUNINGS[saved].instrument === next ? saved : TUNINGS_BY_INSTRUMENT[next][0]);
  };

  // Gauge uses a centered marker that moves left (flat) or right (sharp)
  // 50% = center (in tune), <50% = flat (left), >50% = sharp (right)
  // Uses cents for perceptually linear positioning (±50 cents = quarter tone)
  const maxCents = 50;
  const gaugePercent = detectedNote && detectedNote.note !== '?'
    ? Math.min(100, Math.max(0, 50 + (detectedNote.cents / maxCents) * 50))
    : 50;

  const gaugeColor = detectedNote && detectedNote.note !== '?'
    ? Math.abs(detectedNote.cents) < 5 ? 'in-tune' : detectedNote.cents > 0 ? 'sharp' : 'flat'
    : '';

  // Reference tones need the Web Audio API. Detect support up front so the
  // tone buttons can be disabled and clearly labeled instead of failing only
  // after the user clicks them (issue #828).
  const audioSupported = !!(window.AudioContext || window.webkitAudioContext);

  return (
    <div className="section tuner-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h2 className="section-title" style={{ margin: 0 }}>Tuner</h2>
        <button
          type="button"
          onClick={(e) => { e.preventDefault(); toggleInstrument(); }}
          className="control-btn"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.5rem 1rem',
            background: 'var(--bg-panel)',
            border: '2px solid var(--accent-primary)',
            borderRadius: '8px',
            color: 'var(--text-primary)',
            cursor: 'pointer',
            fontSize: '0.9rem',
            fontWeight: '600'
          }}
          aria-label={`Current instrument: ${activeInstrument}. Click to switch to ${activeInstrument === 'ukulele' ? 'guitar' : 'ukulele'}`}
        >
          {activeInstrument === 'ukulele' ? (
            <span style={{ fontSize: '1.2rem' }} aria-hidden="true">🎵</span>
          ) : (
            <span style={{ fontSize: '1.2rem' }} aria-hidden="true">🎸</span>
          )}
          {activeInstrument === 'ukulele' ? 'Ukulele' : 'Guitar'}<span style={{ fontSize: '0.8rem', opacity: 0.7, marginLeft: '0.25rem' }}> • current</span>
        </button>
      </div>
      {/* Start/Stop button — placed prominently below the header so it is
          the first action button users see, avoiding confusion with the
          instrument switch button above (issue #608). */}
      <div className="tuner-controls">
        <button type="button" className="control-btn" onClick={(e) => { e.preventDefault(); (isListening ? stopTuner : startTuner)(); }} disabled={isStarting} aria-label={isListening ? 'Stop tuner' : 'Start tuner'} style={{ fontSize: '1rem', padding: '0.6rem 1.5rem' }}>
          {isStarting ? (isCalibrating ? 'Calibrating…' : 'Starting…') : isListening ? 'Stop' : 'Start'}
        </button>
      </div>
      <div className="tuner-display">
        <div className="note-display">{detectedNote ? detectedNote.noteLabel || detectedNote.note : '—'}</div>
        <div className="frequency-display">{detectedNote ? `${detectedNote.freq.toFixed(1)} Hz` : '— Hz'}</div>
        <div className="cents-display">
          {detectedNote && detectedNote.note !== '?'
            ? `${detectedNote.cents > 0 ? '+' : ''}${detectedNote.cents}¢`
            : '—¢'}
        </div>
      </div>
      <div className="tuner-gauge">
        <div className="gauge-center-marker" />
        <div className={`gauge-indicator ${gaugeColor}`} style={{ left: `${gaugePercent}%` }} />
      </div>
      {detectedNote && detectedNote.note !== '?' && (
        <div className="gauge-text-indicator" aria-live="polite">
          {gaugeColor === 'flat' && '♭ Flat'}
          {gaugeColor === 'in-tune' && '♪ In Tune'}
          {gaugeColor === 'sharp' && '♯ Sharp'}
        </div>
      )}
      <div className="tuning-selector">
        {TUNINGS_BY_INSTRUMENT[activeInstrument].map(key => (
          <div key={key} className="tuning-option">
            <button type="button" className={`tuning-btn ${tuning === key ? 'active' : ''}`} onClick={() => setTuning(key)} aria-pressed={tuning === key} aria-label={`${TUNINGS[key].name} tuning${tuning === key ? ', selected' : ''}`}>
              {TUNINGS[key].name}
            </button>
            {tuning === key && (
              <div className="reference-tones">
                {TUNINGS[key].notes.map((note, idx) => (
                  <button
                    type="button"
                    key={note}
                    className={`tone-btn${playingToneNote === note ? ' playing' : ''}${!audioSupported ? ' disabled' : ''}`}
                    onClick={() => audioSupported && playReferenceTone(TUNINGS[key].freq[idx], note)}
                    disabled={!audioSupported}
                    aria-label={audioSupported
                      ? `Play reference tone for ${note}`
                      : `Reference tone for ${note} unavailable (Web Audio API not supported)`}
                    aria-pressed={playingToneNote === note}
                    style={{
                      background: playingToneNote === note ? 'var(--accent-primary)' : 'var(--bg-panel)',
                      color: playingToneNote === note ? 'white' : 'var(--text-primary)',
                      opacity: !audioSupported ? 0.5 : 1,
                      cursor: !audioSupported ? 'default' : 'pointer'
                    }}
                  >
                    {note}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      {referenceToneError && <div className="error-message">{referenceToneError}</div>}
      {isStarting && (
        <div className="loading" role="status" aria-live="polite" aria-label="Tuner is initializing — microphone access and audio context are being set up">
          <div className="spinner" aria-hidden="true" />
        </div>
      )}
      {error && (
        <div className="error-message">
          {error}
          {micPermissionDenied && (
            <>
              <button
                type="button"
                className="control-btn"
                onClick={(e) => {
                  e.preventDefault();
                  startTuner();
                }}
              >
                Retry microphone access
              </button>
              <p className="error-hint">
                In the meantime, use the reference tone buttons above to tune by ear.
              </p>
            </>
          )}
        </div>
      )}
      <div className={`tuner-status ${isListening ? 'listening' : 'stopped'}`} aria-live="polite">
        {isStarting ? (isCalibrating ? 'Calibrating…' : 'Requesting microphone access…') : isCalibrating ? 'Calibrating...' : isListening ? 'Listening...' : 'Press Start to begin'}
      </div>
    </div>
  );
}

export default Tuner;

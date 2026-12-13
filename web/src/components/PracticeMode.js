import React, { useState, useRef, useEffect, useCallback } from 'react';
import ChordDiagram from './ChordDiagram';
import { getChordByInstrument } from '../data/chords';
import { useToast } from './Toast';

// Issue #161: Persist practice progress (streak, totalCorrect) per song in
// localStorage so progress survives component unmount/remount (tab switches).
// Follows the existing localStorage pattern from ChordLibrary.js and Tuner.js.
const PRACTICE_PROGRESS_KEY = 'practice-progress';

const loadProgress = (songId) => {
  if (typeof localStorage === 'undefined') return null;
  try {
    const data = localStorage.getItem(`${PRACTICE_PROGRESS_KEY}-${songId}`);
    if (data) return JSON.parse(data);
  } catch (e) {
    // localStorage not available or parse error — silently degrade
  }
  return null;
};

const saveProgress = (songId, streak, totalCorrect) => {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(
      `${PRACTICE_PROGRESS_KEY}-${songId}`,
      JSON.stringify({ streak, totalCorrect })
    );
  } catch (e) {
    // localStorage not available or full — silently degrade
  }
};

const CHORD_FREQ = {
  // Major chords
  'C': [261.63, 329.63, 392.0],
  'D': [293.66, 369.99, 440.0],
  'E': [329.63, 415.3, 493.88],
  'F': [349.23, 440.0, 523.25],
  'F#': [369.99, 466.16, 554.37],
  'G': [392.0, 493.88, 587.33],
  'G#': [415.3, 523.25, 622.25],
  'A': [440.0, 554.37, 659.26],
  'B': [493.88, 622.25, 739.99],
  // Bb major: Bb3, D4, F4 (issue #350)
  'Bb': [233.08, 293.66, 349.23],
  // Minor chords
  'Am': [440.0, 523.25, 659.26],
  'Bm': [493.88, 587.33, 739.99],
  'Cm': [261.63, 311.13, 392.0],
  'Dm': [293.66, 349.23, 440.0],
  'Em': [329.63, 392.0, 493.88],
  'Fm': [349.23, 415.3, 523.25],
  'Gm': [392.0, 466.16, 587.33],
  'F#m': [369.99, 440.0, 554.37],
  'G#m': [415.3, 493.88, 622.25],
  // 7th chords
  'A7': [440.0, 554.37, 659.26, 783.99],
  'B7': [493.88, 622.25, 739.99, 880.0],
  'C7': [261.63, 329.63, 392.0, 466.16],
  'D7': [293.66, 369.99, 440.0, 523.25],
  'E7': [329.63, 415.3, 493.88, 587.33],
  'F7': [349.23, 440.0, 523.25, 622.25],
  'G7': [392.0, 493.88, 587.33, 698.46],
  // Major 7th chords
  'Cmaj7': [261.63, 329.63, 392.0, 493.88],
  'Dmaj7': [293.66, 369.99, 440.0, 554.37],
  'Emaj7': [329.63, 415.3, 493.88, 622.25],
  'Fmaj7': [349.23, 440.0, 523.25, 659.26],
  'Gmaj7': [392.0, 493.88, 587.33, 739.99],
  // Suspended chords
  'Csus2': [261.63, 293.66, 392.0],
  'Csus4': [261.63, 349.23, 392.0],
  'Dsus2': [293.66, 329.63, 440.0],
  'Dsus4': [293.66, 392.0, 440.0],
  'Esus2': [329.63, 369.99, 493.88],
  'Esus4': [329.63, 440.0, 493.88],
  'Fsus2': [349.23, 392.0, 523.25],
  'Fsus4': [349.23, 466.16, 523.25],
  'Gsus2': [392.0, 440.0, 587.33],
  'Gsus4': [392.0, 523.25, 587.33],
};

const PRACTICE_SONGS = [
  { id: 1, title: 'Somewhere Over the Rainbow',
    artist: 'Israel Kamakawiwo\'ole',
    difficulty: 'Beginner',
    key: 'C',
    bpm: 66,
    chords: ['C', 'F', 'G', 'Em', 'Am'],
    lyrics: [
      { text: "Oooooooo ooooo ooooo ooooo", chord: 'C', beats: 8 },
      { text: "Somewhere over the rainbow", chord: null, beats: 4 },
      { text: "Way up high", chord: 'F', beats: 4 },
      { text: "There's a land that I heard of", chord: 'G', beats: 4 },
      { text: "Once in a lullaby", chord: 'Em', beats: 4 },
      { text: "Somewhere over the rainbow", chord: 'Am', beats: 4 },
      { text: "Skies are blue", chord: 'C', beats: 4 },
      { text: "And the dreams that you dare to dream", chord: null, beats: 4 },
      { text: "Really do come true", chord: 'F', beats: 4 },
      { text: "Someday I'll wish upon a star", chord: 'G', beats: 4 },
      { text: "And wake up where the clouds are far behind me", chord: 'Em', beats: 4 },
      { text: "Where trouble melts like lemon drops", chord: 'Am', beats: 4 },
      { text: "High above the chimney top", chord: 'C', beats: 4 },
      { text: "That's where you'll find me", chord: null, beats: 4 },
      { text: "Oooooooo ooooo ooooo ooooo", chord: 'F', beats: 8 },
      { text: "Somewhere over the rainbow", chord: 'G', beats: 4 },
      { text: "Bluebirds fly", chord: 'Em', beats: 4 },
      { text: "Birds fly over the rainbow", chord: 'Am', beats: 4 },
      { text: "Why then oh why can't I?", chord: 'C', beats: 4 },
      { text: "If happy little bluebirds fly", chord: null, beats: 4 },
      { text: "Beyond the rainbow", chord: 'F', beats: 4 },
      { text: "Why oh why can't I?", chord: 'G', beats: 4 },
    ]
  },
  { id: 2, title: 'You Are My Sunshine',
    artist: 'Traditional',
    difficulty: 'Beginner',
    key: 'C',
    bpm: 138,
    chords: ['C', 'F', 'G'],
lyrics: [
      { text: 'You are my sunshine', chord: 'C', beats: 4 },
      { text: 'My only sunshine', chord: 'F', beats: 4 },
      { text: 'You make me happy', chord: 'C', beats: 4 },
      { text: "When skies are gray", chord: 'G', beats: 4 },
      { text: "You'll never know dear", chord: 'C', beats: 4 },
      { text: 'How much I love you', chord: 'F', beats: 4 },
      { text: "Please don't take", chord: 'C', beats: 4 },
      { text: 'My sunshine away', chord: 'G', beats: 4 },
    ]
  },
  { id: 3, title: 'Let It Be',
    artist: 'The Beatles',
    difficulty: 'Beginner',
    key: 'C',
    bpm: 76,
    chords: ['C', 'G', 'Am', 'F'],
    lyrics: [
      { text: 'When I find myself in times of trouble', chord: 'C', beats: 4 },
      { text: 'Mother Mary comes to me', chord: 'G', beats: 4 },
      { text: 'Speaking words of wisdom', chord: 'Am', beats: 4 },
      { text: 'Let it be', chord: 'F', beats: 4 },
      { text: 'And in my hour of darkness', chord: 'C', beats: 4 },
      { text: 'She is standing right in front of me', chord: 'G', beats: 4 },
      { text: 'Speaking words of wisdom', chord: 'Am', beats: 4 },
      { text: 'Let it be', chord: 'F', beats: 4 },
    ]
  },
  { id: 4, title: 'House of Gold',
    artist: 'Twenty One Pilots',
    difficulty: 'Intermediate',
    key: 'G',
    bpm: 150,
    chords: ['G', 'C', 'Em', 'D'],
    lyrics: [
      { text: 'How do you think I\'m going to feel', chord: 'G', beats: 4 },
      { text: 'When I\'m coming home again', chord: 'C', beats: 4 },
      { text: 'Tell me tell me', chord: 'Em', beats: 4 },
      { text: 'What do you see when you look at me', chord: 'D', beats: 4 },
      { text: 'I\'ve got a house of gold', chord: 'G', beats: 4 },
      { text: 'And a heart of gold', chord: 'C', beats: 4 },
      { text: 'And a soul of gold', chord: 'Em', beats: 4 },
      { text: 'And a mind of gold', chord: 'D', beats: 4 },
      { text: 'How do you think I\'m going to feel', chord: 'G', beats: 4 },
      { text: 'When I\'m coming home again', chord: 'C', beats: 4 },
      { text: 'Tell me tell me', chord: 'Em', beats: 4 },
      { text: 'What do you see when you look at me', chord: 'D', beats: 4 },
      { text: 'She asked me son when I grow old', chord: 'G', beats: 4 },
      { text: 'Will you buy me a house of gold', chord: 'C', beats: 4 },
      { text: 'And when I\'m grown and feeling old', chord: 'Em', beats: 4 },
      { text: 'Will you buy me a house of gold', chord: 'D', beats: 4 },
    ]
  },
  { id: 5, title: 'Stand By Me',
    artist: 'Ben E. King',
    difficulty: 'Intermediate',
    key: 'A',
    bpm: 120,
    chords: ['A', 'F#m', 'D', 'E'],
    lyrics: [      { text: 'When the night has come', chord: 'A', beats: 4 },
      { text: 'And the land is dark', chord: 'F#m', beats: 4 },
      { text: 'And the moon is the only light we\'ll see', chord: 'D', beats: 4 },
      { text: 'No I won\'t be afraid', chord: 'E', beats: 4 },
      { text: 'Oh please stand by me', chord: 'A', beats: 4 },
      { text: 'Oh please stand by me', chord: 'F#m', beats: 4 },
      { text: 'When stormy weather raging', chord: 'A', beats: 4 },
      { text: 'Around my door', chord: 'F#m', beats: 4 },
      { text: 'I won\'t be afraid', chord: 'D', beats: 4 },
      { text: 'Just as long as you stand by me', chord: 'E', beats: 4 },
      { text: 'Oh please stand by me', chord: 'A', beats: 4 },
      { text: 'Oh please stand by me', chord: 'F#m', beats: 4 },
]
  },
  { id: 6, title: 'Riptide',
    artist: 'Vance Joy',
    difficulty: 'Intermediate',
    key: 'Am',
    bpm: 158,
    chords: ['Am', 'G', 'C', 'F'],
    lyrics: [
      { text: 'I was scared of dentists and the dark', chord: 'Am', beats: 4 },
      { text: 'I was scared of pretty girls and Sunday mornings', chord: 'G', beats: 4 },
      { text: 'I was scared of little bits of paper in the park', chord: 'C', beats: 4 },
      { text: 'And I turned around and you were gone', chord: 'F', beats: 4 },
      { text: 'I love you Riptide', chord: 'Am', beats: 4 },
      { text: 'I love you Riptide', chord: 'G', beats: 4 },
      { text: 'I love you Riptide', chord: 'C', beats: 4 },
      { text: 'I love you Riptide', chord: 'F', beats: 4 },
      { text: 'I was scared of dentists and the dark', chord: 'Am', beats: 4 },
      { text: 'I was scared of pretty girls and Sunday mornings', chord: 'G', beats: 4 },
      { text: 'I was scared of little bits of paper in the park', chord: 'C', beats: 4 },
      { text: 'And I turned around and you were gone', chord: 'F', beats: 4 },
      { text: 'Lady, running down to the riptide', chord: 'Am', beats: 4 },
      { text: 'Taken away to the dark side', chord: 'G', beats: 4 },
      { text: 'I wanna be your left hand man', chord: 'C', beats: 4 },
      { text: 'I love you when you\'re singing that song and', chord: 'F', beats: 4 },
      { text: 'I got a lump in my throat', chord: 'Am', beats: 4 },
      { text: 'And you\'re gonna sing the words wrong', chord: 'G', beats: 4 },
    ]
  },
  { id: 7, title: 'Thinking Out Loud',
    artist: 'Ed Sheeran',
    difficulty: 'Intermediate',
    key: 'G',
    bpm: 79,
    chords: ['Em', 'G', 'D', 'C'],
    lyrics: [
      { text: 'When your legs don\'t work like they used to before', chord: 'Em', beats: 4 },
      { text: 'And I can\'t sweep you off of your feet', chord: 'G', beats: 4 },
      { text: 'Will your mouth still remember the taste of my love', chord: 'D', beats: 4 },
      { text: 'Will your eyes still smile from your cheeks', chord: 'C', beats: 4 },
      { text: 'So baby now', chord: 'Em', beats: 4 },
      { text: 'We\'re still young', chord: 'G', beats: 4 },
      { text: 'And our hearts still beat as one', chord: 'D', beats: 4 },
      { text: 'And I\'m thinking out loud', chord: 'C', beats: 4 },
      { text: 'When your legs don\'t work like they used to before', chord: 'Em', beats: 4 },
      { text: 'And I can\'t sweep you off of your feet', chord: 'G', beats: 4 },
      { text: 'Will your mouth still remember the taste of my love', chord: 'D', beats: 4 },
      { text: 'Will your eyes still smile from your cheeks', chord: 'C', beats: 4 },
      { text: 'People fall in love in mysterious ways', chord: 'Em', beats: 4 },
      { text: 'Maybe just the touch of a hand', chord: 'G', beats: 4 },
      { text: 'And me I fall in love with you every single day', chord: 'D', beats: 4 },
      { text: 'And I just wanna tell you I am', chord: 'C', beats: 4 },
      { text: 'Take me into your loving arms', chord: 'Em', beats: 4 },
      { text: 'Kiss me under the light of a thousand stars', chord: 'G', beats: 4 },
      { text: 'Place your head on my beating heart', chord: 'D', beats: 4 },
      { text: 'I\'m thinking out loud', chord: 'C', beats: 4 },
      { text: 'That maybe we found love right where we are', chord: 'Em', beats: 4 },
      { text: 'When your hair\'s turned grey', chord: 'G', beats: 4 },
      { text: 'We can share a bed of roses', chord: 'D', beats: 4 },
      { text: 'That maybe we found love right where we are', chord: 'C', beats: 4 },
    ]
  },
  { id: 8, title: 'I\'m Yours',
    artist: 'Jason Mraz',
    difficulty: 'Intermediate',
    key: 'B',
    bpm: 104,
    chords: ['B', 'E', 'G#m', 'F#'],
    lyrics: [
      { text: 'Well you done done me and you bet I felt it', chord: 'B', beats: 4 },
      { text: 'I tried to be chill but you\'re so hot that I melted', chord: 'E', beats: 4 },
      { text: 'I fell right through the cracks', chord: 'G#m', beats: 4 },
      { text: 'And now I\'m trying to get back', chord: 'F#', beats: 4 },
      { text: 'Before the cool done run out', chord: 'B', beats: 4 },
      { text: 'I\'ll be giving it my best', chord: 'E', beats: 4 },
      { text: 'Nothing\'s going to stop me but divine intervention', chord: 'G#m', beats: 4 },
      { text: 'I reckon it\'s again my turn', chord: 'F#', beats: 4 },
      { text: 'To win some or learn some', chord: 'B', beats: 4 },
      { text: 'But I won\'t hesitate no more no more', chord: 'E', beats: 4 },
      { text: 'It cannot wait I\'m yours', chord: 'G#m', beats: 4 },
      { text: 'I won\'t hesitate no more no more', chord: 'F#', beats: 4 },
      { text: 'It cannot wait I\'m yours', chord: 'B', beats: 4 },
    ]
  },
  { id: 9, title: 'Hotel California',
    artist: 'Eagles',
    difficulty: 'Intermediate',
    key: 'Am',
    bpm: 75,
    chords: ["Am", "E7", "G", "D", "F", "C", "Dm"],
    lyrics: [
      { text: "(Instrumental Intro - Fingerpicking Pattern)", chord: null, beats: 8 },
      { text: "4-3-2-1-2-1, 3-2-1", chord: "Am", beats: 4 },
      { text: "4-3-2-1-2-1", chord: "E7", beats: 4 },
      { text: "4-3-2-1-2-1, 3-2-1", chord: "G", beats: 4 },
      { text: "4-3-2-1-2-1", chord: "D", beats: 4 },
      { text: "4-3-2-1-2-1, 3-2-1", chord: "F", beats: 4 },
      { text: "4-3-2-1-2-1", chord: "C", beats: 4 },
      { text: "4-3-2-1-2-1, 3-2-1", chord: "Dm", beats: 4 },
      { text: "4-3-2-1-2-1 (Let ring)", chord: "E7", beats: 8 },
      { text: "On a dark desert highway", chord: "Am", beats: 4 },
      { text: "Cool wind in my hair", chord: "E7", beats: 4 },
      { text: "Warm smell of colitas", chord: "G", beats: 4 },
      { text: "Rising up through the air", chord: "D", beats: 4 },
      { text: "Up ahead in the distance", chord: "F", beats: 4 },
      { text: "I saw a shimmering light", chord: "C", beats: 4 },
      { text: "My head grew heavy and my sight grew dim", chord: "Dm", beats: 4 },
      { text: "I had to stop for the night", chord: "E7", beats: 4 },
      { text: "Welcome to Hotel California", chord: "Am", beats: 4 },
      { text: "Such a lovely place", chord: "E7", beats: 4 },
      { text: "Such a lovely face", chord: "G", beats: 4 },
      { text: "Plenty of room at Hotel California", chord: "D", beats: 4 },
      { text: "Any time of year", chord: "F", beats: 4 },
      { text: "You can find it here", chord: "C", beats: 4 },
      { text: "Her mind is Tiffany-twisted", chord: "Dm", beats: 4 },
      { text: "She got the Mercedes bends", chord: "E7", beats: 4 },
      { text: "She got a lot of pretty, pretty boys", chord: "Am", beats: 4 },
      { text: "That she calls friends", chord: "E7", beats: 4 },
      { text: "How they dance in the courtyard", chord: "F", beats: 4 },
      { text: "Sweet summer sweat", chord: "Dm", beats: 4 },
      { text: "Some dance to remember", chord: "Am", beats: 4 },
      { text: "Some dance to forget", chord: "E7", beats: 4 },
    ]
  },
  { id: 10, title: 'Sweet Caroline',
    artist: 'Neil Diamond',
    difficulty: 'Beginner',
    key: 'G',
    bpm: 120,
    chords: ['G', 'C', 'D', 'Em'],
    lyrics: [
      { text: "Where it began, I can't begin to knowing", chord: 'G', beats: 4 },
      { text: "But then I know it's growing strong", chord: 'C', beats: 4 },
      { text: "Was in the spring", chord: 'G', beats: 4 },
      { text: "And spring became the summer", chord: 'D', beats: 4 },
      { text: "Who'd have believed you'd come along", chord: 'G', beats: 4 },
      { text: "Hands, touching hands", chord: 'C', beats: 4 },
      { text: "Reaching out, touching me, touching you", chord: 'G', beats: 4 },
      { text: "Sweet Caroline", chord: 'Em', beats: 4 },
      { text: "Good times never seemed so good", chord: 'G', beats: 4 },
      { text: "Good times never seemed so good", chord: 'C', beats: 4 },
      { text: "Good times never seemed so good", chord: 'D', beats: 4 },
      { text: "Good times never seemed so good", chord: 'Em', beats: 4 },
      { text: "I've been inclined", chord: 'G', beats: 4 },
      { text: "To believe they never would", chord: 'C', beats: 4 },
      { text: "But now I", chord: 'G', beats: 4 },
      { text: "Look at the night", chord: 'Em', beats: 4 },
      { text: "And it don't seem so lonely", chord: 'C', beats: 4 },
      { text: "We fill it up with only two", chord: 'G', beats: 4 },
      { text: "And when I hurt", chord: 'Em', beats: 4 },
      { text: "Hurting runs off my shoulder", chord: 'C', beats: 4 },
      { text: "How can I hurt when holding you?", chord: 'G', beats: 4 },
      { text: "Sweet Caroline", chord: 'Em', beats: 4 },
      { text: "Good times never seemed so good", chord: 'G', beats: 4 },
      { text: "Good times never seemed so good", chord: 'C', beats: 4 },
      { text: "Good times never seemed so good", chord: 'D', beats: 4 },
      { text: "Good times never seemed so good", chord: 'Em', beats: 4 }
    ]
  }
];

function PracticeMode({ instrument = 'ukulele', setInstrument: setInstrumentProp, initialSongId, onSongChange, onDone }) {
  const [selectedSong, setSelectedSong] = useState(() => {
    if (initialSongId) {
      const found = PRACTICE_SONGS.find(s => s.id === initialSongId);
      return found || PRACTICE_SONGS[0];
    }
    return PRACTICE_SONGS[0];
  });
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [countdown, setCountdown] = useState(null);
  const [streak, setStreak] = useState(() => {
    const sid = initialSongId || PRACTICE_SONGS[0].id;
    const p = loadProgress(sid);
    return p ? p.streak : 0;
  });
  const [totalCorrect, setTotalCorrect] = useState(() => {
    const sid = initialSongId || PRACTICE_SONGS[0].id;
    const p = loadProgress(sid);
    return p ? p.totalCorrect : 0;
  });
  const [feedback, setFeedback] = useState(null);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [beatPulse, setBeatPulse] = useState(false);
  const [audioReady, setAudioReady] = useState(true); // optimistic; flips to false when AudioContext can't reach 'running'
  const [isPlayingSound, setIsPlayingSound] = useState(false);
  // Effective playback tempo, defaulting to the song's BPM but adjustable by
  // the user (issue #771). Resets to the song's BPM whenever the song changes.
  const [tempoBpm, setTempoBpm] = useState(selectedSong.bpm);
  const [metronomeOn, setMetronomeOn] = useState(false);
  const { add: addToast } = useToast();

  // Ref mirrors of state that the rAF playback loop reads directly. Using refs
  // here avoids the stale-closure bug (#267) where the loop kept re-invoking the
  // line-advance block every frame because it closed over an outdated currentIndex,
  // and the resume freeze (#268) where resumeAutoplay scheduled a loop that still
  // saw isPaused === true from its capturing render.
  const currentIndexRef = useRef(0);
  const isPausedRef = useRef(false);

  const setCurrentIndexWithRef = (idx) => {
    currentIndexRef.current = idx;
    setCurrentIndex(idx);
  };

  const setIsPausedWithRef = (val) => {
    isPausedRef.current = val;
    setIsPaused(val);
  };

  const audioCtxRef = useRef(null);
  const timerRef = useRef(null);
  const countdownRef = useRef(null);
  const rAFRef = useRef(null);
  const lyricsContainerRef = useRef(null);
  const lineRefs = useRef([]);
  const playbackStartTimeRef = useRef(null);
  const cumulativeDurationsRef = useRef([]); // Cache of cumulative line durations
  const pausedElapsedRef = useRef(null); // Track elapsed time during pause (replaces window._pausedPlaybackElapsed)
  const metronomeRef = useRef(null); // setInterval for metronome clicks
  const beatCounterRef = useRef(0); // 0-3, 0 = downbeat of the measure

  // Play a single metronome click if the AudioContext is running. The
  // downbeat (start of each 4-beat measure) is a higher pitch so the user
  // can hear the measure boundary (issue #771). Clicks are a nicety: failures
  // are logged and never break playback.
  const playMetronomeClick = useCallback((isDownbeat) => {
    if (!audioCtxRef.current || audioCtxRef.current.state !== 'running') return;
    try {
      const now = audioCtxRef.current.currentTime;
      const osc = audioCtxRef.current.createOscillator();
      const gain = audioCtxRef.current.createGain();
      osc.connect(gain);
      gain.connect(audioCtxRef.current.destination);
      osc.type = 'sine';
      osc.frequency.value = isDownbeat ? 880 : 659;
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.08);
    } catch (err) {
      console.warn('Metronome click failed:', err);
    }
  }, []);

  const stopMetronome = useCallback(() => {
    if (metronomeRef.current) {
      clearInterval(metronomeRef.current);
      metronomeRef.current = null;
    }
    beatCounterRef.current = 0;
  }, []);

  const startMetronome = useCallback(() => {
    if (!metronomeOn) return;
    stopMetronome();
    const intervalMs = 60000 / tempoBpm;
    beatCounterRef.current = 0;
    metronomeRef.current = setInterval(() => {
      playMetronomeClick(beatCounterRef.current === 0);
      beatCounterRef.current = (beatCounterRef.current + 1) % 4;
    }, intervalMs);
  }, [metronomeOn, tempoBpm, playMetronomeClick, stopMetronome]);

  const resetSong = useCallback(() => {
    setIsPlaying(false);
    setIsPausedWithRef(false);
    setCurrentIndexWithRef(0);
    setCountdown(null);
    setFeedback(null);
    playbackStartTimeRef.current = null;
    cumulativeDurationsRef.current = [];
    if (rAFRef.current) {
      cancelAnimationFrame(rAFRef.current);
      rAFRef.current = null;
    }
    if (timerRef.current) clearInterval(timerRef.current);
    if (countdownRef.current) clearTimeout(countdownRef.current);
    stopMetronome();
  }, [stopMetronome]);

  // If initialSongId changes (user picks a new song from SongLibrary), switch to it
  useEffect(() => {
    if (initialSongId) {
      const found = PRACTICE_SONGS.find(s => s.id === initialSongId);
      if (found) {
        setSelectedSong(found);
        resetSong();
      }
    }
  }, [initialSongId, resetSong]);

  // Reset the effective tempo to the song's BPM whenever the song changes
  // (issue #771), so a user-adjusted tempo doesn't carry over to a new song.
  useEffect(() => {
    setTempoBpm(selectedSong.bpm);
  }, [selectedSong.id, selectedSong.bpm]);

  // Restart the metronome when the tempo or the metronome toggle changes
  // while a session is playing, so clicks stay in sync (issue #771).
  useEffect(() => {
    stopMetronome();
    if (isPlaying && metronomeOn) {
      startMetronome();
    }
  }, [isPlaying, metronomeOn, tempoBpm, stopMetronome, startMetronome]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (countdownRef.current) clearTimeout(countdownRef.current);
      if (rAFRef.current) cancelAnimationFrame(rAFRef.current);
      if (audioCtxRef.current) audioCtxRef.current.close();
    };
  }, []);

  // Persist practice progress to localStorage whenever it changes (issue #161).
  // Fires on mount too, but saves back the same values that were loaded — harmless.
  useEffect(() => {
    saveProgress(selectedSong.id, streak, totalCorrect);
  }, [streak, totalCorrect, selectedSong.id]);
  
  const playNote = useCallback((freq) => {
    // AudioContext should be initialized by initAudioContext() before first playNote call
    if (!audioCtxRef.current) {
      // Fallback: create if somehow not initialized (shouldn't happen)
      try {
        audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      } catch (err) {
        // AudioContext creation failed — skip playback gracefully instead of
        // crashing the app (issue #672).
        console.warn(
          'Failed to create AudioContext for chord playback: ' +
            (err && err.message ? err.message : err)
        );
        setAudioReady(false);
        return;
      }
    }
    // Guard: never schedule audio into a suspended context (issue #155).
    // Notes scheduled into a suspended AudioContext produce no audio silently.
    // Skip gracefully — the practice timer keeps running, audio just won't play.
    // Log the cause (see issue #185) so it's clear this is a browser autoplay
    // limitation, not an app bug: a user gesture is required to start audio.
    if (audioCtxRef.current.state !== 'running') {
      console.warn(
        'Skipping chord playback: AudioContext state is ' + audioCtxRef.current.state +
        ' (expected "running"). Cause: browser autoplay policy requires a user gesture to ' +
        'start audio; tap "Enable Audio" or interact with the page. This is expected browser ' +
        'behavior — the practice timer continues, only the chord sound is skipped.'
      );
      setAudioReady(false);
      return;
    }
    const osc = audioCtxRef.current.createOscillator();
    const gain = audioCtxRef.current.createGain();
    osc.connect(gain);
    gain.connect(audioCtxRef.current.destination);
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.25, audioCtxRef.current.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, audioCtxRef.current.currentTime + 0.4);
    osc.start();
    osc.stop(audioCtxRef.current.currentTime + 0.4);
  }, []);

  const playChord = useCallback(async (chord) => {
    if (!chord) return;
    // Ensure AudioContext is initialized and resumed before playing
    await initAudioContext();
    const chordKey = Object.keys(CHORD_FREQ).find(k => k.toLowerCase() === chord.toLowerCase());
    if (!chordKey) {
      // Never silently substitute a wrong note (issue #633). Surface the
      // problem to the user instead of defaulting to A4 (440 Hz).
      console.warn(`PracticeMode: chord "${chord}" not found in CHORD_FREQ — not playing a substitute note`);
      addToast(`Audio unavailable: chord "${chord}" has no frequency data.`);
      return;
    }
    CHORD_FREQ[chordKey].forEach(freq => playNote(freq));
  }, [playNote, addToast]);

  // Auto-scroll the active line into view
  const scrollToLine = useCallback((idx) => {
    const el = lineRefs.current[idx];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, []);

  const cancelCountdown = () => {
    if (countdownRef.current) {
      clearTimeout(countdownRef.current);
      countdownRef.current = null;
    }
    if (rAFRef.current) {
      cancelAnimationFrame(rAFRef.current);
      rAFRef.current = null;
    }
    setCountdown(null);
  };

  // Initialize and resume AudioContext on user gesture.
  // Async because resume() returns a Promise; must be awaited in strict
  // autoplay-policy browsers (mobile Safari) where audio would otherwise fail
  // silently. On any failure (resume rejection OR context still suspended),
  // flip audioReady=false so the UI can surface a banner + Enable Audio button
  // tied to a fresh user gesture (issue #155).
  const initAudioContext = async () => {
    if (!audioCtxRef.current) {
      try {
        audioCtxRef.current = new (window.AudioContext || window.webkitAudioContext)();
      } catch (err) {
        console.warn(
          'Failed to create AudioContext: ' + (err && err.message ? err.message : err) + '. ' +
          'Cause: the Web Audio API may be unsupported or blocked in this browser. ' +
          'The practice timer will continue, but chord sounds are unavailable. This is ' +
          'an expected fallback in restricted environments, not an app bug (issue #207).'
        );
        setAudioReady(false);
        return;
      }
    }
    // Browsers start AudioContext in 'suspended' state - must resume on user gesture
    if (audioCtxRef.current.state === 'suspended') {
      try {
        await audioCtxRef.current.resume();
      } catch (resumeErr) {
        console.warn(
          'Failed to resume AudioContext: ' + (resumeErr && resumeErr.message ? resumeErr.message : resumeErr) + '. ' +
          'Cause: browser autoplay policy requires a user gesture (tap/click) to start audio; ' +
          'resume() is rejected outside a user gesture. This is an expected browser security ' +
          'limitation, not an app bug — engage with the page (tap "Enable Audio") to start audio (issue #206).'
        );
        // Close the AudioContext so we don't leak it when init fails (issue #578)
        if (audioCtxRef.current) {
          audioCtxRef.current.close();
          audioCtxRef.current = null;
        }
        setAudioReady(false);
        return;
      }
    }
    // Verify the context is actually running before declaring audio ready.
    // resume() can resolve without flipping state to 'running' on some browsers.
    if (audioCtxRef.current.state === 'running') {
      setAudioReady(true);
    } else {
      console.warn(
        'AudioContext state is ' + audioCtxRef.current.state + ' after resume() (expected running). ' +
        'Cause: browser autoplay policy requires a user gesture to start audio, and some browsers ' +
        'resolve resume() without flipping state to running. This is an expected browser security ' +
        'limitation, not an app bug — the user must interact with the page (tap Enable Audio) to ' +
        'start audio.'
      );
      // Close the AudioContext since it never reached 'running' (issue #578)
      if (audioCtxRef.current) {
        audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
      setAudioReady(false);
    }
  };

  const startAutoplay = () => {
    // Start the countdown immediately — the visual practice flow must not
    // depend on audio permission or on AudioContext.resume() resolving, which
    // may never happen (no audio device, strict autoplay policy). Audio is
    // optional: practice continues visually either way, and the existing
    // "Enable Audio" banner surfaces when audio can't start (issue #387).
    initAudioContext();

    // Use rAF with performance.now() for precise, drift-free countdown timing
    const startTime = performance.now();
    const COUNTDOWN_DURATION = 2400; // 3 counts * 800ms each
    const GO_DURATION = 600;
    
    const countdownFrame = () => {
      const elapsed = performance.now() - startTime;
      
      if (elapsed < COUNTDOWN_DURATION) {
        // Calculate which count to display based on elapsed time
        const countIndex = Math.floor(elapsed / 800); // 0=3, 1=2, 2=1
        const countValue = 3 - countIndex;
        setCountdown(countValue);
        rAFRef.current = requestAnimationFrame(countdownFrame);
      } else if (elapsed < COUNTDOWN_DURATION + GO_DURATION) {
        // Show "Go!"
        setCountdown('Go!');
        rAFRef.current = requestAnimationFrame(countdownFrame);
      } else {
        // Start playback
        setCountdown(null);
        beginPlayback();
      }
    };
    
    rAFRef.current = requestAnimationFrame(countdownFrame);
  };

  // Pre-calculate cumulative durations for all lines (for rAF timing)
    const calculateCumulativeDurations = useCallback(() => {
      const durations = [];
      let cumulative = 0;
      // Inline duration calculation to avoid dependency on unstable lineDuration function
      const barDur = (60 / tempoBpm) * 4000;
      for (const line of selectedSong.lyrics) {
        const lineDur = barDur * ((line.beats || 4) / 4);
        cumulative += lineDur;
        durations.push(cumulative);
      }
      return durations;
    }, [selectedSong, tempoBpm]);
  
    // rAF-based playback loop - self-correcting timing
    const playbackLoop = useCallback(() => {
      if (!playbackStartTimeRef.current || isPausedRef.current) return;

      const elapsed = Date.now() - playbackStartTimeRef.current;
      const cumulative = cumulativeDurationsRef.current;

      // Find which line we should be on based on elapsed time
      let targetIndex = 0;
      for (let i = 0; i < cumulative.length; i++) {
        if (elapsed >= cumulative[i]) {
          targetIndex = i + 1;
        } else {
          break;
        }
      }

      // If we've reached the end
      if (targetIndex >= selectedSong.lyrics.length) {
        if (rAFRef.current) {
          cancelAnimationFrame(rAFRef.current);
          rAFRef.current = null;
        }
        playbackStartTimeRef.current = null;
        setIsPlaying(false);
        setIsPausedWithRef(false);
        setFeedback({ type: 'complete', message: '🎵 Song complete! Great practice!' });
        if (onDone) onDone();
        return;
      }

      // If we've advanced to a new line. Compare against the ref mirror so the
      // line-advance block (chord playback, scroll, pulse) runs once per line
      // change instead of every animation frame (#267).
      if (targetIndex !== currentIndexRef.current) {
        setCurrentIndexWithRef(targetIndex);
        setBeatPulse(true);
        setTimeout(() => setBeatPulse(false), 150);
        setFeedback(null);
        scrollToLine(targetIndex);

        // Play chord on beat
        const chord = selectedSong.lyrics[targetIndex].chord;
        if (chord) {
          playChord(chord);
        }
      }

      // Continue the loop
      rAFRef.current = requestAnimationFrame(playbackLoop);
    }, [selectedSong, onDone, scrollToLine, playChord]);

    const beginPlayback = () => {
      setIsPlaying(true);
      setIsPausedWithRef(false);
      setCurrentIndexWithRef(0);
      playbackStartTimeRef.current = Date.now();
      cumulativeDurationsRef.current = calculateCumulativeDurations();

      // Pulse animation on the beat
      setBeatPulse(true);
      setTimeout(() => setBeatPulse(false), 150);

      // Play first chord immediately
      if (selectedSong.lyrics[0].chord) {
        playChord(selectedSong.lyrics[0].chord);
      }

      // Start rAF loop
      rAFRef.current = requestAnimationFrame(playbackLoop);

      // Start the metronome if enabled (issue #771)
      startMetronome();
    };
  
    const pauseAutoplay = () => {
      if (rAFRef.current) {
        cancelAnimationFrame(rAFRef.current);
        rAFRef.current = null;
      }
      // Adjust start time so elapsed time is preserved on resume
      if (playbackStartTimeRef.current) {
        const elapsed = Date.now() - playbackStartTimeRef.current;
        // We'll subtract this elapsed from the new start time on resume
        playbackStartTimeRef.current = null;
        // Store elapsed in a ref (replaces window._pausedPlaybackElapsed)
        pausedElapsedRef.current = elapsed;
      }
      setIsPausedWithRef(true);
      stopMetronome();
    };

    const resumeAutoplay = () => {
      if (!isPausedRef.current) return;

      setIsPausedWithRef(false);
      // Start from where we left off, accounting for elapsed time
      const elapsedWhilePaused = pausedElapsedRef.current || 0;
      pausedElapsedRef.current = null;
      playbackStartTimeRef.current = Date.now() - elapsedWhilePaused;
      cumulativeDurationsRef.current = calculateCumulativeDurations();

      // Pulse animation on resume
      setBeatPulse(true);
      setTimeout(() => setBeatPulse(false), 150);

      // Resume rAF loop — the loop reads isPausedRef.current (now false) so it
      // proceeds past the paused-guard on the first frame (#268).
      rAFRef.current = requestAnimationFrame(playbackLoop);
      // Resume metronome clicks if enabled (issue #771)
      startMetronome();
    };

    const stopAutoplay = () => {
      if (rAFRef.current) {
        cancelAnimationFrame(rAFRef.current);
        rAFRef.current = null;
      }
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      playbackStartTimeRef.current = null;
      setIsPlaying(false);
      setIsPausedWithRef(false);
      stopMetronome();
    };

  const handlePlaySound = async () => {
    if (!current.chord) return;
    setIsPlayingSound(true);
    try {
      await playChord(current.chord);
    } finally {
      // Keep the playing indicator visible for the duration of the tone
      setTimeout(() => setIsPlayingSound(false), 500);
    }
  };

  const markCorrect = () => {
    setFeedback({ type: 'correct', message: '✓ Nice!' });
    setStreak(s => s + 1);
    setTotalCorrect(t => t + 1);
    if (selectedSong.lyrics[currentIndex].chord) {
      playChord(selectedSong.lyrics[currentIndex].chord);
    }
  };

  const markIncorrect = () => {
    setFeedback({ type: 'incorrect', message: '✗ Keep trying!' });
    // A miss breaks the consecutive-success chain, so reset the streak to 0
    // rather than decrementing by 1 (issue #388).
    setStreak(0);
  };

  const resetProgress = () => {
    let storageReset = true;
    if (typeof localStorage !== 'undefined') {
      try {
        // Clear saved progress for ALL songs (not just the current one), so
        // Reset truly wipes practice progress across the app (issue #371 / #236).
        const keysToRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith('practice-progress-')) {
            keysToRemove.push(key);
          }
        }
        keysToRemove.forEach(key => localStorage.removeItem(key));
      } catch (e) {
        // localStorage not available, disabled, or threw (e.g. private
        // browsing, security exception). Don't silently swallow — surface it
        // so the user knows their persisted streak may re-appear on reload.
        // See issue #171: previous empty catch(e){} hid this from users.
        console.error('Failed to clear practice progress from localStorage:', e?.message || e);
        storageReset = false;
      }
    }
    // Always reset the in-memory session counters so the current view behaves
    // correctly during this session.
    setStreak(0);
    setTotalCorrect(0);
    setFeedback(
      storageReset
        ? { type: 'info', message: '🔄 Progress reset for all songs' }
        : {
            type: 'incorrect',
            message: '⚠️ Reset this session, but could not clear saved progress (storage unavailable). It may return on reload.',
          }
    );
  };

  const goToLine = (idx, playChordOnNavigate = false) => {
    if (idx >= 0 && idx < selectedSong.lyrics.length) {
      // Hand off from autoplay: cancel the rAF loop and reset the playback
      // clock so auto-advance/auto-chord/auto-scroll stop and the Start
      // button does not reappear mid-playback (#275).
      if (rAFRef.current) {
        cancelAnimationFrame(rAFRef.current);
        rAFRef.current = null;
      }
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      // Cancel any in-progress 3-2-1 countdown: clicking Prev/Next mid-countdown
      // must not leave countdown !== null, which freezes the overlay, hides the
      // lyrics, and blocks playback (#351).
      if (countdownRef.current) {
        clearTimeout(countdownRef.current);
        countdownRef.current = null;
      }
      setCountdown(null);
      playbackStartTimeRef.current = null;
      setIsPlaying(false);
      setCurrentIndex(idx);
      setFeedback(null);
      scrollToLine(idx);
      // Play chord for the new line if requested (for consistent UX with autoplay)
      if (playChordOnNavigate) {
        const chord = selectedSong.lyrics[idx].chord;
        if (chord) {
          playChord(chord);
        }
      }
    }
  };

  const nextLine = () => {
    if (currentIndex < selectedSong.lyrics.length - 1) {
      advanceLine(currentIndex + 1);
    }
  };

  const prevLine = () => {
    if (currentIndex > 0) {
      advanceLine(currentIndex - 1);
    }
  };

  // Advance to a different line while KEEPING the practice session alive.
  // Unlike goToLine() (which cancels the rAF loop and stops playback — used
  // only for jumping to a lyric line when the session is not playing),
  // advanceLine() lets the user move between lines during playback without
  // resetting the session back to the Start screen (issue #519).
  const advanceLine = (nextIdx) => {
    // Cancel any in-progress countdown (setTimeout or rAF-based) so it cannot
    // freeze the overlay (#351, #639). cancelCountdown() handles both the rAF
    // countdown loop used by startAutoplay() and any setTimeout fallback.
    cancelCountdown();
    setCurrentIndex(nextIdx);
    currentIndexRef.current = nextIdx;
    setFeedback(null);
    scrollToLine(nextIdx);
    // Play the chord for the new line, consistent with the autoplay beat.
    const chord = selectedSong.lyrics[nextIdx].chord;
    if (chord) {
      playChord(chord);
    }
    // Keep the session alive: re-anchor the playback clock to the new line
    // and keep the rAF loop running so auto-advance continues instead of
    // stopping and showing the Start button again (issue #519). Only applies
    // when playback is actually underway (cumulativeDurations populated).
    if (cumulativeDurationsRef.current.length > 0) {
      const elapsedAtNext = nextIdx === 0 ? 0 : cumulativeDurationsRef.current[nextIdx - 1];
      playbackStartTimeRef.current = Date.now() - elapsedAtNext;
      if (!rAFRef.current) {
        rAFRef.current = requestAnimationFrame(playbackLoop);
      }
      setIsPlaying(true);
      setIsPausedWithRef(false);
    }
  };

  const current = selectedSong?.lyrics ? selectedSong.lyrics[currentIndex] : null;
  // Look up the current chord's fret/finger data so Practice Mode can render a
  // real chord diagram (issue #510). Uses the user's selected instrument so
  // the diagram matches their ukulele/guitar choice (issue #650).
  const chordData = current?.chord ? getChordByInstrument(current.chord, instrument) : null;

  if (!selectedSong) {
    return (
      <div className="section" style={{ textAlign: 'center', padding: '2rem' }}>
        <p>Song not found. Please select a song from the dropdown.</p>
      </div>
    );
  }

  if (!current) {
    return (
      <div className="section" style={{ textAlign: 'center', padding: '2rem' }}>
        <p>Lyrics not found for the selected song.</p>
      </div>
    );
  }

  return (
    <div className="section">
      <h2 className="section-title">Practice</h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', minWidth: 0, gap: '0.5rem', alignItems: 'center' }}>
          <select
            value={selectedSong?.id || ''}
            onChange={e => {
              const song = PRACTICE_SONGS.find(s => s.id === Number(e.target.value));
              setSelectedSong(song);
              resetSong();
              // Keep the parent App's practiceSongId in sync so the selection
              // persists across tab switches (issue #637).
              onSongChange?.(song.id);
              // Load saved progress for the new song (issue #161)
              const p = loadProgress(song.id);
              setStreak(p ? p.streak : 0);
              setTotalCorrect(p ? p.totalCorrect : 0);
            }}
            disabled={isPlaying}
            className="song-selector"
            aria-label="Select song to practice"
            style={{ padding: '0.5rem', borderRadius: 8, border: 'none', background: 'var(--bg-tertiary)', color: 'var(--text-primary)', fontSize: '0.9rem' }}
          >
            {PRACTICE_SONGS.map(s => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0 }}>
            <label htmlFor="tempo-slider" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>Tempo</label>
            <input
              id="tempo-slider"
              type="range"
              min="40"
              max="240"
              step="1"
              value={tempoBpm}
              onChange={(e) => setTempoBpm(Number(e.target.value))}
              aria-label="Tempo in beats per minute"
              style={{ width: '110px', cursor: 'pointer', padding: 0 }}
            />
            <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', minWidth: 0, whiteSpace: 'nowrap' }}>
              {tempoBpm} BPM • {selectedSong.artist}
            </span>
          </span>
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); setInstrumentProp?.(instrument === 'ukulele' ? 'guitar' : 'ukulele'); }}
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
              fontWeight: '600',
              marginLeft: '0.5rem'
            }}
            aria-label={`Current instrument: ${instrument}. Click to switch to ${instrument === 'ukulele' ? 'guitar' : 'ukulele'}`}>
            {instrument === 'ukulele' ? (
              <span style={{ fontSize: '1.2rem' }} aria-hidden="true">🎵</span>
            ) : (
              <span style={{ fontSize: '1.2rem' }} aria-hidden="true">🎸</span>
            )}
            {instrument === 'ukulele' ? 'Ukulele' : 'Guitar'}<span style={{ fontSize: '0.8rem', opacity: 0.7, marginLeft: '0.25rem' }}> • current</span>
          </button>
        </div>
        <div>
          <button
            type="button"
            onClick={() => setMetronomeOn((prev) => !prev)}
            className="control-btn"
            aria-pressed={metronomeOn}
            aria-label={metronomeOn ? 'Turn metronome off' : 'Turn metronome on'}
            style={{
              background: metronomeOn ? 'var(--accent-primary)' : 'var(--bg-panel)',
              color: metronomeOn ? 'white' : 'var(--text-primary)',
              border: '2px solid var(--accent-primary)',
              borderRadius: '8px',
              cursor: 'pointer',
              fontSize: '0.85rem',
              padding: '0.4rem 0.9rem',
              marginBottom: '0.25rem'
            }}
          >
            {metronomeOn ? '🔇 Metronome On' : '🔊 Metronome Off'}
          </button>
          {!isPlaying && countdown === null && (
            <button className="control-btn" type="button" onClick={(e) => { e.preventDefault(); startAutoplay(); }} style={{ background: 'var(--accent-primary)', color: 'white', fontSize: '1rem', padding: '0.6rem 1.5rem' }} aria-label="Start practice session">
              ▶ Start
            </button>
          )}
          {isPlaying && !isPaused && (
            <>
              <button className="control-btn" onClick={pauseAutoplay} style={{ background: 'var(--warning)', color: 'white', marginRight: '0.5rem' }}>
                ⏸ Pause
              </button>
              <button className="control-btn" onClick={stopAutoplay} style={{ background: 'var(--danger)', color: 'white' }}>
                ⏹ Stop
              </button>
            </>
          )}
          {isPlaying && isPaused && (
            <>
              <button className="control-btn" onClick={resumeAutoplay} style={{ background: 'var(--success)', color: 'white', marginRight: '0.5rem' }}>
                ▶ Resume
              </button>
              <button className="control-btn" onClick={stopAutoplay} style={{ background: 'var(--danger)', color: 'white' }}>
                ⏹ Stop
              </button>
            </>
          )}
        </div>
      </div>

      {/* Audio unavailable banner (issue #155): surfaces a visible warning and
          an Enable Audio button tied to a fresh user gesture when AudioContext
          could not reach 'running' (mobile Safari strict autoplay policy). */}
      {!audioReady && (
        <div
          role="alert"
          aria-live="assertive"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            padding: '0.75rem 1rem',
            marginBottom: '1rem',
            background: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.45)',
            borderRadius: '8px',
            color: 'var(--text-primary)',
            fontSize: '0.9rem',
          }}
        >
          <span>⚠ Audio unavailable — practice timer will continue but chords will be silent until audio is enabled.</span>
          <button
            type="button"
            className="control-btn"
            onClick={initAudioContext}
            aria-label="Enable Audio"
            style={{
              background: 'var(--accent-primary)',
              color: 'white',
              fontSize: '0.9rem',
              padding: '0.5rem 1rem',
              flexShrink: 0,
            }}
          >
            🔊 Enable Audio
          </button>
        </div>
      )}

      {/* Countdown overlay */}
      {countdown !== null && (
        <div style={{
          position: 'relative', height: '300px', display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          background: 'var(--bg-tertiary)', borderRadius: 'var(--border-radius)',
          marginBottom: '1rem'
        }}>
          <span style={{ 
            fontSize: countdown === 'Go!' ? '4rem' : '6rem', 
            fontWeight: 'bold',
            color: countdown === 'Go!' ? 'var(--success)' : 'var(--accent-primary)',
            animation: 'countdownPop 0.6s ease-out'
          }}>
            {countdown}
          </span>
          <button 
            onClick={cancelCountdown}
            className="control-btn" 
            style={{ 
              position: 'absolute', 
              bottom: '20px', 
              background: 'var(--bg-secondary)', 
              color: 'var(--text-primary)',
              fontSize: '1rem',
              padding: '0.4rem 1rem'
            }}
          >
            Cancel
          </button>
        </div>
      )}

      {/* Main practice display — karaoke style */}
      {countdown === null && (
        <div 
          style={{
            background: 'var(--bg-tertiary)',
            borderRadius: 'var(--border-radius)',
            padding: '1rem 1.25rem',
            position: 'relative',
            overflow: 'hidden',
            marginBottom: '1rem'
          }}
        >
          {/* Current chord display — big and prominent */}
          {current.chord && (
            <div style={{
              textAlign: 'center',
              marginBottom: '0.5rem',
              padding: '0.5rem',
            }}>
              <span style={{
                fontSize: '2.2rem',
                fontWeight: 'bold',
                color: 'var(--accent-primary)',
                display: 'inline-block',
                padding: '0.3rem 1.2rem',
                borderRadius: '12px',
                background: beatPulse ? 'rgba(102, 126, 234, 0.2)' : 'transparent',
                transform: beatPulse ? 'scale(1.15)' : 'scale(1)',
                transition: 'transform 0.1s ease-out, background 0.1s ease-out',
                textShadow: beatPulse ? '0 0 20px rgba(102, 126, 234, 0.6)' : 'none',
              }}>
                {current.chord}
              </span>
              {chordData && (
                <div style={{ marginTop: '0.5rem', display: 'flex', justifyContent: 'center' }}>
                  <ChordDiagram
                    frets={chordData.frets}
                    fingers={chordData.fingers}
                    size={120}
                    ariaLabel={`Chord diagram for ${current.chord}`} />
                </div>
              )}
            </div>
          )}

          {/* Lyrics lines — with inline indicator on active line */}
          <div 
            ref={lyricsContainerRef}
            style={{ 
              maxHeight: '420px', 
              overflowY: 'auto',
              scrollBehavior: 'smooth',
              padding: '0.5rem 1rem',
            }}
          >
            {selectedSong.lyrics.map((line, idx) => {
              const isCurrent = idx === currentIndex;
              const isPast = idx < currentIndex;
              const isUpcoming = idx > currentIndex;
              
              return (
                <div
                  key={idx}
                  ref={el => lineRefs.current[idx] = el}
                  role="button"
                  tabIndex={isPlaying ? -1 : 0}
                  aria-label={`Line ${idx + 1}${line.chord ? `, chord: ${line.chord}` : ''}`}
                  aria-current={isCurrent ? 'step' : undefined}
                  onClick={() => !isPlaying && goToLine(idx, true)}
                  onKeyDown={e => {
                    if (!isPlaying && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      goToLine(idx, true);
                    }
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    padding: '0.5rem 0.75rem',
                    margin: '0.15rem 0',
                    borderRadius: '8px',
                    cursor: isPlaying ? 'default' : 'pointer',
                    background: isCurrent 
                      ? (beatPulse ? 'rgba(102, 126, 234, 0.15)' : 'rgba(255, 255, 255, 0.06)')
                      : 'transparent',
                    transition: 'all 0.2s ease',
                    borderLeft: isCurrent ? '3px solid var(--accent-primary)' : '3px solid transparent',
                    opacity: isPast ? 0.4 : isUpcoming ? 0.55 : 1,
                  }}
                >
                  {/* Indicator dot — moves with the line */}
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '1.2rem',
                    height: '1.2rem',
                    flexShrink: 0,
                  }}>
                    <span style={{
                      display: 'inline-block',
                      width: isCurrent ? '10px' : '6px',
                      height: isCurrent ? '10px' : '6px',
                      borderRadius: '50%',
                      background: isCurrent ? 'var(--accent-primary)' : 'transparent',
                      boxShadow: isCurrent ? '0 0 10px rgba(102, 126, 234, 0.7)' : 'none',
                      animation: isPlaying && isCurrent ? 'bounce 0.5s infinite alternate' : 'none',
                      transition: 'all 0.2s ease',
                    }} />
                  </span>
                  {/* Lyric content */}
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    {line.chord && (
                      <span style={{
                        fontSize: '0.7rem',
                        fontWeight: '600',
                        color: isCurrent ? 'var(--accent-primary)' : 'var(--text-secondary)',
                        opacity: isCurrent ? 1 : 0.6,
                      }}>
                        {line.chord}
                      </span>
                    )}
                    <span style={{
                      fontSize: isCurrent ? '1.3rem' : '1rem',
                      fontWeight: isCurrent ? '600' : '400',
                      color: isCurrent ? 'var(--text-primary)' : 'var(--text-secondary)',
                      lineHeight: '1.4',
                    }}>
                      {line.text}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Feedback display */}
      {feedback && (
        <div style={{
          textAlign: 'center',
          padding: '0.75rem',
          borderRadius: '8px',
          background: feedback.type === 'correct' ? 'rgba(0, 255, 136, 0.1)' 
                     : feedback.type === 'incorrect' ? 'rgba(255, 77, 77, 0.1)' 
                     : feedback.type === 'complete' ? 'rgba(102, 126, 234, 0.15)'
                     : 'var(--bg-tertiary)',
          marginBottom: '0.75rem',
          animation: 'fadeInUp 0.3s ease-out',
        }}>
          <span style={{ 
            fontSize: '1.2rem',
            color: feedback.type === 'correct' ? 'var(--success)'
                 : feedback.type === 'incorrect' ? 'var(--danger)'
                 : feedback.type === 'complete' ? 'var(--accent-primary)'
                 : 'var(--text-primary)',
          }}>
            {feedback.message}
          </span>
        </div>
      )}

      {/* Status bar */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-around',
        alignItems: 'center',
        padding: '0.75rem',
        background: 'var(--bg-tertiary)',
        borderRadius: 'var(--border-radius)',
        marginBottom: '0.75rem',
      }}>
        <span>🔥 {streak}</span>
        <span>{currentIndex + 1} / {selectedSong.lyrics.length}</span>
        <span>✓ {totalCorrect}</span>
        {confirmingReset ? (
          <>
            <span
              style={{
                color: 'var(--text-secondary)',
                fontSize: '0.75rem',
                marginRight: '0.5rem',
                whiteSpace: 'nowrap'
              }}
            >
              This will delete saved practice progress for ALL songs and
              cannot be undone.
            </span>
            <button
              type="button"
              onClick={() => {
                setConfirmingReset(false);
                resetProgress();
              }}
              aria-label="Confirm Reset — delete all practice progress"
              style={{
                background: 'var(--danger)',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                padding: '0.25rem 0.75rem',
                fontSize: '0.75rem',
                cursor: 'pointer',
                marginRight: '0.5rem'
              }}
            >
              Confirm Reset
            </button>
            <button
              type="button"
              onClick={() => setConfirmingReset(false)}
              aria-label="Cancel reset"
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-secondary)',
                fontSize: '0.75rem',
                cursor: 'pointer',
                textDecoration: 'underline'
              }}
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            onClick={() => setConfirmingReset(true)}
            aria-label="Reset practice progress for all songs"
            title="Reset progress"
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-secondary)',
              fontSize: '0.75rem',
              cursor: 'pointer',
              textDecoration: 'underline',
              padding: '0.25rem 0.5rem',
              opacity: 0.6
            }}
            onMouseEnter={(e) => (e.target.style.opacity = '1')}
            onMouseLeave={(e) => (e.target.style.opacity = '0.6')}
          >
            Reset All Progress
          </button>
        )}
      </div>

      {/* Action buttons */}
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
        <button type="button" className="control-btn" onClick={prevLine} aria-label="Previous line" disabled={currentIndex === 0}>
          ← Prev
        </button>
        <button 
          type="button"
          className="control-btn" 
          onClick={markCorrect}
          aria-label="Mark as correct"
          style={{ background: 'var(--success)', color: 'white' }}
        >
          ✓ Got it!
        </button>
        <button 
          type="button"
          className="control-btn" 
          onClick={markIncorrect}
          aria-label="Mark as missed"
          style={{ background: 'var(--danger)', color: 'white' }}
        >
          ✗ Missed
        </button>
        <button
          type="button"
          className="control-btn"
          onClick={handlePlaySound}
          aria-label={isPlayingSound ? 'Stop playing chord sound' : 'Play chord sound'}
          aria-pressed={isPlayingSound}
          style={{
            background: isPlayingSound ? 'var(--accent-secondary)' : 'var(--accent-secondary)',
            opacity: isPlayingSound ? 0.8 : 1
          }}
        >
          {isPlayingSound ? '🔊 Playing…' : '🔊 Play'}
        </button>
        <button type="button" className="control-btn" onClick={nextLine} aria-label="Next line" disabled={currentIndex === selectedSong.lyrics.length - 1}>
          Next →
        </button>
      </div>
    </div>
  );
}

export default PracticeMode;
export { PRACTICE_SONGS, CHORD_FREQ };
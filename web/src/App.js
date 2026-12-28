import React, { useState, useEffect } from 'react';
import { FaMusic, FaGuitar, FaMicrophone, FaBullseye } from 'react-icons/fa';
import Tuner from './components/Tuner';
import ChordLibrary from './components/ChordLibrary';
import SongLibrary from './components/SongLibrary';
import PracticeMode from './components/PracticeMode';
import { useToast } from './components/Toast';
import { safeStorageGet, safeStorageSet } from './utils/safeStorage';

const TABS = [
  { id: 'tuner', label: 'Tuner', icon: <FaMusic /> },
  { id: 'chords', label: 'Chord Library', icon: <FaGuitar /> },
  { id: 'songs', label: 'Songs', icon: <FaMicrophone /> },
  { id: 'practice', label: 'Practice', icon: <FaBullseye /> },
];

// Map a URL path's last segment to an app tab, so direct navigation to a
// sub-route (e.g. /tuner, /chords, /songs, /practice) opens the right view
// instead of 404ing on GitHub Pages (issue #841).
const ROUTE_TO_TAB = {
  tuner: 'tuner',
  chords: 'chords',
  songs: 'songs',
  practice: 'practice',
};

function tabFromRoute(route) {
  if (!route) return null;
  var seg = route.split('/').filter(Boolean).pop();
  return ROUTE_TO_TAB[seg] || null;
}

function App() {
  const { add: addToast } = useToast();
  const [activeTab, setActiveTab] = useState('tuner');
  const [practiceSongId, setPracticeSongId] = useState(null);
  // Shared instrument preference (ukulele | guitar), persisted so chord
  // diagrams in the song detail view match the user's chosen instrument
  // (issue #270). Defaults to ukulele for backwards compatibility.
  const INSTRUMENT_PREFERENCE_KEY = 'guitar-ukulele-instrument';
  const [instrument, setInstrument] = useState(() => {
    const { value: saved, error } = safeStorageGet(INSTRUMENT_PREFERENCE_KEY);
    if (error) {
      addToast(`Unable to read your saved instrument preference: ${error.message}`);
    }
    if (saved === 'guitar' || saved === 'ukulele') return saved;
    return 'ukulele';
  });
  useEffect(() => {
    const result = safeStorageSet(INSTRUMENT_PREFERENCE_KEY, instrument);
    if (!result.success) {
      addToast(`Unable to save your instrument preference: ${result.error.message}`);
    }
  }, [instrument, addToast]);

  // On first mount, honor a route preserved by the GitHub Pages 404 fallback
  // (e.g. ?__route=/chords) so a direct link or refresh opens the right tab
  // instead of always defaulting to Tuner (issue #841). Then strip the param
  // so it isn't left in the address bar.
  useEffect(() => {
    var match = window.location.search.match(/[?&]__route=([^&]*)/);
    var intended = match ? decodeURIComponent(match[1]) : null;
    var tab = intended ? tabFromRoute(intended) : null;
    if (tab) {
      setActiveTab(tab);
      window.history.replaceState(null, '', window.location.pathname);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStartPractice = (song) => {
    setPracticeSongId(song.id);
    setActiveTab('practice');
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'tuner': return <Tuner instrument={instrument} setInstrument={setInstrument} />;
      case 'chords': return <ChordLibrary instrument={instrument} setInstrument={setInstrument} />;
      case 'songs': return <SongLibrary instrument={instrument} onStartPractice={handleStartPractice} onInstrumentSwitch={setInstrument} />;
      case 'practice': return (
        <PracticeMode
          instrument={instrument}
          setInstrument={setInstrument}
          initialSongId={practiceSongId}
          onSongChange={setPracticeSongId}
          onDone={() => setPracticeSongId(null)}
        />
      );
      default: return <Tuner />;
    }
  };

  return (
    <div className="app">
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <header className="app-header" role="banner">
        <h1>Guitar & Ukulele Learning</h1>
      </header>

      <main className="main-content" id="main-content" role="main">
        {renderContent()}
      </main>

      <nav className="bottom-nav" role="navigation" aria-label="Main navigation">
        <div className="nav-list">
          {TABS.map(tab => (
            <button
              key={tab.id}
              className={`nav-btn ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
              aria-label={`Navigate to ${tab.label}`}
              aria-current={activeTab === tab.id ? 'page' : undefined}
              id={`tab-${tab.id}`}
            >
              <span className="nav-icon" aria-hidden="true">{tab.icon}</span>
              <span className="nav-label">{tab.label}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

export default App;
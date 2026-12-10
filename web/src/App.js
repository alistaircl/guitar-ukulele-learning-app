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

function App() {
  const { add: addToast } = useToast();
  // Persist the active tab so the page survives a refresh and, critically,
  // so ErrorBoundary 'Try Again' recovery re-renders the page that crashed
  // instead of always defaulting back to the Tuner (issue #747).
  const ACTIVE_TAB_KEY = 'guitar-ukulele-active-tab';
  const [activeTab, setActiveTab] = useState(() => {
    const { value: saved, error } = safeStorageGet(ACTIVE_TAB_KEY);
    if (error) {
      addToast(`Unable to read your saved active tab: ${error.message}`);
    }
    return TABS.some(tab => tab.id === saved) ? saved : 'tuner';
  });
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
  // Persist the active tab whenever it changes so ErrorBoundary recovery and
  // page refreshes restore the page the user was on (issue #747).
  useEffect(() => {
    const result = safeStorageSet(ACTIVE_TAB_KEY, activeTab);
    if (!result.success) {
      addToast(`Unable to save your active tab: ${result.error.message}`);
    }
  }, [activeTab, addToast]);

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
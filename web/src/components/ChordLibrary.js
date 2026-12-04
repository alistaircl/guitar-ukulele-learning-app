import React, { useState } from 'react';
import ChordDetail from './ChordDetail';
import ChordDiagram from './ChordDiagram';
import { FaArrowLeft, FaSearch } from 'react-icons/fa';
import { getAllChords, searchChordsByInstrument } from '../data/chords';
import { safeStorageGet, safeStorageSet } from '../utils/safeStorage';
import { useToast } from './Toast';

// Single shared preference key so Tuner, Chord Library and Song Detail all
// reflect one instrument choice (issue #370).
const PREFERENCE_KEY = 'guitar-ukulele-instrument';

function ChordLibrary({ instrument: instrumentProp, setInstrument: setSharedInstrument } = {}) {
  const [selectedChord, setSelectedChord] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const { add: addToast } = useToast();
  const [instrument, setInstrument] = useState(() => {
    // Load saved instrument from available storage on mount.
    // localStorage is preferred; sessionStorage is a fallback that at
    // least keeps the preference alive for the duration of the session.
    const { value: saved, error } = safeStorageGet(PREFERENCE_KEY);
    if (error) {
      addToast(`Unable to read your saved instrument preference: ${error.message}`);
    }
    if (saved === 'guitar' || saved === 'ukulele') {
      return saved;
    }
    return 'ukulele'; // Default to ukulele
  });
  // When a parent (App) supplies the instrument prop, this component is
  // controlled by it so Tuner, Chord Library and Song Detail stay in sync
  // (issue #370). Otherwise fall back to the persisted preference.
  const activeInstrument = instrumentProp !== undefined ? instrumentProp : instrument;
  const setActiveInstrument = (next) => {
    setInstrument(next);
    setSharedInstrument?.(next);
  };
  const [filteredChords, setFilteredChords] = useState(getAllChords(activeInstrument));

  // Update filtered chords when search query or instrument changes
  React.useEffect(() => {
    const chords = getAllChords(activeInstrument);
    if (searchQuery.trim() === '') {
      setFilteredChords(chords);
    } else {
      setFilteredChords(searchChordsByInstrument(searchQuery, activeInstrument));
    }
  }, [searchQuery, activeInstrument]);

  // Save instrument preference to available storage when it changes.
  // localStorage is preferred; sessionStorage is a fallback. In private
  // browsing or when storage is blocked, the write silently fails and the
  // preference just won't persist across refreshes (silent fallback).
  // When parent-controlled (instrumentProp provided), the parent owns
  // persistence so we don't write here.
  React.useEffect(() => {
    if (instrumentProp !== undefined) {
      return;
    }
    const result = safeStorageSet(PREFERENCE_KEY, instrument);
    if (!result.success) {
      addToast(`Unable to save your instrument preference: ${result.error.message}`);
    }
  }, [instrument, instrumentProp, addToast]);

  const toggleInstrument = () => {
    const nextInstrument = activeInstrument === 'ukulele' ? 'guitar' : 'ukulele';
    setActiveInstrument(nextInstrument);
    setSearchQuery('');
  };

  return (
    <div className="section">
      {selectedChord ? (
        <ChordPage 
          chord={selectedChord}
          onGoBack={() => setSelectedChord(null)}
        />
      ) : (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
            <h2 className="section-title" style={{ margin: 0 }}>Chord Library</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>

              <button
                type="button"
                onClick={toggleInstrument}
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
                aria-label={`Current instrument: ${activeInstrument}. Click to switch to ${activeInstrument === 'ukulele' ? 'guitar' : 'ukulele'} chords`}
              >
                {activeInstrument === 'ukulele' ? (
                <span style={{ fontSize: '1.2rem' }}>🎵</span>
              ) : (
                <span style={{ fontSize: '1.2rem' }}>🎸</span>
              )}
              {activeInstrument === 'ukulele' ? 'Ukulele' : 'Guitar'}<span style={{ fontSize: '0.8rem', opacity: 0.7, marginLeft: '0.25rem' }}> • current</span>
              </button>
            </div>
          </div>
          
          {/* Search bar */}
          <div className="search-bar">
            <input
              type="text"
              placeholder={`Search ${activeInstrument} chords (C, G, Am, F, etc.)...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
              aria-label={`Search ${activeInstrument} chords`}
            />
            <FaSearch className="search-icon" aria-hidden="true" />
          </div>
          
          <div className="chord-grid">
            {filteredChords.map(chord => (
              <ChordCard
                key={chord.name}
                chord={chord}
                selected={selectedChord?.name === chord.name}
                onClick={() => setSelectedChord(chord)}
              />
            ))}
            {filteredChords.length === 0 && searchQuery.trim() !== '' && (
              <div className="no-results">
                No chords found for "{searchQuery}". Try a different search.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function ChordPage({ chord, onGoBack }) {
  return (
    <div className="chord-page">
      <div className="chord-page-header">
        <button type="button" onClick={onGoBack} className="back-button" aria-label="Back to Chord Library">
          <FaArrowLeft aria-hidden="true" /> Back to Chord Library
        </button>
        <h2 className="section-title">{chord.name}</h2>
      </div>
      <ChordDetail chord={chord} showPrimaryLabel={true} onClose={onGoBack} />
    </div>
  );
}

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

function ChordCard({ chord, selected, onClick }) {
  // Count distinct fingers actually used (not fretted strings), so barre
  // shapes where one finger presses multiple strings aren't overstated.
  // Falls back to the fretted-string count when no finger data is present.
  const fingerCount = (chord.fingers || []).filter(f => f > 0).length
    ? new Set(chord.fingers.filter(f => f > 0)).size
    : chord.frets.filter(f => f > 0).length;
  // Count only variations that are distinct from the primary shape (same dedupe
  // logic as ChordDetail, issue #190 — a variation whose frets AND fingers
  // equal the primary is a duplicate and should not be advertised as available).
  const distinctVariations = (chord.variations || []).filter(
    (v) => !(v.frets.length === chord.frets.length &&
             v.frets.every((f, i) => f === chord.frets[i]) &&
             (v.fingers || []).length === chord.fingers.length &&
             (v.fingers || []).every((f, i) => f === chord.fingers[i]))
  );
  const variationCount = distinctVariations.length > 0 ? distinctVariations.length + 1 : 0;
  // Fret position shown on the card so the shape is playable at a glance
  // (open-position voicings start at the nut, per user preference).
  const positiveFrets = chord.frets.filter(f => f > 0);
  const fretLabel = positiveFrets.length === 0
    ? 'Open'
    : positiveFrets.length === 1
      ? `${ordinal(positiveFrets[0])} fret`
      : [...new Set(positiveFrets)].sort((a, b) => a - b).map(ordinal).join(', ') + ' frets';
  return (
    <div
      className={`chord-card ${selected ? 'selected' : ''}`}
      onClick={onClick}
      role="button"
      aria-pressed={selected}
      aria-label={`${chord.name} chord diagram showing ${fingerCount} finger${fingerCount !== 1 ? 's' : ''}${variationCount > 0 ? `, ${variationCount} variation${variationCount > 1 ? 's' : ''} available` : ''}`}
      tabIndex={0}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(); }}}
    >
      <div className="chord-name">{chord.name}</div>
      <ChordDiagram frets={chord.frets} fingers={chord.fingers} size={100} className="chord-diagram" />
      <div className="chord-details" style={{ display: 'flex', alignItems: 'center', gap: '0.15rem', fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.3rem' }}>
        <span>{fretLabel}</span>
        <span style={{ opacity: 0.6 }}> • </span>
        <span>{fingerCount > 0 ? `${fingerCount} finger${fingerCount !== 1 ? 's' : ''}` : 'Open chord'}</span>
        {variationCount > 0 && (
          <>
            <span style={{ opacity: 0.6 }}> • </span>
            <span>{variationCount} variation{variationCount > 1 ? 's' : ''} available</span>
          </>
        )}
      </div>
    </div>
  );
}

export default ChordLibrary;
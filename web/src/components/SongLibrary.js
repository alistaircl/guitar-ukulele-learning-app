import React, { useState } from 'react';
// import ChordDiagram from './ChordLibrary'; // Reuse the ChordDiagram from ChordLibrary
import SongDetail from './SongDetail';
import { PRACTICE_SONGS } from './PracticeMode';
import { safeStorageGet, safeStorageSet } from '../utils/safeStorage';
import { useToast } from './Toast';
import { FaSearch } from 'react-icons/fa';

// Map difficulty values to CSS class names
const DIFFICULTY_CLASS_MAP = {
  'Beginner': 'easy',
  'Intermediate': 'medium',
  'Hard': 'hard'
};

// Persist Song Library filters (search, difficulty, key) so they survive
// navigating away from the Songs tab and returning (issue #482).
const SONG_FILTERS_KEY = 'guitar-ukulele-song-filters';

function SongLibrary({ instrument = 'ukulele', onStartPractice, onInstrumentSwitch }) {
  const { add: addToast } = useToast();
  const [selectedSongId, setSelectedSongId] = useState(null);
  const [viewMode, setViewMode] = useState('grid'); // 'grid' or 'detail'
  // Restore persisted filters so they survive navigating away and back (issue #482)
  const { value: raw, error: readError } = safeStorageGet(SONG_FILTERS_KEY);
  if (readError) {
    addToast('Unable to read your saved song filters (storage unavailable).');
  }
  const parsedFilters = raw
    ? (() => {
        try {
          return JSON.parse(raw);
        } catch {
          return null;
        }
      })()
    : null;
  const initialFilters = {
    searchQuery: parsedFilters?.searchQuery ?? '',
    difficultyFilter: parsedFilters?.difficultyFilter ?? 'All',
    keyFilter: parsedFilters?.keyFilter ?? 'All',
  };
  const [searchQuery, setSearchQuery] = useState(initialFilters.searchQuery);
  const [difficultyFilter, setDifficultyFilter] = useState(initialFilters.difficultyFilter);
  const [keyFilter, setKeyFilter] = useState(initialFilters.keyFilter);

  // Get unique difficulties and keys for filter dropdowns
  const difficulties = ['All', ...new Set(PRACTICE_SONGS.map(s => s.difficulty))];
  const keys = ['All', ...new Set(PRACTICE_SONGS.map(s => s.key))];

  // Filter songs based on search and filters
  const filteredSongs = PRACTICE_SONGS.filter(song => {
    const matchesSearch = searchQuery === '' || 
      song.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      song.artist.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDifficulty = difficultyFilter === 'All' || song.difficulty === difficultyFilter;
    const matchesKey = keyFilter === 'All' || song.key === keyFilter;
    return matchesSearch && matchesDifficulty && matchesKey;
  });

  // Persist filters whenever they change so they survive navigation (issue #482)
  React.useEffect(() => {
    const result = safeStorageSet(
      SONG_FILTERS_KEY,
      JSON.stringify({ searchQuery, difficultyFilter, keyFilter })
    );
    if (!result.success) {
      addToast(`Unable to save your song filters: ${result.error.message}`);
    }
  }, [searchQuery, difficultyFilter, keyFilter, addToast]);

  // Find song by ID
  const selectedSong = PRACTICE_SONGS.find(s => s.id === selectedSongId);

  const handleSongSelect = (songId) => {
    setSelectedSongId(songId);
    setViewMode('detail');
  };

  const handleBackToGrid = () => {
    setViewMode('grid');
  };

  const clearFilters = () => {
    setSearchQuery('');
    setDifficultyFilter('All');
    setKeyFilter('All');
  };

  const toggleInstrument = () => {
    onInstrumentSwitch?.(instrument === 'ukulele' ? 'guitar' : 'ukulele');
  };

  return (
    <div className="section">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h2 className="section-title" style={{ margin: 0 }}>Song Library</h2>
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
          aria-label={`Current instrument: ${instrument}. Click to switch to ${instrument === 'ukulele' ? 'guitar' : 'ukulele'}`}>
          {instrument === 'ukulele' ? (
            <span style={{ fontSize: '1.2rem' }} aria-hidden="true">🎵</span>
          ) : (
            <span style={{ fontSize: '1.2rem' }} aria-hidden="true">🎸</span>
          )}
          {instrument === 'ukulele' ? 'Ukulele' : 'Guitar'}
        </button>
      </div>
      
      {/* Search and Filter Bar (hidden while a song detail is open - issue #315) */}
      {viewMode === 'grid' && (
        <div className="search-bar" style={{ marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
          <FaSearch className="search-icon" aria-hidden="true" />
          <input
            type="text"
            className="search-input"
            placeholder="Search by title or artist..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search songs"
          />
          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            className="filter-select"
            style={{ maxWidth: '150px' }}
            aria-label="Filter by difficulty"
          >
            {difficulties.map(d => (
              <option key={d} value={d}>{d === 'All' ? 'All Difficulties' : d}</option>
            ))}
          </select>
          <select
            value={keyFilter}
            onChange={(e) => setKeyFilter(e.target.value)}
            className="filter-select"
            style={{ maxWidth: '120px' }}
            aria-label="Filter by key"
          >
            {keys.map(k => (
              <option key={k} value={k}>{k === 'All' ? 'All Keys' : k}</option>
            ))}
          </select>
        </div>
      )}
      
      {viewMode === 'grid' ? (
        // Song Grid View
        <div className="song-grid">
          {filteredSongs.length === 0 ? (
            <div className="no-results">
              <p>No songs match your filters.</p>
              <p>Try broadening your difficulty or key filters.</p>
              <button
                type="button"
                className="control-btn"
                onClick={clearFilters}
                style={{ marginTop: '0.5rem', padding: '0.4rem 0.9rem' }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            filteredSongs.map(song => (
              <div
                key={song.id}
                className={`song-card ${selectedSongId === song.id ? 'selected' : ''}`}
                onClick={() => handleSongSelect(song.id)}
                onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSongSelect(song.id); } }}
                role="button"
                tabIndex={0}
                aria-pressed={selectedSongId === song.id}
                aria-label={`${song.title} by ${song.artist}, ${song.difficulty} difficulty`}
              >
                <div className="song-title">{song.title}</div>
                <div className="song-artist">{song.artist}</div>
                <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                  <span className={`song-difficulty ${DIFFICULTY_CLASS_MAP[song.difficulty] || song.difficulty}`}>{song.difficulty}</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Key: {song.key} • {song.bpm} BPM
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        // Song Detail View
        <SongDetail 
          songId={selectedSongId} 
          onBack={handleBackToGrid}
          onStartPractice={onStartPractice}
          instrument={instrument}
          onInstrumentSwitch={onInstrumentSwitch}
        />
      )}

      {/* Practice button (always visible in grid mode) */}
      {viewMode === 'grid' && selectedSongId && (
        <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
          <button
            type="button"
            className="control-btn"
            onClick={(e) => { e.stopPropagation(); if (onStartPractice) onStartPractice(selectedSong); }}
          >
            🎯 Practice this song
          </button>
        </div>
      )}
    </div>
  );
}

export default SongLibrary;
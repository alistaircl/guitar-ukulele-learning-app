import React, { useState } from 'react';
// Import the song data with lyrics from PracticeMode
import { PRACTICE_SONGS } from './PracticeMode';
// Import chord diagram + lookup so the song detail view can render
// fretboard diagrams for each chord used in the song (fixes #183).
import ChordDiagram from './ChordDiagram';
import { getChordByInstrument } from '../data/chords';

function SongDetail({ songId, onBack, onStartPractice, instrument = 'ukulele', onInstrumentSwitch }) {
  // Find the song by ID
  const song = PRACTICE_SONGS.find(s => s.id === songId);

  // The instrument whose library was searched, used to surface a helpful
  // fallback message and optional cross-instrument quick switch (issue #655).
  // Hooks must be declared before the early return below so they run in the
  // same order on every render (react-hooks/rules-of-hooks).
  const otherInstrument = instrument === 'ukulele' ? 'guitar' : 'ukulele';
  // Tracks a single chord being previewed in the *other* instrument's library
  // inline, so users can view that voicing without changing the global
  // instrument setting for every tab (issue #816).
  const [previewChord, setPreviewChord] = useState(null);

  if (!song) {
    return <div>Song not found</div>;
  }

  // Resolve each chord name used in the song to its frets/fingers data.
  // Songs store chord names (e.g. 'Am', 'F#'); the chord library's
  // getChordByName() looks up the matching shape. If a chord isn't in the
  // database we still show its name so users at least see what's required.
  const resolvedChords = (song.chords || []).map(name => ({
    name,
    chord: getChordByInstrument(name, instrument),
  }));

  return (
    <div className="section">
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <button 
          type="button"
          className="control-btn" 
          onClick={(e) => { e.preventDefault(); onBack(); }}
          aria-label="Back to Songs"
          style={{ padding: '0.5rem 1rem', fontSize: '0.9rem' }}
        >
          ← Back to Songs
        </button>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <h2 style={{ margin: 0 }}>{song.title}</h2>
          {onStartPractice && (
            <button
              className="control-btn"
              onClick={() => onStartPractice(song)}
              aria-label="Practice this song"
              style={{
                padding: '0.5rem 1rem',
                fontSize: '0.9rem',
                background: 'var(--accent-primary)',
                color: 'white',
                border: 'none',
                borderRadius: 4,
                cursor: 'pointer'
              }}
            >
              🎯 Practice this song
            </button>
          )}
        </div>
      </div>
      
      <div style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
        {song.artist} • Key: {song.key} • {song.bpm} BPM
      </div>

      {/* Chord reference: diagrams for every chord used in the song (#183).
          Rendered before the chord sheet so users have a fretboard reference
          without having to flip to the Chord Library tab. */}
      {resolvedChords.length > 0 && (
        <div style={{ marginBottom: '1.5rem' }}>
          <h3 style={{ marginTop: 0, marginBottom: '0.75rem' }}>Chords Used</h3>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.75rem',
              alignItems: 'flex-start',
            }}
            aria-label={`Chord diagrams for ${song.title}`}
          >
            {resolvedChords.map(({ name, chord }) => (
              <div
                key={name}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  padding: '0.5rem 0.5rem 0.6rem',
                  background: 'var(--bg-tertiary)',
                  borderRadius: '8px',
                  minWidth: '90px',
                }}
              >
                <div
                  style={{
                    fontWeight: '700',
                    color: 'var(--accent-primary)',
                    marginBottom: '0.25rem',
                    fontSize: '0.95rem',
                  }}
                >
                  {name}
                </div>
                {chord ? (
                  <ChordDiagram
                    frets={chord.frets}
                    fingers={chord.fingers}
                    size={90}
                    className="chord-diagram"
                    ariaLabel={`${name} chord diagram`}
                  />
                ) : (
                  <div
                    style={{
                      width: 90,
                      height: 90,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--text-secondary)',
                      fontSize: '0.75rem',
                      textAlign: 'center',
                      padding: '0 0.25rem',
                    }}
                    aria-label={`${name} chord diagram not available in ${instrument} library`}
                  >
                    Diagram not in {instrument} library
                    {getChordByInstrument(name, otherInstrument) && (
                      <>
                        <p style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', margin: '0.25rem 0 0' }}>
                          {otherInstrument} voicing available
                        </p>
                        <button
                          type="button"
                          onClick={() => setPreviewChord(name)}
                          aria-label={`Preview ${name} in ${otherInstrument} (this chord only)`}
                          style={{
                            marginTop: '0.25rem',
                            fontSize: '0.65rem',
                            padding: '0.15rem 0.5rem',
                            background: 'var(--bg-tertiary)',
                            color: 'var(--text-primary)',
                            border: '1px solid var(--border)',
                            borderRadius: '4px',
                            cursor: 'pointer',
                          }}
                        >
                          Show {otherInstrument} voicing
                        </button>
                        {previewChord === name && (
                          <div style={{ marginTop: '0.35rem' }}>
                            <p style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', marginBottom: '0.2rem' }}>
                              Previewing {otherInstrument} voicing — global instrument unchanged
                            </p>
                            <ChordDiagram
                              frets={getChordByInstrument(name, otherInstrument).frets}
                              fingers={getChordByInstrument(name, otherInstrument).fingers}
                              size={72}
                              className="chord-diagram"
                              ariaLabel={`${name} ${otherInstrument} chord diagram`}
                            />
                            <button
                              type="button"
                              onClick={() => setPreviewChord(null)}
                              aria-label="Hide preview"
                              style={{
                                marginTop: '0.2rem',
                                fontSize: '0.6rem',
                                padding: '0.1rem 0.4rem',
                                background: 'transparent',
                                color: 'var(--text-secondary)',
                                border: 'none',
                                borderRadius: '4px',
                                cursor: 'pointer',
                                textDecoration: 'underline',
                              }}
                            >
                              Hide
                            </button>
                          </div>
                        )}
                      </>
                    )}
                    {onInstrumentSwitch && (
                      <button
                        type="button"
                        onClick={() => onInstrumentSwitch(otherInstrument)}
                        aria-label={`Switch entire app to ${otherInstrument} for ${name} diagram`}
                        style={{
                          marginTop: '0.25rem',
                          fontSize: '0.65rem',
                          padding: '0.15rem 0.5rem',
                          background: 'var(--accent-primary)',
                          color: 'white',
                          border: 'none',
                          borderRadius: '4px',
                          cursor: 'pointer',
                        }}
                      >
                        Switch app to {otherInstrument}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Chord sheet view: chords inline above lyrics — Ultimate Guitar style */}
      <div>
        <h3 style={{ marginTop: 0, marginBottom: '0.75rem' }}>Chord Sheet</h3>
        <div style={{ 
          fontFamily: '"Fira Code", "SF Mono", "Cascadia Code", monospace',
          fontSize: '1rem', 
          lineHeight: '1.1',
          whiteSpace: 'pre-wrap',
          background: 'var(--bg-tertiary)',
          borderRadius: '8px',
          padding: '1rem 1.25rem',
          overflowX: 'auto'
        }}>
          {song.lyrics.map((line, index) => (
            <div 
              key={`${song.id}-lyric-${index}`} 
              style={{ marginBottom: '0.3rem' }}
            >
              {/* Chord line — shown above lyrics when present */}
              {line.chord && (
                <div style={{ 
                  color: 'var(--accent-primary)', 
                  fontWeight: '600',
                  marginBottom: '0.1rem'
                }}>
                  {line.chord}
                </div>
              )}
              {/* Lyric line */}
              <div style={{ color: 'var(--text-primary)' }}>
                {line.text}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default SongDetail;

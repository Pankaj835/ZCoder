import React from 'react';
import './RunPanel.css';

const LANGUAGES = [
  { id: '50', name: 'C' },
  { id: '54', name: 'C++' },
  { id: '71', name: 'Python' },
  { id: '62', name: 'Java' },
  { id: '63', name: 'JavaScript' },
];

const RunPanel = ({
  language,
  onLanguageChange,
  input,
  onInputChange,
  output,
  ranBy,
  running,
  onRun,
}) => (
  <div className="runPanel">
    <div className="runBar">
      <select
        className="runSelect"
        value={language}
        onChange={(e) => onLanguageChange(e.target.value)}
        aria-label="Language"
      >
        {LANGUAGES.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
      </select>
      <button className="runBtn" onClick={onRun} disabled={running}>
        {running ? 'Running…' : 'Run'}
      </button>
      {ranBy && <span className="runMeta">Last run by {ranBy}</span>}
    </div>

    <div className="runBody">
      <div className="runCol">
        <label htmlFor="roomInput">Input</label>
        <textarea
          id="roomInput"
          value={input}
          onChange={(e) => onInputChange(e.target.value)}
          placeholder="Program input (stdin), shared with the room"
          spellCheck={false}
        />
      </div>
      <div className="runCol">
        <label>Output</label>
        <pre className="runOutput">{output || 'Run the code to see the output here.'}</pre>
      </div>
    </div>
  </div>
);

export default RunPanel;

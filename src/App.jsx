import { useState } from "react";
import "./logs.css";

function App() {
  const [logsInput, setLogsInput] = useState(
    [
      "192.168.0.1 200 LOGIN_SUCCESS",
      "192.168.0.2 500 API_ERROR",
      "192.168.0.1 500 LOGIN_FAILURE",
      "192.168.0.3 200 LOGIN_SUCCESS",
      "192.168.0.4 403 LOGIN_FAILURE",
      "192.168.0.2 500 LOGIN_FAILURE",
      "192.168.0.5 200 LOGIN_SUCCESS",
    ].join("\n")
  );

  const [queries, setQueries] = useState([
    { id: 1, l: 1, r: 5, type: "uniqueIp" },
    { id: 2, l: 1, r: 7, type: "errors500" },
    { id: 3, l: 1, r: 7, type: "loginFailures" },
  ]);

  const [results, setResults] = useState([]);

  const parseLogs = () => {
    const lines = logsInput
      .split("\n")
      .map(line => line.trim())
      .filter(line => line.length > 0);

    const logs = lines.map(line => {
      const parts = line.split(/[,\s]+/).filter(Boolean);
      const ip = parts[0] || "";
      const status = Number(parts[1]) || 0;
      const event = parts[2] || "";
      return { ip, status, event };
    });

    return logs;
  };

  const addQuery = () => {
    const logs = parseLogs();
    const n = logs.length || 1;
    setQueries(prev => [
      ...prev,
      {
        id: prev.length ? prev[prev.length - 1].id + 1 : 1,
        l: 1,
        r: n,
        type: "uniqueIp",
      },
    ]);
  };

  const handleQueryChange = (id, field, value) => {
    setQueries(prev =>
      prev.map(q =>
        q.id === id ? { ...q, [field]: field === "l" || field === "r" ? Number(value) : value } : q
      )
    );
  };

  const deleteQuery = id => {
    setQueries(prev => prev.filter(q => q.id !== id));
  };

  const runMoAlgorithm = () => {
    const logs = parseLogs();
    const n = logs.length;

    if (n === 0) {
      alert("No logs loaded. Please paste some log lines first.");
      return;
    }

    const preparedQueries = [];
    queries.forEach((q, idx) => {
      const l = Number(q.l) - 1;
      const r = Number(q.r) - 1;
      if (
        Number.isInteger(l) &&
        Number.isInteger(r) &&
        l >= 0 &&
        r >= 0 &&
        l <= r &&
        r < n
      ) {
        preparedQueries.push({
          l,
          r,
          idx,
          type: q.type,
        });
      }
    });

    if (preparedQueries.length === 0) {
      alert("No valid queries. Check L/R ranges.");
      return;
    }

    const blockSize = Math.max(1, Math.floor(Math.sqrt(n)));

    preparedQueries.sort((a, b) => {
      const blockA = Math.floor(a.l / blockSize);
      const blockB = Math.floor(b.l / blockSize);
      if (blockA !== blockB) return blockA - blockB;
      return blockA % 2 === 0 ? a.r - b.r : b.r - a.r;
    });

    const freqIp = new Map();
    let distinctIp = 0;
    let count500 = 0;
    let countLoginFailures = 0;

    const inRange = new Array(n).fill(false);

    const addIndex = pos => {
      if (inRange[pos]) return;
      const log = logs[pos];

      const prev = freqIp.get(log.ip) || 0;
      const next = prev + 1;
      freqIp.set(log.ip, next);
      if (prev === 0) distinctIp++;

      if (log.status === 500) count500++;
      if (log.event.toUpperCase() === "LOGIN_FAILURE") countLoginFailures++;

      inRange[pos] = true;
    };

    const removeIndex = pos => {
      if (!inRange[pos]) return;
      const log = logs[pos];

      const prev = freqIp.get(log.ip) || 0;
      const next = prev - 1;
      if (next <= 0) {
        freqIp.delete(log.ip);
        if (prev > 0) distinctIp--;
      } else {
        freqIp.set(log.ip, next);
      }

      if (log.status === 500) count500--;
      if (log.event.toUpperCase() === "LOGIN_FAILURE") countLoginFailures--;

      inRange[pos] = false;
    };

    const ans = new Array(queries.length).fill(null);

    let curL = 0;
    let curR = -1;

    for (const q of preparedQueries) {
      while (curL > q.l) addIndex(--curL);
      while (curR < q.r) addIndex(++curR);
      while (curL < q.l) removeIndex(curL++);
      while (curR > q.r) removeIndex(curR--);

      if (q.type === "uniqueIp") {
        ans[q.idx] = distinctIp;
      } else if (q.type === "errors500") {
        ans[q.idx] = count500;
      } else if (q.type === "loginFailures") {
        ans[q.idx] = countLoginFailures;
      } else {
        ans[q.idx] = null;
      }
    }

    setResults(ans);
  };

  return (
    <div className="logs-page">
      <div className="logs-container">
        <header className="logs-header">
          <h1>Log Range Query Analyzer</h1>
          <p className="logs-subtitle">Powered by Mo's Algorithm for efficient range queries</p>
        </header>

        <section className="logs-card logs-input-card">
          <h2>Log Entries</h2>
          <p className="logs-hint">Each line format: <code>IP STATUS_CODE EVENT_TYPE</code></p>
          <textarea
            className="logs-textarea"
            rows={8}
            value={logsInput}
            onChange={e => setLogsInput(e.target.value)}
            placeholder="Example: 192.168.0.1 500 LOGIN_FAILURE"
          />
          <div className="logs-count">Total logs parsed: <span>{parseLogs().length}</span></div>
        </section>

        <section className="logs-card logs-query-card">
          <h2>Queries</h2>
          <button type="button" className="logs-button-primary" onClick={addQuery}>
            Add Query
          </button>

          <div className="logs-query-list">
            {queries.map((q, idx) => (
              <div key={q.id} className="logs-query-row">
                <span className="logs-query-label">Query #{idx + 1}</span>

                <label className="logs-input-group">
                  <span>L</span>
                  <input
                    className="logs-input"
                    type="number"
                    min="1"
                    value={q.l}
                    onChange={e => handleQueryChange(q.id, "l", e.target.value)}
                  />
                </label>

                <label className="logs-input-group">
                  <span>R</span>
                  <input
                    className="logs-input"
                    type="number"
                    min="1"
                    value={q.r}
                    onChange={e => handleQueryChange(q.id, "r", e.target.value)}
                  />
                </label>

                <label className="logs-input-group">
                  <span>Type</span>
                  <select
                    className="logs-select"
                    value={q.type}
                    onChange={e => handleQueryChange(q.id, "type", e.target.value)}
                  >
                    <option value="uniqueIp">Unique IP count</option>
                    <option value="errors500">500 error count</option>
                    <option value="loginFailures">Login failure count</option>
                  </select>
                </label>

                <button
                  type="button"
                  className="logs-button-delete"
                  onClick={() => deleteQuery(q.id)}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          <button type="button" className="logs-button-primary logs-button-run" onClick={runMoAlgorithm}>
            Run All Queries
          </button>
        </section>

        {results.length > 0 && (
          <section className="logs-card logs-results-card">
            <h2>Results</h2>
            <div className="logs-results-grid">
              {results.map((res, i) => (
                <div key={i} className="logs-result-item">
                  <div className="logs-result-label">Result #{i + 1}</div>
                  <div className="logs-result-value">{res === null ? "-" : res}</div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

export default App;

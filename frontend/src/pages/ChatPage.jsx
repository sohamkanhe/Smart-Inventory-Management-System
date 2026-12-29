import { useCallback, useEffect, useRef, useState } from 'react';
import { Send, Sparkles, Trash2, Lock } from 'lucide-react';
import { apiRequest, formatDateTime } from '../api';
import { useAuth } from '../context/AuthContext';

const STARTER_QUESTIONS = [
  'Which products are currently low on stock?',
  'What are our total sales excluding cancelled orders?',
  'How many orders are pending right now?',
  'List all suppliers and how many products each supplies',
];

function ResultPreviewTable({ rows }) {
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const columns = Object.keys(rows[0]);
  return (
    <div className="table-wrapper" style={{ maxBlockSize: 220, marginTop: '0.6rem' }}>
      <table className="data-table">
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr key={idx}>
              {columns.map((col) => (
                <td key={col} data-label={col}>
                  {row[col] === null || row[col] === undefined ? '—' : String(row[col])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ChatPage({ notify }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/chat/history');
      setMessages(res.data);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, sending]);

  const submitQuestion = async (text) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setError('');
    setSending(true);
    setQuestion('');
    try {
      const res = await apiRequest('/chat/ask', {
        method: 'POST',
        body: JSON.stringify({ question: trimmed }),
      });
      setMessages((prev) => [...prev, res.data]);
    } catch (err) {
      setError(err.message);
      setQuestion(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitQuestion(question);
  };

  const handleClearHistory = async () => {
    if (messages.length === 0) return;
    try {
      await apiRequest('/chat/history', { method: 'DELETE' });
      setMessages([]);
      setError('');
      notify('Your chat history has been cleared.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <section className="card chat-card" aria-labelledby="chat-section-heading">
      <div className="card-header">
        <div>
          <h2 id="chat-section-heading" className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <Sparkles size={17} aria-hidden="true" style={{ color: 'var(--brand)' }} />
            AI Data Assistant
          </h2>
          <span className="cell-sub" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <Lock size={12} aria-hidden="true" />
            Private history for {user?.name} · Powered by Gemini (read-only MySQL)
          </span>
        </div>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={handleClearHistory}
          disabled={messages.length === 0 || sending}
        >
          <Trash2 size={14} aria-hidden="true" />
          Clear History
        </button>
      </div>

      <div className="chat-thread" role="log" aria-live="polite" aria-label="Chat conversation">
        {loading ? (
          <div className="empty-state">Loading your chat history…</div>
        ) : messages.length === 0 ? (
          <div className="chat-empty">
            <p style={{ fontWeight: 600, color: 'var(--text)' }}>
              Ask anything about your inventory, orders, or suppliers.
            </p>
            <p className="cell-sub">
              Questions are converted to safe read-only SQL queries and answered from live MySQL data.
            </p>
            <div className="chat-chips">
              {STARTER_QUESTIONS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => submitQuestion(sample)}
                  disabled={sending}
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="chat-pair">
              <div className="chat-bubble chat-user">
                <div className="chat-meta">You · {formatDateTime(msg.created_at)}</div>
                <p>{msg.question}</p>
              </div>
              <div className="chat-bubble chat-assistant">
                <div className="chat-meta">SmartStock Assistant</div>
                <p>{msg.answer}</p>
                {msg.generated_sql ? (
                  <details className="chat-sql-details">
                    <summary>
                      View SQL query ({msg.row_count} row{msg.row_count === 1 ? '' : 's'})
                    </summary>
                    <pre className="chat-sql-code">{msg.generated_sql}</pre>
                    <ResultPreviewTable rows={msg.result_preview} />
                  </details>
                ) : null}
              </div>
            </div>
          ))
        )}

        {sending ? (
          <div className="chat-bubble chat-assistant">
            <div className="chat-meta">SmartStock Assistant</div>
            <p style={{ color: 'var(--text-soft)' }}>Generating SQL and analyzing results…</p>
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      <div className="chat-composer-wrap">
        {error ? (
          <div className="form-error" role="alert" style={{ marginBottom: '0.6rem' }}>
            {error}
          </div>
        ) : null}
        <form className="chat-composer" onSubmit={handleSubmit}>
          <label htmlFor="chat-question-input" className="visually-hidden">
            Ask a question about inventory or orders
          </label>
          <input
            id="chat-question-input"
            type="text"
            className="input"
            placeholder="Ask e.g. Which products have less than 10 units in stock?"
            maxLength={500}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={sending}
          />
          <button type="submit" className="btn btn-primary" disabled={sending || !question.trim()}>
            <Send size={15} aria-hidden="true" />
            Ask
          </button>
        </form>
      </div>
    </section>
  );
}

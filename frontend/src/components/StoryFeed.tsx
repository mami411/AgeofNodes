import { useEffect, useState } from 'react';
import { BACKEND_URL } from '../config';

interface Story {
  timestamp: number;
  text: string;
  eventType: string;
}

const EVENT_COLORS: Record<string, string> = {
  attack:          '#ef4444',
  neutral_attack:  '#f97316',
  claim:           '#22c55e',
  crisis_triggered:'#eab308',
  crisis_resolved: '#a855f7',
  tick:            '#6b7280',
};

export function StoryFeed() {
  const [stories, setStories] = useState<Story[]>([]);
  const [error, setError] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;

    async function fetchStories() {
      try {
        const res = await fetch(`${BACKEND_URL}/api/stories?limit=15`);
        if (!res.ok) throw new Error('bad response');
        const data = await res.json();
        setStories(data.stories ?? []);
        setError(false);
      } catch {
        setError(true);
      }
    }

    fetchStories();
    timer = setInterval(fetchStories, 5_000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="story-feed">
      <h3 className="section-title">Chronicle</h3>
      {error && (
        <p className="story-error">Backend offline — start <code>npm run dev</code> in /backend</p>
      )}
      {stories.length === 0 && !error && (
        <p className="story-empty">Waiting for events…</p>
      )}
      <div className="story-list">
        {stories.map((s, i) => (
          <div key={i} className="story-item" style={{ borderLeftColor: EVENT_COLORS[s.eventType] ?? '#555' }}>
            <span className="story-type" style={{ color: EVENT_COLORS[s.eventType] ?? '#999' }}>
              {s.eventType}
            </span>
            <p className="story-text">{s.text}</p>
            <span className="story-time">{new Date(s.timestamp).toLocaleTimeString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

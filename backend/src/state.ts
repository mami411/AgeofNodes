export interface Story {
  timestamp: number;
  text: string;
  eventType: string;
}

const stories: Story[] = [];
let lastTickAt = 0;

export function storeStory(text: string, eventType: string): void {
  stories.unshift({ timestamp: Date.now(), text, eventType });
  if (stories.length > 100) stories.pop();
}

export function getRecentStories(limit = 20): Story[] {
  return stories.slice(0, limit);
}

export function setLastTick(ts: number): void {
  lastTickAt = ts;
}

export function getLastTick(): number {
  return lastTickAt;
}

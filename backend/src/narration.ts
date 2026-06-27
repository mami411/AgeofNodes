import Anthropic from '@anthropic-ai/sdk';
import { config } from './config';
import { storeStory } from './state';

const FALLBACK: Record<string, string[]> = {
  attack: [
    'The armies clashed at the border. Steel met steel and fate was decided on-chain.',
    'War drums echoed across the plains as a territory changed hands by seeded roll.',
  ],
  claim: [
    'The harvest is brought in. The treasury swells with on-chain yield.',
    'Resources flow from the land to fill the coffers of its ruler.',
  ],
  crisis_triggered: [
    'Calamity strikes. The people look to their ruler for guidance.',
    'Dark clouds gather over the territory. A decision must be made.',
  ],
  crisis_resolved: [
    'The ruler has spoken. The crisis is resolved, the outcome written immutably on-chain.',
    'Order is restored. The effects ripple through the territory.',
  ],
  neutral_attack: [
    'The Unclaimed surge forward, hungry for land.',
    'Gray banners advance across the frontier. The neutral faction presses its advantage.',
  ],
  tick: [
    'Another cycle completes. Yield accrues, upkeep is levied, the world turns.',
  ],
};

function fallback(eventType: string): string {
  const pool = FALLBACK[eventType] ?? FALLBACK['tick'];
  return pool[Math.floor(Math.random() * pool.length)];
}

let anthropic: Anthropic | null = null;
if (config.anthropicKey) {
  anthropic = new Anthropic({ apiKey: config.anthropicKey });
}

const SYSTEM_PROMPT = `You are the chronicler of DOMINION, a world of warring territories on the Monad blockchain.
Narrate events in 1-3 sentences. Dramatic, medieval-fantasy tone.
CRITICAL RULES:
- You narrate ONLY what the game engine already decided. Numbers come from the contract. Do not invent outcomes.
- Output: plain text only. No JSON, no markdown, no brackets.
- Max 3 sentences.`;

export async function generateNarration(
  eventType: string,
  eventData: Record<string, unknown>,
): Promise<void> {
  const text = await (async () => {
    if (!anthropic) return fallback(eventType);
    try {
      const userPrompt = `Event: ${eventType}\nData: ${JSON.stringify(eventData, null, 0)}\n\nNarrate this event in 1-3 sentences.`;
      const resp = await anthropic.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 150,
        system: SYSTEM_PROMPT,
        messages: [{ role: 'user', content: userPrompt }],
      });
      const block = resp.content[0];
      return block.type === 'text' ? block.text.trim() : fallback(eventType);
    } catch (err) {
      console.warn('[Narration] LLM call failed, using fallback:', (err as Error).message);
      return fallback(eventType);
    }
  })();

  storeStory(text, eventType);
  console.log(`[Narration] [${eventType}] ${text}`);
}

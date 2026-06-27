import express from 'express';
import cors from 'cors';
import { publicClient } from './clients';
import { config } from './config';
import { GameABI } from './abis';
import { getRecentStories, getLastTick } from './state';

export function startServer(): void {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', lastTick: getLastTick() });
  });

  app.get('/api/stories', (req, res) => {
    const limit = Math.min(Number(req.query['limit'] ?? 20), 100);
    res.json({ stories: getRecentStories(limit) });
  });

  app.get('/api/territories', async (_req, res) => {
    try {
      const territories = [];
      for (let i = 0; i < 16; i++) {
        const t = await publicClient.readContract({
          address: config.gameContract,
          abi: GameABI as any,
          functionName: 'territories',
          args: [BigInt(i)],
        }) as any;
        territories.push({
          id:           i,
          owner:        t[0],
          garrison:     t[1].toString(),
          yieldRate:    t[2].toString(),
          lastClaim:    t[3].toString(),
          region:       Number(t[4]),
          claimCount:   t[5].toString(),
          initialized:  t[6],
          crisisType:   Number(t[7]),
          crisisActive: t[8],
        });
      }
      res.json({ territories });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.listen(config.port, () => {
    console.log(`[Server] Listening on http://localhost:${config.port}`);
  });
}

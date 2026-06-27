# PITCH — DOMINION
## Monad Hackathon | 60-Second Jury Narrative

---

## TR (Türkçe)

### Problem
Zincir üstü oyunlar ya çok yavaş (yüksek latency → oyun hissi yok), ya çok pahalı (her aksiyon gas → kimse oynamaz), ya da AI kullanıyorsa güvensiz: "AI sonucu mu belirledi? Manipüle edilebilir mi?"

### DOMINION nedir?
16 toprak bölgesine sahip bir ülke-fetih oyunu. Her toprak = bir NFT. Sahiplik → pasif kaynak üretimi. Fetih = deterministik Solidity mantığı + seeded zar atar; kazanan NFT'yi alır.

### Neden Monad?
Haritamız 4 bölgeye ayrılmış. Bölge 0'daki fetihler farklı state'e dokunur, Bölge 1'dekilerden. Bunlar çakışmaz. **Monad'ın optimistic parallel execution'ı bu işlemleri eşzamanlı çözer.**
Başka EVM zincirinde: sıralı → latency birikir → oyun hissi kaybolur.
Monad'da: gerçek zamanlı hissettiren bir blockchain oyunu mümkün.

### AI nerede?
AI iki şey yapar: olaylar arasından duruma uygun olanı seçer, sonucu hikâyeye çevirir. Bir fetih gerçekleştiğinde AI "Kuzey orduları güneye aktı, kale düştü" yazar. **Ama kazananı AI değil, Solidity'deki seeded zar belirledi.**

### Manipülasyon mu?
Hayır. AI çıktısı off-chain'de kalır. Kontrata geri yazamaz. `ResourceToken.mint()` ve `burn()` yalnızca `Game.sol`'dan çağrılabilir — onlyGame modifier ile kilitli. Anlatıyı değiştirirsen sayılar değişmez.

### Demo
[Harita açık, 4 bölge görünür]
→ Cüzdan bağla → Toprak talep et → Kaynak üret → Ordu kur → Saldır → Sonuç → AI hikâye akışı → Kriz modalı

---

## EN (English)

### The Problem
On-chain games fail in one of three ways: too slow (high latency kills game feel), too expensive (every action costs gas), or if AI is involved — untrusted ("did the AI rig the outcome?").

### What is DOMINION?
A 16-territory country conquest game on Monad testnet. Each territory = an ERC721 NFT. Ownership generates passive resource yield. Conquest = deterministic Solidity logic + seeded randomness; the winner gets the NFT.

### Why Monad?
Our map is split into 4 regions. Conquests in Region 0 touch different state than Region 1. They don't conflict. **Monad's optimistic parallel execution resolves them simultaneously.**

On any other EVM chain: sequential ordering → latency accumulates → game feel evaporates.
On Monad: a blockchain game that actually feels real-time is possible.

### What does AI do?
AI does exactly two things: selects the contextually appropriate event from a predefined pool, and narrates the outcome. When a territory falls, AI writes "The northern armies swept south, the fortress collapsed." **But the winner was decided by a seeded roll in Solidity — not by the LLM.**

### Can the narrative be manipulated?
No. AI output stays off-chain. It cannot write back to the contract. `ResourceToken.mint()` and `burn()` are only callable from `Game.sol` — locked with the `onlyGame` modifier. Changing the story doesn't change the numbers.

### Demo Flow
1. Open map — 16 territories visible, most gray (neutral faction)
2. Connect wallet
3. Claim a territory → token yield begins
4. Invest tokens → garrison grows
5. Attack adjacent neutral → seeded roll resolves → NFT transfers
6. Story feed updates: AI narrates the battle (off-chain, decorative)
7. Crisis modal: Drought hits your territory → pick an option → deterministic effect applied

---

## Q&A Prep

**Q: Is this fair? Can a whale just buy all territories?**
A: Superlinear upkeep punishes overexpansion. Holding 8 territories costs more per tick than those 8 territories yield. Optimal is 4–6. AI-driven neutral faction preferentially attacks overextended players.

**Q: What's the AI actually doing?**
A: Reading contract events and writing flavor text. It has no signing key, no write access, no influence over numeric outcomes. It is purely cosmetic.

**Q: Why not use VRF for randomness?**
A: `block.prevrandao` is hackathon-grade. Noted in CONTRACTS.md invariants. Production version would use Chainlink VRF or Pyth Entropy. The architecture supports swapping it in.

**Q: What makes this a Monad-native game vs. just deployed on Monad?**
A: The region-based parallel execution is designed around Monad's architecture. The game's throughput scales with Monad's parallelism. The ~400ms finality makes keeper ticks feel live. This isn't "deployed on Monad" — it's "designed for Monad."

# SCAFFOLD PROMPT — Monad Hackathon (6 saat)

> Bunu Claude Code / agentic coder'a tek mesaj olarak ver. Önce tüm `.md` dosyalarını üretsin, sonra koda geçsin.
> Proje adı placeholder: **DOMINION** — istersen tek seferde değiştir.

---

Sen kıdemli bir blockchain oyun mimarısın. Bir Monad hackathon'undayız ve **6 saatimiz var**. Görevin: aşağıdaki bağlamı kullanarak, agentic bir coder'ın projeyi sıfırdan inşa etmesi için gereken **tüm markdown spec dosyalarını** üretmek. Dosyalar yalın, somut, koda-hazır olmalı — pazarlama metni değil, mühendislik spec'i. Üretilen dokümanlar **İngilizce** olsun (PITCH.md hariç, o TR+EN olabilir).

## Proje tek cümle
DOMINION: Monad üzerinde, idle/yarı-otomatik, on-chain ekonomili bir ülke-fetih oyunu. Her toprak parçası sahibine pasif kaynak üreten bir NFT; fetih = bu NFT'nin başka bir oyuncudan deterministik kurallarla sana geçmesi. Bir AI katmanı her tick'te durumu okuyup olay seçer ve sonuçları hikâyeleştirir — ama değere asla dokunmaz.

## DEĞİŞMEZ MİMARİ KURALI (her dokümanda yer almalı)
İki katman vardır ve sınır kesindir:
- **Değer katmanı = deterministik + on-chain.** Tüm sayısal sonuçlar (yield, ordu, fetih kazan/kaybet, para) on-chain Solidity mantığı + seeded rastgelelikle üretilir. Tek doğruluk kaynağı budur. Tekrar üretilebilir ve doğrulanabilir.
- **Anlatı katmanı = AI, off-chain.** AI yalnızca (a) önceden tanımlı bir olay havuzundan duruma uygun olayı *seçer* (etkisi sabit) ve (b) sonucu hikâyeye çevirir. AI **asla** token mint/transfer etmez, asla sayı uydurmaz. Sadece motorun ürettiği sonucu okur ve renklendirir.
- Bu kural neden var: token on-chain'de değer taşıyor; sonucu LLM belirlerse oyuncular anlatıyı manipüle edip değer mintler ve "trustless" iddiası çöker.

## Tech stack (sabit, tartışma yok — 6 saat)
- Zincir: **Monad testnet** (EVM uyumlu, ~400ms finality, ucuz gas, paralel execution). Testnet RPC + faucet'tan test MON.
- Kontratlar: **Solidity ^0.8.24 + Foundry**, OpenZeppelin (ERC721, ERC20).
- Backend (keeper + AI): **Node.js + TypeScript**, viem ile kontrat çağrısı. Bir cron/loop `tick()` çağırır (DeFAI keeper desenine benzer).
- AI anlatı: backend'den LLM API çağrısı (Anthropic Messages API). Event verisini alır, kısa hikâye döner. Hikâyeler off-chain saklanır (basit in-memory veya JSON — hackathon).
- Frontend: **React + Vite + wagmi + viem + RainbowKit**. Harita = grid; cüzdan bağla, claim/yatırım/fetih butonları, hikâye akış paneli.
- Seeded rastgelelik: on-chain `keccak256(block.prevrandao, territoryId, nonce)` — hackathon-grade, üretim için VRF gerektiğini not düş.

## Monad pitch açısı (PITCH.md'nin kalbi)
Harita bölgelere ayrılmış; farklı bölgelerin tick işlemleri farklı state'e dokunur → çakışmazlar → Monad'ın optimistic parallel execution'ı bunları eşzamanlı çözer. "Neden Monad?" cevabı: bu oyun bu ölçekte başka EVM zincirinde çalışamaz. AI + on-chain ikisi de Monad'ın öne çıkardığı alanlar (AI Blueprint).

## Oyuncu ajansı (GAME_DESIGN.md'de net olmalı)
Oyuncu seyirci OLMAMALI. Oyuncu = devlet başkanı: (1) yatırım dağılımı yapar (örn. kaynağı askeri/ekonomi/altyapıya böler), (2) AI bir kriz *önerdiğinde* 2-3 seçenekten birini seçer (örn. kuraklık → "tahıl ithal et / vergi artır / komşu toprağa saldır"), seçim deterministik sonuç doğurur. AI günlük mikro-yönetimi yürütür; oyuncu doktrini ve krizleri belirler.

## Ekonomi (GAME_DESIGN.md)
- Faucet: toprak NFT'leri tick başına kaynak üretir.
- Sink: ordu kurma + upkeep + fetih maliyeti token yakar. Sink ≥ faucet hedefi.
- Fetih = yeniden dağıtım (mevcut NFT el değiştirir), saf enflasyon değil.
- Balina kontrolü: süperlineer upkeep (toprak sayısıyla orantısız artan bakım), azalan getiri (her ek toprak daha az yield), AI-güdümlü isyan (aşırı genişlemede toprak kopar), yeni oyuncu kalkanı.
- Haritayı **AI-yönetimli nötr devletler** doldurur (az oyuncuyla bile harita canlı; demoda boş harita riskini sıfırlar). Nötr hamleler backend'den kontrollü bir key ile `attack()` çağrısı olarak yürür.

## 6 SAAT KAPSAMI — net çizgi
DAHİL: 2-3 kontrat (Territory ERC721, Resource ERC20, Game), 10-20 bölgeli tek harita, claim/yatırım/fetih, on-chain deterministik fetih çözümü, keeper tick loop, tek AI nötr fraksiyon, AI hikâye akışı, tek kriz tipi + 2-3 seçenek, çalışan frontend demo.
HARİÇ (backlog, yazma): marketplace, çoklu bölge, karmaşık diplomasi, birden çok kriz tipi, mobil, gerçek VRF, kapsamlı testler, token ekonomisi ince ayarı, auth.

---

## ÜRETİLECEK DOSYALAR
Aşağıdaki dosyaları bu sırayla üret. Her biri yalın ve somut olsun.

1. **CLAUDE.md** — projenin merkezi context dosyası. Tek-cümle özet, değişmez mimari kural, stack, dizin yapısı, çalıştırma komutları, kapsam-içi/dışı listesi. Coder bunu her oturumda okuyacak.

2. **ARCHITECTURE.md** — sistem diyagramı (metin/ascii), on-chain ↔ off-chain ayrımı, değer-katmanı/anlatı-katmanı sınırı, veri akışı (oyuncu kararı → kontrat → keeper tick → seeded sonuç → on-chain settle → backend event okur → AI hikâye → frontend), seeded rastgelelik yaklaşımı.

3. **CONTRACTS.md** — Solidity spec'i. Her kontrat için: state değişkenleri, struct'lar, fonksiyon imzaları, event'ler, erişim kontrolü, invariant'lar. En az şunlar:
   - `TerritoryNFT` (ERC721): mint, bölge/yield-rate metadata.
   - `ResourceToken` (ERC20): mint/burn yalnızca Game kontratına kısıtlı.
   - `Game`: `struct Territory{owner, garrison, yieldRate, lastClaim, region}`, `claim(id)`, `invest(id, amount)` (burn → garrison artar), `attack(fromId, toId, force)` (deterministik: `force * roll > garrison` → NFT+garrison transfer, kayıplar yakılır), `tick()` (keeper; yield biriktir + nötr hamle tetikle), süperlineer upkeep. Seeded roll formülü dahil. AI'ın hiçbir fonksiyona değer yazamayacağını invariant olarak yaz.

4. **GAME_DESIGN.md** — döngü, yatırım knob'ları, kriz mekaniği (örnek: kuraklık + 3 seçenek + her birinin deterministik etkisi), fetih çözümü, faucet/sink dengesi, balina kontrolleri, nötr AI devletler.

5. **BACKEND.md** — keeper tick loop spec'i (interval, `tick()` çağrısı, nötr fraksiyon karar mantığı), AI narration servisi spec'i (girdi: event verisi + ülke durumu; çıktı: kısa hikâye; LLM prompt şablonu; drift'i önlemek için durumu her çağrıda geri besle; latency için cache/batch notu), env değişkenleri.

6. **FRONTEND.md** — ekranlar ve akışlar: harita grid'i (bölge = hücre, sahiplik renkle), cüzdan bağlama, claim/yatırım/fetih aksiyonları, hikâye akış paneli, kriz karar modalı. wagmi/viem entegrasyon noktaları. "Çirkin ama çalışır" hedefi.

7. **BUILD_PLAN.md** — saat-saat 6 saatlik plan. Kritik yol = kontratlar (değer katmanı). Her bloğun çıktısı net olsun:
   - 0:00–0:30 Setup: foundry init, frontend scaffold, Monad testnet config + faucet, repo + tüm md'ler, "hello world" kontrat deploy ederek pipeline'ı doğrula.
   - 0:30–2:00 Kontratlar: 3 kontrat yaz + testnet'e deploy. Smoke test: mint, claim, invest, attack çalışıyor.
   - 2:00–3:00 Keeper: tick loop + nötr fraksiyon + deterministik çözümü doğrula.
   - 3:00–4:00 AI narration servisi: event → LLM → hikâye, basit feed.
   - 4:00–5:00 Frontend: harita + cüzdan + aksiyonlar + hikâye paneli.
   - 5:00–5:30 Kriz karar akışı (1 tip, 2-3 seçenek → deterministik sonuç → hikâye).
   - 5:30–6:00 Demo state seed + PITCH provası + **yedek demo videosu kaydet** (canlı patlarsa).
   Her bloğa "eğer geç kalırsan kes" fallback'i ekle.

8. **PITCH.md** (TR+EN) — 60 saniyelik jüri anlatısı: problem, "neden Monad" (paralel execution + harita bölgeleme), AI'ın somut işlevi, deterministik/AI sınırının manipülasyona kapalılığı, demo akışı. "Sonucu AI mı belirliyor, manipüle edilebilir mi?" sorusuna hazır cevap.

## DOKÜMAN KURALLARI
- Yalın ve somut. Bullet > paragraf. Her contract fonksiyonu imzayla.
- Hiçbir dosya 6 saatte yapılamayacak şey istemesin. Şüphedeyse kes.
- Her dosyada DEĞİŞMEZ MİMARİ KURAL'a sadık kal: değer = deterministik motor, anlatı = AI.
- Dosyaları ürettikten sonra dur ve onay iste; sonra BUILD_PLAN'daki 0:30 bloğundan koda başla.

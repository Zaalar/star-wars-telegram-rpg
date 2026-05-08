# Audio Integration Guide — Galaxy Hub RPG

> This guide is for the developer who will wire the sound pack into the Telegram Mini App. Do not modify game mechanics, API routes, or backend logic.

---

## File Structure

```
project-root/
├── audio-manifest.json          ← single source of truth for all SFX metadata
├── sound-prompts.md             ← AI generator prompts (if files missing)
├── audio-preview.html           ← interactive preview / QA tool
├── sfx/
│   ├── ui_click.ogg
│   ├── ui_back.ogg
│   ├── ui_open_modal.ogg
│   ├── ... (all UI sounds)
│   ├── pazaak_*.ogg
│   ├── sabacc_*.ogg
│   ├── cantina_*.ogg
│   └── ... (all RPG sounds)
└── ambience/
    └── cantina_ambience_loop.ogg
```

**Fallback rule:** Always try `.ogg` first; if `HTMLAudioElement` reports `canPlayType('audio/ogg')` as empty, load `.mp3` from the `fallback` field in the manifest.

---

## Quick Start (Vanilla JS)

```js
// 1. Load manifest
const manifest = await fetch('audio-manifest.json').then(r => r.json());

// 2. Build audio map
const audioMap = {};
for (const s of manifest.sounds) {
  audioMap[s.id] = new Audio(s.file);
  audioMap[s.id].volume = s.volume * manifest.master.volume;
  if (s.loop) audioMap[s.id].loop = true;
}

// 3. Play anywhere
function play(id) {
  const el = audioMap[id];
  if (!el) return;
  el.currentTime = 0;
  el.play().catch(() => {}); // ignore autoplay policy blocks
}

// Usage
play('ui_click');
play('sabacc_card_reveal');
```

---

## Category Rules

| Category | Max instances | Interruptible | Ducking | Typical use |
|----------|---------------|---------------|---------|-------------|
| `ui`     | 4             | Yes           | 0.65    | Buttons, tabs, errors |
| `cantina`| 2             | No            | 0.35    | Lobby, ambience |
| `pazaak` | 6             | Yes           | 0.85    | Card game actions |
| `sabacc` | 6             | Yes           | 0.85    | Card game actions |
| `rpg`    | 3             | Yes           | 0.85    | World events |

**Instance limiting:** If a category is at max instances, stop the oldest playing sound in that category before starting the new one. Do not let UI chirps pile up into noise.

---

## Hook Points in Existing Prototypes

### sci-fi-rpg-hub.html

```js
// Node click → play before ripple
node.addEventListener('click', () => {
  play('ui_click');
  // ... ripple + modal open
});

// Modal open/close
function openModal() {
  play('ui_open_modal');
  // ...
}
function closeModal() {
  play('ui_back');
  // ...
}

// Chat message received
function onChatMessage() {
  play('chat_message');
  // ... append to log
}
```

### pazaak.html

```js
// Card draw
function drawCard() {
  play('pazaak_card_draw');
  // ...
}

// Place card on grid
function placeCard() {
  play('pazaak_card_place');
  // ...
}

// Play side card
function playSideCard() {
  play('pazaak_side_card');
  // ...
}

// Bust warning (if score > 20)
if (score > 20) play('pazaak_bust_warning');

// Stand
function stand() {
  play('pazaak_stand');
  // ...
}

// Round / match results
function resolveRound() {
  if (playerWon) play('pazaak_round_win');
  else play('pazaak_round_loss');
}
function resolveMatch() {
  if (playerWon) play('pazaak_match_win');
  else play('pazaak_match_loss');
}

// Deck builder
function addToDeck() { play('pazaak_deck_add'); }
function removeFromDeck() { play('pazaak_deck_remove'); }
function saveDeck() { play('pazaak_deck_save'); }
```

### sabacc.html

```js
// Draw actions
function drawSand() {
  play('sabacc_draw_sand');
  // ... animate card
}
function drawBlood() {
  play('sabacc_draw_blood');
  // ... animate card
}

// Reveal phase
function revealPhase() {
  play('sabacc_card_reveal');
  // ... flip dealer cards
}

// Stand
function stand() {
  play('sabacc_stand');
  // ...
}

// Shift tokens
function selectToken() { play('sabacc_shift_token_select'); }
function useToken() { play('sabacc_shift_token_use'); }
function tokenDisabled() { play('sabacc_shift_token_disabled'); }

// Dice + Impostor
function rollDice() { play('sabacc_dice_roll'); }
function revealImpostor() { play('sabacc_impostor_reveal'); }

// Sylop
function sylopEffect() { play('sabacc_sylop_effect'); }

// Results
function roundResult(playerWon) {
  play(playerWon ? 'sabacc_round_win' : 'sabacc_round_loss');
}
function matchResult(playerWon) {
  play(playerWon ? 'sabacc_match_win' : 'sabacc_match_loss');
}
```

---

## Mobile Considerations

1. **Autoplay policy:** iOS Safari and Android Chrome block audio until the first user gesture. Call `audioContext.resume()` or play a silent click sound inside the first `touchstart` / `click` handler.

2. **Volume:** Mobile speakers distort above ~0.85. The manifest already caps most sounds at 0.7–0.9. Do not add extra gain.

3. **Preload:** For a Telegram Mini App, preload only UI sounds on boot. Defer game sounds until the user enters the cantina or a match.

4. **Format fallback:** Use this detection before creating `Audio()`:
   ```js
   const canOgg = document.createElement('audio').canPlayType('audio/ogg');
   const ext = canOgg ? '.ogg' : '.mp3';
   ```

5. **Battery:** Limit ambience loops to the cantina screen only. Stop all non-ambient sounds when the app goes to background (`visibilitychange`).

---

## QA Checklist

- [ ] Every button in `sci-fi-rpg-hub.html` plays `ui_click` on press.
- [ ] Modal open/close pairs use `ui_open_modal` / `ui_back`.
- [ ] Pazaak bust triggers `pazaak_bust_warning` exactly once per bust.
- [ ] Sabacc reveal triggers `sabacc_card_reveal` once, not per card.
- [ ] Impostor dice roll triggers `sabacc_dice_roll`, then `sabacc_impostor_reveal` after the flicker.
- [ ] Sylop copy triggers `sabacc_sylop_effect` only when Sylop is present.
- [ ] No sound plays louder than 0.9 after master volume is applied.
- [ ] Cantina ambience stops when leaving the cantina screen.
- [ ] All audio elements are paused on `document.visibilityState === 'hidden'`.

---

## Contact

For questions about the sound pack design (not code implementation), reference `audio-manifest.json` and `sound-prompts.md`.

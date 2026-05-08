# Star Wars RPG — UI Specification & Design System
## Telegram Mini App

---

## 1. Design Philosophy

KOTOR-inspired dark sci-fi RPG interface. The UI evokes an in-universe military datapad or starship console — functional, slightly worn, with holographic CRT displays. Neon cyan accents against deep space blacks create a high-contrast, readable mobile experience.

Key visual metaphors:
- **Metal panels**: dark grey surfaces with subtle gradients
- **Holographic displays**: cyan glow effects, scanlines, grid overlays
- **CRT aesthetic**: faint flicker, slight noise, phosphor glow
- **Angular geometry**: chamfered corners, hexagons, trapezoids — no soft rounded cards

---

## 2. Color System

### Core Palette

| Token | HEX | OKLch | Usage |
|-------|-----|-------|-------|
| `--bg` | `#0B0E14` | `oklch(18% 0.02 250)` | Deep space background |
| `--surface` | `#1A1D23` | `oklch(25% 0.02 250)` | Panel backgrounds |
| `--surface-raised` | `#22262E` | `oklch(30% 0.03 250)` | Cards, elevated content |
| `--surface-hover` | `#2A2F38` | `oklch(34% 0.03 250)` | Hover states |
| `--accent` | `#00D1FF` | `oklch(80% 0.15 220)` | Holographic cyan — primary actions, highlights |
| `--accent-dim` | `rgba(0,209,255,0.15)` | — | Subtle accent tint |
| `--danger` | `#FF3131` | `oklch(65% 0.22 25)` | Warnings, dark side, damage, errors |
| `--danger-dim` | `rgba(255,49,49,0.15)` | — | Subtle danger tint |
| `--text` | `#E0E0E0` | `oklch(90% 0 0)` | Primary text |
| `--text-muted` | `#8A919C` | `oklch(65% 0.03 250)` | Secondary text, labels |
| `--border` | `#343B45` | `oklch(38% 0.03 250)` | Borders, dividers |
| `--border-light` | `#4A5260` | `oklch(48% 0.03 250)` | Focused/active borders |
| `--gold` | `#FFB800` | `oklch(78% 0.15 85)` | Credits, premium currency |
| `--success` | `#00FF88` | `oklch(85% 0.2 145)` | Success, light side, positive |

### Glow Tokens

| Token | Value |
|-------|-------|
| `--glow-accent` | `0 0 20px rgba(0,209,255,0.4)` |
| `--glow-danger` | `0 0 20px rgba(255,49,49,0.4)` |
| `--glow-gold` | `0 0 20px rgba(255,184,0,0.4)` |
| `--glow-inner` | `inset 0 0 30px rgba(0,209,255,0.05)` |

---

## 3. Typography

| Role | Font | Weights | Usage |
|------|------|---------|-------|
| **Display** | Orbitron | 600, 700, 800, 900 | Headers, titles, level numbers, numeric displays |
| **Body** | Exo 2 | 400, 500, 600 | Body text, labels, button text |
| **Mono** | JetBrains Mono | 400 | Stats, timers, code values, tabular data |

### Type Scale

| Token | Size | Line Height | Weight | Font |
|-------|------|-------------|--------|------|
| `display-xl` | 28px | 1.2 | 700 | Orbitron |
| `display-lg` | 22px | 1.2 | 600 | Orbitron |
| `display-md` | 18px | 1.3 | 600 | Orbitron |
| `body-lg` | 16px | 1.5 | 500 | Exo 2 |
| `body` | 14px | 1.5 | 400 | Exo 2 |
| `caption` | 12px | 1.4 | 400 | Exo 2 |
| `mono` | 14px | 1.4 | 400 | JetBrains Mono |

---

## 4. Spacing & Layout

- **Base unit**: 4px
- **Touch target minimum**: 44 × 44px
- **Card padding**: 16px
- **Section gap**: 12px
- **Screen padding**: 16px horizontal, 12px vertical
- **Safe areas**: `env(safe-area-inset-top/bottom/left/right)`
- **Max width**: 430px (iPhone Pro Max reference)
- **Border width**: 1px standard, 1.5px for emphasis

---

## 5. Shape & Geometry

- **No border-radius > 2px** on panels and cards
- **Chamfered corners** via `clip-path: polygon()`:
  - Large panels: `12px` chamfer
  - Buttons: `8px` chamfer  
  - Small elements (tags, pills): `2px` radius or sharp
- **No drop shadows** — use glow effects instead
- **Borders** are sharp, 1px, in `--border` or `--accent`

---

## 6. Effects & Atmosphere

### CRT Scanlines
```css
.crt {
  background: repeating-linear-gradient(
    0deg,
    transparent,
    transparent 2px,
    rgba(0, 0, 0, 0.15) 2px,
    rgba(0, 0, 0, 0.15) 4px
  );
  pointer-events: none;
}
```

### Grid Overlay
```css
.grid {
  background-image:
    linear-gradient(rgba(0, 209, 255, 0.03) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0, 209, 255, 0.03) 1px, transparent 1px);
  background-size: 40px 40px;
  pointer-events: none;
}
```

### Starfield
Generated via JS box-shadow on pseudo-element. 60-100 stars with random positions and opacity.

### Holographic Glow
```css
.holo-glow {
  box-shadow: 0 0 20px rgba(0, 209, 255, 0.4),
              inset 0 0 30px rgba(0, 209, 255, 0.05);
}
```

### Button Gradient
```css
.btn-primary {
  background: linear-gradient(
    180deg,
    rgba(0, 209, 255, 0.2) 0%,
    rgba(0, 209, 255, 0.05) 100%
  );
  border: 1px solid #00D1FF;
}
```

### CRT Flicker Animation
```css
@keyframes crtFlicker {
  0%, 100% { opacity: 0.6; }
  50% { opacity: 0.55; }
  75% { opacity: 0.62; }
}
```

---

## 7. Components

### Panel
- Background: `--surface`
- Border: 1px solid `--border`
- `clip-path: polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)`
- Optional `.holo-glow` class for accent emphasis

### Button — Primary
- `clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)`
- Background: vertical gradient from `accent-dim` to transparent
- Border: 1px solid `--accent`
- Text: `--accent`, uppercase, Orbitron 600, 14px
- Hover: intensified glow, background lightens
- Active: inset shadow, slight scale(0.98)
- Min height: 48px

### Button — Danger
- Same shape as primary
- Background: vertical gradient from `danger-dim` to transparent
- Border: 1px solid `--danger`
- Text: `--danger`

### Button — Secondary / Ghost
- Same shape
- Background: transparent
- Border: 1px solid `--border`
- Text: `--text-muted`
- Hover: border color `--border-light`, text `--text`

### Input / Text Field
- Background: `--bg`
- Border: 1px solid `--border`
- `clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)`
- Focus: border-color `--accent`, `holo-glow`
- Text: `--text`
- Placeholder: `--text-muted`
- Min height: 48px
- Padding: 12px 16px

### Stat Bar
- Track background: `--bg`
- Fill: `--accent` (or `--danger` / `--success` depending on context)
- Height: 8px continuous, or 12px with segments
- Optional glow on fill
- Label row above: name left, value right

### Card
- Background: `--surface-raised`
- Border: 1px solid `--border`
- Padding: 16px
- Optional left accent strip: 3px solid `--accent`
- Optional `.holo-glow`

### Tabs
- Horizontal row of buttons
- Active tab: `--accent` border-bottom, `--accent` text
- Inactive: `--text-muted`, no border
- Background: `--surface`

### Tag / Pill
- Background: `--surface-raised`
- Border: 1px solid `--border`
- Text: `--text-muted` or `--accent` or `--danger`
- Padding: 4px 10px
- `border-radius: 2px` or sharp

### Icon Button
- 44 × 44px minimum
- Background: `--surface` or transparent
- Border: optional
- Centered icon (Unicode or SVG)

---

## 8. Screen Specifications

### 8.1 Onboarding / Character Creation

**Purpose**: First-time user setup — planet, name, stats.

**Layout**:
- Full-screen scrollable
- Title at top: "Создание персонажа"
- Planet selector: 3 horizontal cards or vertical stack
- Name input: single text field
- Stats section: 4 rows with +/- buttons
- Footer: remaining points indicator + "Создать" button

**States**:
- Planet unselected: grey border, muted text
- Planet selected: accent border, holo-glow, checkmark
- Name empty: disabled create button
- Name valid: enabled create button
- Stats: 20 points to distribute, min 1 per stat, max 10 per stat
- Insufficient points: disabled + buttons

**Interactions**:
- Tap planet card → select
- Type name → validate (min 2 chars, max 20)
- Tap +/- → adjust stat, update remaining points
- Tap "Создать" → show loading → navigate to Dashboard

**Data collected**:
- `planet_id`: string
- `name`: string, 2-20 chars
- `stats`: { str, end, lck, agi }, sum = 24 (4 base + 20 distributed)

---

### 8.2 Dashboard

**Purpose**: Main hub — character overview, resources, quick navigation.

**Layout**:
- Non-scrollable or lightly scrollable
- Character card: avatar (initials in circle), name, level, class
- EXP bar: continuous, with "3400 / 5000" label
- Energy bar: with countdown timer "12:34"
- Resource grid: 3 columns — HP, Credits, Alignment
- Quick actions: 3×2 or 3×3 grid of icon buttons

**States**:
- Energy full: solid fill, no timer
- Energy recovering: partial fill, countdown visible
- Alignment positive: green/cyan tint, "Светлая сторона +35"
- Alignment negative: red tint, "Тёмная сторона -20"
- Alignment neutral: grey

**Interactions**:
- Tap quick action → navigate to screen
- Tap character card → expand stats (optional)
- Pull down → refresh data (optional)

**Data displayed**:
- Character: name, level, class, avatar
- EXP: current, max
- Energy: current, max, recovery timer
- HP: current, max
- Credits: integer
- Alignment: integer (-100 to +100)

---

### 8.3 Jobs

**Purpose**: View and perform jobs on current planet.

**Layout**:
- Planet header: name, type icon
- Scrollable list of job cards
- Each card: title, description, stats row, "Работать" button

**Job Card Content**:
- Title (e.g., "Сбор влаги")
- Description (1 line)
- Energy cost: ⚡ 5
- Credit reward: 💰 200–350
- EXP reward: ⭐ 15
- Risk: ⚠ 5% (color-coded)
- Alignment effect: ⚖ +1 (or -3, or 0)
- "Работать" button

**States**:
- Sufficient energy: button enabled
- Insufficient energy: button disabled, muted
- Job in progress: loading state on button
- Job complete: toast notification, rewards displayed

**Interactions**:
- Tap "Работать" → confirm if risk > 20% → show progress → result

---

### 8.4 Shop / Inventory

**Purpose**: Buy items, manage inventory, equip gear.

**Layout**:
- Top: credits display 💰 12,450
- Tabs: "Магазин" | "Инвентарь" | "Экипировка"
- Shop: grid of item cards
- Inventory: list of owned items
- Equipment: visual slots (weapon, armor, consumable)

**Item Card**:
- Icon/placeholder
- Name
- Type tag (Оружие / Броня / Расходник)
- Stats (damage / defense / heal)
- Price: 💰 2,500
- "Купить" or "Экипировать" or "Использовать"

**Equipment Slots**:
- Weapon: shows equipped weapon name or "Пусто"
- Armor: shows equipped armor or "Пусто"
- Consumable: shows quick-use item or "Пусто"

**States**:
- Sufficient credits: buy button enabled
- Insufficient credits: buy button disabled, price in red
- Already owned: show "Экипировать" or "Использовать"
- Equipped: highlighted slot, "Снять" option

---

### 8.5 Cantina

**Purpose**: Atmospheric gambling hall — Pazaak and Sabacc.

**Layout**:
- Atmospheric header: neon "CANTINA" sign, ambient lighting
- Game selector tabs: "Пазаак" | "Сабакк"
- Table area: dark felt surface with card placement zones
- Bet controls: - / + buttons, amount display
- Action buttons: "Сделать ставку", "Взять", "Пас"
- Hand display: player's cards in a row

**Pazaak Specific**:
- 9-card main deck
- Side deck: +/- modifier cards
- Goal: closest to 20 without going over
- Card visuals: angular, holographic numbers

**Sabacc Specific**:
- 76-card deck
- 3 suits, values -17 to +17
- Goal: absolute value closest to 23
- Card visuals: suit symbols, angular design

**States**:
- Selection: choose game, view rules
- Betting: adjust bet, confirm
- Playing: cards dealt, actions available
- Result: win/lose/draw, credits updated

---

### 8.6 PvP

**Purpose**: Find and attack other players on current planet.

**Layout**:
- Target list: scrollable cards
- Each target: name, level, HP, alignment icon, "Атаковать" button
- Battle screen (on attack): split view
- Result overlay

**Target Card**:
- Avatar/initials
- Name + level
- HP bar
- Alignment indicator (🔵 light / ⚪ neutral / 🔴 dark)
- "Атаковать" button

**Battle Screen**:
- Left: player area (name, HP bar, avatar placeholder)
- Right: enemy area (name, HP bar, avatar placeholder)
- Center: VS indicator
- Bottom: battle log scrollable list

**Battle Log Structure** (PixiJS-ready):
```typescript
interface BattleEvent {
  id: string;
  type: 'turn_start' | 'attack' | 'damage' | 'dodge' | 'crit' | 'ability' | 'turn_end' | 'victory' | 'defeat';
  turn?: number;
  actor?: 'player' | 'enemy';
  target?: 'player' | 'enemy';
  value?: number; // damage, heal, etc.
  message: string;
  timestamp: number;
}
```

**Result**:
- Victory: "Победа!", exp, credits, alignment change
- Defeat: "Поражение", exp (reduced), alignment change
- Draw: "Ничья"

---

### 8.7 Travel / Spaceport

**Purpose**: Travel between planets.

**Layout**:
- Current planet indicator at top
- Scrollable list of planet cards
- Each card: planet visual, name, travel cost, risk, level requirement

**Planet Card**:
- Planet image/placeholder (colored circle with icon)
- Name: "Корусант"
- Travel cost: 🚀 500 💰
- Risk: "Риск: Низкий" (color-coded)
- Requirement: "Требуется: Уровень 5"
- Status: "Доступно" or "Заблокировано"
- "Лететь" button

**States**:
- Available: card normal, button enabled
- Locked: card muted, overlay with lock icon, button disabled
- Insufficient credits: button disabled, cost in red
- Traveling: loading state, hyperspace animation (optional)
- Arrived: toast, planet name updated

---

### 8.8 Local Planet Chat

**Purpose**: Planet-scoped public chat.

**Layout**:
- Header: planet name + "Локальный чат"
- Message list: scrollable, bottom-aligned
- Input area: fixed at bottom

**Message**:
- Avatar: initials in colored circle
- Name: bold
- Text: message body
- Time: 12:34

**States**:
- Empty: placeholder "Нет сообщений"
- Messages: reverse chronological (newest at bottom)
- Typing: optional "печатает..." indicator
- Sending: input disabled briefly

**Interactions**:
- Type message → tap Send or Enter
- Auto-scroll to bottom on new message
- Pull up → load older messages (optional)

---

## 9. Animation Specifications

| Animation | Duration | Easing | Trigger |
|-----------|----------|--------|---------|
| Screen transition | 250ms | ease-out | Navigation |
| Button hover glow | 150ms | ease | :hover |
| Stat bar fill | 400ms | ease-out | Data load |
| CRT flicker | 50–100ms | linear | Random interval |
| Holo pulse | 2000ms | ease-in-out | Infinite (idle) |
| Card press | 100ms | ease-out | :active |
| Toast slide | 300ms | ease-out | Show/hide |

---

## 10. Required Assets

### Planet Images (7)
| ID | Description | Notes |
|----|-------------|-------|
| `planet_tatooine` | Desert, twin suns, sand dunes | Warm orange/brown tones |
| `planet_coruscant` | City planet, urban lights, skyscrapers | Blue/white neon |
| `planet_dantooine` | Green fields, Jedi enclave ruins | Green/gold tones |
| `planet_mustafar` | Lava, volcanic, black rock | Red/orange fire |
| `planet_hoth` | Ice, snow, white landscape | White/blue tones |
| `planet_naboo` | Lakes, classical architecture | Green/blue tones |
| `planet_korriban` | Sith tombs, red desert, dark | Red/black tones |

### Item Icons (12+)
| ID | Description |
|----|-------------|
| `item_blaster_pistol` | Blaster pistol silhouette |
| `item_blaster_rifle` | Blaster rifle silhouette |
| `item_lightsaber` | Lightsaber hilt with blade |
| `item_armor_light` | Light armor chest |
| `item_armor_heavy` | Heavy armor chest |
| `item_medpac` | Medical pack |
| `item_stim` | Stimulant syringe |
| `item_thermal` | Thermal detonator |
| `item_credit` | Credit chip |

### UI Icons (20+)
| ID | Description |
|----|-------------|
| `icon_energy` | Lightning bolt / battery |
| `icon_hp` | Heart / cross |
| `icon_credits` | Coin / chip |
| `icon_alignment` | Scale / balance |
| `icon_str` | Fist / muscle |
| `icon_end` | Shield / armor |
| `icon_lck` | Clover / die |
| `icon_agi` | Feather / boot |
| `icon_chat` | Speech bubble |
| `icon_travel` | Rocket / ship |
| `icon_pvp` | Crossed swords |
| `icon_jobs` | Hammer / tools |
| `icon_shop` | Cart / credits |
| `icon_cantina` | Cards / drink |
| `icon_settings` | Gear |
| `icon_lock` | Padlock |
| `icon_arrow` | Chevron |
| `icon_check` | Checkmark |
| `icon_close` | X mark |

### Card Game Assets
| ID | Description |
|----|-------------|
| `card_back_pazaak` | Pazaak card back — geometric pattern, cyan |
| `card_back_sabacc` | Sabacc card back — geometric pattern, gold |
| `card_suit_1` | Sabacc suit symbol 1 |
| `card_suit_2` | Sabacc suit symbol 2 |
| `card_suit_3` | Sabacc suit symbol 3 |
| `card_suit_4` | Sabacc suit symbol 4 |
| `table_felt` | Dark green felt texture for table |

### Battle Assets (PixiJS-ready)
| ID | Description | Format |
|----|-------------|--------|
| `sprite_player_base` | Humanoid base, neutral pose | PNG sprite sheet |
| `sprite_enemy_human` | Human enemy variant | PNG sprite sheet |
| `sprite_enemy_alien` | Alien enemy variant | PNG sprite sheet |
| `sprite_enemy_droid` | Droid enemy variant | PNG sprite sheet |
| `effect_slash` | Melee slash animation | PNG sequence |
| `effect_blaster` | Blaster bolt animation | PNG sequence |
| `effect_force_push` | Force push wave | PNG sequence |
| `effect_heal` | Green heal glow | PNG sequence |
| `bg_battle_arena` | Battle background — arena/cantina/space | PNG |
| `bg_battle_space` | Battle background — space/starship | PNG |

---

## 11. Accessibility

- Touch targets: minimum 44 × 44px
- Color contrast: all text meets WCAG AA (4.5:1 minimum)
- Focus states: visible outline in `--accent` for keyboard navigation
- `prefers-reduced-motion`: disable CRT flicker, holo pulse, and screen transitions
- Screen reader: semantic headings, button labels, aria-live for dynamic content

---

## 12. Responsive Behavior

- **Base**: 375px width (iPhone SE / mini)
- **Comfortable**: 390–430px (iPhone Pro / Pro Max)
- **Scaling**: font-size slightly increases at 430px+ (1px bump for display sizes)
- **Landscape**: not supported — lock to portrait in Telegram Mini App

---

*Document version: 1.0*
*Last updated: 2026-05-02*

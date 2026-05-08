# Star Wars Telegram RPG - Specification

## Executive Summary
A full-fledged Telegram Mini App RPG set in the Star Wars universe. Players create a character, choose a starting planet, and engage in a core loop of spending energy on jobs, earning credits, and upgrading their equipment. The game features 2D sprite-based auto-battles, asynchronous PvP, and classic cantina minigames (Pazaak and Sabacc), with a solid, secure backend foundation prepared for future monetization.

## Problem Statement
To create an engaging, highly visual, and accessible Telegram game that captures the Star Wars atmosphere (reminiscent of KOTOR's progression and vibe) while using a mobile-friendly "Job -> Upgrade -> Auto-Battle" core loop to ensure high retention and easy onboarding.

## Success Criteria
- Fully functional Telegram Mini App with seamless Auth.
- Working core loop (Energy -> Jobs -> Rewards).
- Animated 2D sprite battles (auto-battles).
- Scalable, secure backend ready for monetization.

## User Personas
- Telegram users and Star Wars fans looking for a casual but deep RPG experience. 
- Time commitment: Short sessions (2-5 minutes) multiple times a day.

## User Journey
1. **Onboarding**: Player opens the Mini App via Telegram. The app authenticates seamlessly via `initData`.
2. **Character Creation**: Player distributes initial stats (Strength, Endurance, Luck, Agility) and chooses a starting planet. Strictly 1 character per Telegram account.
3. **Core Loop**: Player navigates the UI to find "Jobs". They spend regenerating Energy to complete jobs instantly, earning Credits, EXP, and Alignment points.
4. **Progression**: Player uses Credits in the Shop to buy Weapons, Armor, and Consumables, then manages them in a separate Inventory screen with a KOTOR-like equipment loadout.
5. **Combat (PvP)**: Player initiates an asynchronous attack on another player on the same planet. The battle resolves automatically based on stats, but the player watches a full 2D sprite-based animation of the combat.
6. **Minigames (Cantina)**: Player can visit the local cantina to gamble their credits in Pazaak or Sabacc against NPCs.
7. **Social/Travel**: Player chats in the local planet chat and travels to other planets for different jobs and economies.

## Functional Requirements
### Must Have (P0)
- Telegram `initData` authentication (1 char per account).
- Core Loop: Energy regeneration, Jobs execution, rewards calculation.
- Progression: Level, EXP, 4 core stats.
- Inventory & Shop: Buying items, equipping items (Weapon, Armor, Consumable).
- Inventory UX: Dedicated inventory categories, stacked consumables, and slot-specific equipment menus that show only compatible owned items.
- Combat: Asynchronous PvP with 2D sprite animations.
- Travel: Moving between planets with credit cost and risks.
- Minigames: Playable Pazaak (blackjack-style to 20) and Sabacc (Kessel variant, target 0) for gambling credits.

### Should Have (P1)
- Local planet chat.
- Light/Dark side alignment points from jobs.

### Nice to Have (P2)
- Complex abilities/turn queues (KOTOR style) - *deferred to future versions post-MVP*.

## Technical Architecture
### Frontend (Telegram Mini App)
- **Framework**: React.js / TypeScript.
- **Styling**: Tailwind CSS for rapid, beautiful UI development.
- **Animations**: Hybrid approach (React + CSS for standard UI and card games; PixiJS for 2D sprite auto-battles).

### Backend & Data Model
- **Framework**: Node.js (NestJS) + TypeScript for maximum stress-resistance and scalability.
- **Database**: PostgreSQL (Relational integrity is crucial for the economy).
- **Hosting**: Dockerized deployment on a VPS.

### Data Model (Key Entities)
- **User**: TelegramID, Username.
- **Character**: UserID, Name, PlanetID, Level, Exp, Energy, Credits, Alignment, Stats (Str, End, Luc, Agi).
- **Item**: ID, Type (Weapon/Armor/Consumable), StatBonuses, Price.
- **Inventory**: CharID, ItemID, Quantity, IsEquipped, EquippedSlot.
- **Planet**: ID, Name, EconomyModifiers.
- **Job**: PlanetID, Name, EnergyCost, RewardRange, RiskChance.

### Security Model
- Authentication strictly via Telegram cryptographic signature validation (`initData`).
- All calculations (combat math, job rewards, economy) strictly verified on the backend to prevent cheating.
- Architecture prepared for secure payments (Telegram Stars integration).

## Non-Functional Requirements
- **Performance**: Instant UI responsiveness, smooth 2D animations.
- **Scalability**: Dockerized architecture to easily scale the Node.js backend under load.
- **Security**: Transactional DB operations for the economy to prevent item duplication or loss.

## Out of Scope for MVP
- Real-time synchronous multiplayer combat.
- Deep tactical KOTOR-style combat with manual skill selection.
- Multiple characters per account (twinks).

# Star Wars RPG — React + TypeScript + Tailwind Components

> Копируйте компоненты в свой проект. Все примеры типизированы и используют Tailwind CSS.

---

## 1. Типы (types.ts)

```typescript
export type Alignment = 'light' | 'neutral' | 'dark';
export type PlanetType = 'desert' | 'city' | 'jedi' | 'lava' | 'ice' | 'lake' | 'sith';
export type ItemType = 'weapon' | 'armor' | 'consumable';
export type JobRisk = 'low' | 'medium' | 'high';
export type ScreenId = 'onboarding' | 'dashboard' | 'jobs' | 'shop' | 'cantina' | 'pvp' | 'travel' | 'chat';

export interface Character {
  id: string;
  name: string;
  level: number;
  class: string;
  exp: number;
  expMax: number;
  energy: number;
  energyMax: number;
  hp: number;
  hpMax: number;
  credits: number;
  alignment: number; // -100 to +100
  planet: string;
  stats: {
    str: number;
    end: number;
    lck: number;
    agi: number;
  };
}

export interface Planet {
  id: string;
  name: string;
  type: PlanetType;
  description: string;
  bonus: keyof Character['stats'];
  bonusLabel: string;
  icon: string;
  color: string;
}

export interface Job {
  id: string;
  name: string;
  description: string;
  energy: number;
  creditsMin: number;
  creditsMax: number;
  exp: number;
  risk: number;
  riskLabel: JobRisk;
  alignment: number;
}

export interface ShopItem {
  id: string;
  name: string;
  type: ItemType;
  stat: string;
  price: number;
  icon: string;
}

export interface InventoryItem extends ShopItem {
  equipped: boolean;
}

export interface PvPTarget {
  id: string;
  name: string;
  level: number;
  hp: number;
  hpMax: number;
  alignment: Alignment;
  initials: string;
  color: string;
}

export interface BattleEvent {
  id: string;
  type: 'turn_start' | 'attack' | 'damage' | 'dodge' | 'crit' | 'ability' | 'turn_end' | 'victory' | 'defeat';
  turn?: number;
  actor?: 'player' | 'enemy';
  target?: 'player' | 'enemy';
  value?: number;
  message: string;
  timestamp: number;
}

export interface ChatMessage {
  id: number;
  name: string;
  initials: string;
  color: string;
  text: string;
  time: string;
}
```

---

## 2. Глобальные стили (globals.css)

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --sw-bg: #0B0E14;
    --sw-surface: #1A1D23;
    --sw-surface-raised: #22262E;
    --sw-accent: #00D1FF;
    --sw-accent-dim: rgba(0,209,255,0.15);
    --sw-accent-glow: rgba(0,209,255,0.4);
    --sw-danger: #FF3131;
    --sw-danger-dim: rgba(255,49,49,0.15);
    --sw-danger-glow: rgba(255,49,49,0.4);
    --sw-text: #E0E0E0;
    --sw-text-muted: #8A919C;
    --sw-border: #343B45;
    --sw-border-light: #4A5260;
    --sw-gold: #FFB800;
    --sw-success: #00FF88;
  }

  body {
    background: #000;
    color: var(--sw-text);
    font-family: 'Exo 2', system-ui, sans-serif;
  }
}

@layer components {
  .sw-panel {
    @apply bg-[#1A1D23] border border-[#343B45] p-4 relative;
    clip-path: polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px);
  }

  .sw-panel-glow {
    @apply border-[#00D1FF];
    box-shadow: 0 0 20px rgba(0,209,255,0.4), inset 0 0 20px rgba(0,209,255,0.03);
  }

  .sw-btn {
    @apply inline-flex items-center justify-center gap-2 min-h-[48px] px-5 font-semibold text-xs uppercase tracking-wider border transition-all duration-150 relative overflow-hidden;
    font-family: 'Orbitron', sans-serif;
    clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px);
  }

  .sw-btn:active { transform: scale(0.97); }
  .sw-btn:disabled { @apply opacity-40 cursor-not-allowed; }

  .sw-btn-primary {
    @apply sw-btn border-[#00D1FF] text-[#00D1FF];
    background: linear-gradient(180deg, rgba(0,209,255,0.2) 0%, rgba(0,209,255,0.05) 100%);
  }
  .sw-btn-primary:hover:not(:disabled) {
    box-shadow: 0 0 20px rgba(0,209,255,0.4);
  }

  .sw-btn-danger {
    @apply sw-btn border-[#FF3131] text-[#FF3131];
    background: linear-gradient(180deg, rgba(255,49,49,0.2) 0%, rgba(255,49,49,0.05) 100%);
  }
  .sw-btn-danger:hover:not(:disabled) {
    box-shadow: 0 0 20px rgba(255,49,49,0.4);
  }

  .sw-btn-ghost {
    @apply sw-btn border-[#343B45] text-[#8A919C];
  }
  .sw-btn-ghost:hover:not(:disabled) {
    @apply border-[#4A5260] text-[#E0E0E0];
  }

  .sw-input {
    @apply w-full min-h-[48px] px-4 bg-[#0B0E14] border border-[#343B45] text-[#E0E0E0] text-sm outline-none transition-all duration-150;
    clip-path: polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px);
  }
  .sw-input::placeholder { @apply text-[#8A919C]; }
  .sw-input:focus {
    @apply border-[#00D1FF];
    box-shadow: 0 0 15px rgba(0,209,255,0.15), inset 0 0 10px rgba(0,209,255,0.03);
  }

  .sw-card {
    @apply bg-[#22262E] border border-[#343B45] p-3.5 mb-3 relative;
    clip-path: polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px);
  }

  .sw-tag {
    @apply inline-flex items-center px-2 py-0.5 text-[11px] font-medium border bg-[#1A1D23] text-[#8A919C];
  }
}
```

---

## 3. UI Компоненты

### Panel.tsx

```tsx
import { ReactNode } from 'react';

interface PanelProps {
  children: ReactNode;
  glow?: boolean;
  className?: string;
}

export function Panel({ children, glow, className = '' }: PanelProps) {
  return (
    <div className={`sw-panel ${glow ? 'sw-panel-glow' : ''} ${className}`}>
      {children}
    </div>
  );
}
```

### Button.tsx

```tsx
import { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'danger' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'default' | 'sm';
  block?: boolean;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'default',
  block = false,
  children,
  className = '',
  ...props
}: ButtonProps) {
  const variantClass = {
    primary: 'sw-btn-primary',
    danger: 'sw-btn-danger',
    ghost: 'sw-btn-ghost',
  }[variant];

  const sizeClass = size === 'sm' ? 'min-h-[36px] px-3.5 text-[10px]' : '';
  const blockClass = block ? 'w-full' : '';

  return (
    <button
      className={`${variantClass} ${sizeClass} ${blockClass} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
```

### StatBar.tsx

```tsx
interface StatBarProps {
  label: string;
  current: number;
  max: number;
  color?: 'accent' | 'danger' | 'success' | 'gold';
}

export function StatBar({ label, current, max, color = 'accent' }: StatBarProps) {
  const pct = Math.round((current / max) * 100);
  const colorMap = {
    accent: 'bg-[#00D1FF] shadow-[0_0_10px_rgba(0,209,255,0.4)]',
    danger: 'bg-[#FF3131] shadow-[0_0_10px_rgba(255,49,49,0.4)]',
    success: 'bg-[#00FF88] shadow-[0_0_10px_rgba(0,255,136,0.4)]',
    gold: 'bg-[#FFB800] shadow-[0_0_10px_rgba(255,184,0,0.4)]',
  };

  return (
    <div className="mb-3">
      <div className="flex justify-between items-center mb-1.5 text-xs">
        <span className="text-[#8A919C] font-medium">{label}</span>
        <span className="text-[#E0E0E0] font-mono">{current}/{max}</span>
      </div>
      <div className="h-2 bg-[#0B0E14] border border-[#343B45] relative overflow-hidden"
        style={{ clipPath: 'polygon(4px 0, 100% 0, 100% calc(100% - 4px), calc(100% - 4px) 100%, 0 100%, 0 4px)' }}>
        <div
          className={`h-full transition-[width] duration-400 ease-out ${colorMap[color]}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
```

### Tag.tsx

```tsx
type TagVariant = 'accent' | 'danger' | 'gold' | 'success' | '';

interface TagProps {
  children: React.ReactNode;
  variant?: TagVariant;
}

export function Tag({ children, variant = '' }: TagProps) {
  const variantMap: Record<string, string> = {
    accent: 'border-[#00D1FF] text-[#00D1FF] bg-[rgba(0,209,255,0.08)]',
    danger: 'border-[#FF3131] text-[#FF3131] bg-[rgba(255,49,49,0.08)]',
    gold: 'border-[#FFB800] text-[#FFB800] bg-[rgba(255,184,0,0.08)]',
    success: 'border-[#00FF88] text-[#00FF88] bg-[rgba(0,255,136,0.08)]',
  };

  return (
    <span className={`sw-tag ${variantMap[variant] || 'border-[#343B45] text-[#8A919C]'}`}>
      {children}
    </span>
  );
}
```

### Tabs.tsx

```tsx
interface TabItem {
  id: string;
  label: string;
}

interface TabsProps {
  items: TabItem[];
  active: string;
  onChange: (id: string) => void;
}

export function Tabs({ items, active, onChange }: TabsProps) {
  return (
    <div className="flex gap-1 mb-4 border-b border-[#343B45] pb-px">
      {items.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={`px-3.5 py-2.5 font-semibold text-[11px] uppercase tracking-wider transition-all duration-150 border-b-2 -mb-0.5 ${
            active === tab.id
              ? 'text-[#00D1FF] border-[#00D1FF]'
              : 'text-[#8A919C] border-transparent'
          }`}
          style={{ fontFamily: "'Orbitron', sans-serif" }}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
```

---

## 4. Экраны

### OnboardingScreen.tsx

```tsx
import { useState } from 'react';
import { Panel } from './Panel';
import { Button } from './Button';
import { Planet, Character } from '../types';

interface OnboardingScreenProps {
  planets: Planet[];
  onCreate: (character: Character) => void;
}

export function OnboardingScreen({ planets, onCreate }: OnboardingScreenProps) {
  const [selectedPlanet, setSelectedPlanet] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [stats, setStats] = useState({ str: 5, end: 5, lck: 5, agi: 5 });
  const [pointsRemaining, setPointsRemaining] = useState(20);

  const changeStat = (key: keyof typeof stats, delta: number) => {
    const newVal = stats[key] + delta;
    if (newVal < 1 || newVal > 15) return;
    if (delta > 0 && pointsRemaining < 1) return;
    if (delta < 0 && stats[key] <= 1) return;
    setStats((s) => ({ ...s, [key]: newVal }));
    setPointsRemaining((p) => p - delta);
  };

  const canCreate = selectedPlanet && name.trim().length >= 2;

  return (
    <div className="p-4">
      <h1 className="text-center text-xl font-bold uppercase tracking-wide mb-2"
        style={{ fontFamily: "'Orbitron', sans-serif", color: '#00D1FF' }}>
        Создание персонажа
      </h1>
      <p className="text-center text-[#8A919C] text-sm mb-4">
        Выберите мир, имя и распределите очки
      </p>

      <div className="text-xs uppercase tracking-wider text-[#8A919C] mb-2.5 font-semibold"
        style={{ fontFamily: "'Orbitron', sans-serif" }}>
        Стартовая планета
      </div>
      <div className="grid gap-3 mb-5">
        {planets.map((p) => (
          <div
            key={p.id}
            onClick={() => setSelectedPlanet(p.id)}
            className={`sw-panel flex items-center gap-3 cursor-pointer transition-all duration-200 ${
              selectedPlanet === p.id
                ? 'border-[#00D1FF] shadow-[0_0_20px_rgba(0,209,255,0.4)]'
                : ''
            }`}
            style={selectedPlanet === p.id ? {
              background: 'linear-gradient(135deg, rgba(0,209,255,0.08) 0%, #1A1D23 100%)'
            } : undefined}
          >
            <div className="w-12 h-12 rounded-full flex items-center justify-center text-2xl flex-shrink-0"
              style={{ background: `${p.color}22`, color: p.color }}>
              {p.icon}
            </div>
            <div>
              <h3 className="font-semibold text-sm" style={{ fontFamily: "'Orbitron', sans-serif" }}>{p.name}</h3>
              <p className="text-xs text-[#8A919C]">{p.description}</p>
              <p className="text-[11px] mt-0.5" style={{ color: '#00D1FF' }}>{p.bonusLabel}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="text-xs uppercase tracking-wider text-[#8A919C] mb-2.5 font-semibold"
        style={{ fontFamily: "'Orbitron', sans-serif" }}>
        Имя персонажа
      </div>
      <Panel>
        <input
          className="sw-input"
          placeholder="Введите имя..."
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={20}
        />
      </Panel>

      <div className="text-xs uppercase tracking-wider text-[#8A919C] mb-2.5 mt-4 font-semibold flex justify-between"
        style={{ fontFamily: "'Orbitron', sans-serif" }}>
        <span>Характеристики</span>
        <span style={{ color: '#00D1FF' }}>Осталось: {pointsRemaining}</span>
      </div>
      <Panel>
        {Object.entries({ str: 'Сила (STR)', end: 'Выносливость (END)', lck: 'Удача (LCK)', agi: 'Ловкость (AGI)' }).map(([key, label]) => (
          <div key={key} className="flex items-center justify-between py-2.5 border-b border-[#343B45] last:border-0">
            <span className="font-medium text-sm">{label}</span>
            <div className="flex items-center gap-3">
              <button
                className="w-9 h-9 flex items-center justify-center bg-[#1A1D23] border border-[#343B45] text-[#8A919C] hover:text-[#E0E0E0] active:scale-92 transition-all disabled:opacity-40"
                style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}
                onClick={() => changeStat(key as keyof typeof stats, -1)}
                disabled={stats[key as keyof typeof stats] <= 1}
              >
                −
              </button>
              <span className="font-mono text-base text-[#00D1FF] w-6 text-center">
                {stats[key as keyof typeof stats]}
              </span>
              <button
                className="w-9 h-9 flex items-center justify-center bg-[#1A1D23] border border-[#343B45] text-[#8A919C] hover:text-[#E0E0E0] active:scale-92 transition-all disabled:opacity-40"
                style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}
                onClick={() => changeStat(key as keyof typeof stats, 1)}
                disabled={pointsRemaining < 1 || stats[key as keyof typeof stats] >= 15}
              >
                +
              </button>
            </div>
          </div>
        ))}
      </Panel>

      <Button variant="primary" block className="mt-4" disabled={!canCreate}>
        Создать персонажа
      </Button>
    </div>
  );
}
```

### DashboardScreen.tsx

```tsx
import { StatBar } from './StatBar';
import { Character } from '../types';

interface DashboardScreenProps {
  character: Character;
  onNavigate: (screen: string) => void;
}

export function DashboardScreen({ character, onNavigate }: DashboardScreenProps) {
  const alignText = character.alignment > 0
    ? `Светлая сторона +${character.alignment}`
    : character.alignment < 0
    ? `Тёмная сторона ${character.alignment}`
    : 'Нейтралитет';
  const alignColor = character.alignment > 0 ? 'success' : character.alignment < 0 ? 'danger' : 'accent';

  const quickActions = [
    { id: 'jobs', label: 'Работа', icon: '⚒' },
    { id: 'shop', label: 'Магазин', icon: '🛒' },
    { id: 'cantina', label: 'Кантина', icon: '🎴' },
    { id: 'pvp', label: 'PvP', icon: '⚔' },
    { id: 'travel', label: 'Полёт', icon: '🚀' },
    { id: 'chat', label: 'Чат', icon: '💬' },
  ];

  return (
    <div className="p-4">
      <div className="flex items-center gap-3.5 mb-4">
        <div className="w-14 h-14 rounded-full flex items-center justify-center text-xl font-bold flex-shrink-0 border-2"
          style={{
            background: 'linear-gradient(135deg, rgba(0,209,255,0.15), transparent)',
            borderColor: '#00D1FF',
            color: '#00D1FF',
            boxShadow: '0 0 15px rgba(0,209,255,0.4)',
            fontFamily: "'Orbitron', sans-serif"
          }}>
          {character.name.slice(0, 2).toUpperCase()}
        </div>
        <div>
          <h2 className="text-lg font-bold" style={{ fontFamily: "'Orbitron', sans-serif" }}>{character.name}</h2>
          <div className="text-xs text-[#8A919C]">Уровень {character.level} · {character.class}</div>
        </div>
      </div>

      <StatBar label="EXP" current={character.exp} max={character.expMax} color="gold" />
      <StatBar label="Энергия" current={character.energy} max={character.energyMax} color="accent" />

      <div className="grid grid-cols-3 gap-2.5 mb-4">
        <div className="bg-[#1A1D23] border border-[#343B45] p-3 text-center"
          style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}>
          <div className="text-xl mb-1">❤</div>
          <div className="font-mono text-base font-bold text-[#FF3131]">{character.hp}</div>
          <div className="text-[10px] text-[#8A919C] uppercase tracking-wider mt-0.5">HP</div>
        </div>
        <div className="bg-[#1A1D23] border border-[#343B45] p-3 text-center"
          style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}>
          <div className="text-xl mb-1">💰</div>
          <div className="font-mono text-base font-bold text-[#FFB800]">{character.credits.toLocaleString('ru-RU')}</div>
          <div className="text-[10px] text-[#8A919C] uppercase tracking-wider mt-0.5">Кредиты</div>
        </div>
        <div className="bg-[#1A1D23] border border-[#343B45] p-3 text-center"
          style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}>
          <div className="text-xl mb-1">⚖</div>
          <div className={`font-mono text-base font-bold text-${alignColor === 'success' ? '[#00FF88]' : alignColor === 'danger' ? '[#FF3131]' : '[#00D1FF]'}`}>
            {character.alignment}
          </div>
          <div className="text-[10px] text-[#8A919C] uppercase tracking-wider mt-0.5">Алайнмент</div>
        </div>
      </div>

      <div className="text-xs uppercase tracking-wider text-[#8A919C] mb-2.5 font-semibold"
        style={{ fontFamily: "'Orbitron', sans-serif" }}>
        Быстрые действия
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        {quickActions.map((a) => (
          <button
            key={a.id}
            onClick={() => onNavigate(a.id)}
            className="bg-[#1A1D23] border border-[#343B45] py-3.5 px-2 text-center transition-all duration-150 hover:border-[#00D1FF] active:scale-95"
            style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}
          >
            <div className="text-2xl mb-1.5">{a.icon}</div>
            <div className="text-[11px] font-medium text-[#8A919C]">{a.label}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
```

### JobsScreen.tsx

```tsx
import { Card } from './Card';
import { Button } from './Button';
import { Tag } from './Tag';
import { Job } from '../types';

interface JobsScreenProps {
  planetName: string;
  jobs: Job[];
  onWork: (jobId: string) => void;
}

export function JobsScreen({ planetName, jobs, onWork }: JobsScreenProps) {
  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm font-semibold" style={{ fontFamily: "'Orbitron', sans-serif" }}>
          🌅 {planetName}
        </span>
        <span className="text-xs text-[#8A919C]">{jobs.length} задания</span>
      </div>

      {jobs.map((job) => {
        const riskText = job.riskLabel === 'low' ? 'Низкий' : job.riskLabel === 'medium' ? 'Средний' : 'Высокий';
        const riskTag = job.riskLabel === 'low' ? 'success' : job.riskLabel === 'medium' ? 'gold' : 'danger';
        const alignText = job.alignment > 0 ? `+${job.alignment} Свет` : job.alignment < 0 ? `${job.alignment} Тьма` : 'Нейтрально';
        const alignTag = job.alignment > 0 ? 'success' : job.alignment < 0 ? 'danger' : '';

        return (
          <div key={job.id} className="sw-card">
            <div className="flex justify-between items-center mb-2">
              <span className="font-semibold">{job.name}</span>
              <Tag variant={riskTag as any}>{riskText}</Tag>
            </div>
            <p className="text-xs text-[#8A919C] mb-2.5">{job.description}</p>
            <div className="flex flex-wrap gap-2 mb-2.5">
              <span className="text-xs text-[#8A919C]">⚡ <b className="text-[#E0E0E0]">{job.energy}</b></span>
              <span className="text-xs text-[#8A919C]">💰 <b className="text-[#E0E0E0]">{job.creditsMin}–{job.creditsMax}</b></span>
              <span className="text-xs text-[#8A919C]">⭐ <b className="text-[#E0E0E0]">{job.exp} EXP</b></span>
              <span className="text-xs text-[#8A919C]">⚠ <b className="text-[#E0E0E0]">{job.risk}%</b></span>
              <Tag variant={alignTag as any}>{alignText}</Tag>
            </div>
            <Button variant="primary" block onClick={() => onWork(job.id)}>
              Работать
            </Button>
          </div>
        );
      })}
    </div>
  );
}
```

### ShopScreen.tsx

```tsx
import { useState } from 'react';
import { Tabs } from './Tabs';
import { Button } from './Button';
import { ShopItem, InventoryItem } from '../types';

interface ShopScreenProps {
  credits: number;
  shopItems: ShopItem[];
  inventory: InventoryItem[];
  onBuy: (itemId: string) => void;
}

export function ShopScreen({ credits, shopItems, inventory, onBuy }: ShopScreenProps) {
  const [tab, setTab] = useState('shop');

  const tabs = [
    { id: 'shop', label: 'Магазин' },
    { id: 'inventory', label: 'Инвентарь' },
    { id: 'equipment', label: 'Экипировка' },
  ];

  return (
    <div className="p-4">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-bold m-0" style={{ fontFamily: "'Orbitron', sans-serif" }}>Магазин</h2>
        <span className="font-mono text-lg text-[#FFB800]">{credits.toLocaleString('ru-RU')}</span>
      </div>

      <Tabs items={tabs} active={tab} onChange={setTab} />

      {tab === 'shop' && (
        <div>
          {shopItems.map((item) => {
            const canBuy = credits >= item.price;
            return (
              <div key={item.id} className="sw-card">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 bg-[#0B0E14] border border-[#343B45] flex items-center justify-center text-xl flex-shrink-0"
                    style={{ clipPath: 'polygon(4px 0, 100% 0, 100% calc(100% - 4px), calc(100% - 4px) 100%, 0 100%, 0 4px)' }}>
                    {item.icon}
                  </div>
                  <div className="flex-1">
                    <div className="font-semibold text-sm">{item.name}</div>
                    <div className="text-xs text-[#8A919C]">{item.stat}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm text-[#FFB800]">{item.price.toLocaleString('ru-RU')}</div>
                    <Button variant="primary" size="sm" className="mt-1" disabled={!canBuy} onClick={() => onBuy(item.id)}>
                      Купить
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'inventory' && (
        <div>
          {inventory.length === 0 ? (
            <p className="text-center text-[#8A919C] py-10">Инвентарь пуст</p>
          ) : (
            inventory.map((item) => (
              <div key={item.id} className="sw-card">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 bg-[#0B0E14] border border-[#343B45] flex items-center justify-center text-xl flex-shrink-0">
                    {item.icon}
                  </div>
                  <div className="flex-1">
                    <div className="font-semibold text-sm">
                      {item.name} {item.equipped && <span className="text-[#00D1FF]">[Экипировано]</span>}
                    </div>
                    <div className="text-xs text-[#8A919C]">{item.stat}</div>
                  </div>
                  <Button variant="ghost" size="sm">
                    {item.equipped ? 'Снять' : 'Экипировать'}
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'equipment' && (
        <div>
          <div className="grid grid-cols-3 gap-2.5 mt-4">
            {(['weapon', 'armor', 'consumable'] as const).map((slot) => {
              const equipped = inventory.find((i) => i.type === slot && i.equipped);
              const slotIcons = { weapon: '🔫', armor: '🛡', consumable: '💊' };
              const slotLabels = { weapon: 'Оружие', armor: 'Броня', consumable: 'Расходник' };
              return (
                <div key={slot}
                  className={`bg-[#0B0E14] border border-[#343B45] p-3 text-center min-h-[80px] flex flex-col items-center justify-center gap-1.5 ${equipped ? 'border-[#00D1FF] bg-[rgba(0,209,255,0.05)]' : ''}`}
                  style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}>
                  <div className="text-xl">{equipped ? equipped.icon : slotIcons[slot]}</div>
                  <div className="text-[10px] text-[#8A919C] uppercase">{slotLabels[slot]}</div>
                  <div className="text-[11px] text-[#00D1FF] font-medium">{equipped ? equipped.name : 'Пусто'}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
```

### CantinaScreen.tsx

```tsx
import { useState } from 'react';
import { Panel } from './Panel';
import { Button } from './Button';

export function CantinaScreen() {
  const [game, setGame] = useState<'pazaak' | 'sabacc'>('pazaak');
  const [bet, setBet] = useState(100);

  const pazaakCards = [4, 7, 2, 9, 5];
  const sabaccCards = [3, -2, 11, 5];
  const sum = game === 'pazaak' ? pazaakCards.reduce((a, b) => a + b, 0) : sabaccCards.reduce((a, b) => a + b, 0);

  return (
    <div className="p-4">
      <div className="text-center py-5 mb-5 border border-[#343B45] border-l-0 border-r-0"
        style={{ background: 'linear-gradient(180deg, rgba(0,209,255,0.08) 0%, transparent 100%)' }}>
        <div className="text-2xl font-black uppercase tracking-widest"
          style={{
            fontFamily: "'Orbitron', sans-serif",
            color: '#00D1FF',
            textShadow: '0 0 20px rgba(0,209,255,0.4), 0 0 40px rgba(0,209,255,0.4)',
            animation: 'holoPulse 2s ease-in-out infinite'
          }}>
          CANTINA
        </div>
        <div className="text-xs text-[#8A919C] mt-1.5">Мос-Айсли · Татуин</div>
      </div>

      <div className="flex gap-1 mb-4 border-b border-[#343B45] pb-px">
        {(['pazaak', 'sabacc'] as const).map((g) => (
          <button
            key={g}
            onClick={() => setGame(g)}
            className={`px-3.5 py-2.5 font-semibold text-[11px] uppercase tracking-wider border-b-2 -mb-0.5 transition-all ${
              game === g ? 'text-[#00D1FF] border-[#00D1FF]' : 'text-[#8A919C] border-transparent'
            }`}
            style={{ fontFamily: "'Orbitron', sans-serif" }}
          >
            {g === 'pazaak' ? 'Пазаак' : 'Сабакк'}
          </button>
        ))}
      </div>

      <Panel glow>
        <div className="text-center mb-3">
          <span className="text-xs uppercase tracking-wider text-[#8A919C]">Ваша рука</span>
        </div>
        <div className="flex gap-2 justify-center flex-wrap">
          {(game === 'pazaak' ? pazaakCards : sabaccCards).map((n, i) => (
            <div key={i}
              className={`w-[52px] h-[72px] bg-[#1A1D23] border flex flex-col items-center justify-center font-bold text-base ${
                n < 0 ? 'border-[#FF3131] text-[#FF3131]' : 'border-[#00D1FF] text-[#00D1FF] shadow-[0_0_10px_rgba(0,209,255,0.4)]'
              }`}
              style={{ clipPath: 'polygon(4px 0, 100% 0, 100% calc(100% - 4px), calc(100% - 4px) 100%, 0 100%, 0 4px)', fontFamily: "'Orbitron', sans-serif" }}>
              {n > 0 ? '+' : ''}{n}
            </div>
          ))}
        </div>
        <div className="text-center mt-3">
          <span className="text-[#00D1FF] font-mono text-lg">Сумма: {sum}</span>
        </div>
      </Panel>

      <div className="flex items-center justify-center gap-4 my-4">
        <button
          className="w-11 h-11 flex items-center justify-center bg-[#1A1D23] border border-[#343B45] text-[#8A919C]"
          style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}
          onClick={() => setBet((b) => Math.max(50, b - 50))}
        >
          −
        </button>
        <div className="font-mono text-2xl text-[#FFB800] min-w-[80px] text-center">{bet}</div>
        <button
          className="w-11 h-11 flex items-center justify-center bg-[#1A1D23] border border-[#343B45] text-[#8A919C]"
          style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}
          onClick={() => setBet((b) => Math.min(1000, b + 50))}
        >
          +
        </button>
      </div>

      <div className="flex gap-2.5">
        <Button variant="primary" block>Сделать ставку</Button>
        <Button variant="ghost" block>Пас</Button>
      </div>
    </div>
  );
}
```

### PvPScreen.tsx

```tsx
import { useState } from 'react';
import { Panel } from './Panel';
import { Button } from './Button';
import { PvPTarget, BattleEvent } from '../types';

interface PvPScreenProps {
  targets: PvPTarget[];
  battleLog: BattleEvent[];
  onAttack: (targetId: string) => void;
}

export function PvPScreen({ targets, battleLog, onAttack }: PvPScreenProps) {
  const [inBattle, setInBattle] = useState(false);

  return (
    <div className="p-4">
      {!inBattle ? (
        <>
          <div className="text-xs uppercase tracking-wider text-[#8A919C] mb-2.5 font-semibold"
            style={{ fontFamily: "'Orbitron', sans-serif" }}>
            Цели на Татуине
          </div>
          {targets.map((t) => {
            const hpPct = Math.round((t.hp / t.hpMax) * 100);
            return (
              <div key={t.id} className="sw-card">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full flex items-center justify-center font-bold text-sm flex-shrink-0 border-2"
                    style={{ borderColor: t.color, color: t.color }}>
                    {t.initials}
                  </div>
                  <div className="flex-1">
                    <div className="font-semibold text-sm">{t.name} <span className="text-[#8A919C] text-xs">Ур. {t.level}</span></div>
                    <div className="mt-1">
                      <div className="h-2 bg-[#0B0E14] border border-[#343B45] relative overflow-hidden"
                        style={{ clipPath: 'polygon(4px 0, 100% 0, 100% calc(100% - 4px), calc(100% - 4px) 100%, 0 100%, 0 4px)' }}>
                        <div className={`h-full transition-[width] duration-400 ${hpPct < 30 ? 'bg-[#FF3131] shadow-[0_0_10px_rgba(255,49,49,0.4)]' : 'bg-[#00D1FF] shadow-[0_0_10px_rgba(0,209,255,0.4)]'}`}
                          style={{ width: `${hpPct}%` }} />
                      </div>
                    </div>
                  </div>
                  <Button variant="danger" size="sm" onClick={() => { onAttack(t.id); setInBattle(true); }}>
                    Атаковать
                  </Button>
                </div>
              </div>
            );
          })}
        </>
      ) : (
        <>
          <Button variant="ghost" size="sm" className="mb-3" onClick={() => setInBattle(false)}>← Назад к целям</Button>

          <Panel glow>
            <div className="grid grid-cols-[1fr_auto_1fr] gap-3 items-center mb-4">
              <div className="text-center">
                <div className="w-20 h-20 mx-auto mb-2 bg-[#0B0E14] border-2 border-[#00D1FF] flex items-center justify-center text-4xl"
                  style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}>
                  🧑
                </div>
                <div className="text-xs font-semibold" style={{ fontFamily: "'Orbitron', sans-serif" }}>Revan</div>
                <div className="text-[11px] text-[#8A919C]">146/200 HP</div>
              </div>
              <div className="text-lg font-black text-[#00D1FF]"
                style={{ fontFamily: "'Orbitron', sans-serif", textShadow: '0 0 10px rgba(0,209,255,0.4)' }}>
                VS
              </div>
              <div className="text-center">
                <div className="w-20 h-20 mx-auto mb-2 bg-[#0B0E14] border-2 border-[#FF3131] flex items-center justify-center text-4xl"
                  style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}>
                  👹
                </div>
                <div className="text-xs font-semibold" style={{ fontFamily: "'Orbitron', sans-serif" }}>Darth Maul</div>
                <div className="text-[11px] text-[#8A919C]">0/180 HP</div>
              </div>
            </div>

            <div className="bg-[#0B0E14] border border-[#343B45] p-3 max-h-[200px] overflow-y-auto"
              style={{ clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}>
              {battleLog.map((entry, i) => (
                <div key={i} className={`text-xs py-1 border-b border-[rgba(52,59,69,0.5)] last:border-0 font-mono ${
                  entry.type === 'victory' ? 'text-[#00FF88]' : entry.type === 'damage' && entry.target === 'enemy' ? 'text-[#FF3131]' : ''
                }`}>
                  <span className="text-[#8A919C] mr-2">{entry.turn ? `Р${entry.turn}` : '—'}</span>
                  {entry.message}
                </div>
              ))}
            </div>
          </Panel>
        </>
      )}
    </div>
  );
}
```

### TravelScreen.tsx

```tsx
import { Panel } from './Panel';
import { Button } from './Button';

interface TravelPlanet {
  id: string;
  name: string;
  cost: number;
  riskLabel: string;
  reqLevel: number;
  icon: string;
  color: string;
  locked: boolean;
}

interface TravelScreenProps {
  currentPlanet: string;
  planets: TravelPlanet[];
  onTravel: (planetId: string) => void;
}

export function TravelScreen({ currentPlanet, planets, onTravel }: TravelScreenProps) {
  return (
    <div className="p-4">
      <div className="text-center py-3 mb-4 border border-[#00D1FF] border-l-0 border-r-0"
        style={{ background: 'linear-gradient(180deg, rgba(0,209,255,0.08) 0%, transparent 100%)' }}>
        <div className="text-[11px] text-[#8A919C] uppercase tracking-wider">Текущая планета</div>
        <div className="text-lg mt-1" style={{ fontFamily: "'Orbitron', sans-serif", color: '#00D1FF' }}>
          🌅 {currentPlanet}
        </div>
      </div>

      <div className="text-xs uppercase tracking-wider text-[#8A919C] mb-2.5 font-semibold"
        style={{ fontFamily: "'Orbitron', sans-serif" }}>
        Направления
      </div>

      {planets.map((p) => (
        <div key={p.id} className={`sw-card ${p.locked ? 'opacity-50' : ''}`}>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full flex items-center justify-center text-2xl flex-shrink-0"
              style={{ background: `${p.color}22`, color: p.color }}>
              {p.icon}
            </div>
            <div className="flex-1">
              <div className="font-semibold text-sm" style={{ fontFamily: "'Orbitron', sans-serif" }}>{p.name}</div>
              <div className="text-xs text-[#8A919C] mt-0.5">
                💰 {p.cost.toLocaleString('ru-RU')} · Риск:{' '}
                <span className={p.riskLabel === 'high' ? 'text-[#FF3131]' : p.riskLabel === 'medium' ? 'text-[#FFB800]' : 'text-[#00FF88]'}>
                  {p.riskLabel === 'low' ? 'Низкий' : p.riskLabel === 'medium' ? 'Средний' : 'Высокий'}
                </span>
                {p.locked && <span> · Требуется ур. {p.reqLevel}</span>}
              </div>
            </div>
            {p.locked ? (
              <div className="text-xl text-[#8A919C]">🔒</div>
            ) : (
              <Button variant="primary" size="sm" onClick={() => onTravel(p.id)}>Лететь</Button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
```

### ChatScreen.tsx

```tsx
import { useState, useRef, useEffect } from 'react';
import { ChatMessage } from '../types';

interface ChatScreenProps {
  planetName: string;
  messages: ChatMessage[];
  onSend: (text: string) => void;
}

export function ChatScreen({ planetName, messages, onSend }: ChatScreenProps) {
  const [input, setInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = () => {
    if (!input.trim()) return;
    onSend(input.trim());
    setInput('');
  };

  return (
    <div className="flex flex-col h-full">
      <div className="px-4 pt-4">
        <div className="text-xs uppercase tracking-wider text-[#8A919C] mb-2.5 font-semibold"
          style={{ fontFamily: "'Orbitron', sans-serif" }}>
          🌅 {planetName} · Локальный чат
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-24">
        <div className="flex flex-col gap-2.5">
          {messages.map((m) => (
            <div key={m.id} className="flex gap-2.5 items-start">
              <div className="w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs flex-shrink-0 border"
                style={{ borderColor: m.color, color: m.color, background: '#1A1D23' }}>
                {m.initials}
              </div>
              <div className="flex-1">
                <div className={`text-xs font-semibold mb-0.5 ${m.name === 'Revan' ? 'text-[#00D1FF]' : ''}`}>{m.name}</div>
                <div className="text-[13px] text-[#E0E0E0] break-words">{m.text}</div>
                <div className="text-[10px] text-[#8A919C] mt-0.5">{m.time}</div>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>
      </div>

      <div className="absolute bottom-0 left-0 right-0 p-2.5 px-4 bg-[#1A1D23] border-t border-[#343B45] flex gap-2 items-center"
        style={{ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}>
        <input
          className="sw-input flex-1 min-h-[44px]"
          placeholder="Введите сообщение..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          maxLength={200}
        />
        <button
          className="sw-btn-primary min-h-[44px] px-4"
          onClick={handleSend}
        >
          ➤
        </button>
      </div>
    </div>
  );
}
```

---

## 5. App Shell (App.tsx)

```tsx
import { useState } from 'react';
import { ScreenId } from './types';
import { OnboardingScreen } from './screens/OnboardingScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { JobsScreen } from './screens/JobsScreen';
import { ShopScreen } from './screens/ShopScreen';
import { CantinaScreen } from './screens/CantinaScreen';
import { PvPScreen } from './screens/PvPScreen';
import { TravelScreen } from './screens/TravelScreen';
import { ChatScreen } from './screens/ChatScreen';

const NAV_ITEMS = [
  { id: 'dashboard' as ScreenId, label: 'Датапад', icon: '🏠' },
  { id: 'jobs' as ScreenId, label: 'Работа', icon: '⚒' },
  { id: 'cantina' as ScreenId, label: 'Кантина', icon: '🎴' },
  { id: 'shop' as ScreenId, label: 'Магазин', icon: '🛒' },
  { id: 'travel' as ScreenId, label: 'Космопорт', icon: '🚀' },
];

export function App() {
  const [screen, setScreen] = useState<ScreenId>('onboarding');
  const [character, setCharacter] = useState(null);

  const handleCreateCharacter = (char: any) => {
    setCharacter(char);
    setScreen('dashboard');
  };

  const screenTitles: Record<ScreenId, string> = {
    onboarding: 'Создание персонажа',
    dashboard: 'Датапад',
    jobs: 'Работа',
    shop: 'Магазин',
    cantina: 'Кантина',
    pvp: 'PvP Арена',
    travel: 'Космопорт',
    chat: 'Локальный чат',
  };

  const showNav = screen !== 'onboarding' && screen !== 'pvp' && screen !== 'chat';

  return (
    <div className="w-full max-w-[430px] h-[100dvh] mx-auto bg-[#0B0E14] relative overflow-hidden flex flex-col">
      {/* Effects layers */}
      <div className="absolute inset-0 pointer-events-none z-0 stars" />
      <div className="absolute inset-0 pointer-events-none z-[1] grid-overlay opacity-50"
        style={{
          backgroundImage: 'linear-gradient(rgba(0,209,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(0,209,255,0.03) 1px, transparent 1px)',
          backgroundSize: '40px 40px'
        }} />
      <div className="absolute inset-0 pointer-events-none z-[2] crt"
        style={{
          background: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.12) 2px, rgba(0,0,0,0.12) 4px)',
          animation: 'crtFlicker 4s infinite'
        }} />

      {/* Header */}
      <header className="relative z-10 px-4 py-3 flex items-center justify-center min-h-[56px] flex-shrink-0 border-b border-[#343B45]"
        style={{ background: 'linear-gradient(180deg, #1A1D23 0%, transparent 100%)', paddingTop: 'max(12px, env(safe-area-inset-top))' }}>
        <h1 className="text-[15px] font-bold uppercase tracking-widest text-[#00D1FF]"
          style={{ fontFamily: "'Orbitron', sans-serif", textShadow: '0 0 10px rgba(0,209,255,0.4)' }}>
          {screenTitles[screen]}
        </h1>
      </header>

      {/* Main */}
      <main className="flex-1 relative z-[5] overflow-y-auto overflow-x-hidden px-4 py-3"
        style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))', scrollbarWidth: 'none' }}>
        {screen === 'onboarding' && <OnboardingScreen planets={PLANETS} onCreate={handleCreateCharacter} />}
        {screen === 'dashboard' && character && <DashboardScreen character={character} onNavigate={setScreen} />}
        {screen === 'jobs' && <JobsScreen planetName="Татуин" jobs={JOBS} onWork={(id) => console.log('work', id)} />}
        {screen === 'shop' && <ShopScreen credits={12450} shopItems={SHOP_ITEMS} inventory={INVENTORY} onBuy={(id) => console.log('buy', id)} />}
        {screen === 'cantina' && <CantinaScreen />}
        {screen === 'pvp' && <PvPScreen targets={PVP_TARGETS} battleLog={BATTLE_LOG} onAttack={(id) => console.log('attack', id)} />}
        {screen === 'travel' && <TravelScreen currentPlanet="Татуин" planets={TRAVEL_PLANETS} onTravel={(id) => console.log('travel', id)} />}
        {screen === 'chat' && <ChatScreen planetName="Татуин" messages={CHAT_MESSAGES} onSend={(text) => console.log('send', text)} />}
      </main>

      {/* Bottom Nav */}
      {showNav && (
        <nav className="relative z-10 flex justify-around items-center py-1.5 bg-[#1A1D23] border-t border-[#343B45] flex-shrink-0"
          style={{ paddingBottom: 'max(6px, env(safe-area-inset-bottom))' }}>
          {NAV_ITEMS.map((n) => (
            <button
              key={n.id}
              onClick={() => setScreen(n.id)}
              className={`flex flex-col items-center gap-0.5 py-1 px-1.5 min-w-[52px] transition-colors ${
                screen === n.id ? 'text-[#00D1FF]' : 'text-[#8A919C]'
              }`}
            >
              <span className="text-xl leading-none">{n.icon}</span>
              <span className="text-[9px] font-medium uppercase tracking-wider">{n.label}</span>
            </button>
          ))}
        </nav>
      )}
    </div>
  );
}
```

---

## 6. Утилиты и хуки

### useCountdown.ts

```typescript
import { useState, useEffect } from 'react';

export function useCountdown(targetSeconds: number) {
  const [remaining, setRemaining] = useState(targetSeconds);

  useEffect(() => {
    if (remaining <= 0) return;
    const interval = setInterval(() => {
      setRemaining((r) => Math.max(0, r - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [remaining]);

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const formatted = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  return { remaining, formatted };
}
```

### cn.ts (clsx + tailwind-merge)

```typescript
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

---

## 7. Tailwind Config Extensions

```javascript
// tailwind.config.js
module.exports = {
  theme: {
    extend: {
      colors: {
        sw: {
          bg: '#0B0E14',
          surface: '#1A1D23',
          'surface-raised': '#22262E',
          accent: '#00D1FF',
          danger: '#FF3131',
          text: '#E0E0E0',
          'text-muted': '#8A919C',
          border: '#343B45',
          'border-light': '#4A5260',
          gold: '#FFB800',
          success: '#00FF88',
        },
      },
      fontFamily: {
        display: ['Orbitron', 'sans-serif'],
        body: ['Exo 2', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      animation: {
        'holo-pulse': 'holoPulse 2s ease-in-out infinite',
        'crt-flicker': 'crtFlicker 4s infinite',
        'slide-in': 'slideIn 250ms ease-out',
      },
      keyframes: {
        holoPulse: {
          '0%, 100%': { opacity: '1', textShadow: '0 0 20px rgba(0,209,255,0.4)' },
          '50%': { opacity: '0.85', textShadow: '0 0 30px rgba(0,209,255,0.4), 0 0 50px rgba(0,209,255,0.4)' },
        },
        crtFlicker: {
          '0%, 100%': { opacity: '0.6' },
          '50%': { opacity: '0.57' },
          '60%': { opacity: '0.63' },
        },
        slideIn: {
          from: { opacity: '0', transform: 'translateX(16px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
      },
    },
  },
};
```

---

*Компоненты готовы к копированию в проект. Адаптируйте импорты данных (PLANETS, JOBS и т.д.) под ваш API.*

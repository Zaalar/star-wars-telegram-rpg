import type { ButtonHTMLAttributes, PropsWithChildren, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'danger' | 'ghost';

export function Panel({ children, glow = false }: PropsWithChildren<{ glow?: boolean }>) {
  return <div className={`panel ${glow ? 'glow' : ''}`}>{children}</div>;
}

export function Card({ children }: PropsWithChildren) {
  return <div className="card">{children}</div>;
}

export function Button({
  children,
  variant = 'primary',
  size = 'default',
  block = false,
  className = '',
  ...props
}: PropsWithChildren<ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: 'default' | 'small';
  block?: boolean;
}>) {
  return (
    <button className={`btn ${variant} ${size === 'small' ? 'small' : ''} ${block ? 'block' : ''} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function IconButton({ children, ...props }: PropsWithChildren<ButtonHTMLAttributes<HTMLButtonElement>>) {
  return (
    <button className="icon-btn" {...props}>
      {children}
    </button>
  );
}

export function StatBar({
  label,
  current,
  max,
  color = 'accent',
}: {
  label: string;
  current: number;
  max: number;
  color?: 'accent' | 'danger' | 'success' | 'gold';
}) {
  const pct = Math.max(0, Math.min(100, Math.round((current / Math.max(1, max)) * 100)));

  return (
    <div className="stat-bar">
      <div className="stat-bar-header">
        <span className="muted">{label}</span>
        <span style={{ fontFamily: 'var(--font-mono)' }}>
          {current}/{max}
        </span>
      </div>
      <div className="stat-track">
        <div className={`stat-fill ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Tag({ children, variant = '' }: { children: ReactNode; variant?: '' | 'accent' | 'danger' | 'gold' | 'success' }) {
  const className = variant ? `${variant}-tag` : '';
  return <span className={`tag ${className}`}>{children}</span>;
}

export function Tabs<T extends string>({
  items,
  active,
  onChange,
}: {
  items: Array<{ id: T; label: string }>;
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="tabs">
      {items.map((item) => (
        <button key={item.id} className={`tab ${active === item.id ? 'active' : ''}`} onClick={() => onChange(item.id)}>
          {item.label}
        </button>
      ))}
    </div>
  );
}

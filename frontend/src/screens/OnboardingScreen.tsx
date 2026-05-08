import { useMemo, useState } from 'react';
import type { CreateCharacterPayload, Planet } from '../types';
import { Button, IconButton, Panel } from '../components/ui';
import { useI18n } from '../i18n';

const planetMeta: Record<string, { icon: string; color: string; descriptionKey: string }> = {
  tatooine: { icon: '☀', color: '#ffb800', descriptionKey: 'planet.tatooine' },
  'nar-shaddaa': { icon: '◆', color: '#ff3131', descriptionKey: 'planet.nar-shaddaa' },
  coruscant: { icon: '▦', color: '#00d1ff', descriptionKey: 'planet.coruscant' },
};

const statLabels = {
  strength: 'stat.strength',
  endurance: 'stat.endurance',
  luck: 'stat.luck',
  agility: 'stat.agility',
} as const;

type StatKey = keyof typeof statLabels;

export function OnboardingScreen({
  planets,
  onCreate,
  busy = false,
}: {
  planets: Planet[];
  onCreate: (payload: CreateCharacterPayload) => Promise<void>;
  busy?: boolean;
}) {
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [planetId, setPlanetId] = useState(planets[0]?.id ?? 1);
  const [stats, setStats] = useState<Record<StatKey, number>>({
    strength: 5,
    endurance: 5,
    luck: 5,
    agility: 5,
  });
  const [submitting, setSubmitting] = useState(false);

  const pointsRemaining = useMemo(
    () => 20 - Object.values(stats).reduce((sum, stat) => sum + stat, 0),
    [stats],
  );
  const canCreate = name.trim().length >= 2 && pointsRemaining === 0 && !submitting && !busy;

  function changeStat(key: StatKey, delta: number) {
    setStats((current) => {
      const next = current[key] + delta;
      if (next < 1 || next > 15) {
        return current;
      }

      const projected = { ...current, [key]: next };
      const total = Object.values(projected).reduce((sum, stat) => sum + stat, 0);
      return total > 20 ? current : projected;
    });
  }

  async function submit() {
    if (!canCreate) {
      return;
    }

    setSubmitting(true);
    try {
      await onCreate({ name: name.trim(), planetId, ...stats });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <h2 className="screen-title">{t('onboarding.title')}</h2>
      <p className="muted" style={{ marginTop: -8 }}>{t('onboarding.subtitle')}</p>

      <div className="section-title">{t('onboarding.planet')}</div>
      <div style={{ display: 'grid', gap: 12 }}>
        {planets.map((planet) => {
          const meta = planetMeta[planet.slug] ?? { icon: '●', color: '#8a919c', descriptionKey: 'planet.unknownRoute' };
          return (
            <button
              key={planet.id}
              className={`planet-card ${planetId === planet.id ? 'selected' : ''}`}
              onClick={() => setPlanetId(planet.id)}
            >
              <span className="planet-orb" style={{ background: `${meta.color}22`, color: meta.color }}>
                {meta.icon}
              </span>
              <span style={{ textAlign: 'left' }}>
                <strong style={{ display: 'block', fontFamily: 'var(--font-display)' }}>{planet.name}</strong>
                <span className="muted" style={{ fontSize: 12 }}>{t(meta.descriptionKey)}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="section-title">{t('onboarding.name')}</div>
      <Panel>
        <input className="input" placeholder={t('onboarding.namePlaceholder')} maxLength={32} value={name} onChange={(event) => setName(event.target.value)} />
      </Panel>

      <div className="section-title row">
        <span>{t('onboarding.stats')}</span>
        <span className={pointsRemaining === 0 ? 'success' : 'accent'}>{t('onboarding.remaining')}: {pointsRemaining}</span>
      </div>
      <Panel>
        {(Object.keys(statLabels) as StatKey[]).map((key) => (
          <div className="stat-row" key={key}>
            <span>{t(statLabels[key])}</span>
            <span className="row">
              <IconButton onClick={() => changeStat(key, -1)} disabled={stats[key] <= 1}>−</IconButton>
              <strong className="accent" style={{ minWidth: 24, textAlign: 'center', fontFamily: 'var(--font-mono)' }}>{stats[key]}</strong>
              <IconButton onClick={() => changeStat(key, 1)} disabled={pointsRemaining <= 0 || stats[key] >= 15}>+</IconButton>
            </span>
          </div>
        ))}
      </Panel>

      <Button block className="primary" style={{ marginTop: 16 }} onClick={submit} disabled={!canCreate}>
        {submitting || busy ? t('onboarding.creating') : t('onboarding.create')}
      </Button>
    </div>
  );
}

import type { Character } from '../types';
import { Panel, StatBar } from '../components/ui';
import { useI18n } from '../i18n';

export function DashboardScreen({
  character,
  onNavigate,
}: {
  character: Character;
  onNavigate: (screen: 'jobs' | 'shop' | 'inventory' | 'cantina' | 'pvp' | 'travel' | 'chat') => void;
}) {
  const { t } = useI18n();
  const expMax = Math.max(1000, character.level * 1000);
  const alignmentClass = character.alignment > 0 ? 'success' : character.alignment < 0 ? 'danger-text' : 'accent';

  const actions = [
    ['jobs', '⚒', t('dashboard.jobs')],
    ['shop', '▣', t('dashboard.shop')],
    ['inventory', '▤', t('dashboard.inventory')],
    ['cantina', '◇', t('dashboard.cantina')],
    ['pvp', '⚔', 'PvP'],
    ['travel', '▲', t('dashboard.travel')],
    ['chat', '◌', t('nav.chat')],
  ] as const;

  return (
    <div>
      <div className="char-card">
        <div className="char-avatar">{character.name.slice(0, 2).toUpperCase()}</div>
        <div>
          <h2 style={{ margin: 0, fontFamily: 'var(--font-display)' }}>{character.name}</h2>
          <div className="muted">{t('common.level')} {character.level} · {t('dashboard.profile')}</div>
        </div>
      </div>

      <StatBar label={t('common.exp')} current={character.exp} max={expMax} color="gold" />
      <StatBar label={t('common.energy')} current={character.energy} max={character.maxEnergy} />

      <div className="grid-3" style={{ marginBottom: 16 }}>
        <div className="resource-item">
          <div className="resource-icon">❤</div>
          <div className="resource-value danger-text">{character.hp}</div>
          <div className="resource-label">HP</div>
        </div>
        <div className="resource-item">
          <div className="resource-icon">◆</div>
          <div className="resource-value gold">{character.credits.toLocaleString('ru-RU')}</div>
          <div className="resource-label">{t('common.credits')}</div>
        </div>
        <div className="resource-item">
          <div className="resource-icon">⚖</div>
          <div className={`resource-value ${alignmentClass}`}>{character.alignment}</div>
          <div className="resource-label">{t('common.alignment')}</div>
        </div>
      </div>

      <div className="section-title">{t('dashboard.quickActions')}</div>
      <div className="quick-grid">
        {actions.map(([id, icon, label]) => (
          <button key={id} className="quick-btn" onClick={() => onNavigate(id)}>
            <div style={{ fontSize: 24, marginBottom: 6 }}>{icon}</div>
            <div>{label}</div>
          </button>
        ))}
      </div>

      <div style={{ marginTop: 16 }}>
        <Panel glow>
          <div className="row">
            <span className="muted">{t('dashboard.energyRecovery')}</span>
            <span className="accent" style={{ fontFamily: 'var(--font-mono)' }}>200 / 4 ч</span>
          </div>
        </Panel>
      </div>
    </div>
  );
}

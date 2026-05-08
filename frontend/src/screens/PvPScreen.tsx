import type { Character, CombatLog, CombatTarget } from '../types';
import { Button, Card, Panel } from '../components/ui';
import { useI18n } from '../i18n';

export function PvPScreen({
  character,
  targets,
  battle,
  onAttack,
  busyAction,
}: {
  character: Character;
  targets: CombatTarget[];
  battle: CombatLog | null;
  onAttack: (targetId: number) => Promise<void>;
  busyAction: string | null;
}) {
  const { t } = useI18n();

  return (
    <div>
      <div className="section-title" style={{ marginTop: 0 }}>{t('pvp.targets')}</div>
      {targets.length ? targets.map((target) => (
        <Card key={target.id}>
          <div className="target-card">
            <div className="target-avatar">{target.name.slice(0, 2).toUpperCase()}</div>
            <div style={{ flex: 1 }}>
              <strong>{target.name} <span className="muted">{t('pvp.levelShort')} {target.level}</span></strong>
              <div className="muted" style={{ fontSize: 12 }}>{t('pvp.str')} {target.strength} · {t('pvp.end')} {target.endurance} · {t('common.credits')} {target.credits}</div>
            </div>
            <Button variant="danger" size="small" onClick={() => onAttack(target.id)} disabled={Boolean(busyAction)}>
              {busyAction === `attack-${target.id}` ? t('pvp.fighting') : t('pvp.attack')}
            </Button>
          </div>
        </Card>
      )) : <p className="muted">{t('pvp.noTargets')}</p>}

      <div className="section-title">{t('pvp.battleLog')} <span className="muted" style={{ fontWeight: 400 }}>({t('pvp.ready')})</span></div>
      <Panel glow>
        <div className="battle-replay-placeholder">
          <div className="replay-grid" />
          <div className="replay-lane">
            <span className="replay-sprite player">{character.name.slice(0, 1).toUpperCase()}</span>
            <span className="replay-bolt" />
            <span className="replay-sprite enemy">{battle?.battleLog.defender.name.slice(0, 1).toUpperCase() ?? '?'}</span>
          </div>
          <div className="muted" style={{ fontSize: 11, textAlign: 'center' }}>
            {t('pvp.canvasZone')}
          </div>
        </div>
        <div className="battle-arena">
          <div className="battle-fighter">
            <div className="battle-avatar">{character.name.slice(0, 1).toUpperCase()}</div>
            <strong>{character.name}</strong>
          </div>
          <div className="accent" style={{ fontFamily: 'var(--font-display)', fontWeight: 900 }}>VS</div>
          <div className="battle-fighter">
            <div className="battle-avatar" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
              {battle?.battleLog.defender.name.slice(0, 1).toUpperCase() ?? '?'}
            </div>
            <strong>{battle?.battleLog.defender.name ?? t('pvp.noBattle')}</strong>
          </div>
        </div>
        <div className="battle-log">
          {battle?.battleLog.rounds.length ? battle.battleLog.rounds.map((event, index) => (
            <div className="log-entry" key={index}>
              <span className="muted">R{event.round}</span> · {t(`pvp.action.${event.action}`)} · <span className="danger-text">{event.damage}</span> {t('pvp.damage')}
            </div>
          )) : <div className="muted">{t('pvp.logHint')}</div>}
        </div>
      </Panel>
    </div>
  );
}

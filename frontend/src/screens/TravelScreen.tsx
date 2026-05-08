import type { Character, TravelResult, TravelRoute } from '../types';
import { Button, Card } from '../components/ui';
import { useI18n } from '../i18n';

const meta: Record<string, { icon: string; color: string }> = {
  tatooine: { icon: '☀', color: '#ffb800' },
  'nar-shaddaa': { icon: '◆', color: '#ff3131' },
  coruscant: { icon: '▦', color: '#00d1ff' },
};

export function TravelScreen({
  character,
  routes,
  onTravel,
  busyAction,
  lastResult,
}: {
  character: Character;
  routes: TravelRoute[];
  onTravel: (planetId: number) => Promise<void>;
  busyAction: string | null;
  lastResult: TravelResult | null;
}) {
  const { t } = useI18n();
  const current = routes.find((planet) => planet.id === character.planetId);

  return (
    <div>
      <div className="cantina-header" style={{ padding: 14 }}>
        <div className="muted">{t('travel.current')}</div>
        <strong className="accent" style={{ fontFamily: 'var(--font-display)', fontSize: 18 }}>{current?.name ?? t('common.unknown')}</strong>
      </div>

      {lastResult ? (
        <div className={`travel-result ${lastResult.risk.happened ? 'danger' : 'success'}`}>
          <div>
            <span>{lastResult.planet.name}</span>
            <strong>{lastResult.risk.effectiveChance}% {t('travel.risk')}</strong>
          </div>
          <p>{lastResult.risk.event}</p>
          {lastResult.risk.hpLoss ? <small>-{lastResult.risk.hpLoss} HP</small> : null}
        </div>
      ) : null}

      <div className="section-title">{t('travel.routes')}</div>
      {routes.map((planet) => {
        const locked = planet.lockedReason === 'level';
        const insufficientCredits = planet.lockedReason === 'credits';
        const details = meta[planet.slug] ?? { icon: '●', color: '#8a919c' };
        return (
          <Card key={planet.id}>
            <div className="travel-card" style={{ opacity: locked ? 0.55 : 1 }}>
              <div className="planet-orb" style={{ background: `${details.color}22`, color: details.color }}>{details.icon}</div>
              <div style={{ flex: 1 }}>
                <strong style={{ fontFamily: 'var(--font-display)' }}>{planet.name}</strong>
                <div className="muted" style={{ fontSize: 12 }}>
                  {t('travel.cost')} {planet.travelCost} · {t('travel.risk')} {planet.effectiveRiskChance}% · {t('travel.levelShort')} {planet.unlockLevel}
                </div>
              </div>
              {planet.isCurrent ? <span className="tag accent-tag">{t('travel.here')}</span> : (
                <Button size="small" onClick={() => onTravel(planet.id)} disabled={!planet.canTravel || Boolean(busyAction)}>
                  {busyAction === `travel-${planet.id}` ? t('travel.flying') : locked ? t('travel.locked') : insufficientCredits ? t('travel.noCredits') : t('travel.fly')}
                </Button>
              )}
            </div>
          </Card>
        );
      })}
    </div>
  );
}

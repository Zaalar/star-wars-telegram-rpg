import type { Item } from '../types';
import { Button, Card } from '../components/ui';
import { useI18n } from '../i18n';

const itemIcon = (type: Item['type']) => (type === 'weapon' ? '⌁' : type === 'armor' ? '⬟' : '+');

function bonusLabel(item: Pick<Item, 'statBonuses'>, fallback: string, t: (key: string) => string) {
  return Object.entries(item.statBonuses).map(([key, value]) => `${t(`bonus.${key}`)} +${value}`).join(' · ') || fallback;
}

export function ShopScreen({
  credits,
  items,
  onBuy,
  busyAction,
}: {
  credits: number;
  items: Item[];
  onBuy: (itemId: number) => Promise<void>;
  busyAction: string | null;
}) {
  const { t } = useI18n();

  return (
    <div>
      <div className="row" style={{ marginBottom: 16 }}>
        <h2 className="screen-title" style={{ margin: 0 }}>{t('shop.market')}</h2>
        <strong className="gold" style={{ fontFamily: 'var(--font-mono)' }}>{credits.toLocaleString('ru-RU')}</strong>
      </div>

      {items.map((item) => (
        <Card key={item.id}>
          <div className="item-card">
            <div className="item-icon">{itemIcon(item.type)}</div>
            <div style={{ flex: 1 }}>
              <strong>{item.name}</strong>
              <div className="muted" style={{ fontSize: 12 }}>{t(`item.type.${item.type}`)} · {bonusLabel(item, t('shop.noBonus'), t)}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="gold" style={{ fontFamily: 'var(--font-mono)' }}>{item.price}</div>
              <Button size="small" onClick={() => onBuy(item.id)} disabled={credits < item.price || Boolean(busyAction)}>
                {busyAction === `buy-${item.id}` ? t('shop.buying') : t('shop.buy')}
              </Button>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

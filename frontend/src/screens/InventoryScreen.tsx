import { useEffect, useMemo, useState } from 'react';
import type { InventoryItem, Item } from '../types';
import { Button, Card, Tabs } from '../components/ui';
import { useI18n } from '../i18n';

export type InventoryCategory = 'equipment' | 'weapons' | 'armor' | 'items' | 'quest' | 'misc';
type EquipmentPickerSlot = 'weapon' | 'armor' | 'quick';

const categoryOrder: InventoryCategory[] = ['equipment', 'weapons', 'armor', 'items', 'quest', 'misc'];
const itemIcon = (type: Item['type']) => (type === 'weapon' ? '⌁' : type === 'armor' ? '⬟' : '+');

function bonusLabel(item: Pick<Item, 'statBonuses'>, fallback: string, t: (key: string) => string) {
  return Object.entries(item.statBonuses).map(([key, value]) => `${t(`bonus.${key}`)} +${value}`).join(' · ') || fallback;
}

function inventoryCategory(item: InventoryItem): InventoryCategory {
  const name = item.name.toLowerCase();
  if (name.includes('квест') || name.includes('quest')) {
    return 'quest';
  }
  if (item.type === 'weapon') {
    return 'weapons';
  }
  if (item.type === 'armor') {
    return 'armor';
  }
  if (item.type === 'consumable') {
    return 'items';
  }
  return 'misc';
}

function EmptySlot({ emptyLabel, icon, label }: { emptyLabel: string; icon: string; label: string }) {
  return (
    <div className="equipment-slot empty">
      <div className="equipment-slot-icon">{icon}</div>
      <span>{label}</span>
      <strong>{emptyLabel}</strong>
    </div>
  );
}

export function InventoryScreen({
  inventory,
  onEquip,
  onUnequip,
  onUse,
  busyAction,
  initialCategory = 'weapons',
}: {
  inventory: InventoryItem[];
  onEquip: (inventoryId: number) => Promise<void>;
  onUnequip: (inventoryId: number) => Promise<void>;
  onUse: (inventoryId: number) => Promise<void>;
  busyAction: string | null;
  initialCategory?: InventoryCategory;
}) {
  const { t } = useI18n();
  const [category, setCategory] = useState<InventoryCategory>(initialCategory);
  const [pickerSlot, setPickerSlot] = useState<EquipmentPickerSlot | null>(null);
  const weapon = inventory.find((item) => item.equippedSlot === 'weapon');
  const armor = inventory.find((item) => item.equippedSlot === 'armor');
  const consumable = inventory.find((item) => item.type === 'consumable');

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  const grouped = useMemo(() => {
    const next: Record<InventoryCategory, InventoryItem[]> = {
      equipment: [],
      weapons: [],
      armor: [],
      items: [],
      quest: [],
      misc: [],
    };
    inventory.forEach((item) => next[inventoryCategory(item)].push(item));
    return next;
  }, [inventory]);

  const shownItems = grouped[category];
  const pickerItems = pickerSlot === 'weapon'
    ? grouped.weapons
    : pickerSlot === 'armor'
      ? grouped.armor
      : pickerSlot === 'quick'
        ? grouped.items
        : [];
  const pickerSlotLabel = pickerSlot === 'weapon'
    ? t('inventory.slotWeapon')
    : pickerSlot === 'armor'
      ? t('inventory.slotArmor')
      : pickerSlot === 'quick'
        ? t('inventory.slotQuickItem')
        : '';
  const pickerMenuTitle = pickerSlot ? t(`inventory.picker.${pickerSlot}`) : '';

  const choosePickerItem = (item: InventoryItem) => {
    if (busyAction) {
      return;
    }

    if (pickerSlot === 'quick') {
      void onUse(item.inventoryId).then(() => setPickerSlot(null));
      return;
    }

    if (item.isEquipped) {
      void onUnequip(item.inventoryId).then(() => setPickerSlot(null));
      return;
    }

    void onEquip(item.inventoryId).then(() => setPickerSlot(null));
  };

  const pickerActionLabel = (item: InventoryItem) => {
    if (pickerSlot === 'quick') {
      return busyAction === `use-${item.inventoryId}` ? t('shop.using') : t('shop.use');
    }

    if (item.isEquipped) {
      return busyAction === `unequip-${item.inventoryId}` ? t('inventory.unequipping') : t('inventory.unequip');
    }

    return busyAction === `equip-${item.inventoryId}` ? t('shop.equipping') : t('shop.equip');
  };

  const pickerPanel = pickerSlot ? (
    <div
      className="hub-modal-overlay slot-picker-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          setPickerSlot(null);
        }
      }}
    >
      <section
        className="hub-modal slot-picker-modal"
        onMouseDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setPickerSlot(null);
          }
        }}
        role="dialog"
        aria-modal="false"
        tabIndex={-1}
      >
        <div className="hub-modal-header">
          <h2>{pickerSlotLabel}</h2>
          <button onClick={() => setPickerSlot(null)} type="button">×</button>
        </div>
        <div className="hub-modal-body">
          <div className="row slot-picker-summary">
            <div>
              <h2 className="screen-title" style={{ margin: 0 }}>{pickerMenuTitle}</h2>
              <span className="muted">{t('inventory.slotMenuHint')}</span>
            </div>
            <span className="muted">{pickerItems.length} {t('inventory.slotMenuItems')}</span>
          </div>

          {pickerItems.length ? (
            <div className="slot-picker-list">
              {pickerItems.map((item) => (
                <Card key={item.inventoryId}>
                  <div
                    className="item-card slot-picker-item-card"
                    onClick={() => choosePickerItem(item)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        choosePickerItem(item);
                      }
                    }}
                    role="button"
                    tabIndex={0}
                  >
                    <div className="item-icon">{itemIcon(item.type)}</div>
                    <div style={{ flex: 1 }}>
                      <strong>
                        {item.name}
                        {item.quantity > 1 ? <span className="item-qty">x{item.quantity}</span> : null}
                        {item.isEquipped ? <span className="accent">[{t('shop.equipped')}]</span> : null}
                      </strong>
                      <div className="muted" style={{ fontSize: 12 }}>{bonusLabel(item, t('shop.noBonus'), t)}</div>
                      {pickerSlot === 'quick' ? <div className="muted" style={{ fontSize: 11 }}>{t('shop.tapToUse')}</div> : null}
                    </div>
                    <Button
                      size="small"
                      variant="ghost"
                      onClick={(event) => {
                        event.stopPropagation();
                        choosePickerItem(item);
                      }}
                      disabled={Boolean(busyAction)}
                    >
                      {pickerActionLabel(item)}
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          ) : (
            <div className="inventory-empty">
              <strong>{t('inventory.pickerEmpty')}</strong>
              <span>{t('inventory.pickerEmptyHint')}</span>
            </div>
          )}
        </div>
      </section>
    </div>
  ) : null;

  const openSlotPicker = (slot: EquipmentPickerSlot) => {
    setPickerSlot(slot);
  };

  const renderEquippedSlot = (slotItem: InventoryItem | undefined, label: string, icon: string, slot: EquipmentPickerSlot) => (
    <div
      className={`equipment-slot picker-trigger ${slotItem ? 'occupied' : 'empty'}`}
      onClick={() => openSlotPicker(slot)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openSlotPicker(slot);
        }
      }}
      role="button"
      tabIndex={0}
    >
      <div className="equipment-slot-icon">{icon}</div>
      <span>{label}</span>
      <strong>{slotItem?.name ?? t('shop.empty')}</strong>
      {slotItem ? (
        <Button
          size="small"
          variant="ghost"
          onClick={(event) => {
            event.stopPropagation();
            void onUnequip(slotItem.inventoryId);
          }}
          disabled={Boolean(busyAction)}
        >
          {busyAction === `unequip-${slotItem.inventoryId}` ? t('inventory.unequipping') : t('inventory.unequip')}
        </Button>
      ) : null}
    </div>
  );

  return (
    <div>
      <div className="row" style={{ marginBottom: 16 }}>
        <h2 className="screen-title" style={{ margin: 0 }}>{t('inventory.title')}</h2>
        <span className="muted">{inventory.length} {t('inventory.slots')}</span>
      </div>

      <Tabs
        active={category}
        onChange={setCategory}
        items={categoryOrder.map((id) => ({
          id,
          label: id === 'equipment' ? t(`inventory.${id}`) : `${t(`inventory.${id}`)} ${grouped[id].length ? grouped[id].length : ''}`.trim(),
        }))}
      />

      {pickerPanel}

      {category === 'equipment' ? (
        <div className="equipment-layout">
          <div className="equipment-paperdoll">
            <div className="equipment-avatar">PC</div>
            <div className="equipment-nameplate">LOADOUT</div>
          </div>
          <div className="equipment-grid">
            {renderEquippedSlot(weapon, t('inventory.slotWeapon'), '⌁', 'weapon')}
            <EmptySlot emptyLabel={t('shop.empty')} icon="⇄" label={t('inventory.slotOffhand')} />
            {renderEquippedSlot(armor, t('inventory.slotArmor'), '⬟', 'armor')}
            <EmptySlot emptyLabel={t('shop.empty')} icon="◠" label={t('inventory.slotHead')} />
            <EmptySlot emptyLabel={t('shop.empty')} icon="▣" label={t('inventory.slotHands')} />
            <EmptySlot emptyLabel={t('shop.empty')} icon="═" label={t('inventory.slotBelt')} />
            <EmptySlot emptyLabel={t('shop.empty')} icon="◉" label={t('inventory.slotImplant')} />
            <EmptySlot emptyLabel={t('shop.empty')} icon="◌" label={t('inventory.slotShield')} />
            <div
              className={`equipment-slot quick picker-trigger ${consumable ? 'occupied' : 'empty'}`}
              onClick={() => openSlotPicker('quick')}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  openSlotPicker('quick');
                }
              }}
              role="button"
              tabIndex={0}
            >
              <div className="equipment-slot-icon">+</div>
              <span>{t('inventory.slotQuickItem')}</span>
              <strong>
                {consumable?.name ?? t('shop.empty')}
                {consumable && consumable.quantity > 1 ? <span className="item-qty">x{consumable.quantity}</span> : null}
              </strong>
              {consumable ? <small className="muted">{busyAction === `use-${consumable.inventoryId}` ? t('shop.using') : t('shop.tapToUse')}</small> : null}
            </div>
          </div>
        </div>
      ) : shownItems.length ? shownItems.map((item) => {
        const isConsumable = item.type === 'consumable';
        const useConsumable = () => {
          if (!isConsumable || busyAction) {
            return;
          }
          void onUse(item.inventoryId);
        };

        return (
          <Card key={item.inventoryId}>
            <div
              className={`item-card ${isConsumable ? 'consumable-click' : ''}`}
              onClick={useConsumable}
              onKeyDown={(event) => {
                if (isConsumable && (event.key === 'Enter' || event.key === ' ')) {
                  event.preventDefault();
                  useConsumable();
                }
              }}
              role={isConsumable ? 'button' : undefined}
              tabIndex={isConsumable ? 0 : undefined}
            >
              <div className="item-icon">{itemIcon(item.type)}</div>
              <div style={{ flex: 1 }}>
                <strong>
                  {item.name}
                  {item.quantity > 1 ? <span className="item-qty">x{item.quantity}</span> : null}
                  {item.isEquipped ? <span className="accent">[{t('shop.equipped')}]</span> : null}
                </strong>
                <div className="muted" style={{ fontSize: 12 }}>{bonusLabel(item, t('shop.noBonus'), t)}</div>
                {isConsumable ? <div className="muted" style={{ fontSize: 11 }}>{t('shop.tapToUse')}</div> : null}
              </div>
              {isConsumable ? (
                <span className="tag accent-tag">{busyAction === `use-${item.inventoryId}` ? t('shop.using') : t('shop.use')}</span>
              ) : item.isEquipped ? (
                <Button size="small" variant="ghost" onClick={() => onUnequip(item.inventoryId)} disabled={Boolean(busyAction)}>
                  {busyAction === `unequip-${item.inventoryId}` ? t('inventory.unequipping') : t('inventory.unequip')}
                </Button>
              ) : (
                <Button size="small" variant="ghost" onClick={() => onEquip(item.inventoryId)} disabled={Boolean(busyAction)}>
                  {busyAction === `equip-${item.inventoryId}` ? t('shop.equipping') : t('shop.equip')}
                </Button>
              )}
            </div>
          </Card>
        );
      }) : (
        <div className="inventory-empty">
          <strong>{t('inventory.emptyCategory')}</strong>
          <span>{t('inventory.emptyCategoryHint')}</span>
        </div>
      )}

    </div>
  );
}

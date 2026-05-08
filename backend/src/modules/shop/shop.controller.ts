import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { toCharacterResponse, toInventoryItemResponse, toItemResponse } from '../../common/api-mappers';
import { CurrentUser } from '../auth/current-user.decorator';
import { AuthenticatedUser } from '../auth/auth.types';
import { TelegramAuthGuard } from '../auth/telegram-auth.guard';
import { BuyItemDto, InventoryItemActionDto } from './dto/shop-actions.dto';
import { ShopService } from './shop.service';

@Controller()
@UseGuards(TelegramAuthGuard)
export class ShopController {
  constructor(private readonly shop: ShopService) {}

  @Get('shop/items')
  async list(@CurrentUser() user: AuthenticatedUser) {
    const items = await this.shop.list(user);
    return items.map(toItemResponse);
  }

  @Get('inventory')
  async inventory(@CurrentUser() user: AuthenticatedUser) {
    const inventory = await this.shop.inventory(user);
    return inventory.map(toInventoryItemResponse);
  }

  @Post('shop/buy')
  async buy(@CurrentUser() user: AuthenticatedUser, @Body() body: BuyItemDto) {
    const result = await this.shop.buy(user, body.itemId);
    return {
      item: toItemResponse(result.item),
      inventory: {
        id: Number(result.inventory.id),
        characterId: Number(result.inventory.character_id),
        itemId: Number(result.inventory.item_id),
        isEquipped: Boolean(result.inventory.is_equipped),
        equippedSlot: result.inventory.equipped_slot ?? null,
      },
    };
  }

  @Post('inventory/equip')
  async equip(@CurrentUser() user: AuthenticatedUser, @Body() body: InventoryItemActionDto) {
    const equipped = await this.shop.equip(user, body.inventoryId);
    return {
      id: Number(equipped.id),
      characterId: Number(equipped.character_id),
      itemId: Number(equipped.item_id),
      isEquipped: Boolean(equipped.is_equipped),
      equippedSlot: equipped.equipped_slot ?? null,
    };
  }

  @Post('inventory/use')
  async use(@CurrentUser() user: AuthenticatedUser, @Body() body: InventoryItemActionDto) {
    return toCharacterResponse(await this.shop.useConsumable(user, body.inventoryId));
  }
}

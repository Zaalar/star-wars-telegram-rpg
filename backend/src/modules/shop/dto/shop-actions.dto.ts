import { IsInt, Min } from 'class-validator';

export class BuyItemDto {
  @IsInt()
  @Min(1)
  itemId!: number;
}

export class InventoryItemActionDto {
  @IsInt()
  @Min(1)
  inventoryId!: number;
}

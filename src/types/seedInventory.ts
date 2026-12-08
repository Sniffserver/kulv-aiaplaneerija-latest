export type SeedViabilityStatus = 'fresh' | 'aging' | 'expiring_soon' | 'expired';

export type SeedStockStatus = 'covered' | 'partial' | 'missing' | 'expired_only';

export type CustomShoppingCategory = 'seeds' | 'seedlings' | 'soil' | 'supplies';

export interface SeedPacket {
  id: string;
  plantId?: string;
  cropName: string;
  cropNameEn?: string;
  plantIcon?: string;
  family?: string;
  variety: string;
  brand?: string;
  packetsRemaining: number;
  seedsPerPacket: number;
  purchaseYear: number;
  expiryYear: number;
  storageLocation?: string;
  notes?: string;
  updatedAt: string;
}

export interface ShoppingItemCheckState {
  checked: boolean;
  quantityOverride?: number;
  unitPriceEur?: number;
}

export interface CustomShoppingItem {
  id: string;
  name: string;
  category: CustomShoppingCategory;
  quantity: number;
  unit: string;
  unitPriceEur?: number;
  checked: boolean;
  notes?: string;
}

export type EstonianStorePreference =
  | 'auto'
  | 'seemnemaailm'
  | 'hansaplant'
  | 'gardest'
  | 'bauhof'
  | 'krauta';

export interface SeedInventorySnapshot {
  packets: SeedPacket[];
  shoppingChecks: Record<string, ShoppingItemCheckState>;
  customItems: CustomShoppingItem[];
  preferredEstonianStore?: EstonianStorePreference;
}

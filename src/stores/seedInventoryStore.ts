import { create } from 'zustand';
import {
  CustomShoppingItem,
  EstonianStorePreference,
  SeedInventorySnapshot,
  SeedPacket,
  ShoppingItemCheckState
} from '../types';
import { getDefaultSeedLongevityYears } from '../logic/seedInventoryEngine';

export interface PurchasedSeedTransferItem {
  checkKey: string;
  plantId: string;
  cropName: string;
  cropNameEn?: string;
  plantIcon?: string;
  family?: string;
  packetsBought: number;
  seedsPerPacket: number;
}

export interface SeedInventoryState {
  packets: SeedPacket[];
  shoppingChecks: Record<string, ShoppingItemCheckState>;
  customItems: CustomShoppingItem[];
  preferredEstonianStore: EstonianStorePreference;

  addPacket: (packet: Omit<SeedPacket, 'id' | 'updatedAt'>) => string;
  updatePacket: (id: string, patch: Partial<SeedPacket>) => void;
  adjustPacketCount: (id: string, delta: number) => void;
  deletePacket: (id: string) => void;

  toggleShoppingCheck: (checkKey: string) => void;
  setShoppingQuantity: (checkKey: string, quantity: number | undefined) => void;
  setShoppingPrice: (checkKey: string, unitPriceEur: number | undefined) => void;
  setPreferredEstonianStore: (store: EstonianStorePreference) => void;
  clearPurchasedChecks: (checkKeys: string[]) => void;

  addCustomItem: (item: Omit<CustomShoppingItem, 'id' | 'checked'>) => string;
  toggleCustomItem: (id: string) => void;
  updateCustomItem: (id: string, patch: Partial<CustomShoppingItem>) => void;
  deleteCustomItem: (id: string) => void;
  clearPurchasedCustomItems: () => void;

  movePurchasedSeedsToVault: (
    purchasedItems: PurchasedSeedTransferItem[],
    purchaseYear: number
  ) => number;

  getSeedInventorySnapshot: () => SeedInventorySnapshot;
  hydrateSeedInventoryState: (snapshot: Partial<SeedInventorySnapshot>) => void;
  resetToDemoInventory: () => void;
}

export const INITIAL_SEED_PACKETS: SeedPacket[] = [
  {
    id: 'pkt-tomat-malle',
    plantId: 'tomat',
    cropName: 'Tomat',
    cropNameEn: 'Tomato',
    plantIcon: '🍅',
    family: 'Maavitsalised (Solanaceae)',
    variety: 'Malle F1',
    brand: 'ETKI / Jõgeva',
    packetsRemaining: 1,
    seedsPerPacket: 25,
    purchaseYear: 2025,
    expiryYear: 2030,
    storageLocation: 'Jahe sahver',
    notes: 'Varajane ja haiguskindel kasvuhoonesort',
    updatedAt: '2026-03-01T09:00:00.000Z'
  },
  {
    id: 'pkt-porgand-nantes',
    plantId: 'porgand',
    cropName: 'Porgand',
    cropNameEn: 'Carrot',
    plantIcon: '🥕',
    family: 'Sarikalised (Apiaceae)',
    variety: 'Nantes 4',
    brand: 'Seemnemaailm',
    packetsRemaining: 1,
    seedsPerPacket: 250,
    purchaseYear: 2024,
    expiryYear: 2026,
    storageLocation: 'Seemnekarp',
    notes: 'Kasuta sel kevadel ära (säilivus lõpeb sel hooajal)',
    updatedAt: '2026-03-01T09:00:00.000Z'
  },
  {
    id: 'pkt-hernes-valma',
    plantId: 'hernes',
    cropName: 'Aedhernes',
    cropNameEn: 'Garden Pea',
    plantIcon: '🫛',
    family: 'Liblikõielised (Fabaceae)',
    variety: 'Valma',
    brand: 'ETKI / Jõgeva',
    packetsRemaining: 2,
    seedsPerPacket: 80,
    purchaseYear: 2025,
    expiryYear: 2028,
    storageLocation: 'Seemnekarp',
    notes: 'Keskvarajane Eesti sort',
    updatedAt: '2026-03-01T09:00:00.000Z'
  },
  {
    id: 'pkt-till-mammut',
    plantId: 'till',
    cropName: 'Aedtill',
    cropNameEn: 'Dill',
    plantIcon: '🌿',
    family: 'Sarikalised (Apiaceae)',
    variety: 'Mammut',
    brand: 'Baltic Agro',
    packetsRemaining: 1,
    seedsPerPacket: 300,
    purchaseYear: 2022,
    expiryYear: 2025,
    storageLocation: 'Seemnekarp',
    notes: 'Aegunud pakk – vajalik värske seeme',
    updatedAt: '2026-03-01T09:00:00.000Z'
  }
];

export function createInitialSeedInventorySnapshot(): SeedInventorySnapshot {
  return {
    packets: INITIAL_SEED_PACKETS.map((p) => ({ ...p })),
    shoppingChecks: {},
    customItems: [],
    preferredEstonianStore: 'auto'
  };
}

export const useSeedInventoryStore = create<SeedInventoryState>()((set, get) => ({
  packets: INITIAL_SEED_PACKETS.map((p) => ({ ...p })),
  shoppingChecks: {},
  customItems: [],
  preferredEstonianStore: 'auto',

  addPacket: (packet) => {
    const id = `pkt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    const cleanPacket: SeedPacket = {
      ...packet,
      id,
      packetsRemaining: Math.max(0, Math.round(packet.packetsRemaining)),
      seedsPerPacket: Math.max(0, Math.round(packet.seedsPerPacket)),
      purchaseYear: Math.round(packet.purchaseYear),
      expiryYear: Math.round(packet.expiryYear),
      updatedAt: now
    };
    set((state) => ({
      packets: [cleanPacket, ...state.packets]
    }));
    return id;
  },

  updatePacket: (id, patch) => {
    const now = new Date().toISOString();
    set((state) => ({
      packets: state.packets.map((pkt) =>
        pkt.id === id
          ? {
              ...pkt,
              ...patch,
              packetsRemaining:
                patch.packetsRemaining !== undefined
                  ? Math.max(0, Math.round(patch.packetsRemaining))
                  : pkt.packetsRemaining,
              seedsPerPacket:
                patch.seedsPerPacket !== undefined
                  ? Math.max(0, Math.round(patch.seedsPerPacket))
                  : pkt.seedsPerPacket,
              updatedAt: now
            }
          : pkt
      )
    }));
  },

  adjustPacketCount: (id, delta) => {
    const now = new Date().toISOString();
    set((state) => ({
      packets: state.packets.map((pkt) =>
        pkt.id === id
          ? {
              ...pkt,
              packetsRemaining: Math.max(0, Math.round(pkt.packetsRemaining + delta)),
              updatedAt: now
            }
          : pkt
      )
    }));
  },

  deletePacket: (id) => {
    set((state) => ({
      packets: state.packets.filter((pkt) => pkt.id !== id)
    }));
  },

  toggleShoppingCheck: (checkKey) => {
    set((state) => {
      const current = state.shoppingChecks[checkKey] || { checked: false };
      return {
        shoppingChecks: {
          ...state.shoppingChecks,
          [checkKey]: {
            ...current,
            checked: !current.checked
          }
        }
      };
    });
  },

  setShoppingQuantity: (checkKey, quantity) => {
    set((state) => {
      const current = state.shoppingChecks[checkKey] || { checked: false };
      return {
        shoppingChecks: {
          ...state.shoppingChecks,
          [checkKey]: {
            ...current,
            quantityOverride:
              quantity !== undefined && Number.isFinite(quantity)
                ? Math.max(0, Math.round(quantity))
                : undefined
          }
        }
      };
    });
  },

  setShoppingPrice: (checkKey, unitPriceEur) => {
    set((state) => {
      const current = state.shoppingChecks[checkKey] || { checked: false };
      return {
        shoppingChecks: {
          ...state.shoppingChecks,
          [checkKey]: {
            ...current,
            unitPriceEur:
              unitPriceEur !== undefined && Number.isFinite(unitPriceEur) && unitPriceEur >= 0
                ? Math.round(unitPriceEur * 100) / 100
                : undefined
          }
        }
      };
    });
  },

  setPreferredEstonianStore: (preferredEstonianStore) => {
    set({ preferredEstonianStore });
  },

  clearPurchasedChecks: (checkKeys) => {
    set((state) => {
      const next = { ...state.shoppingChecks };
      for (const key of checkKeys) {
        if (next[key]) {
          next[key] = { ...next[key], checked: false, quantityOverride: undefined };
        }
      }
      return { shoppingChecks: next };
    });
  },

  addCustomItem: (item) => {
    const id = `shop-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const cleanItem: CustomShoppingItem = {
      ...item,
      id,
      name: item.name.trim(),
      quantity: Math.max(1, Math.round(item.quantity)),
      unit: item.unit.trim() || 'tk',
      unitPriceEur:
        item.unitPriceEur !== undefined && Number.isFinite(item.unitPriceEur) && item.unitPriceEur >= 0
          ? Math.round(item.unitPriceEur * 100) / 100
          : undefined,
      checked: false
    };
    set((state) => ({
      customItems: [cleanItem, ...state.customItems]
    }));
    return id;
  },

  toggleCustomItem: (id) => {
    set((state) => ({
      customItems: state.customItems.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    }));
  },

  updateCustomItem: (id, patch) => {
    set((state) => ({
      customItems: state.customItems.map((item) =>
        item.id === id
          ? {
              ...item,
              ...patch,
              quantity:
                patch.quantity !== undefined ? Math.max(1, Math.round(patch.quantity)) : item.quantity
            }
          : item
      )
    }));
  },

  deleteCustomItem: (id) => {
    set((state) => ({
      customItems: state.customItems.filter((item) => item.id !== id)
    }));
  },

  clearPurchasedCustomItems: () => {
    set((state) => ({
      customItems: state.customItems.filter((item) => !item.checked)
    }));
  },

  movePurchasedSeedsToVault: (purchasedItems, purchaseYear) => {
    const validItems = purchasedItems.filter((item) => item.packetsBought > 0);
    if (validItems.length === 0) return 0;

    const now = new Date().toISOString();
    let totalMoved = 0;

    set((state) => {
      const nextPackets = [...state.packets];
      const nextChecks = { ...state.shoppingChecks };

      for (const item of validItems) {
        const qty = Math.max(1, Math.round(item.packetsBought));
        const longevity = getDefaultSeedLongevityYears(item.family || item.plantId);
        const expiryYear = purchaseYear + longevity;

        // If a fresh packet for this exact crop & purchaseYear already exists, increment it; else create new
        const existingIdx = nextPackets.findIndex(
          (pkt) =>
            pkt.plantId === item.plantId &&
            pkt.purchaseYear === purchaseYear &&
            pkt.expiryYear >= purchaseYear
        );

        if (existingIdx >= 0) {
          nextPackets[existingIdx] = {
            ...nextPackets[existingIdx],
            packetsRemaining: nextPackets[existingIdx].packetsRemaining + qty,
            updatedAt: now
          };
        } else {
          nextPackets.unshift({
            id: `pkt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            plantId: item.plantId,
            cropName: item.cropName,
            cropNameEn: item.cropNameEn,
            plantIcon: item.plantIcon,
            family: item.family,
            variety: '',
            packetsRemaining: qty,
            seedsPerPacket: Math.max(0, Math.round(item.seedsPerPacket)),
            purchaseYear,
            expiryYear,
            updatedAt: now
          });
        }

        if (nextChecks[item.checkKey]) {
          nextChecks[item.checkKey] = {
            ...nextChecks[item.checkKey],
            checked: false,
            quantityOverride: undefined
          };
        }
        totalMoved += qty;
      }

      return {
        packets: nextPackets,
        shoppingChecks: nextChecks
      };
    });

    return totalMoved;
  },

  getSeedInventorySnapshot: () => {
    const s = get();
    return {
      packets: s.packets,
      shoppingChecks: s.shoppingChecks,
      customItems: s.customItems,
      preferredEstonianStore: s.preferredEstonianStore
    };
  },

  hydrateSeedInventoryState: (snapshot) => {
    const validStores = new Set<EstonianStorePreference>([
      'auto',
      'seemnemaailm',
      'hansaplant',
      'gardest',
      'bauhof',
      'krauta'
    ]);
    set((state) => ({
      packets: Array.isArray(snapshot.packets) ? snapshot.packets : state.packets,
      shoppingChecks:
        snapshot.shoppingChecks && typeof snapshot.shoppingChecks === 'object'
          ? snapshot.shoppingChecks
          : state.shoppingChecks,
      customItems: Array.isArray(snapshot.customItems) ? snapshot.customItems : state.customItems,
      preferredEstonianStore:
        snapshot.preferredEstonianStore && validStores.has(snapshot.preferredEstonianStore)
          ? snapshot.preferredEstonianStore
          : state.preferredEstonianStore
    }));
  },

  resetToDemoInventory: () => {
    const initial = createInitialSeedInventorySnapshot();
    set({
      ...initial,
      preferredEstonianStore: initial.preferredEstonianStore ?? 'auto'
    });
  }
}));

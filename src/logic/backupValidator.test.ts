import { describe, it, expect } from 'vitest';
import { validateGardenBackup } from '../lib/validation/backupSchema';
import { GardenBackup } from '../types';

describe('Backup Import/Export Validation', () => {
  const validBackup: GardenBackup = {
    version: '1.1.0',
    exportedAt: '2026-05-15T12:00:00.000Z',
    appName: 'KÜLV – Aia- ja taimekasvatuse planeerija',
    settings: {
      locationName: 'Tartu',
      lat: 58.378,
      lng: 26.729,
      springFrostDate: '05-20',
      autumnFrostDate: '09-25',
      yardWidthM: 20,
      yardLengthM: 30,
      northAngle: 0,
      themeMode: 'meadow'
    },
    beds: [
      {
        id: 'bed-test-1',
        name: 'Katsepeenar',
        type: 'raisedBed',
        x: 1,
        y: 1,
        width: 1.2,
        length: 3.0,
        height: 0.4,
        rotation: 0,
        coverType: 'none',
        notes: '',
        calculatedSunHours: 8.0,
        plantings: []
      }
    ],
    tasks: [
      {
        id: 'task-test-1',
        title: 'Kasta peenraid',
        completed: false,
        dueDate: '2026-05-20',
        category: 'water',
        createdAt: '2026-05-01'
      }
    ],
    journal: [
      {
        id: 'journal-test-1',
        title: 'Kevadtööd tehtud',
        content: 'Muld ette valmistatud',
        category: 'observation',
        date: '2026-05-01'
      }
    ],
    customPlants: []
  };

  it('validates a complete, compliant backup file successfully', () => {
    const jsonStr = JSON.stringify(validBackup);
    const result = validateGardenBackup(jsonStr);

    expect(result.success).toBe(true);
    expect(result.data?.version).toBe('1.1.0');
    expect(result.data?.beds.length).toBe(1);
    expect(result.data?.beds[0].name).toBe('Katsepeenar');
    expect(result.data?.tasks.length).toBe(1);
    expect(result.data?.journal.length).toBe(1);
  });

  it('rejects corrupted or incomplete bed entries without dimensions', () => {
    const invalidBackup = {
      ...validBackup,
      beds: [{ id: 'bad-bed', name: 'No dimensions' }]
    };
    const result = validateGardenBackup(JSON.stringify(invalidBackup));
    expect(result.success).toBe(false);
    expect(result.errorMessage).toContain('Varukoopia valideerimistõrge');
  });

  it('rejects completely empty or non-JSON input', () => {
    const result = validateGardenBackup('{ corrupted: true ');
    expect(result.success).toBe(false);
    expect(result.errorMessage).toContain('Vigane JSON formaat');
  });

  it('rejects payload exceeding the 5 MB security limit', () => {
    // Generate string > 5 MB
    const hugePayload = ' '.repeat(5 * 1024 * 1024 + 10);
    const result = validateGardenBackup(hugePayload);
    expect(result.success).toBe(false);
    expect(result.errorMessage).toContain('5 MB');
  });

  it('preserves custom bed geometry, holes, soilLayers, features, seasonWave, typed customPlants, and cropRotation on round-trip', () => {
    const richBackup: GardenBackup = {
      ...validBackup,
      beds: [
        {
          ...validBackup.beds[0],
          growingMethod: 'hugelkultur',
          structure: 'raised',
          dimensions: { wallHeightCm: 45, soilDepthCm: 40 },
          geometry: {
            type: 'rectangle',
            width: 2.0,
            length: 2.0,
            holes: [
              [
                { x: 0.7, y: 0.7 },
                { x: 1.3, y: 0.7 },
                { x: 1.3, y: 1.3 },
                { x: 0.7, y: 1.3 }
              ]
            ]
          },
          soilLayers: [
            { id: 'sl-1', type: 'logs', labelEt: 'Palgid', labelEn: 'Logs', thicknessCm: 15, color: '#6b4c35' },
            { id: 'sl-2', type: 'compost', labelEt: 'Kompost', labelEn: 'Compost', thicknessCm: 25, color: '#3f2e21' }
          ],
          features: {
            material: 'larch',
            irrigationEnabled: true,
            irrigationType: 'drip'
          },
          plantings: [
            {
              id: 'cell-1',
              bedId: 'bed-test-1',
              plantId: 'custom-radish',
              plantName: 'Redise sort',
              plantIcon: '🌱',
              gridX: 0,
              gridY: 0,
              year: 2026,
              seasonWave: 'spring',
              dateAdded: '2026-04-15'
            }
          ]
        }
      ],
      customPlants: [
        {
          id: 'custom-radish',
          name: 'Redise sort',
          scientificName: 'Raphanus sativus',
          family: 'Brassicaceae',
          icon: '🌱',
          varieties: ['Sora'],
          optimalSowDateStart: '04-15',
          optimalPlantOutDate: '04-15',
          optimalHarvestDate: '05-20',
          spacingCm: 5,
          rowSpacingCm: 15,
          depthCm: 1.5,
          daysToMaturity: 28,
          sunNeed: 'full',
          sunHoursMin: 5,
          waterNeed: 'medium',
          weeksBeforeFrostSowIndoors: null,
          weeksAfterFrostPlantOut: -3,
          greenhouseShiftWeeks: null,
          companionsGood: ['porgand'],
          companionsBad: [],
          description: 'Kiire kevadine redis.',
          isNordicSuitable: true
        }
      ],
      cropRotation: {
        selectedYear: 2026,
        selectedRegion: 'central',
        defaultProtection: 'none',
        successionSlots: [
          {
            id: 'slot-1',
            bedId: 'bed-test-1',
            year: 2026,
            seasonSlot: 'early_spring',
            plantId: 'custom-radish',
            plantName: 'Redise sort',
            botanicalFamily: 'Brassicaceae',
            guild: 'light_feeder',
            sowDate: '04-15',
            harvestDate: '05-20',
            daysToMaturity: 28,
            protectionType: 'none'
          }
        ],
        historyRecords: [
          {
            bedId: 'bed-test-1',
            year: 2025,
            plantings: [
              {
                plantId: 'hernes',
                plantName: 'Aedhernes',
                family: 'Fabaceae',
                guild: 'nitrogen_fixer'
              }
            ]
          }
        ]
      }
    };

    const result = validateGardenBackup(JSON.stringify(richBackup));
    expect(result.success).toBe(true);
    expect(result.data?.beds[0].geometry?.holes).toHaveLength(1);
    expect(result.data?.beds[0].soilLayers).toHaveLength(2);
    expect(result.data?.beds[0].features?.material).toBe('larch');
    expect(result.data?.beds[0].plantings[0].seasonWave).toBe('spring');
    expect(result.data?.customPlants).toHaveLength(1);
    expect(result.data?.cropRotation?.historyRecords).toHaveLength(1);
  });

  it('rejects malformed customPlants and invalid cropRotation.historyRecords', () => {
    const badCustomPlant = {
      ...validBackup,
      customPlants: [{ id: 'bad-plant', name: 12345 }]
    };
    expect(validateGardenBackup(JSON.stringify(badCustomPlant)).success).toBe(false);

    const badRotation = {
      ...validBackup,
      cropRotation: {
        selectedYear: 2026,
        selectedRegion: 'central',
        defaultProtection: 'none',
        successionSlots: [],
        historyRecords: [{ bedId: 'bed-test-1', year: 1800, plantings: 'not-an-array' }]
      }
    };
    expect(validateGardenBackup(JSON.stringify(badRotation)).success).toBe(false);
  });

  it('preserves seedInventory packets, shoppingChecks, and customItems on backup round-trip and rejects malformed packets', () => {
    const backupWithSeeds: GardenBackup = {
      ...validBackup,
      seedInventory: {
        packets: [
          {
            id: 'pkt-1',
            plantId: 'tomat',
            cropName: 'Tomat',
            cropNameEn: 'Tomato',
            plantIcon: '🍅',
            family: 'Solanaceae',
            variety: 'Malle F1',
            brand: 'ETKI',
            packetsRemaining: 2,
            seedsPerPacket: 30,
            purchaseYear: 2025,
            expiryYear: 2030,
            storageLocation: 'Pantry box',
            updatedAt: '2026-04-01T10:00:00.000Z'
          }
        ],
        shoppingChecks: {
          '2026:porgand': {
            checked: true,
            quantityOverride: 2,
            unitPriceEur: 1.95
          }
        },
        customItems: [
          {
            id: 'cust-1',
            name: 'Katteloor 17g/m2',
            category: 'supplies',
            quantity: 1,
            unit: 'rull',
            unitPriceEur: 9.9,
            checked: false
          }
        ]
      }
    };

    const validRes = validateGardenBackup(JSON.stringify(backupWithSeeds));
    expect(validRes.success).toBe(true);
    expect(validRes.data?.seedInventory?.packets).toHaveLength(1);
    expect(validRes.data?.seedInventory?.customItems).toHaveLength(1);
    expect(validRes.data?.seedInventory?.shoppingChecks['2026:porgand']?.checked).toBe(true);

    const negativePackets = {
      ...validBackup,
      seedInventory: {
        packets: [
          {
            id: 'bad-pkt',
            cropName: 'Tomat',
            variety: 'Bad',
            packetsRemaining: -3,
            seedsPerPacket: 50,
            purchaseYear: 2025,
            expiryYear: 2030,
            updatedAt: '2026-04-01T10:00:00.000Z'
          }
        ],
        shoppingChecks: {},
        customItems: []
      }
    };
    expect(validateGardenBackup(JSON.stringify(negativePackets)).success).toBe(false);
  });
});


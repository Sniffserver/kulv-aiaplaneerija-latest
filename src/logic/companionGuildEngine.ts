import { Plant, SeedPacket } from '../types';
import { BedYearHistoryRecord } from '../types/rotation';
import { CompanionEngine, EvidenceConfidence } from './companionEngine';
import { CropRotationEngine } from './cropRotationEngine';

export interface NordicGuildCropRole {
  plantId: string;
  fallbackIds?: string[];
  canopyLayer: 'north' | 'middle' | 'south';
  roleEt: string;
  roleEn: string;
}

export interface NordicCompanionGuild {
  id: string;
  nameEt: string;
  nameEn: string;
  subtitleEt: string;
  subtitleEn: string;
  environment: 'greenhouse' | 'open_bed' | 'perennial';
  environmentLabelEt: string;
  environmentLabelEn: string;
  seasonWindowEt: string;
  seasonWindowEn: string;
  confidence: EvidenceConfidence;
  source: string;
  rationaleEt: string;
  rationaleEn: string;
  crops: NordicGuildCropRole[];
}

export interface GuildSeedReadiness {
  totalCrops: number;
  inStockPlantIds: string[];
  expiredOnlyPlantIds: string[];
  missingPlantIds: string[];
  readinessPct: number;
}

export interface GuildRotationWarning {
  plantId: string;
  plantName: string;
  family: string;
  severity: 'danger' | 'warning';
  messageEt: string;
  messageEn: string;
}

export const NORDIC_COMPANION_GUILDS: NordicCompanionGuild[] = [
  {
    id: 'nordic-greenhouse-classic',
    nameEt: 'Põhjamaine kasvuhoone klassika',
    nameEn: 'Nordic Greenhouse Classic',
    subtitleEt: 'Tomat · Basiilik · Peiulill · Petersell',
    subtitleEn: 'Tomato · Basil · Marigold · Parsley',
    environment: 'greenhouse',
    environmentLabelEt: 'Kasvuhoone / soe peenar',
    environmentLabelEn: 'Greenhouse / warm bed',
    seasonWindowEt: 'Mai – September',
    seasonWindowEn: 'May – September',
    confidence: 'established',
    source: 'METK, RHS & USDA ARS',
    rationaleEt:
      'Kõrged tomatid põhjaservas ei varjuta basiilikut ega peterselli. Basiiliku eeterlikud õlid peletavad ripslasi ja kedriklesta, peiulill (Tagetes) pärsib mullanematoode ja karilast.',
    rationaleEn:
      'Tall tomatoes on the north edge leave full sun for basil and parsley. Basil volatiles deter spider mites and thrips, while marigolds suppress root nematodes and whiteflies.',
    crops: [
      {
        plantId: 'tomat',
        canopyLayer: 'north',
        roleEt: 'Kõrge põhikultuur (põhjaserv)',
        roleEn: 'Tall main crop (north edge)'
      },
      {
        plantId: 'basiilik',
        canopyLayer: 'middle',
        roleEt: 'Aromaatne kahjuripeletaja',
        roleEn: 'Aromatic pest repellent'
      },
      {
        plantId: 'tagetes',
        fallbackIds: ['saialill'],
        canopyLayer: 'south',
        roleEt: 'Nematoodi- ja karilasetõrje',
        roleEn: 'Nematode & whitefly shield'
      },
      {
        plantId: 'petersell',
        canopyLayer: 'south',
        roleEt: 'Madal aluskatte ürt',
        roleEn: 'Low understory herb'
      }
    ]
  },
  {
    id: 'root-allium-shield',
    nameEt: 'Juurvilja ja laugu kahjurikilp',
    nameEn: 'Root & Allium Pest Shield',
    subtitleEt: 'Porgand · Sibul · Lehtsalat · Redis',
    subtitleEn: 'Carrot · Onion · Lettuce · Radish',
    environment: 'open_bed',
    environmentLabelEt: 'Avamaa kõrgpeenar',
    environmentLabelEn: 'Open raised bed',
    seasonWindowEt: 'Aprill – September',
    seasonWindowEn: 'April – September',
    confidence: 'established',
    source: 'METK & RHS Companion Guide',
    rationaleEt:
      'Sibula väävliaurud eksitavad porgandikärbest (Psila rosae), porgand peletab sibulakärbest. Kiire redis ja salat valmivad enne porgandi sammasjuure laienemist ning hoiavad mulla niiskena.',
    rationaleEn:
      'Onion sulfur volatiles mask carrot rust fly while carrot foliage deters onion fly. Fast radish and lettuce harvest early and act as living mulch before carrot taproots expand.',
    crops: [
      {
        plantId: 'sibul',
        canopyLayer: 'middle',
        roleEt: 'Lõhnakilp porgandikärbse vastu',
        roleEn: 'Aromatic shield against carrot fly'
      },
      {
        plantId: 'porgand',
        canopyLayer: 'middle',
        roleEt: 'Sügav sammasjuur',
        roleEn: 'Deep taproot main crop'
      },
      {
        plantId: 'lehtsalat',
        fallbackIds: ['salat'],
        canopyLayer: 'south',
        roleEt: 'Elav multš ja niiskuse hoidja',
        roleEn: 'Living mulch & moisture keeper'
      },
      {
        plantId: 'redis',
        canopyLayer: 'south',
        roleEt: 'Kiire kevadine vahekultuur',
        roleEn: 'Fast spring catch crop'
      }
    ]
  },
  {
    id: 'nordic-three-sisters',
    nameEt: 'Põhjamaa Kolm Õde',
    nameEn: 'Nordic Three Sisters',
    subtitleEt: 'Suhkrumais · Aeduba · Suvikõrvits · Saialill',
    subtitleEn: 'Sweet Corn · Bush Bean · Zucchini · Calendula',
    environment: 'open_bed',
    environmentLabelEt: 'Päikeseline avamaapeenar',
    environmentLabelEn: 'Sunny open bed',
    seasonWindowEt: 'Mai – September',
    seasonWindowEn: 'May – September',
    confidence: 'established',
    source: 'FAO & USDA ARS Agroecology',
    rationaleEt:
      'Mais pakub tuulekaitset põhjaservas, aeduba seob õhulämmastikku mügarbakterite abil, suvikõrvitsa laiad lehed hoiavad mulla jaheda ja umbrohuvabana ning saialill toob tolmeldajad.',
    rationaleEn:
      'Corn anchors the northern windbreak, beans fix atmospheric nitrogen for heavy feeders, zucchini foliage suppresses weeds and retains moisture, and calendula draws pollinators.',
    crops: [
      {
        plantId: 'mais',
        canopyLayer: 'north',
        roleEt: 'Kõrge tuulevari ja struktuur',
        roleEn: 'Tall windbreak & canopy'
      },
      {
        plantId: 'aeduba',
        fallbackIds: ['hernes'],
        canopyLayer: 'middle',
        roleEt: 'Lämmastiku siduja (Rhizobium)',
        roleEn: 'Nitrogen fixer (Rhizobium)'
      },
      {
        plantId: 'suvikorvits',
        fallbackIds: ['korvits'],
        canopyLayer: 'south',
        roleEt: 'Lai umbrohutõrje pinnakate',
        roleEn: 'Broadleaf groundcover'
      },
      {
        plantId: 'saialill',
        canopyLayer: 'south',
        roleEt: 'Tolmeldajate ja kiskjate magnet',
        roleEn: 'Pollinator & predator magnet'
      }
    ]
  },
  {
    id: 'brassica-defender',
    nameEt: 'Kapsapeenra biokaitse',
    nameEn: 'Brassica Defender Guild',
    subtitleEt: 'Peakapsas · Punapeet · Aedtill · Saialill',
    subtitleEn: 'Cabbage · Beetroot · Dill · Calendula',
    environment: 'open_bed',
    environmentLabelEt: 'Avamaa köögiviljapeenar',
    environmentLabelEn: 'Open vegetable bed',
    seasonWindowEt: 'Mai – Oktoober',
    seasonWindowEn: 'May – October',
    confidence: 'established',
    source: 'METK, EMÜ & RHS',
    rationaleEt:
      'Peedi sügav sammasjuur ja kapsa pinnapealne juurestik ei konkureeri. Aedtilli sarikõied ja saialill meelitavad parasiitherilasi ja lepatriinusid, kes piiravad kapsakoi röövikuid.',
    rationaleEn:
      'Beet taproots and shallow cabbage roots feed at different depths without competition. Dill umbels and calendula attract parasitic wasps and ladybugs that suppress cabbage loopers.',
    crops: [
      {
        plantId: 'till',
        canopyLayer: 'north',
        roleEt: 'Röövputukate meelitaja',
        roleEn: 'Beneficial wasp attractant'
      },
      {
        plantId: 'kapsas',
        canopyLayer: 'middle',
        roleEt: 'Põhikultuur (pinnapealne juur)',
        roleEn: 'Main crop (shallow roots)'
      },
      {
        plantId: 'peet',
        canopyLayer: 'south',
        roleEt: 'Sügava juurekihi kaaslane',
        roleEn: 'Deep-root companion'
      },
      {
        plantId: 'saialill',
        canopyLayer: 'south',
        roleEt: 'Lehetäide püünistaim',
        roleEn: 'Aphid trap crop'
      }
    ]
  },
  {
    id: 'berry-allium-understory',
    nameEt: 'Maasika ja küüslaugu püsipeenar',
    nameEn: 'Berry & Allium Understory',
    subtitleEt: 'Aedmaasikas · Küüslauk · Aedspinat',
    subtitleEn: 'Strawberry · Garlic · Spinach',
    environment: 'perennial',
    environmentLabelEt: 'Püsipeenar multšiga',
    environmentLabelEn: 'Mulched perennial bed',
    seasonWindowEt: 'Aprill – August',
    seasonWindowEn: 'April – August',
    confidence: 'established',
    source: 'EMÜ Aiandusosakond & RHS',
    rationaleEt:
      'Küüslaugu allitsiiniaurud toimivad loodusliku biofungitsiidina maasika-hahkhallituse (Botrytis) vastu, spinati saponiinid rikastavad mulda ja varjutavad maasikajuuri.',
    rationaleEn:
      'Garlic allicin vapors act as a natural bio-fungicide against strawberry gray mold (Botrytis), while spinach saponins enrich soil biology and shade shallow berry roots.',
    crops: [
      {
        plantId: 'kuuslauk',
        canopyLayer: 'middle',
        roleEt: 'Hahkhallituse biofungitsiid',
        roleEn: 'Gray mold bio-fungicide'
      },
      {
        plantId: 'maasikas',
        canopyLayer: 'south',
        roleEt: 'Püsiv marjakultuur',
        roleEn: 'Perennial berry crop'
      },
      {
        plantId: 'spinat',
        canopyLayer: 'south',
        roleEt: 'Saponiinirikas elav multš',
        roleEn: 'Saponin-rich living mulch'
      }
    ]
  },
  {
    id: 'cucumber-pollinator-trellis',
    nameEt: 'Kurgi ja tolmeldajate võre',
    nameEn: 'Cucumber & Pollinator Trellis',
    subtitleEt: 'Päevalill · Kurk · Aedtill · Basiilik',
    subtitleEn: 'Sunflower · Cucumber · Dill · Basil',
    environment: 'greenhouse',
    environmentLabelEt: 'Soe peenar / võretugi',
    environmentLabelEn: 'Warm bed / trellis',
    seasonWindowEt: 'Mai – September',
    seasonWindowEn: 'May – September',
    confidence: 'established',
    source: 'EMÜ & RHS Horticultural Science',
    rationaleEt:
      'Päevalill loob põhjaservas tuulekaitse ja ronimistoe, till tõmbab ligi tolmeldajaid kurgiõite viljumiseks ning basiilik vähendab ripslaste ja jahukaste survet.',
    rationaleEn:
      'Sunflowers shelter the northern edge and support climbing vines, dill boosts cucumber blossom pollination, and basil essential oils deter thrips and downy mildew.',
    crops: [
      {
        plantId: 'paevalill',
        canopyLayer: 'north',
        roleEt: 'Tuulekaitse ja looduslik tugi',
        roleEn: 'Windbreak & natural trellis'
      },
      {
        plantId: 'kurk',
        canopyLayer: 'north',
        roleEt: 'Roniv põhikultuur',
        roleEn: 'Climbing main crop'
      },
      {
        plantId: 'till',
        canopyLayer: 'middle',
        roleEt: 'Tolmeldajate magnet',
        roleEn: 'Pollinator magnet'
      },
      {
        plantId: 'basiilik',
        canopyLayer: 'south',
        roleEt: 'Ripslaste ja hallituse tõrje',
        roleEn: 'Thrips & mildew deterrent'
      }
    ]
  }
];

export function resolveGuildPlants(guild: NordicCompanionGuild, allPlants: Plant[]): Plant[] {
  const resolved: Plant[] = [];
  const seen = new Set<string>();

  for (const role of guild.crops) {
    const candidates = [role.plantId, ...(role.fallbackIds || [])];
    let match: Plant | undefined;
    for (const candidateId of candidates) {
      const canonical = CompanionEngine.normalizePlantId(candidateId, allPlants);
      match = allPlants.find(
        (p) =>
          p.id.toLowerCase() === candidateId.toLowerCase() ||
          CompanionEngine.normalizePlantId(p.id, allPlants) === canonical
      );
      if (match) break;
    }
    if (match && !seen.has(match.id)) {
      seen.add(match.id);
      resolved.push(match);
    }
  }

  return resolved;
}

export function evaluateGuildSeedReadiness(
  guild: NordicCompanionGuild,
  allPlants: Plant[],
  seedPackets: SeedPacket[],
  currentYear: number = new Date().getFullYear()
): GuildSeedReadiness {
  const plants = resolveGuildPlants(guild, allPlants);
  const inStockPlantIds: string[] = [];
  const expiredOnlyPlantIds: string[] = [];
  const missingPlantIds: string[] = [];

  for (const plant of plants) {
    const canonicalPlant = CompanionEngine.normalizePlantId(plant.id, allPlants);
    const matchingPackets = seedPackets.filter(
      (pkt) =>
        pkt.packetsRemaining > 0 &&
        Boolean(pkt.plantId) &&
        (pkt.plantId!.toLowerCase() === plant.id.toLowerCase() ||
          CompanionEngine.normalizePlantId(pkt.plantId!, allPlants) === canonicalPlant)
    );

    if (matchingPackets.some((pkt) => pkt.expiryYear >= currentYear)) {
      inStockPlantIds.push(plant.id);
    } else if (matchingPackets.length > 0) {
      expiredOnlyPlantIds.push(plant.id);
    } else {
      missingPlantIds.push(plant.id);
    }
  }

  const totalCrops = plants.length;
  const readinessPct = totalCrops > 0 ? Math.round((inStockPlantIds.length / totalCrops) * 100) : 0;

  return {
    totalCrops,
    inStockPlantIds,
    expiredOnlyPlantIds,
    missingPlantIds,
    readinessPct
  };
}

export function evaluateCropsRotationSafety(
  candidatePlants: Plant[],
  bedHistory: BedYearHistoryRecord[],
  currentYear: number = new Date().getFullYear()
): GuildRotationWarning[] {
  if (!bedHistory || bedHistory.length === 0) return [];

  const warnings: GuildRotationWarning[] = [];
  const seenPlantIds = new Set<string>();

  for (const plant of candidatePlants) {
    if (seenPlantIds.has(plant.id)) continue;
    seenPlantIds.add(plant.id);

    const family = CropRotationEngine.resolveFamilyId(plant);
    const alerts = CropRotationEngine.checkBedBotanicalRotationWarnings(bedHistory, plant, currentYear);
    const highest = alerts.find((a) => a.severity === 'danger') || alerts.find((a) => a.severity === 'warning');

    if (highest) {
      warnings.push({
        plantId: plant.id,
        plantName: plant.name,
        family,
        severity: highest.severity === 'danger' ? 'danger' : 'warning',
        messageEt: highest.messageEt,
        messageEn: highest.messageEn
      });
    }
  }

  return warnings;
}

import React from 'react';

export interface BotanicalIconPreset {
  icon: string;
  category: string;
  labelEt: string;
  labelEn: string;
}

export const BOTANICAL_ICON_PRESETS: BotanicalIconPreset[] = [
  { icon: '🌱', category: 'sprout', labelEt: 'Võrse / üldtaim', labelEn: 'Sprout / General' },
  { icon: '🍅', category: 'tomato', labelEt: 'Tomat', labelEn: 'Tomato' },
  { icon: '🥒', category: 'cucumber', labelEt: 'Kurk', labelEn: 'Cucumber' },
  { icon: '🥕', category: 'carrot', labelEt: 'Porgand', labelEn: 'Carrot' },
  { icon: '🧅', category: 'onion', labelEt: 'Sibul / lauk', labelEn: 'Onion / Allium' },
  { icon: '🧄', category: 'garlic', labelEt: 'Küüslauk', labelEn: 'Garlic' },
  { icon: '🥬', category: 'lettuce', labelEt: 'Lehtköögivili', labelEn: 'Leafy green' },
  { icon: '🌿', category: 'basil', labelEt: 'Ürt / maitsetaim', labelEn: 'Herb' },
  { icon: '🍓', category: 'strawberry', labelEt: 'Maasikas / mari', labelEn: 'Strawberry / Berry' },
  { icon: '🌸', category: 'flower', labelEt: 'Õistaim / seltsilill', labelEn: 'Companion flower' },
  { icon: '🥔', category: 'potato', labelEt: 'Kartul / mugul', labelEn: 'Potato / Tuber' },
  { icon: '🫑', category: 'pepper', labelEt: 'Paprika / tšilli', labelEn: 'Pepper / Chili' },
  { icon: '🎃', category: 'pumpkin', labelEt: 'Kõrvitsaline', labelEn: 'Squash / Pumpkin' },
  { icon: '🫛', category: 'pea', labelEt: 'Hernes / uba', labelEn: 'Pea / Bean' }
];

export interface BotanicalPlantIconProps {
  plantId?: string;
  plantName?: string;
  /** Optional stored emoji/icon string for custom user plants */
  plantIcon?: string;
  size?: number;
  className?: string;
  ariaHidden?: boolean;
  /** Optional SVG coordinates when nested inside an inline <svg> canvas */
  x?: number;
  y?: number;
  pointerEvents?: React.CSSProperties['pointerEvents'];
}

/**
 * BotanicalPlantIcon
 * Unified Nordic botanical field-notebook vector iconography:
 * - Forest-green outlines: #3E5637
 * - Leaf green fills: #4F6B45
 * - Muted sage secondary: #A9B89A
 * - Soil brown: #79634F
 * - Terracotta-orange accents: #E08A3C
 * - Off-white highlights: #FFFDF8
 * - Restrained heirloom accents: #B85A4A (tomato/berry), #7D4D63 (beetroot)
 */
export const BotanicalPlantIcon: React.FC<BotanicalPlantIconProps> = ({
  plantId = '',
  plantName = '',
  plantIcon = '',
  size = 24,
  className = '',
  ariaHidden = true,
  x,
  y,
  pointerEvents
}) => {
  // Diacritic-insensitive matching across Estonian & English crop catalog keys
  const cleanKey = (plantId + ' ' + plantName)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/š/g, 's')
    .replace(/ž/g, 'z');

  const getPlantCategory = (): string => {
    if (cleanKey.includes('tomat') || cleanKey.includes('tomato')) return 'tomato';
    if (cleanKey.includes('kurk') || cleanKey.includes('cucumber')) return 'cucumber';
    if (cleanKey.includes('porgand') || cleanKey.includes('carrot')) return 'carrot';
    if (
      cleanKey.includes('sibul') ||
      cleanKey.includes('onion') ||
      cleanKey.includes('shallot') ||
      cleanKey.includes('porru') ||
      cleanKey.includes('leek') ||
      cleanKey.includes('murulauk') ||
      cleanKey.includes('chive')
    )
      return 'onion';
    if (cleanKey.includes('kuuslauk') || cleanKey.includes('garlic')) return 'garlic';
    if (cleanKey.includes('kartul') || cleanKey.includes('potato')) return 'potato';
    if (
      cleanKey.includes('kapsas') ||
      cleanKey.includes('cabbage') ||
      cleanKey.includes('kale') ||
      cleanKey.includes('brussels') ||
      cleanKey.includes('brokoli') ||
      cleanKey.includes('broccoli')
    )
      return 'cabbage';
    if (cleanKey.includes('hernes') || cleanKey.includes('pea')) return 'pea';
    if (cleanKey.includes('uba') || cleanKey.includes('bean')) return 'bean';
    if (cleanKey.includes('peet') || cleanKey.includes('beet') || cleanKey.includes('beetroot'))
      return 'beetroot';
    if (
      cleanKey.includes('redis') ||
      cleanKey.includes('radish') ||
      cleanKey.includes('kaalikas') ||
      cleanKey.includes('turnip')
    )
      return 'radish';
    if (
      cleanKey.includes('salat') ||
      cleanKey.includes('lettuce') ||
      cleanKey.includes('spinat') ||
      cleanKey.includes('spinach') ||
      cleanKey.includes('rukkola') ||
      cleanKey.includes('rukola') ||
      cleanKey.includes('mangold') ||
      cleanKey.includes('rabarber') ||
      cleanKey.includes('rhubarb')
    )
      return 'lettuce';
    if (
      cleanKey.includes('basiilik') ||
      cleanKey.includes('basil') ||
      cleanKey.includes('munt') ||
      cleanKey.includes('mint') ||
      cleanKey.includes('piparmunt') ||
      cleanKey.includes('salvei') ||
      cleanKey.includes('sage')
    )
      return 'basil';
    if (
      cleanKey.includes('till') ||
      cleanKey.includes('dill') ||
      cleanKey.includes('apteegitill') ||
      cleanKey.includes('fennel') ||
      cleanKey.includes('tuumian') ||
      cleanKey.includes('thyme') ||
      cleanKey.includes('liivatee') ||
      cleanKey.includes('rosmariin') ||
      cleanKey.includes('rosemary')
    )
      return 'dill';
    if (
      cleanKey.includes('petersell') ||
      cleanKey.includes('parsley') ||
      cleanKey.includes('koriander') ||
      cleanKey.includes('cilantro')
    )
      return 'parsley';
    if (cleanKey.includes('maasikas') || cleanKey.includes('strawberry')) return 'strawberry';
    if (
      cleanKey.includes('korvits') ||
      cleanKey.includes('suvikorvits') ||
      cleanKey.includes('kabatsok') ||
      cleanKey.includes('squash') ||
      cleanKey.includes('zucchini') ||
      cleanKey.includes('pumpkin')
    )
      return 'pumpkin';
    if (
      cleanKey.includes('paprika') ||
      cleanKey.includes('tsilli') ||
      cleanKey.includes('pepper') ||
      cleanKey.includes('chili')
    )
      return 'pepper';
    if (
      cleanKey.includes('saialill') ||
      cleanKey.includes('peiulill') ||
      cleanKey.includes('tagetes') ||
      cleanKey.includes('calendula') ||
      cleanKey.includes('marigold') ||
      cleanKey.includes('lill')
    )
      return 'flower';
    if (
      cleanKey.includes('marja') ||
      cleanKey.includes('poosas') ||
      cleanKey.includes('vaarikas') ||
      cleanKey.includes('mustikas') ||
      cleanKey.includes('soostar') ||
      cleanKey.includes('berry') ||
      cleanKey.includes('bush')
    )
      return 'berry_bush';
    if (
      cleanKey.includes('puu') ||
      cleanKey.includes('oun') ||
      cleanKey.includes('pirn') ||
      cleanKey.includes('tree') ||
      cleanKey.includes('apple') ||
      cleanKey.includes('kirsipuu') ||
      cleanKey.includes('ploomipuu')
    )
      return 'fruit_tree';
    // Fallback matching from stored plantIcon string (e.g. custom user-created plants)
    if (plantIcon) {
      if (plantIcon.includes('🍅')) return 'tomato';
      if (plantIcon.includes('🥒')) return 'cucumber';
      if (plantIcon.includes('🥕')) return 'carrot';
      if (plantIcon.includes('🧅')) return 'onion';
      if (plantIcon.includes('🧄')) return 'garlic';
      if (plantIcon.includes('🥔')) return 'potato';
      if (plantIcon.includes('🥦')) return 'cabbage';
      if (plantIcon.includes('🫛') || plantIcon.includes('🫘')) return 'pea';
      if (plantIcon.includes('🥬')) return 'lettuce';
      if (plantIcon.includes('🌿')) return 'basil';
      if (plantIcon.includes('🍓')) return 'strawberry';
      if (plantIcon.includes('🎃')) return 'pumpkin';
      if (plantIcon.includes('🫑') || plantIcon.includes('🌶')) return 'pepper';
      if (plantIcon.includes('🌸') || plantIcon.includes('🌻') || plantIcon.includes('🌼')) return 'flower';
      if (plantIcon.includes('🫐')) return 'berry_bush';
      if (plantIcon.includes('🍎') || plantIcon.includes('🌳') || plantIcon.includes('🍐')) return 'fruit_tree';
    }
    return 'sprout';
  };

  const category = getPlantCategory();

  // Harmonized KÜLV Nordic field-notebook tokens
  const outline = '#3E5637'; // Forest-green outline
  const leaf = '#4F6B45';    // Primary leaf green
  const sage = '#A9B89A';    // Muted sage secondary
  const soil = '#79634F';    // Soil brown
  const terra = '#E08A3C';   // Terracotta-orange accent
  const berry = '#B85A4A';   // Muted heirloom berry / tomato
  const beet = '#7D4D63';    // Muted Nordic beetroot
  const cream = '#F7F1E8';   // Warm cream fill
  const light = '#FFFDF8';   // Off-white highlight

  const renderVectorGraphic = () => {
    switch (category) {
      case 'tomato':
        return (
          <g>
            <circle cx="16" cy="18" r="9.5" fill={berry} stroke={outline} strokeWidth="1.6" />
            <path d="M12.5 14 Q16 12.2 19.5 14" fill="none" stroke={light} strokeWidth="1.1" opacity="0.65" />
            <path d="M16 8.5 L16 3.5" stroke={outline} strokeWidth="1.7" />
            <path
              d="M16 8.5 Q13 7.5 11 10.2 Q14 9.2 16 8.5 Q18 9.2 21 10.2 Q19 7.5 16 8.5 Z"
              fill={leaf}
              stroke={outline}
              strokeWidth="1.35"
            />
          </g>
        );

      case 'cucumber':
        return (
          <g>
            <path
              d="M8.5 22 C6.5 18 8.5 10.5 14 8.5 C19 6.5 24.5 11 23.5 18 C22.5 23 18 25 13 25 C10.5 25 9.2 24 8.5 22 Z"
              fill={leaf}
              stroke={outline}
              strokeWidth="1.6"
            />
            <path d="M12.5 12.5 Q14.5 18 16 22" fill="none" stroke={sage} strokeWidth="1.1" strokeDasharray="1.5 2" />
            <circle cx="19" cy="14" r="0.85" fill={light} opacity="0.75" />
            <circle cx="14.2" cy="18.2" r="0.85" fill={light} opacity="0.75" />
            <path d="M14 8.5 C14 5.5 16 4.2 17.5 3.5" fill="none" stroke={outline} strokeWidth="1.6" />
            <path d="M17.5 3.5 Q20.5 2.8 20.5 5.4 Q18.5 6.4 21 6.4" fill="none" stroke={outline} strokeWidth="1.3" />
          </g>
        );

      case 'carrot':
        return (
          <g>
            <path
              d="M16 12 L16 4.5 M16 7.5 L12 4.5 M16 7.5 L20 4.5 M16 9.5 L10.5 7.2 M16 9.5 L21.5 7.2"
              stroke={leaf}
              strokeWidth="1.6"
            />
            <path
              d="M11 12 C11 12 11.2 14.5 13 21 C14.2 25 16 28 16 28 C16 28 17.8 25 19 21 C20.8 14.5 21 12 21 12 Z"
              fill={terra}
              stroke={outline}
              strokeWidth="1.6"
            />
            <line x1="13.2" y1="16" x2="18" y2="16" stroke={outline} strokeWidth="1.1" opacity="0.7" />
            <line x1="14" y1="20" x2="17.8" y2="20" stroke={outline} strokeWidth="1.1" opacity="0.7" />
            <line x1="15" y1="24" x2="17" y2="24" stroke={outline} strokeWidth="1.1" opacity="0.7" />
          </g>
        );

      case 'onion':
        return (
          <g>
            <path d="M16 14 L14 4.5 M16 14 L16 3.5 M16 14 L18 5" stroke={leaf} strokeWidth="1.6" />
            <path
              d="M16 13 C10.5 13 9.2 19 11 23 C13 26.8 16 27.8 16 27.8 C16 27.8 19 26.8 21 23 C22.8 19 21.5 13 16 13 Z"
              fill={cream}
              stroke={outline}
              strokeWidth="1.6"
            />
            <path d="M14 15 C13 19 14 23.8 16 26.8" fill="none" stroke={terra} strokeWidth="1.15" opacity="0.7" />
            <path d="M18 15 C19 19 18 23.8 16 26.8" fill="none" stroke={terra} strokeWidth="1.15" opacity="0.7" />
            <path d="M15 28 L14 30.5 M16 28 L16 30.5 M17 28 L18 30.5" stroke={soil} strokeWidth="1.1" />
          </g>
        );

      case 'garlic':
        return (
          <g>
            <path d="M16 12 L16 5 M16 9 L14 6.2" stroke={leaf} strokeWidth="1.5" />
            <path
              d="M16 12 C11 12 10 17 11 22 C12.2 25.2 16 27 16 27 C16 27 19.8 25.2 21 22 C22 17 21 12 16 12 Z"
              fill={light}
              stroke={outline}
              strokeWidth="1.6"
            />
            <path d="M13 14 C12 18 13 23 15 26" fill="none" stroke={sage} strokeWidth="1.25" />
            <path d="M19 14 C20 18 19 23 17 26" fill="none" stroke={sage} strokeWidth="1.25" />
            <path d="M15 27 L14 29.5 M16 27 L16 30 M17 27 L18 29.5" stroke={soil} strokeWidth="1.1" />
          </g>
        );

      case 'potato':
        return (
          <g>
            <circle cx="16" cy="7.5" r="3.8" fill={leaf} stroke={outline} strokeWidth="1.35" />
            <circle cx="12" cy="9.5" r="2.8" fill={sage} stroke={outline} strokeWidth="1.35" />
            <circle cx="20" cy="9.5" r="2.8" fill={sage} stroke={outline} strokeWidth="1.35" />
            <path
              d="M11 16 C8 17 7.2 21 9 24 C11 27 18 28 22 26 C24.8 24 24.8 19 22 17 C19 15 14 15 11 16 Z"
              fill={soil}
              stroke={outline}
              strokeWidth="1.6"
            />
            <circle cx="12.2" cy="20" r="0.85" fill={cream} opacity="0.85" />
            <circle cx="16.2" cy="23" r="0.85" fill={cream} opacity="0.85" />
            <circle cx="20" cy="19.2" r="0.85" fill={cream} opacity="0.85" />
          </g>
        );

      case 'cabbage':
        return (
          <g>
            <circle cx="16" cy="18" r="10.5" fill={sage} stroke={outline} strokeWidth="1.6" />
            <path d="M7.5 14.5 C10.5 11.5 13.5 15 16 13.2 C18.5 11.5 21.5 15 24.5 14.5" fill="none" stroke={outline} strokeWidth="1.3" />
            <circle cx="16" cy="18" r="6.8" fill={leaf} stroke={outline} strokeWidth="1.35" />
            <path d="M16 18 Q14 21 12 22.8 M16 18 Q18 21 20 22.8 M16 14.5 L16 18" fill="none" stroke={light} strokeWidth="1.15" opacity="0.85" />
          </g>
        );

      case 'pea':
      case 'bean':
        return (
          <g>
            <path d="M12 4.5 Q14 10 16 12" fill="none" stroke={outline} strokeWidth="1.6" />
            <ellipse cx="11" cy="7.2" rx="3.4" ry="2" transform="rotate(-30 11 7.2)" fill={sage} stroke={outline} strokeWidth="1.35" />
            <path
              d="M16 12 C21.8 13 24.8 18 23.8 23.8 C22.8 26.8 18 26.8 15 23 C13 20 14 15 16 12 Z"
              fill={leaf}
              stroke={outline}
              strokeWidth="1.6"
            />
            <circle cx="16.5" cy="17" r="1.6" fill={light} opacity="0.72" />
            <circle cx="19" cy="20.5" r="1.6" fill={light} opacity="0.72" />
            <circle cx="21" cy="23.8" r="1.4" fill={light} opacity="0.72" />
          </g>
        );

      case 'beetroot':
      case 'radish':
        return (
          <g>
            <path d="M16 13 L14 4.5 M16 13 L16 3.5 M16 13 L18 5" stroke={leaf} strokeWidth="1.6" />
            <path d="M14 6.2 L12 4.2 M18 7 L20 4.2" stroke={beet} strokeWidth="1.3" />
            <circle cx="16" cy="20" r="6.8" fill={beet} stroke={outline} strokeWidth="1.6" />
            <path d="M13 18 Q16 16.2 19 18" fill="none" stroke={light} strokeWidth="1.1" opacity="0.5" />
            <path d="M16 26.8 C16 28.8 15.2 30 15.2 31.2" fill="none" stroke={beet} strokeWidth="1.5" />
          </g>
        );

      case 'lettuce':
        return (
          <g>
            <path d="M10 25 C7.2 19 8.2 13 13 10.2 C15 14 14 20 12 25 Z" fill={sage} stroke={outline} strokeWidth="1.35" />
            <path d="M22 25 C24.8 19 23.8 13 19 10.2 C17 14 18 20 20 25 Z" fill={sage} stroke={outline} strokeWidth="1.35" />
            <path d="M12 26 C12 18 14 12 16 8 C18 12 20 18 20 26 Z" fill={leaf} stroke={outline} strokeWidth="1.55" />
            <path d="M16 25.5 L16 12" stroke={light} strokeWidth="1.2" opacity="0.85" />
          </g>
        );

      case 'basil':
        return (
          <g>
            <path d="M16 26.5 L16 8" stroke={outline} strokeWidth="1.6" />
            <path d="M16 12 C11 10 9 14 11 17 C13 19 15 17 16 16 Z" fill={leaf} stroke={outline} strokeWidth="1.35" />
            <path d="M16 12 C21 10 23 14 21 17 C19 19 17 17 16 16 Z" fill={leaf} stroke={outline} strokeWidth="1.35" />
            <path d="M16 18.2 C10.2 17.2 8.2 21 10.2 24 C13 25 15 22 16 21 Z" fill={sage} stroke={outline} strokeWidth="1.35" />
            <path d="M16 18.2 C21.8 17.2 23.8 21 21.8 24 C19 25 17 22 16 21 Z" fill={sage} stroke={outline} strokeWidth="1.35" />
            <circle cx="16" cy="8" r="2" fill={leaf} stroke={outline} strokeWidth="1.2" />
          </g>
        );

      case 'dill':
      case 'parsley':
        return (
          <g>
            <path d="M16 27 L16 9 M16 18 L11 12 M16 18 L21 12 M16 14 L12 8.2 M16 14 L20 8.2" stroke={leaf} strokeWidth="1.5" />
            <path d="M11 12 L9 9 M11 12 L13 9 M21 12 L19 9 M21 12 L23 9" stroke={sage} strokeWidth="1.35" />
            <circle cx="16" cy="7.2" r="1.55" fill={terra} stroke={outline} strokeWidth="0.9" />
            <circle cx="9.2" cy="8.4" r="1.3" fill={terra} stroke={outline} strokeWidth="0.9" />
            <circle cx="22.8" cy="8.4" r="1.3" fill={terra} stroke={outline} strokeWidth="0.9" />
          </g>
        );

      case 'strawberry':
        return (
          <g>
            <path d="M16 10 L16 5.2" stroke={outline} strokeWidth="1.6" />
            <path
              d="M16 10 Q12 9 10 11 Q14 11 16 10 Q18 11 22 11 Q20 9 16 10 Z"
              fill={leaf}
              stroke={outline}
              strokeWidth="1.35"
            />
            <path
              d="M11 11 C9 14 11 22 16 27 C21 22 23 14 21 11 C18 12 14 12 11 11 Z"
              fill={berry}
              stroke={outline}
              strokeWidth="1.6"
            />
            <circle cx="13.2" cy="15" r="0.75" fill={cream} />
            <circle cx="16" cy="15" r="0.75" fill={cream} />
            <circle cx="18.8" cy="15" r="0.75" fill={cream} />
            <circle cx="14.3" cy="19" r="0.75" fill={cream} />
            <circle cx="17.7" cy="19" r="0.75" fill={cream} />
            <circle cx="16" cy="23" r="0.75" fill={cream} />
          </g>
        );

      case 'pumpkin':
        return (
          <g>
            <path d="M16 11 C16 7.2 18 6 18.2 4.2" fill="none" stroke={outline} strokeWidth="1.75" />
            <ellipse cx="16" cy="19" rx="9.8" ry="7.8" fill={terra} stroke={outline} strokeWidth="1.6" />
            <ellipse cx="16" cy="19" rx="5.6" ry="7.8" fill={terra} stroke={outline} strokeWidth="1.3" />
            <line x1="16" y1="11.2" x2="16" y2="26.8" stroke={outline} strokeWidth="1.1" opacity="0.65" />
          </g>
        );

      case 'pepper':
        return (
          <g>
            <path d="M16 10 L16 5.2 M16 5.2 Q18 4.2 19 6.2" fill="none" stroke={outline} strokeWidth="1.6" />
            <path d="M14 10 Q16 11 18 10" stroke={leaf} strokeWidth="2" />
            <path
              d="M12 11 C10 13 11 20 14 25 C15 26.8 17 26.8 18 25 C21 20 22 13 20 11 Z"
              fill={berry}
              stroke={outline}
              strokeWidth="1.6"
            />
            <path d="M15 13.5 Q16 18 16 23" fill="none" stroke={light} strokeWidth="1.1" opacity="0.45" />
          </g>
        );

      case 'flower':
        return (
          <g>
            <path d="M16 27.5 L16 16" stroke={leaf} strokeWidth="1.6" />
            <circle cx="16" cy="10.8" r="3.4" fill={terra} stroke={outline} strokeWidth="1.2" />
            <circle cx="11" cy="15.8" r="3.4" fill={terra} stroke={outline} strokeWidth="1.2" />
            <circle cx="21" cy="15.8" r="3.4" fill={terra} stroke={outline} strokeWidth="1.2" />
            <circle cx="12.5" cy="12.5" r="3.2" fill={cream} stroke={outline} strokeWidth="1.2" />
            <circle cx="19.5" cy="12.5" r="3.2" fill={cream} stroke={outline} strokeWidth="1.2" />
            <circle cx="16" cy="15.8" r="3" fill={soil} stroke={outline} strokeWidth="1.35" />
          </g>
        );

      case 'berry_bush':
        return (
          <g>
            <circle cx="16" cy="16" r="8.8" fill={leaf} stroke={outline} strokeWidth="1.6" />
            <circle cx="12" cy="14" r="4.8" fill={sage} stroke={outline} strokeWidth="1.2" />
            <circle cx="20" cy="15" r="4.8" fill={sage} stroke={outline} strokeWidth="1.2" />
            <circle cx="13" cy="17.2" r="2" fill={terra} stroke={outline} strokeWidth="1" />
            <circle cx="18.2" cy="18" r="2" fill={terra} stroke={outline} strokeWidth="1" />
            <circle cx="16" cy="12.2" r="2" fill={terra} stroke={outline} strokeWidth="1" />
          </g>
        );

      case 'fruit_tree':
        return (
          <g>
            <path d="M14.8 28 L14.8 19 L17.2 19 L17.2 28 Z" fill={soil} stroke={outline} strokeWidth="1.35" />
            <circle cx="16" cy="13" r="8.8" fill={leaf} stroke={outline} strokeWidth="1.6" />
            <circle cx="13" cy="11" r="4.8" fill={sage} opacity="0.65" />
            <circle cx="13" cy="14.2" r="1.8" fill={terra} stroke={outline} strokeWidth="0.9" />
            <circle cx="19" cy="12" r="1.8" fill={terra} stroke={outline} strokeWidth="0.9" />
            <circle cx="16" cy="17.2" r="1.8" fill={terra} stroke={outline} strokeWidth="0.9" />
          </g>
        );

      case 'sprout':
      default:
        return (
          <g>
            <path d="M16 26 C16 19 14.4 14 14.4 11" fill="none" stroke={outline} strokeWidth="1.75" />
            <path d="M14.4 13 C10.4 11 8.4 13 10.4 16 C12.4 18 14.4 15 14.4 13 Z" fill={leaf} stroke={outline} strokeWidth="1.35" />
            <path d="M15.2 11 C18.2 9 21.2 11 20.2 14 C18.2 16 16.2 13 15.2 11 Z" fill={sage} stroke={outline} strokeWidth="1.35" />
            <path d="M10 27 Q16 24.8 22 27" fill="none" stroke={soil} strokeWidth="1.6" />
          </g>
        );
    }
  };

  return (
    <svg
      x={x}
      y={y}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      strokeLinecap="round"
      strokeLinejoin="round"
      pointerEvents={pointerEvents}
      data-plant-category={category}
      aria-hidden={ariaHidden}
      className={`inline-block align-middle shrink-0 dark:brightness-[1.12] dark:contrast-[1.04] ${className}`}
    >
      {renderVectorGraphic()}
    </svg>
  );
};

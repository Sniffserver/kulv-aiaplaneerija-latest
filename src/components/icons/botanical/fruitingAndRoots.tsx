import React from 'react';
import { BOTANICAL_PALETTE as P, type PlantLogoKey } from './palette';

/**
 * Group A (Fruiting Vegetables & Grain — 10 crops) &
 * Group B (Roots, Tubers & Alliums — 14 crops)
 * Flat botanical illustrations in warm earthy tones on a 32x32 grid.
 */
export function renderFruitingOrRootLogo(key: PlantLogoKey): React.ReactNode | null {
  switch (key) {
    // 1. Tomat — plump heirloom tomato with soft shaded belly & starry calyx
    case 'tomat':
      return (
        <g>
          <path
            d="M16 9.5 C10 9.5 6 13.5 6.4 19.2 C6.8 24.4 11 27.6 16 27.6 C21 27.6 25.2 24.4 25.6 19.2 C26 13.5 22 9.5 16 9.5 Z"
            fill={P.berry}
          />
          <path
            d="M18.2 10.2 C22.8 11.4 25.4 15.2 25 19.6 C24.6 23.8 20.8 26.8 16.5 27.4 C20.4 25.2 22.4 21.8 22.4 17.8 C22.4 14.3 20.8 11.6 18.2 10.2 Z"
            fill={P.berryDeep}
            opacity="0.45"
          />
          <path
            d="M10.4 14.8 C11.4 12.6 13.2 11.6 14.8 11.4"
            stroke={P.ivory}
            strokeWidth="1.6"
            opacity="0.55"
          />
          <path d="M16 9.8 C16 7.4 16.6 5.2 17.8 4" stroke={P.stem} strokeWidth="1.8" />
          <path
            d="M16 9.6 L11.2 7.8 L13.4 10.8 L9.8 12.8 L14.4 12 L16 14.5 L17.6 12 L22.2 12.8 L18.6 10.8 L20.8 7.8 Z"
            fill={P.leaf}
          />
          <path d="M16 9.6 L14.4 12 L16 14.5 L17.6 12 Z" fill={P.leafDeep} opacity="0.55" />
        </g>
      );

    // 2. Harilik kurk — curved ribbed cucumber with blossom scar & curly tendril
    case 'kurk':
      return (
        <g>
          <path
            d="M21 6.2 C23.2 4.5 25.8 5.2 25.5 7.6 C25.2 9.4 23.2 9.5 23.8 11.2"
            stroke={P.stem}
            strokeWidth="1.35"
          />
          <path d="M18.2 7.6 L20.6 5.2" stroke={P.stem} strokeWidth="1.8" />
          <path
            d="M18.8 7.4 C13.5 8 8.4 12.6 7.2 18.6 C6.3 23 8.8 26.8 12.8 27.2 C17.6 27.6 22.8 22.8 24 16.5 C24.8 12 22.5 7 18.8 7.4 Z"
            fill={P.leaf}
          />
          <path
            d="M21.4 9.6 C23.2 12.4 23.2 16.8 21.4 20.6 C19.5 24.4 15.8 26.6 12.2 26.8 C16.6 26.8 21.4 22.6 22.8 17 C23.7 13.6 23 11 21.4 9.6 Z"
            fill={P.leafDeep}
            opacity="0.5"
          />
          <path
            d="M17.2 10.2 C13.5 11.8 10.8 15.6 10.2 20.4"
            stroke={P.sagePale}
            strokeWidth="1.15"
            opacity="0.6"
          />
          <path
            d="M19.8 12.4 C17.2 15.5 15 19.2 13.2 23.5"
            stroke={P.leafDeep}
            strokeWidth="1"
            opacity="0.55"
          />
          <circle cx="14.2" cy="14.5" r="0.9" fill={P.sagePale} opacity="0.85" />
          <circle cx="12.2" cy="19.5" r="0.9" fill={P.sagePale} opacity="0.85" />
          <circle cx="17.8" cy="18.2" r="0.9" fill={P.sagePale} opacity="0.85" />
          <circle cx="15.4" cy="22.8" r="0.85" fill={P.sagePale} opacity="0.85" />
          <path d="M8.5 25.5 L7.2 27" stroke={P.ochre} strokeWidth="1.5" />
        </g>
      );

    // 3. Suvikõrvits — tapered striped deep-olive courgette with golden calyx flare
    case 'suvikorvits':
      return (
        <g>
          <path d="M22.2 7.5 L25.6 4.8" stroke={P.stem} strokeWidth="2.2" />
          <path
            d="M20.2 6.8 L24.6 9.8 L22.2 11.4 L19.2 8.8 Z"
            fill={P.leaf}
          />
          <path
            d="M19.8 8.6 C16.2 11.4 10.2 16.2 7.2 20.6 C5.2 23.4 6.2 26.2 8.8 27.2 C11.4 28.2 14.5 27.2 17 24.4 C20.4 20.6 22.8 14.6 23 10.8 Z"
            fill={P.leafDeep}
          />
          <path
            d="M19.2 10.2 C16 13.2 11.6 17.5 8.8 21.5"
            stroke={P.leafBright}
            strokeWidth="1.6"
            opacity="0.7"
          />
          <path
            d="M20.8 12.6 C17.8 16.2 14.2 20.4 11.2 24.2"
            stroke={P.sage}
            strokeWidth="1.15"
            opacity="0.65"
          />
          <path
            d="M6.4 24.8 L4.6 26.6 L6.8 27.4 Z"
            fill={P.ochre}
          />
        </g>
      );

    // 4. Harilik kõrvits — broad ribbed terracotta heirloom pumpkin with twisted cork stem
    case 'korvits':
      return (
        <g>
          <path
            d="M16 10.2 C15.8 7 17.2 5.2 19.8 4.4"
            stroke={P.soilDeep}
            strokeWidth="2.4"
          />
          <path
            d="M18.4 6.8 C21 5.8 22.8 7 21.8 9"
            stroke={P.stem}
            strokeWidth="1.25"
          />
          <ellipse cx="10.8" cy="19.2" rx="6.2" ry="8.2" fill={P.terraDeep} />
          <ellipse cx="21.2" cy="19.2" rx="6.2" ry="8.2" fill={P.terraDeep} />
          <ellipse cx="12.2" cy="19.2" rx="5.5" ry="8.4" fill={P.terra} />
          <ellipse cx="19.8" cy="19.2" rx="5.5" ry="8.4" fill={P.terra} />
          <ellipse cx="16" cy="19.2" rx="4.8" ry="8.6" fill={P.ochre} />
          <ellipse cx="16" cy="19.2" rx="4.2" ry="8.4" fill={P.terra} opacity="0.6" />
          <path
            d="M12.2 11.2 C10.6 14.8 10.6 23.6 12.2 27.2"
            stroke={P.terraDeep}
            strokeWidth="1.1"
            opacity="0.65"
          />
          <path
            d="M19.8 11.2 C21.4 14.8 21.4 23.6 19.8 27.2"
            stroke={P.terraDeep}
            strokeWidth="1.1"
            opacity="0.65"
          />
          <path
            d="M14.4 13 C13.8 16.5 13.8 21 14.4 24.4"
            stroke={P.ochreLight}
            strokeWidth="1.25"
            opacity="0.55"
          />
        </g>
      );

    // 5. Paprika — plump 3-lobed warm terracotta-crimson bell pepper
    case 'paprika':
      return (
        <g>
          <path d="M16 9.2 C16 6.4 17.5 4.8 19.2 4.6" stroke={P.stem} strokeWidth="2" />
          <path
            d="M12.2 10.2 C14 9 18 9 19.8 10.2 L18.4 12 L13.6 12 Z"
            fill={P.leaf}
          />
          <path
            d="M10.5 11 C7.4 11.8 6.8 16.2 7.8 21.2 C8.6 25.2 11 27.4 13.2 26.8 L16 26.2 L18.8 26.8 C21 27.4 23.4 25.2 24.2 21.2 C25.2 16.2 24.6 11.8 21.5 11 C19.5 10.5 17.8 11.2 16 11.2 C14.2 11.2 12.5 10.5 10.5 11 Z"
            fill={P.berry}
          />
          <path
            d="M16 11.4 C13.2 11.6 12.4 15.2 12.6 20.6 C12.8 24.4 14 26.8 16 27.2 C18 26.8 19.2 24.4 19.4 20.6 C19.6 15.2 18.8 11.6 16 11.4 Z"
            fill={P.terra}
          />
          <path
            d="M12.6 12.4 C11.8 16.6 12 21.8 13.2 26.2"
            stroke={P.berryDeep}
            strokeWidth="1"
            opacity="0.5"
          />
          <path
            d="M19.4 12.4 C20.2 16.6 20 21.8 18.8 26.2"
            stroke={P.berryDeep}
            strokeWidth="1"
            opacity="0.5"
          />
          <path
            d="M14.5 13.8 C14.2 17 14.3 20.4 14.8 23.2"
            stroke={P.ivory}
            strokeWidth="1.4"
            opacity="0.45"
          />
        </g>
      );

    // 6. Tšillipipar — sleek curved tapering vermilion chili pepper
    case 'tsilli':
      return (
        <g>
          <path d="M21 7.6 C22.5 5.4 24.4 4.8 25.8 5.2" stroke={P.stem} strokeWidth="1.8" />
          <path
            d="M17.5 8.6 C19.6 7.4 22.4 8.2 23.2 10.6 L20.4 11.8 L17.6 10.4 Z"
            fill={P.leaf}
          />
          <path
            d="M18 9.8 C15 11.6 13.5 16.4 11.4 20.6 C9.8 23.8 7.2 25.6 5.6 26.2 C9.6 27.8 15.2 26.4 19 21.8 C22.4 17.6 23.6 13 22.4 10.2 Z"
            fill={P.berry}
          />
          <path
            d="M21.4 11.6 C22 14.8 20.6 18.8 17.4 22.2 C14.8 25 11.4 26.4 8.4 26.6 C13 26.4 17.4 24 20 19.8 C22 16.6 22.4 13.6 21.4 11.6 Z"
            fill={P.berryDeep}
            opacity="0.5"
          />
          <path
            d="M17.8 12.6 C15.8 15.8 14.2 19.2 11.8 22.2"
            stroke={P.ivory}
            strokeWidth="1.35"
            opacity="0.5"
          />
        </g>
      );

    // 7. Harilik arbuus — striped Nordic round watermelon + foreground slice
    case 'arbuus':
      return (
        <g>
          <circle cx="14.2" cy="14.6" r="8.6" fill={P.leaf} />
          <path
            d="M10.4 7.2 C9.2 11.5 9.2 17.6 10.6 22"
            stroke={P.leafDeep}
            strokeWidth="2.1"
          />
          <path
            d="M14.2 6.2 C14.2 11.5 14.2 17.6 14.2 23"
            stroke={P.leafDeep}
            strokeWidth="2.1"
          />
          <path
            d="M18 7.2 C19.2 11.5 19.2 17.6 17.8 22"
            stroke={P.leafDeep}
            strokeWidth="2.1"
          />
          {/* Foreground cut wedge */}
          <path
            d="M11 21.6 C13.2 26.8 20.2 28.4 25.4 24.4 L17.6 16.6 Z"
            fill={P.leafDeep}
          />
          <path
            d="M12.4 21 C14.4 25.2 20 26.4 24.2 23.2 L17.6 16.6 Z"
            fill={P.sagePale}
          />
          <path
            d="M13.5 20.6 C15.2 23.8 19.6 24.8 23 22.2 L17.6 16.6 Z"
            fill={P.berry}
          />
          <circle cx="17.2" cy="20.4" r="0.75" fill={P.ink} />
          <circle cx="19.6" cy="21.4" r="0.75" fill={P.ink} />
          <circle cx="15.8" cy="22" r="0.7" fill={P.ink} />
        </g>
      );

    // 8. Melon (Kantalupp) — warm honey netted melon with apricot crescent slice
    case 'melon':
      return (
        <g>
          <path d="M14.5 6.4 L14.5 4" stroke={P.stem} strokeWidth="1.7" />
          <circle cx="14.5" cy="14.8" r="8.2" fill={P.creamWarm} />
          <path
            d="M9.6 9.5 C12.4 13.5 12.4 16.5 9.6 20.2 M14.5 6.8 L14.5 22.8 M19.4 9.5 C16.6 13.5 16.6 16.5 19.4 20.2"
            stroke={P.soilLight}
            strokeWidth="1"
            opacity="0.75"
          />
          <path
            d="M8 14.8 L21 14.8 M9.2 11.2 L19.8 11.2 M9.2 18.4 L19.8 18.4"
            stroke={P.soilLight}
            strokeWidth="0.85"
            opacity="0.55"
          />
          {/* Cantaloupe slice */}
          <path
            d="M11.6 22.4 C15.4 27.6 22.8 27.4 26.6 22.4 L19.1 17.6 Z"
            fill={P.sage}
          />
          <path
            d="M13 21.8 C16.2 25.8 22 25.8 25.2 21.8 L19.1 17.6 Z"
            fill={P.terra}
          />
          <path
            d="M15.8 20.6 C17.6 22.6 20.6 22.6 22.4 20.6 L19.1 18.4 Z"
            fill={P.ochreLight}
          />
        </g>
      );

    // 9. Füüsal (Physalis) — papery lantern husk parted around glowing golden berry
    case 'fuusal':
      return (
        <g>
          <path d="M16 4.2 L16 8.2" stroke={P.stem} strokeWidth="1.6" />
          {/* Back papery husk petals */}
          <path
            d="M16 7.8 C10.6 11.6 8.2 18 10.6 24.4 L16 28 L21.4 24.4 C23.8 18 21.4 11.6 16 7.8 Z"
            fill={P.creamWarm}
          />
          {/* Glowing golden berry inside */}
          <circle cx="16" cy="19.6" r="5" fill={P.ochre} />
          <circle cx="14.6" cy="18.2" r="1.4" fill={P.ochreLight} opacity="0.75" />
          {/* Parted translucent lantern husks */}
          <path
            d="M16 7.8 C11.8 10.8 7.8 16.4 8.2 23.4 C11 21.8 12.6 17.4 14 13.8 Z"
            fill={P.terra}
            opacity="0.52"
          />
          <path
            d="M16 7.8 C20.2 10.8 24.2 16.4 23.8 23.4 C21 21.8 19.4 17.4 18 13.8 Z"
            fill={P.soilLight}
            opacity="0.65"
          />
          <path
            d="M16 7.8 L11 22.5 M16 7.8 L21 22.5 M16 7.8 L16 14.6"
            stroke={P.soil}
            strokeWidth="0.9"
            opacity="0.65"
          />
        </g>
      );

    // 10. Suhkrumais — golden sweet corn cob nestled in sweeping parted husks
    case 'mais':
      return (
        <g>
          {/* Silk tassel */}
          <path
            d="M15 6.8 C14.4 4.8 13.4 4 12.6 4.2 M16 6.5 L16 3.6 M17 6.8 C17.8 4.8 19 4 19.8 4.4"
            stroke={P.amber}
            strokeWidth="1.2"
          />
          {/* Golden cob */}
          <path
            d="M16 6.5 C12.4 6.5 11.2 12 11.4 19.2 C11.6 24 13.4 26.8 16 26.8 C18.6 26.8 20.4 24 20.6 19.2 C20.8 12 19.6 6.5 16 6.5 Z"
            fill={P.ochre}
          />
          {/* Kernel rows */}
          <path
            d="M14 8.2 L14 23 M16 7.5 L16 24 M18 8.2 L18 23 M12.2 11.2 L19.8 11.2 M11.8 14.5 L20.2 14.5 M12 17.8 L20 17.8"
            stroke={P.amber}
            strokeWidth="0.95"
            opacity="0.65"
          />
          {/* Parted green husks */}
          <path
            d="M15.8 27.6 C10.6 25.2 6.8 20.6 6.4 13.8 C9.4 15.8 11.8 19.6 13.8 24.4 Z"
            fill={P.leaf}
          />
          <path
            d="M16.2 27.6 C21.4 25.2 25.2 20.6 25.6 13.8 C22.6 15.8 20.2 19.6 18.2 24.4 Z"
            fill={P.leafBright}
          />
          <path
            d="M12.4 26.6 C14.8 27.6 17.2 27.6 19.6 26.6 L16 22.8 Z"
            fill={P.leafDeep}
          />
        </g>
      );

    // 11. Aedporgand — tapered terracotta carrot with feathery green fern crown
    case 'porgand':
      return (
        <g>
          <path
            d="M16 11.4 L16 4.2 M16 8.4 L11.8 4.8 M16 8.4 L20.2 4.8 M16 10.4 L9.6 7.4 M16 10.4 L22.4 7.4"
            stroke={P.leaf}
            strokeWidth="1.7"
          />
          <path
            d="M11.8 5.2 L10.2 6.4 M20.2 5.2 L21.8 6.4 M14.5 5.4 L13.4 4.2 M17.5 5.4 L18.6 4.2"
            stroke={P.leafBright}
            strokeWidth="1.2"
          />
          <path
            d="M10.4 11.8 C10.4 10.4 13 10.2 16 10.2 C19 10.2 21.6 10.4 21.6 11.8 C21.6 15.2 19.6 21.2 17.4 26.2 C16.8 27.8 15.2 27.8 14.6 26.2 C12.4 21.2 10.4 15.2 10.4 11.8 Z"
            fill={P.terra}
          />
          <path
            d="M17.2 10.4 C19.5 10.4 21.5 10.8 21.5 12 C21.4 15.2 19.5 21 17.4 26.2 C16.9 27.4 16 27.6 15.6 27.2 C17.4 21.8 18.4 15.4 17.2 10.4 Z"
            fill={P.terraDeep}
            opacity="0.45"
          />
          <path d="M12.4 14.8 L16.2 14.8 M14.4 18.6 L18.6 18.6 M13.8 22.4 L16.8 22.4" stroke={P.terraDeep} strokeWidth="1.15" opacity="0.7" />
        </g>
      );

    // 12. Punapeet — plump burgundy beetroot with crimson-veined heart leaves & taproot
    case 'peet':
      return (
        <g>
          {/* Leaves with crimson stems */}
          <path d="M14.2 13 C11.4 10.6 8.4 9.2 7.8 6.4 C10.8 5.2 14.2 7.2 15.2 11.2 Z" fill={P.leaf} />
          <path d="M17.8 13 C20.6 10.6 23.6 9.2 24.2 6.4 C21.2 5.2 17.8 7.2 16.8 11.2 Z" fill={P.leafBright} />
          <path d="M16 12.8 C14.4 9.2 14.4 5.8 16 4 C17.6 5.8 17.6 9.2 16 12.8 Z" fill={P.leafDeep} />
          <path d="M16 13.4 L10.2 7.4 M16 13.4 L21.8 7.4 M16 13.4 L16 6" stroke={P.plumLight} strokeWidth="1.25" />
          {/* Bulb & taproot */}
          <path
            d="M16 12.4 C10.8 12.4 8.6 16.2 9.4 20.6 C10.2 24.6 14 26.2 15.8 27.2 L16.2 29.6"
            fill={P.plum}
          />
          <path
            d="M16 12.4 C10.8 12.4 8.6 16.2 9.4 20.4 C10.2 24.2 14.2 25.8 16 27 C17.8 25.8 21.8 24.2 22.6 20.4 C23.4 16.2 21.2 12.4 16 12.4 Z"
            fill={P.plum}
          />
          <path
            d="M18.2 13.2 C21.2 14.4 22.4 17.4 21.8 20.6 C21.2 23.6 18.6 25.4 16.4 26.6 C18.8 24.4 19.8 21.4 19.6 18.2 C19.5 16 19 14.2 18.2 13.2 Z"
            fill={P.plumDeep}
            opacity="0.55"
          />
          <path d="M16 26.8 C16 28.4 15.4 29.4 15 30.2" stroke={P.plumDeep} strokeWidth="1.5" />
          <path d="M12.2 16.2 C12.8 15 14 14.4 15.2 14.2" stroke={P.rose} strokeWidth="1.3" opacity="0.65" />
        </g>
      );

    // 13. Aedredis — crisp rose-red radish with ivory lower tip & lobed green crown
    case 'redis':
      return (
        <g>
          <path d="M15.4 13.2 C12.2 10.6 9.4 8.4 10.4 5.4 C12.8 4.8 15.2 7.2 15.8 11.4 Z" fill={P.leaf} />
          <path d="M16.6 13.2 C19.8 10.6 22.6 8.4 21.6 5.4 C19.2 4.8 16.8 7.2 16.2 11.4 Z" fill={P.leafBright} />
          <path d="M16 12.8 L16 5.6" stroke={P.leafDeep} strokeWidth="1.4" />
          {/* Radish body */}
          <path
            d="M16 12.6 C11.4 12.6 9.6 16.4 10.4 20.4 C11.2 24 14.2 26 16 27.2 C17.8 26 20.8 24 21.6 20.4 C22.4 16.4 20.6 12.6 16 12.6 Z"
            fill={P.berry}
          />
          {/* White lower tip */}
          <path
            d="M11.6 22.6 C13 25 14.8 26.4 16 27.2 C17.2 26.4 19 25 20.4 22.6 C18.6 23.6 13.4 23.6 11.6 22.6 Z"
            fill={P.ivory}
          />
          <path d="M16 27.2 C16 28.6 16.4 29.6 16.8 30.2" stroke={P.creamWarm} strokeWidth="1.35" />
          <circle cx="13.4" cy="16.4" r="1.3" fill={P.ivory} opacity="0.45" />
        </g>
      );

    // 14. Harilik kartul — organic golden-russet potato pair with eyes & small sprout
    case 'kartul':
      return (
        <g>
          {/* Back smaller potato */}
          <path
            d="M16.6 10.8 C20.4 9.8 25 11.8 25.8 15.6 C26.6 19.2 23.8 22.2 19.8 22.6 C16 23 13.4 20 13.6 16.2 C13.8 13 14.8 11.2 16.6 10.8 Z"
            fill={P.soil}
          />
          {/* Foreground main potato */}
          <path
            d="M9.6 15.6 C6.4 17 5.6 21.2 7.6 24.4 C9.8 27.8 16.8 28.4 21.4 26.2 C24.6 24.6 25 20 22.4 17.6 C19.6 15 13.2 14.2 9.6 15.6 Z"
            fill={P.soilLight}
          />
          <path
            d="M19.2 17 C22.4 18.4 23.8 21.6 22 24.6 C20.2 27.2 14.6 27.8 10.4 26.6 C15.2 27.4 20.4 25.6 21.2 22.4 C21.8 20.2 20.8 18.2 19.2 17 Z"
            fill={P.soil}
            opacity="0.55"
          />
          {/* Potato eyes */}
          <circle cx="11.2" cy="19.6" r="1" fill={P.soilDeep} opacity="0.7" />
          <circle cx="15.4" cy="23.4" r="0.95" fill={P.soilDeep} opacity="0.7" />
          <circle cx="19.4" cy="20.4" r="0.9" fill={P.soilDeep} opacity="0.7" />
          <circle cx="21.2" cy="14.2" r="0.85" fill={P.soilDeep} opacity="0.65" />
          {/* Tiny fresh sprout on top */}
          <path d="M12.4 15.2 C12.4 11.8 11.4 9.6 9.8 8.2" stroke={P.leaf} strokeWidth="1.5" />
          <path d="M12.2 12.2 C9.6 10.6 7.8 11.6 8.8 13.6 C9.8 15 11.6 13.8 12.2 12.2 Z" fill={P.leafBright} />
          <path d="M12.4 11 C14.6 9.2 16.4 10 15.4 12 C14.4 13.4 12.8 12.6 12.4 11 Z" fill={P.leaf} />
        </g>
      );

    // 15. Maguskartul (Bataat) — tapered copper-terracotta spindle tuber + heart leaf
    case 'bataat':
      return (
        <g>
          {/* Heart-shaped sweet potato vine leaf */}
          <path
            d="M10.8 12.2 C7.8 10.4 7 6.8 9.6 5.4 C11.4 4.5 13 6.2 13.4 7.6 C14.4 6.2 16.4 5.2 17.6 6.8 C19.2 8.8 16.4 12.2 12.6 13.4 Z"
            fill={P.leaf}
          />
          <path d="M11.6 12.6 L13.2 8.4" stroke={P.sagePale} strokeWidth="1" opacity="0.7" />
          {/* Spindle copper-rose tuber */}
          <path
            d="M5.4 23.6 C7.4 17.4 13.8 12.8 20.8 11.6 C23.6 11.2 25.8 11.4 26.8 12.2 C25.2 18.6 19.6 24.4 12.4 26.2 C9.4 26.8 6.8 25.6 5.4 23.6 Z"
            fill={P.terraDeep}
          />
          <path
            d="M7.2 23.2 C9.4 17.8 15 13.8 21.4 12.6 C23.4 12.2 25 12.2 26 12.6 C22 15.2 17.6 18 13.6 21.2 C10.6 23.6 8.4 24 7.2 23.2 Z"
            fill={P.terra}
            opacity="0.85"
          />
          <path d="M12.2 19.2 L14.8 17.6 M16.4 16.8 L19.2 15.2" stroke={P.cream} strokeWidth="1" opacity="0.45" />
        </g>
      );

    // 16. Harilik sibul — golden copper teardrop onion bulb with tall green shoots
    case 'sibul':
      return (
        <g>
          <path d="M15.2 11.6 L13.4 4.4 M16 11.6 L16 3.6 M16.8 11.6 L18.6 4.8" stroke={P.leaf} strokeWidth="1.75" />
          <path
            d="M16 10.6 C14.6 12.8 8.6 14.6 8.6 20.2 C8.6 24.8 12.2 27.6 16 27.6 C19.8 27.6 23.4 24.8 23.4 20.2 C23.4 14.6 17.4 12.8 16 10.6 Z"
            fill={P.ochre}
          />
          <path
            d="M16 10.8 C17.6 13.2 22.8 15 22.8 20.2 C22.8 24.4 19.6 27.2 16 27.6 C18.8 25.4 20.2 22.6 20.2 19.4 C20.2 15.8 18.2 13 16 10.8 Z"
            fill={P.terra}
            opacity="0.55"
          />
          <path d="M13.2 13.8 C11.4 17.4 11.6 22.8 14.6 26.8" stroke={P.terraDeep} strokeWidth="1" opacity="0.55" />
          <path d="M18.8 13.8 C20.6 17.4 20.4 22.8 17.4 26.8" stroke={P.terraDeep} strokeWidth="1" opacity="0.55" />
          <path d="M14.4 27.6 L13.4 29.8 M16 27.6 L16 30.2 M17.6 27.6 L18.6 29.8" stroke={P.soil} strokeWidth="1.15" />
        </g>
      );

    // 17. Küüslauk — ivory-cream multi-clove garlic bulb with soft lilac seams
    case 'kuuslauk':
      return (
        <g>
          <path d="M16 11 L16 4.8" stroke={P.creamWarm} strokeWidth="2.4" />
          <path d="M14.8 6.4 L17.2 6.4" stroke={P.soilLight} strokeWidth="1.2" />
          {/* Side cloves */}
          <path
            d="M14.8 11.6 C10.4 12.4 7.8 16.4 8.6 21.4 C9.2 24.8 12.2 26.8 15.2 26.8 Z"
            fill={P.cream}
          />
          <path
            d="M17.2 11.6 C21.6 12.4 24.2 16.4 23.4 21.4 C22.8 24.8 19.8 26.8 16.8 26.8 Z"
            fill={P.creamWarm}
          />
          {/* Center clove */}
          <path
            d="M16 10.6 C12.8 12.4 11.8 17.4 12.6 22.6 C13.2 25.6 14.6 27 16 27 C17.4 27 18.8 25.6 19.4 22.6 C20.2 17.4 19.2 12.4 16 10.6 Z"
            fill={P.ivory}
          />
          <path d="M13.2 13.2 C11.8 17.4 12 22.4 13.8 26.4" stroke={P.plumLight} strokeWidth="1.1" opacity="0.6" />
          <path d="M18.8 13.2 C20.2 17.4 20 22.4 18.2 26.4" stroke={P.plumLight} strokeWidth="1.1" opacity="0.6" />
          <path d="M14.2 27.2 L13.4 29.6 M16 27.2 L16 30 M17.8 27.2 L18.6 29.6" stroke={P.soil} strokeWidth="1.15" />
        </g>
      );

    // 18. Porrulauk — ivory stalk rising into fanning blue-green leek blades
    case 'porrulauk':
      return (
        <g>
          {/* Fanning blue-green upper blades */}
          <path d="M14.4 16.6 C11.8 12.2 9.4 8.4 6.6 6.2 C9.6 6 13.2 9.2 15.6 14.8 Z" fill={P.blueGreen} />
          <path d="M17.6 16.6 C20.2 12.2 22.6 8.4 25.4 6.2 C22.4 6 18.8 9.2 16.4 14.8 Z" fill={P.leaf} />
          <path d="M14.6 15.8 C14 10.6 14.4 6.2 16 3.8 C17.6 6.2 18 10.6 17.4 15.8 Z" fill={P.sage} />
          {/* Cylindrical ivory stalk */}
          <path
            d="M13.4 14.8 L18.6 14.8 L19.2 26.4 C19.2 27.4 17.8 28 16 28 C14.2 28 12.8 27.4 12.8 26.4 Z"
            fill={P.ivory}
          />
          <path d="M13.4 14.8 L18.6 14.8 L18.8 19.2 L13.2 19.2 Z" fill={P.sagePale} opacity="0.7" />
          <path d="M15 16.4 L15 26.8 M17 16.4 L17 26.8" stroke={P.sage} strokeWidth="0.9" opacity="0.6" />
          <path d="M14 28.2 L13.4 30 M16 28.2 L16 30.2 M18 28.2 L18.6 30" stroke={P.soil} strokeWidth="1.1" />
        </g>
      );

    // 19. Murulauk — slender arching chive shoots with lilac pom-pom flower heads
    case 'murulauk':
      return (
        <g>
          <path d="M14 27.8 C13.2 21 11.4 14.5 9.2 9.6" stroke={P.leaf} strokeWidth="1.7" />
          <path d="M15.4 27.8 C15 20.4 14.8 13.6 14.6 7.8" stroke={P.leafBright} strokeWidth="1.7" />
          <path d="M16.8 27.8 C17.6 20.6 19.2 14.4 21.4 9.8" stroke={P.leaf} strokeWidth="1.7" />
          <path d="M18.2 27.8 C20.2 22.6 22.4 18.2 24.4 14.8" stroke={P.sage} strokeWidth="1.45" />
          <path d="M12.6 27.8 C10.6 22.8 8.8 19 7.2 15.6" stroke={P.sage} strokeWidth="1.45" />
          {/* Two round lilac chive blossoms */}
          <circle cx="14.6" cy="7.4" r="3.4" fill={P.lavender} />
          <circle cx="13.6" cy="6.4" r="1.4" fill={P.plumLight} opacity="0.8" />
          <circle cx="21.4" cy="9.6" r="2.8" fill={P.plumLight} />
          <circle cx="20.8" cy="8.8" r="1.1" fill={P.lavender} />
          {/* Soft ground band */}
          <path d="M11 27.8 L21 27.8" stroke={P.soilLight} strokeWidth="1.5" opacity="0.7" />
        </g>
      );

    // 20. Aedpastinaak — creamy ivory tapered parsnip with serrated leafy crown
    case 'pastinaak':
      return (
        <g>
          <path d="M15.2 11.2 C12.4 9.4 9.6 7.4 10.6 5.2 C12.8 4.8 14.8 7 15.6 10.4 Z" fill={P.leaf} />
          <path d="M16.8 11.2 C19.6 9.4 22.4 7.4 21.4 5.2 C19.2 4.8 17.2 7 16.4 10.4 Z" fill={P.leafBright} />
          <path d="M16 11 L16 4.4" stroke={P.leafDeep} strokeWidth="1.5" />
          {/* Ivory tapered root */}
          <path
            d="M10.8 11.4 C10.8 10 13.4 9.8 16 9.8 C18.6 9.8 21.2 10 21.2 11.4 C21.2 15.4 18.8 21.8 16.8 27.2 C16.4 28.4 15.6 28.4 15.2 27.2 C13.2 21.8 10.8 15.4 10.8 11.4 Z"
            fill={P.ivory}
          />
          <path
            d="M17.2 10.2 C19.4 10.2 21 10.6 21 11.8 C20.8 15.2 18.6 21.4 16.8 27.2 C16.4 28 16 28 15.8 27.4 C17.4 21.6 18.2 15.4 17.2 10.2 Z"
            fill={P.creamWarm}
            opacity="0.75"
          />
          <path d="M12.6 14.4 L16.2 14.4 M14.2 18.2 L18.2 18.2 M14.4 22 L16.8 22" stroke={P.soilLight} strokeWidth="1.05" opacity="0.8" />
        </g>
      );

    // 21. Juurseller (Celeriac) — knobbly earthy cream globe root with rootlets & celery top
    case 'seller_juur':
      return (
        <g>
          {/* Upright celery foliage */}
          <path d="M14.4 12.2 L11.4 6.2 M16 11.8 L16 4.6 M17.6 12.2 L20.6 6.2" stroke={P.leaf} strokeWidth="1.6" />
          <circle cx="11" cy="6" r="2" fill={P.leafBright} />
          <circle cx="16" cy="4.8" r="2.2" fill={P.leaf} />
          <circle cx="21" cy="6" r="2" fill={P.leafBright} />
          {/* Knobbly celeriac globe */}
          <path
            d="M10.4 13.8 C8.4 15.6 8 19.6 9.8 22.8 C11.4 25.6 14 26.8 16 26.8 C18 26.8 20.6 25.6 22.2 22.8 C24 19.6 23.6 15.6 21.6 13.8 C19.8 12.2 12.2 12.2 10.4 13.8 Z"
            fill={P.creamWarm}
          />
          <path
            d="M11 21.8 C13 24.4 19 24.4 21 21.8 C22.4 20 22.8 17.2 21.8 14.8 C23.4 17.2 23.4 21 21.6 23.4 C19.8 25.8 12.2 25.8 10.4 23.4 Z"
            fill={P.soilLight}
            opacity="0.7"
          />
          {/* Knobby dimples & rootlets */}
          <circle cx="13.2" cy="17.8" r="0.9" fill={P.soil} opacity="0.65" />
          <circle cx="18.6" cy="18.6" r="0.9" fill={P.soil} opacity="0.65" />
          <path d="M12.2 25.6 L10.6 29.2 M14.8 26.6 L14 29.8 M17.2 26.6 L18 29.8 M19.8 25.6 L21.4 29.2" stroke={P.soil} strokeWidth="1.2" />
        </g>
      );

    // 22. Juurpetersell (Parsley Root) — slender ivory root with distinctive tripartite parsley crown
    case 'lehtpetersell':
      return (
        <g>
          {/* Classic flat parsley tripartite leaves */}
          <path d="M15.4 12 L11.4 7.2 M16 11.6 L16 5.4 M16.6 12 L20.6 7.2" stroke={P.stem} strokeWidth="1.4" />
          <path d="M11 7.6 L8.8 6.4 L10.2 5 L12.2 5.4 L12.4 7.4 Z" fill={P.leaf} />
          <path d="M16 6 L14 4.4 L16 3.2 L18 4.4 Z" fill={P.leafDeep} />
          <path d="M21 7.6 L23.2 6.4 L21.8 5 L19.8 5.4 L19.6 7.4 Z" fill={P.leafBright} />
          {/* Slender cream parsley root */}
          <path
            d="M12.4 12.2 C12.4 11.2 14.2 11 16 11 C17.8 11 19.6 11.2 19.6 12.2 C19.4 16.8 17.8 22.6 16.4 28 C16.2 28.8 15.8 28.8 15.6 28 C14.2 22.6 12.6 16.8 12.4 12.2 Z"
            fill={P.cream}
          />
          <path d="M13.6 15.6 L17.6 15.6 M14.4 19.8 L17.4 19.8 M15 23.6 L16.8 23.6" stroke={P.soil} strokeWidth="0.95" opacity="0.65" />
        </g>
      );

    // 23. Kaalikas (Rutabaga) — bi-tone swede: dusty plum upper crown & warm golden lower body
    case 'kaalikas':
      return (
        <g>
          {/* Stout blue-green swede leaves */}
          <path d="M14.8 12.4 C11.8 10.2 9.2 8.2 9.8 5.4 C12.4 4.6 14.8 6.8 15.6 10.6 Z" fill={P.blueGreen} />
          <path d="M17.2 12.4 C20.2 10.2 22.8 8.2 22.2 5.4 C19.6 4.6 17.2 6.8 16.4 10.6 Z" fill={P.sage} />
          {/* Golden ochre lower body */}
          <path
            d="M16 11.8 C10.4 11.8 8.2 15.8 9 20.6 C9.8 24.6 13.6 26.8 16 27.6 C18.4 26.8 22.2 24.6 23 20.6 C23.8 15.8 21.6 11.8 16 11.8 Z"
            fill={P.ochre}
          />
          {/* Dusty purple-plum upper crown */}
          <path
            d="M16 11.8 C11.4 11.8 9.2 14.6 9 18.2 C12.2 19.4 19.8 19.4 23 18.2 C22.8 14.6 20.6 11.8 16 11.8 Z"
            fill={P.plum}
          />
          <path d="M16 27.4 L16 30" stroke={P.soil} strokeWidth="1.4" />
        </g>
      );

    // 24. Naeris (Turnip) — crisp cream bulb with rosy-mauve shoulders & fresh upright greens
    case 'naeris':
      return (
        <g>
          <path d="M15.2 12.6 C12.6 9.8 10.6 7.4 11.4 4.8 C13.6 4.6 15.4 7 15.8 10.8 Z" fill={P.leaf} />
          <path d="M16.8 12.6 C19.4 9.8 21.4 7.4 20.6 4.8 C18.4 4.6 16.6 7 16.2 10.8 Z" fill={P.leafBright} />
          {/* Cream bulb */}
          <path
            d="M16 12.4 C10.6 12.4 8.6 16.2 9.4 20.4 C10.2 24.2 13.8 26.2 16 27.2 C18.2 26.2 21.8 24.2 22.6 20.4 C23.4 16.2 21.4 12.4 16 12.4 Z"
            fill={P.ivory}
          />
          {/* Rosy-mauve shoulders */}
          <path
            d="M16 12.4 C11.4 12.4 9.4 15 9.2 17.8 C12.6 19 19.4 19 22.8 17.8 C22.6 15 20.6 12.4 16 12.4 Z"
            fill={P.rose}
            opacity="0.88"
          />
          <path d="M16 27.2 C16 28.6 15.6 29.6 15.4 30.2" stroke={P.creamWarm} strokeWidth="1.4" />
        </g>
      );

    // 25. Baklažaan (Eggplant) — glossy deep-plum teardrop aubergine with leafy green calyx
    case 'baklazaan':
      return (
        <g>
          <path d="M18.6 5.4 C17.8 7.2 17.6 8.4 17.8 9.8" stroke={P.stem} strokeWidth="2.1" />
          {/* Glossy plum aubergine body */}
          <path
            d="M17.8 9.2 C14.6 9.8 11.4 13.4 9.6 17.6 C7.6 22.2 9.4 26.8 13.8 27.6 C18.2 28.4 22.4 25.2 23.4 20.6 C24.4 15.8 22.2 10.6 17.8 9.2 Z"
            fill={P.plumDeep}
          />
          <path
            d="M17.2 10.2 C14.4 11 11.8 14.4 10.4 18.2 C9.2 21.6 10.4 25.2 13.4 26.4 C11.8 23.8 12.2 19.6 14 15.8 C15.2 13.2 16.4 11.4 17.2 10.2 Z"
            fill={P.plum}
            opacity="0.7"
          />
          {/* Leafy green calyx cap */}
          <path
            d="M13.6 10.8 C15.4 8.4 19.4 8.2 21.8 10.8 C20.4 12.4 19.4 11.4 18.2 13.2 C16.8 11.4 15.6 12.8 13.6 10.8 Z"
            fill={P.leaf}
          />
          {/* Crisp highlight */}
          <path d="M13.2 16.8 C12.2 19.2 12 21.6 12.8 23.2" stroke={P.plumLight} strokeWidth="1.35" opacity="0.7" />
        </g>
      );

    // 26. Tomatillo — bright lime-green fruit nestled inside a split papery lantern husk
    case 'tomatillo':
      return (
        <g>
          <path d="M16 4.8 L16 8.2" stroke={P.stem} strokeWidth="1.8" />
          {/* Split papery calyx husk */}
          <path
            d="M16 7.8 C10.4 9.4 7 14.4 7.8 21.4 C10.4 20.6 12.6 22.2 16 25.6 C19.4 22.2 21.6 20.6 24.2 21.4 C25 14.4 21.6 9.4 16 7.8 Z"
            fill={P.sagePale}
          />
          <path d="M16 7.8 C13 11.4 10.8 15.6 10.2 20.8 M16 7.8 C19 11.4 21.2 15.6 21.8 20.8" stroke={P.sage} strokeWidth="1" opacity="0.8" />
          {/* Plump bright green tomatillo berry */}
          <circle cx="16" cy="18.2" r="6.4" fill={P.leafBright} />
          <path d="M18.6 13 C21.2 14.4 22.4 17.6 21.4 20.8 C20.4 23.4 17.6 24.8 14.8 24.4 C17.8 23.6 19.8 21.2 20 18 C20.2 15.8 19.6 14.2 18.6 13 Z" fill={P.leaf} opacity="0.65" />
          <circle cx="13.8" cy="16.2" r="1.4" fill={P.ivory} opacity="0.5" />
        </g>
      );

    // 27. Jalapeno — plump glossy green-crimson curved jalapeño chili with corking lines
    case 'jalapeno':
      return (
        <g>
          <path d="M18.4 5.4 C17.8 7.4 17.6 8.8 17.4 10" stroke={P.stem} strokeWidth="2" />
          <path d="M14.2 10 C16 8.6 19.2 8.8 20.6 10.6 C18.8 11.4 16 11.4 14.2 10 Z" fill={P.leafDeep} />
          {/* Plump jalapeño pod */}
          <path
            d="M14.4 10.4 C19.4 9.8 22.2 12.6 21.2 17.8 C20.2 23 16.4 27 11.4 27.6 C9.6 27.8 8.8 26.2 9.8 24.6 C12.4 21.2 13.4 17.2 13.4 13.2 C13.4 11.6 13.8 10.6 14.4 10.4 Z"
            fill={P.leaf}
          />
          <path
            d="M18.8 11.4 C21 13.2 21.2 16.8 19.6 20.8 C18.2 24.2 15 26.8 11.6 27.4 C14.6 25.4 17.2 22.4 18.2 18.4 C19 15.6 19.2 13.2 18.8 11.4 Z"
            fill={P.leafDeep}
            opacity="0.65"
          />
          {/* Characteristic warm corking striations */}
          <path d="M14.8 15.2 L16.8 15.8 M13.8 19.4 L16 20 M12.4 23 L14.4 23.4" stroke={P.creamWarm} strokeWidth="1" opacity="0.7" />
        </g>
      );

    // 28. Habanero — wrinkled lantern-shaped fiery amber-orange habanero pod
    case 'habanero':
      return (
        <g>
          <path d="M16 5.2 L16 9.4" stroke={P.stem} strokeWidth="2" />
          <path d="M12.6 10.2 C14.4 8.4 17.6 8.4 19.4 10.2 C17.8 11.4 14.2 11.4 12.6 10.2 Z" fill={P.leaf} />
          {/* Ribbed lantern habanero body */}
          <path
            d="M11 10.8 C8.2 12.8 8.2 18.6 10.8 22.6 C12.4 25.2 14.8 27.6 16 27.8 C17.2 27.6 19.6 25.2 21.2 22.6 C23.8 18.6 23.8 12.8 21 10.8 C19.2 9.6 17.4 10.6 16 10.6 C14.6 10.6 12.8 9.6 11 10.8 Z"
            fill={P.terra}
          />
          {/* Deep ribbed lobes */}
          <path
            d="M16 10.6 C13.2 11 12.4 16.4 13.4 21.8 C14 25 15.2 27.2 16 27.8 C16.8 27.2 18 25 18.6 21.8 C19.6 16.4 18.8 11 16 10.6 Z"
            fill={P.ochre}
            opacity="0.85"
          />
          <path d="M13 12.6 C12.2 16.4 12.6 20.8 14.4 25.2 M19 12.6 C19.8 16.4 19.4 20.8 17.6 25.2" stroke={P.terraDeep} strokeWidth="1.05" opacity="0.6" />
        </g>
      );

    default:
      return null;
  }
}

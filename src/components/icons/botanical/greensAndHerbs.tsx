import React from 'react';
import { BOTANICAL_PALETTE as P, type PlantLogoKey } from './palette';

/**
 * Group C (Brassicas, Leafy Greens & Stalks — 13 crops) &
 * Group D (Legumes & Culinary Herbs — 15 crops)
 * Flat botanical illustrations in warm earthy tones on a 32x32 grid.
 */
export function renderGreensOrHerbsLogo(key: PlantLogoKey): React.ReactNode | null {
  switch (key) {
    // 25. Peakapsas — layered round tight cabbage head wrapped in cradling veined leaves
    case 'kapsas':
      return (
        <g>
          {/* Outer cradling wrapper leaves */}
          <path
            d="M6.4 17.8 C6 11.4 11 7.6 16 7.8 C21 7.6 26 11.4 25.6 17.8 C25.2 23.6 20.8 27 16 27 C11.2 27 6.8 23.6 6.4 17.8 Z"
            fill={P.sage}
          />
          <path
            d="M8.6 19 C8.2 13.6 11.8 10 16 10 C20.2 10 23.8 13.6 23.4 19 C23 23.8 19.6 26.6 16 26.6 C12.4 26.6 9 23.8 8.6 19 Z"
            fill={P.leaf}
          />
          {/* Inner tight heart */}
          <circle cx="16" cy="18.2" r="5.6" fill={P.sagePale} />
          {/* Delicate overlapping leaf curves & white central ribs */}
          <path
            d="M11 16.4 C13.5 14 18.5 14 21 16.4"
            stroke={P.leafDeep}
            strokeWidth="1.2"
            opacity="0.65"
          />
          <path
            d="M16 26.4 L16 17.2 M16 22.8 L11.4 19.6 M16 22.8 L20.6 19.6"
            stroke={P.ivory}
            strokeWidth="1.35"
            opacity="0.75"
          />
        </g>
      );

    // 26. Lehtkapsas (Kale) — tall dark blue-green ruffled plume with pale central ribs
    case 'lehtkapsas':
      return (
        <g>
          {/* Left ruffled frond */}
          <path
            d="M14.4 26.2 C9.6 24.4 6.6 20.8 7.6 17.4 C6.4 15.2 7.8 12.2 10.2 11.4 C10.4 9 13 8.4 14.6 10.4 Z"
            fill={P.blueGreen}
          />
          {/* Right ruffled frond */}
          <path
            d="M17.6 26.2 C22.4 24.4 25.4 20.8 24.4 17.4 C25.6 15.2 24.2 12.2 21.8 11.4 C21.6 9 19 8.4 17.4 10.4 Z"
            fill={P.leafDeep}
          />
          {/* Center tall frilled plume */}
          <path
            d="M16 27.6 C13 24.2 11.6 20 12.4 16.2 C11.4 13.6 12.4 10.2 14 8.4 C14.6 5.6 17.4 5.6 18 8.4 C19.6 10.2 20.6 13.6 19.6 16.2 C20.4 20 19 24.2 16 27.6 Z"
            fill={P.leaf}
          />
          {/* Crisp pale ribs */}
          <path
            d="M16 27.6 L16 9.8 M15.6 24.2 L10.2 15.6 M16.4 24.2 L21.8 15.6"
            stroke={P.sagePale}
            strokeWidth="1.35"
            opacity="0.85"
          />
        </g>
      );

    // 27. Brokoli — sturdy pale-sage stalk branching into dense bumpy forest crown
    case 'brokoli':
      return (
        <g>
          {/* Pale-green stalk & branches */}
          <path
            d="M13.2 27.6 L14 19 L11.4 15.6 L13.4 14.4 L16 17.6 L18.6 14.4 L20.6 15.6 L18 19 L18.8 27.6 Z"
            fill={P.sage}
          />
          {/* Dense bumpy forest florets */}
          <circle cx="10.4" cy="13.8" r="4.4" fill={P.leafDeep} />
          <circle cx="21.6" cy="13.8" r="4.4" fill={P.leafDeep} />
          <circle cx="16" cy="10.4" r="5.2" fill={P.leaf} />
          <circle cx="12.6" cy="12.6" r="3.6" fill={P.leaf} />
          <circle cx="19.4" cy="12.6" r="3.6" fill={P.leafBright} opacity="0.85" />
          <circle cx="16" cy="13.4" r="3.6" fill={P.leaf} />
          {/* Subtle floret dot texture */}
          <circle cx="14.4" cy="9.2" r="0.8" fill={P.sagePale} opacity="0.7" />
          <circle cx="17.8" cy="9.8" r="0.8" fill={P.sagePale} opacity="0.7" />
          <circle cx="10.4" cy="13.2" r="0.75" fill={P.sagePale} opacity="0.6" />
        </g>
      );

    // 28. Lillkapsas — creamy-ivory curds nestled in broad cradling forest leaves
    case 'lillkapsas':
      return (
        <g>
          {/* Broad cradling leaves */}
          <path
            d="M14.6 26.8 C8.8 25.4 5.6 20.6 6.8 14.2 C9.6 15.8 11.8 19.4 14.6 22.8 Z"
            fill={P.leaf}
          />
          <path
            d="M17.4 26.8 C23.2 25.4 26.4 20.6 25.2 14.2 C22.4 15.8 20.2 19.4 17.4 22.8 Z"
            fill={P.leafDeep}
          />
          <path d="M12.4 27 C14.8 27.8 17.2 27.8 19.6 27 L16 22.4 Z" fill={P.sage} />
          {/* Creamy cauliflower curds */}
          <circle cx="11.6" cy="15.2" r="4.4" fill={P.cream} />
          <circle cx="20.4" cy="15.2" r="4.4" fill={P.creamWarm} />
          <circle cx="16" cy="12.4" r="4.8" fill={P.ivory} />
          <circle cx="14.2" cy="17.2" r="3.8" fill={P.ivory} />
          <circle cx="18.2" cy="17.2" r="3.6" fill={P.cream} />
          <path
            d="M13 13.6 C14.6 12.6 16.4 13.2 17.2 14.4 M18.6 15.6 C19.8 15 21 15.6 21.4 16.8"
            stroke={P.soilLight}
            strokeWidth="0.9"
            opacity="0.55"
          />
        </g>
      );

    // 29. Nuikapsas (Kohlrabi) — bulbous pale sage stem globe with radiating leaf petioles
    case 'nuikapsas':
      return (
        <g>
          {/* Radiating stems & leaves from the bulb sides */}
          <path d="M10.4 16.6 L6.8 10.6 M21.6 16.6 L25.2 10.6 M16 12.6 L16 6.2" stroke={P.sage} strokeWidth="1.6" />
          <ellipse cx="6.4" cy="9.2" rx="2.6" ry="3.8" transform="rotate(-28 6.4 9.2)" fill={P.leaf} />
          <ellipse cx="25.6" cy="9.2" rx="2.6" ry="3.8" transform="rotate(28 25.6 9.2)" fill={P.leafDeep} />
          <ellipse cx="16" cy="5.8" rx="2.8" ry="3.4" fill={P.leafBright} />
          {/* Swollen pale sage-green globe */}
          <circle cx="16" cy="19.6" r="6.8" fill={P.sagePale} />
          <path
            d="M18.6 13.4 C21.6 14.8 22.8 17.8 22.4 20.8 C21.8 23.8 19.2 26 16.2 26.4 C19 24.6 20 21.6 20 18.8 C20 16.4 19.4 14.6 18.6 13.4 Z"
            fill={P.sage}
            opacity="0.7"
          />
          <path d="M16 26.4 L16 29.6" stroke={P.soil} strokeWidth="1.4" />
        </g>
      );

    // 30. Aedsalat / Lehtsalat (+ 'salat' alias) — lush open ruffled lettuce rosette
    case 'lehtsalat':
      return (
        <g>
          <path
            d="M11.6 25.6 C6.8 21.8 6.2 14.8 9.8 10.8 C12.4 12.4 13.8 17.6 13.6 24.4 Z"
            fill={P.leaf}
          />
          <path
            d="M20.4 25.6 C25.2 21.8 25.8 14.8 22.2 10.8 C19.6 12.4 18.2 17.6 18.4 24.4 Z"
            fill={P.leafDeep}
          />
          <path
            d="M12.4 26.6 C10.4 19.6 11.4 11.4 16 7.4 C20.6 11.4 21.6 19.6 19.6 26.6 Z"
            fill={P.leafBright}
          />
          <path
            d="M14.2 26.4 C13.4 20.6 14.2 15.2 16 12.2 C17.8 15.2 18.6 20.6 17.8 26.4 Z"
            fill={P.sagePale}
            opacity="0.65"
          />
          <path d="M16 26.4 L16 13.6 M16 21.6 L13.4 18.2 M16 21.6 L18.6 18.2" stroke={P.ivory} strokeWidth="1.2" opacity="0.8" />
        </g>
      );

    // 31. Aedspinat — smooth deep-emerald spade spinach leaves with crisp V veins
    case 'spinat':
      return (
        <g>
          <path d="M14.4 27 L11.4 19.2 M17.6 27 L20.6 19.2 M16 27.6 L16 16" stroke={P.stem} strokeWidth="1.6" />
          {/* Left leaf */}
          <path
            d="M11.6 20.4 C7.2 18.4 6.2 13 8.8 9.2 C12.2 10.4 14.6 14.6 13.2 19.8 Z"
            fill={P.leaf}
          />
          {/* Right leaf */}
          <path
            d="M20.4 20.4 C24.8 18.4 25.8 13 23.2 9.2 C19.8 10.4 17.4 14.6 18.8 19.8 Z"
            fill={P.leafDeep}
          />
          {/* Center spade leaf */}
          <path
            d="M16 18.6 C11.4 16.4 11 9.6 16 5.2 C21 9.6 20.6 16.4 16 18.6 Z"
            fill={P.leafBright}
          />
          <path d="M16 18 L16 8.6 M16 14 L13.8 11.8 M16 14 L18.2 11.8" stroke={P.sagePale} strokeWidth="1.1" opacity="0.8" />
        </g>
      );

    // 32. Lehtpeet (Mangold / Swiss Chard) — bold crinkled leaves with ruby & golden stalks
    case 'mangold':
      return (
        <g>
          {/* Back golden-stalk leaf */}
          <path
            d="M20.2 18.6 C24.6 16.8 25.8 11.4 22.8 7.8 C19.4 7.8 16.8 11.8 17.8 17.6 Z"
            fill={P.leafDeep}
          />
          {/* Left ruby-stalk leaf */}
          <path
            d="M11.8 19.2 C7.4 17.4 6.2 12 9.2 8.2 C12.6 8.2 15.2 12.2 14.2 18.2 Z"
            fill={P.leaf}
          />
          {/* Center bold leaf */}
          <path
            d="M16 19.4 C11.6 17.6 11 10.4 16 5.2 C21 10.4 20.4 17.6 16 19.4 Z"
            fill={P.leafBright}
          />
          {/* Vivid chard stalks & midribs */}
          <path d="M14.2 27.6 L10.8 11.8" stroke={P.berry} strokeWidth="2.1" />
          <path d="M17.8 27.6 L21.2 11.4" stroke={P.ochre} strokeWidth="2.1" />
          <path d="M16 28 L16 9.4" stroke={P.berry} strokeWidth="2.3" />
          <path d="M16 15.6 L13.6 13.2 M16 15.6 L18.4 13.2" stroke={P.rose} strokeWidth="1.15" />
        </g>
      );

    // 33. Rukola (Arugula) — deeply lobed pinnate rocket leaves
    case 'rucola':
      return (
        <g>
          <path
            d="M12.8 26.8 C10.4 22.8 8.4 18.6 9.4 14.8 L6.6 13.6 L9.8 11.6 L7.6 9.2 L11.4 8.6 L10.6 5.4 L14 8 L13.8 11.2 L12.4 14 L14.4 17.4 Z"
            fill={P.leaf}
          />
          <path
            d="M16.2 27.6 L15.4 22 L12.2 20.6 L15.2 17.8 L11.6 15.6 L15.4 13.2 L12.8 9.8 L16.2 8.6 L17.6 4.8 L20.2 8.8 L23.4 9.8 L20.4 13.2 L24.2 15.4 L20.2 17.8 L23 20.4 L19 21.8 L17.8 27.6 Z"
            fill={P.leafBright}
          />
          <path d="M17 27.4 L17.4 8.6" stroke={P.ivory} strokeWidth="1.2" opacity="0.75" />
        </g>
      );

    // 34. Varsseller (Stalk Celery) — tight bundle of ribbed pale stalks with lacy leafy top
    case 'seller_vars':
      return (
        <g>
          {/* Lacy celery leaf tufts */}
          <circle cx="10.2" cy="8.2" r="2.8" fill={P.leaf} />
          <circle cx="14.2" cy="6.4" r="3" fill={P.leafBright} />
          <circle cx="18.2" cy="6.6" r="2.9" fill={P.leaf} />
          <circle cx="21.8" cy="8.4" r="2.6" fill={P.leafDeep} />
          {/* Ribbed pale-green stalks */}
          <path d="M12 27.4 L10.4 10.6 L13.2 10.6 L14.2 27.4 Z" fill={P.sage} />
          <path d="M14.4 27.6 L14 9.6 L17.6 9.6 L17.4 27.6 Z" fill={P.sagePale} />
          <path d="M17.6 27.4 L18.6 10.6 L21.4 10.6 L19.8 27.4 Z" fill={P.sage} />
          <path d="M12.4 27.4 C14.6 28.4 17.4 28.4 19.6 27.4" stroke={P.leaf} strokeWidth="1.6" />
        </g>
      );

    // 35. Rabarber — two sturdy crimson arched stalks flaring into broad heart-shaped leaf
    case 'rabarber':
      return (
        <g>
          {/* Broad pleated green rhubarb leaf */}
          <path
            d="M16 5.2 C10.4 5.2 6.8 9.2 7.8 14 C8.6 17.6 12.6 18.6 16 17.2 C19.4 18.6 23.4 17.6 24.2 14 C25.2 9.2 21.6 5.2 16 5.2 Z"
            fill={P.leaf}
          />
          <path
            d="M16 16.8 L16 8.2 M16 13.8 L11 10.4 M16 13.8 L21 10.4"
            stroke={P.sagePale}
            strokeWidth="1.2"
            opacity="0.7"
          />
          {/* Bold crimson-rose rhubarb stalks */}
          <path d="M14.8 16.2 C14.2 20.6 12.6 24.4 11.4 28" stroke={P.berry} strokeWidth="3.2" />
          <path d="M17.4 16.2 C18 20.6 19.6 24.4 20.8 28" stroke={P.rose} strokeWidth="2.8" />
          <path d="M14.6 17.6 C14 21.2 12.8 24.4 11.8 27.4" stroke={P.ivory} strokeWidth="0.9" opacity="0.4" />
        </g>
      );

    // 36. Harilik spargel — trio of upright spears with overlapping triangular scale tips
    case 'spargel':
      return (
        <g>
          {/* Left spear */}
          <path d="M10.4 27.6 L10.4 12.4" stroke={P.leaf} strokeWidth="2.8" />
          <path d="M8.6 13.2 L10.4 7.6 L12.2 13.2 Z" fill={P.leafDeep} />
          {/* Right spear */}
          <path d="M21.6 27.6 L21.6 13.4" stroke={P.leaf} strokeWidth="2.8" />
          <path d="M19.8 14.2 L21.6 8.8 L23.4 14.2 Z" fill={P.leafDeep} />
          {/* Center tallest spear */}
          <path d="M16 28 L16 9.8" stroke={P.leafBright} strokeWidth="3.2" />
          <path d="M13.8 11 L16 4.4 L18.2 11 Z" fill={P.plum} />
          {/* Tiny bract scales along stalks */}
          <path d="M14.5 14.8 L16 12.8 L17.5 14.8 M14.6 19 L16 17.2 L17.4 19" stroke={P.leafDeep} strokeWidth="1.15" />
          <path d="M9.4 17.4 L10.4 15.8 L11.4 17.4 M20.6 18.4 L21.6 16.8 L22.6 18.4" stroke={P.leafDeep} strokeWidth="1.05" />
        </g>
      );

    // 37. Harilik tatar (Buckwheat) — reddish stem, arrow-shaped leaf & clustered cream blossoms
    case 'tatar':
      return (
        <g>
          <path d="M15.4 27.8 C15.2 21.4 15.6 15.6 16.2 10.6" stroke={P.berry} strokeWidth="1.75" />
          <path d="M15.6 18 L20.4 13.4 M15.6 15.4 L11 11.4" stroke={P.berry} strokeWidth="1.25" />
          {/* Classic arrow/heart buckwheat leaf */}
          <path
            d="M15 22.8 C11 23.4 8.2 21.4 8.2 18.2 C10.6 17.2 13.4 18 15.4 20.6 Z"
            fill={P.leaf}
          />
          <path
            d="M16 20.4 C19.8 20.6 22.6 19 22.8 16 C20.4 15.2 17.8 16.4 15.8 18.6 Z"
            fill={P.leafBright}
          />
          {/* Clustered ivory-cream buckwheat flowers */}
          <circle cx="16.2" cy="7.4" r="2.4" fill={P.ivory} />
          <circle cx="13.4" cy="9.2" r="2" fill={P.cream} />
          <circle cx="19" cy="9.4" r="2" fill={P.cream} />
          <circle cx="10.4" cy="11.2" r="1.9" fill={P.ivory} />
          <circle cx="21.4" cy="12.6" r="1.9" fill={P.ivory} />
          <circle cx="16.2" cy="7.4" r="0.7" fill={P.rose} />
          <circle cx="10.4" cy="11.2" r="0.6" fill={P.rose} />
          <circle cx="21.4" cy="12.6" r="0.6" fill={P.rose} />
        </g>
      );

    // 38. Aedhernes — plump curved pea pod showing 3 sweet peas + curly vine tendril
    case 'hernes':
      return (
        <g>
          <path d="M10.8 4.4 C12.4 7.6 14 9.6 16.2 10.6" stroke={P.stem} strokeWidth="1.6" />
          <path d="M12.4 6.6 C14.6 4.4 17.8 5.4 16.8 7.8 C16.2 9 14.8 8.2 15.6 9.8" stroke={P.leaf} strokeWidth="1.25" />
          <ellipse cx="9.6" cy="8.2" rx="3.4" ry="2" transform="rotate(-24 9.6 8.2)" fill={P.sage} />
          {/* Curved pod */}
          <path
            d="M15.8 10.4 C22.2 11.4 25.8 17.4 23.6 24 C22 27.6 17 27.6 13.8 23.8 C11.4 20.8 12.6 14.4 15.8 10.4 Z"
            fill={P.leaf}
          />
          <path
            d="M16.2 12 C20.8 13.6 23.2 18.4 21.8 23.2 C20.8 25.4 18 25.6 15.8 23.2 C14.4 21 14.8 15.8 16.2 12 Z"
            fill={P.leafDeep}
            opacity="0.45"
          />
          {/* Three glowing round sweet peas */}
          <circle cx="16.6" cy="15.4" r="2.2" fill={P.leafBright} />
          <circle cx="19" cy="19.6" r="2.3" fill={P.leafBright} />
          <circle cx="20.4" cy="23.6" r="1.9" fill={P.leafBright} />
          <circle cx="16" cy="14.8" r="0.65" fill={P.ivory} opacity="0.65" />
          <circle cx="18.4" cy="19" r="0.65" fill={P.ivory} opacity="0.65" />
        </g>
      );

    // 39. Aeduba (Bush Bean) — twin slender curved French green beans + blossom
    case 'aeduba':
      return (
        <g>
          <path d="M16 4.6 L16 8.8" stroke={P.stem} strokeWidth="1.7" />
          <ellipse cx="12.2" cy="7.4" rx="3" ry="1.8" transform="rotate(-18 12.2 7.4)" fill={P.leaf} />
          <ellipse cx="19.8" cy="7.4" rx="3" ry="1.8" transform="rotate(18 19.8 7.4)" fill={P.leafBright} />
          {/* Two slender hanging green bean pods */}
          <path
            d="M14.8 9.2 C11.2 13.2 10.2 19.4 12.2 25.8 C12.6 27 13.8 27 14.2 25.8 C13.2 20.2 13.8 14.4 16.2 9.6 Z"
            fill={P.leaf}
          />
          <path
            d="M17.2 9.2 C20.8 13.4 21.6 19.6 19.4 26.2 C19 27.4 17.8 27.2 17.6 26 C18.8 20.2 18.2 14.4 15.8 9.6 Z"
            fill={P.leafBright}
          />
          <circle cx="16" cy="10.2" r="1.6" fill={P.ivory} />
        </g>
      );

    // 40. Põlduba (Fava Bean) — stout velvety broad-bean pod with prominent kidney bumps
    case 'polduba':
      return (
        <g>
          <path d="M11 6.2 L14.4 9.6" stroke={P.stem} strokeWidth="1.8" />
          {/* Thick velvety pod with bumpy silhouette */}
          <path
            d="M13.6 9.4 C17.6 8.2 20.8 11 20.4 14.4 C22.8 16.4 23 20.2 20.6 22.2 C21.8 25.2 19.2 28.2 15.8 27.2 C12.4 26.2 11.4 23 12.4 20.4 C10.4 18.4 10.4 14.6 12.4 12.8 C11.6 11.2 12.2 9.8 13.6 9.4 Z"
            fill={P.sage}
          />
          <path
            d="M15.8 10.8 C18.8 11.8 20.8 18.6 18.6 25.4"
            stroke={P.leafDeep}
            strokeWidth="1.2"
            opacity="0.55"
          />
          {/* Prominent broad beans inside */}
          <ellipse cx="15.8" cy="14" rx="2.7" ry="2.1" transform="rotate(-18 15.8 14)" fill={P.leaf} />
          <ellipse cx="16.6" cy="19" rx="2.9" ry="2.2" transform="rotate(-12 16.6 19)" fill={P.leaf} />
          <ellipse cx="16.4" cy="24" rx="2.6" ry="2" transform="rotate(-8 16.4 24)" fill={P.leaf} />
        </g>
      );

    // 41. Vürtsbasiilik — paired cupped glossy forest-green basil leaves
    case 'basiilik':
      return (
        <g>
          <path d="M16 27.8 L16 8.4" stroke={P.stem} strokeWidth="1.75" />
          {/* Lower pair */}
          <path d="M15.6 21.8 C10.4 23 6.8 19.8 8.2 16.2 C10.2 14.2 14.2 16.4 15.6 20 Z" fill={P.leafDeep} />
          <path d="M16.4 21.8 C21.6 23 25.2 19.8 23.8 16.2 C21.8 14.2 17.8 16.4 16.4 20 Z" fill={P.leaf} />
          {/* Upper cupped pair */}
          <path d="M15.6 15.2 C10.6 15.6 8 12.4 9.8 9.2 C12 7.6 14.8 10.2 15.6 13.6 Z" fill={P.leaf} />
          <path d="M16.4 15.2 C21.4 15.6 24 12.4 22.2 9.2 C20 7.6 17.2 10.2 16.4 13.6 Z" fill={P.leafBright} />
          {/* Apical bud */}
          <path d="M16 9.8 C14.2 7.4 14.6 5 16 4 C17.4 5 17.8 7.4 16 9.8 Z" fill={P.leafBright} />
          <path d="M14.8 19.6 L10.2 17.8 M17.2 19.6 L21.8 17.8" stroke={P.sagePale} strokeWidth="0.95" opacity="0.65" />
        </g>
      );

    // 42. Aedtill — feathery dill fronds rising to golden-ochre umbrella umbels
    case 'till':
      return (
        <g>
          <path d="M16 28 L16 11.4 M16 19.4 L10.6 13.2 M16 19.4 L21.4 13.2" stroke={P.leaf} strokeWidth="1.6" />
          {/* Feathery needle fronds */}
          <path
            d="M16 23.4 L11.4 21.2 M16 23.4 L20.6 21.2 M13.4 16.4 L9.2 16.8 M18.6 16.4 L22.8 16.8"
            stroke={P.sage}
            strokeWidth="1.2"
          />
          {/* Umbel spokes */}
          <path
            d="M16 11.4 L12.6 7.4 M16 11.4 L16 6.2 M16 11.4 L19.4 7.4 M10.6 13.2 L8 10.6 M10.6 13.2 L10.4 9.6 M21.4 13.2 L24 10.6 M21.4 13.2 L21.6 9.6"
            stroke={P.leafBright}
            strokeWidth="1.15"
          />
          {/* Golden-ochre dill umbel florets */}
          <circle cx="12.6" cy="7.2" r="1.45" fill={P.ochre} />
          <circle cx="16" cy="5.8" r="1.7" fill={P.ochre} />
          <circle cx="19.4" cy="7.2" r="1.45" fill={P.ochre} />
          <circle cx="8" cy="10.4" r="1.35" fill={P.ochreLight} />
          <circle cx="10.4" cy="9.4" r="1.3" fill={P.ochre} />
          <circle cx="21.6" cy="9.4" r="1.3" fill={P.ochre} />
          <circle cx="24" cy="10.4" r="1.35" fill={P.ochreLight} />
        </g>
      );

    // 43. Aedpetersell — branching stems with iconic flat tripartite serrated leaflets
    case 'petersell':
      return (
        <g>
          <path d="M16 27.6 L16 12.6 M16 21.2 L10.6 15.2 M16 21.2 L21.4 15.2" stroke={P.stem} strokeWidth="1.6" />
          {/* Left tripartite serrated leaflet */}
          <path d="M10.6 16 L6.8 13.4 L8.4 11.2 L10.6 12.4 L11 9.6 L13.4 11.4 L12.4 15 Z" fill={P.leaf} />
          {/* Right tripartite serrated leaflet */}
          <path d="M21.4 16 L25.2 13.4 L23.6 11.2 L21.4 12.4 L21 9.6 L18.6 11.4 L19.6 15 Z" fill={P.leafDeep} />
          {/* Top iconic tripartite parsley crown */}
          <path
            d="M16 13.2 L11.8 9.2 L13.8 7.2 L15.4 8.6 L16 4.6 L16.6 8.6 L18.2 7.2 L20.2 9.2 Z"
            fill={P.leafBright}
          />
          <path d="M16 12.4 L16 7.4" stroke={P.sagePale} strokeWidth="0.9" opacity="0.7" />
        </g>
      );

    // 44. Aedkoriander — rounded scalloped fan-like cilantro leaves & airy pale blossom
    case 'koriander':
      return (
        <g>
          <path d="M16 27.6 L16 11.6 M16 20.6 L10.8 15.8 M16 20.6 L21.2 15.8" stroke={P.leaf} strokeWidth="1.45" />
          {/* Rounded fan-shaped cilantro lobes */}
          <path d="M11 16.4 C7.4 16.2 6.4 12.6 8.8 10.6 C10.4 9.4 12.6 10.6 12.8 13.4 Z" fill={P.leafBright} />
          <path d="M21 16.4 C24.6 16.2 25.6 12.6 23.2 10.6 C21.6 9.4 19.4 10.6 19.2 13.4 Z" fill={P.leaf} />
          <path d="M16 14.4 C12.4 13.2 12.2 9.4 14.6 8.2 C16 7.4 16 7.4 17.4 8.2 C19.8 9.4 19.6 13.2 16 14.4 Z" fill={P.sage} />
          {/* Tiny white coriander flower buds on top */}
          <path d="M16 8.2 L14 5.2 M16 8.2 L18 5.2" stroke={P.sage} strokeWidth="1.05" />
          <circle cx="14" cy="5" r="1.25" fill={P.ivory} />
          <circle cx="18" cy="5" r="1.25" fill={P.ivory} />
          <circle cx="16" cy="4.4" r="1.15" fill={P.cream} />
        </g>
      );

    // 45. Piparmünt — upright stem with sharply quilted opposite mint leaves & lilac tip
    case 'piparmunt':
      return (
        <g>
          <path d="M16 28 L16 9.2" stroke={P.plum} strokeWidth="1.7" />
          {/* Lower opposite pointed leaves */}
          <path d="M15.4 22.8 C10.6 22.4 7.6 19.6 7.8 16.8 C10.8 16.4 13.8 18 15.4 20.8 Z" fill={P.leafDeep} />
          <path d="M16.6 22.8 C21.4 22.4 24.4 19.6 24.2 16.8 C21.2 16.4 18.2 18 16.6 20.8 Z" fill={P.leaf} />
          {/* Upper opposite pointed leaves */}
          <path d="M15.4 16.2 C11.4 15.6 9 13.2 9.4 10.8 C12 10.6 14.4 12.2 15.4 14.6 Z" fill={P.leaf} />
          <path d="M16.6 16.2 C20.6 15.6 23 13.2 22.6 10.8 C20 10.6 17.6 12.2 16.6 14.6 Z" fill={P.leafBright} />
          {/* Lilac mint flower tip */}
          <circle cx="16" cy="7.6" r="2.2" fill={P.lavender} />
          <circle cx="16" cy="5.2" r="1.5" fill={P.plumLight} />
          <path d="M14.4 20.8 L10 18.4 M17.6 20.8 L22 18.4" stroke={P.sagePale} strokeWidth="0.95" opacity="0.65" />
        </g>
      );

    // 46. Sidrunmeliss (Lemon Balm) — rounded heart-shaped warm-sage balm leaves with lemon-ochre touch
    case 'meliss':
      return (
        <g>
          <path d="M16 27.6 L16 9.6" stroke={P.stem} strokeWidth="1.6" />
          {/* Broad scalloped heart leaves */}
          <path d="M15.4 22.4 C9.8 23.6 6.8 19.6 8.4 15.6 C10.8 14 14.2 16.6 15.4 20.4 Z" fill={P.leafBright} />
          <path d="M16.6 22.4 C22.2 23.6 25.2 19.6 23.6 15.6 C21.2 14 17.8 16.6 16.6 20.4 Z" fill={P.sage} />
          <path d="M16 14.6 C11.6 14.2 10.8 9.2 16 5.6 C21.2 9.2 20.4 14.2 16 14.6 Z" fill={P.leafBright} />
          {/* Subtle citrus-ochre sunlit highlights */}
          <path d="M16 13.4 L16 7.8 M16 11 L13.8 9.6 M16 11 L18.2 9.6" stroke={P.ochreLight} strokeWidth="1.15" opacity="0.85" />
          <circle cx="10.4" cy="18.4" r="1.2" fill={P.ochreLight} opacity="0.55" />
        </g>
      );

    // 47. Aed-liivatee (Tüümian) — woody branching twigs dotted with tiny oval thyme leaves & blush buds
    case 'tuumian':
      return (
        <g>
          <path d="M16 27.6 L16 7.4 M16 21.8 L10.2 13.4 M16 20.4 L21.8 12.6" stroke={P.soil} strokeWidth="1.5" />
          {/* Tiny paired thyme leaflets */}
          <ellipse cx="13.8" cy="17.8" rx="1.8" ry="1.1" transform="rotate(-30 13.8 17.8)" fill={P.leaf} />
          <ellipse cx="18.2" cy="17.8" rx="1.8" ry="1.1" transform="rotate(30 18.2 17.8)" fill={P.leafBright} />
          <ellipse cx="14" cy="13.2" rx="1.7" ry="1" transform="rotate(-30 14 13.2)" fill={P.sage} />
          <ellipse cx="18" cy="13.2" rx="1.7" ry="1" transform="rotate(30 18 13.2)" fill={P.leaf} />
          <ellipse cx="11.2" cy="17.4" rx="1.7" ry="1" transform="rotate(-50 11.2 17.4)" fill={P.leafDeep} />
          <ellipse cx="20.8" cy="16.8" rx="1.7" ry="1" transform="rotate(50 20.8 16.8)" fill={P.leaf} />
          <ellipse cx="9.6" cy="14.2" rx="1.6" ry="1" transform="rotate(-40 9.6 14.2)" fill={P.sage} />
          <ellipse cx="22.4" cy="13.6" rx="1.6" ry="1" transform="rotate(40 22.4 13.6)" fill={P.sage} />
          {/* Tiny blush thyme flower tips */}
          <circle cx="16" cy="6.6" r="1.7" fill={P.rose} />
          <circle cx="9.8" cy="12" r="1.4" fill={P.plumLight} />
          <circle cx="22.2" cy="11.6" r="1.4" fill={P.rose} />
        </g>
      );

    // 48. Harilik rosmariin — upright woody sprig packed with crisp silver-sage needles
    case 'rosmariin':
      return (
        <g>
          <path d="M16 28 L16 5.6" stroke={P.soil} strokeWidth="1.8" />
          {/* Crisply angled pine-like rosemary needles */}
          <path
            d="M15.6 24 L10.2 19.6 M16.4 24 L21.8 19.6 M15.6 20 L9.4 15.2 M16.4 20 L22.6 15.2 M15.6 16 L9.8 11.4 M16.4 16 L22.2 11.4 M15.6 12 L11 8 M16.4 12 L21 8 M15.8 8.4 L13.4 5.2 M16.2 8.4 L18.6 5.2"
            stroke={P.blueGreen}
            strokeWidth="2"
          />
          <path
            d="M15.6 22 L11.4 18.6 M16.4 18 L21.2 14.2 M15.6 14 L11 10.4 M16.4 10 L20 6.8"
            stroke={P.sagePale}
            strokeWidth="1.05"
            opacity="0.85"
          />
        </g>
      );

    // 49. Aedsalvei — elongated velvety silvery-sage lance leaves & violet flower spire
    case 'salvei':
      return (
        <g>
          <path d="M16 27.6 L16 10.8" stroke={P.sage} strokeWidth="1.6" />
          {/* Elongated silvery-sage lance leaves */}
          <path d="M15.2 23.4 C10.4 22.8 6.8 18.8 7.6 14.6 C10.8 14.8 14 17.8 15.4 21.8 Z" fill={P.sage} />
          <path d="M16.8 23.4 C21.6 22.8 25.2 18.8 24.4 14.6 C21.2 14.8 18 17.8 16.6 21.8 Z" fill={P.blueGreen} />
          <path d="M15.4 17.4 C11.6 15.6 9.8 11.8 11.4 8.8 C13.8 10 15.2 13 15.6 16 Z" fill={P.sagePale} />
          <path d="M16.6 17.4 C20.4 15.6 22.2 11.8 20.6 8.8 C18.2 10 16.8 13 16.4 16 Z" fill={P.sage} />
          {/* Violet sage flower spire */}
          <ellipse cx="16" cy="7.2" rx="1.8" ry="3.2" fill={P.lavender} />
          <circle cx="16" cy="10.4" r="1.4" fill={P.plumLight} />
        </g>
      );

    // 50. Harilik pune (Oregano) — arched herb stem with rounded opposite leaves & mauve bracts
    case 'oregano':
      return (
        <g>
          <path d="M15.2 27.6 C15.2 21.2 15.8 15.2 16.8 9.8" stroke={P.soil} strokeWidth="1.6" />
          <ellipse cx="11.6" cy="21.6" rx="3.4" ry="2.2" transform="rotate(-18 11.6 21.6)" fill={P.leaf} />
          <ellipse cx="19.6" cy="21.2" rx="3.4" ry="2.2" transform="rotate(18 19.6 21.2)" fill={P.leafDeep} />
          <ellipse cx="12.4" cy="15.8" rx="3.1" ry="2" transform="rotate(-15 12.4 15.8)" fill={P.leafBright} />
          <ellipse cx="20.2" cy="15.4" rx="3.1" ry="2" transform="rotate(15 20.2 15.4)" fill={P.leaf} />
          {/* Rosy-mauve oregano bract clusters */}
          <circle cx="16.8" cy="7.2" r="2.6" fill={P.plumLight} />
          <circle cx="13.8" cy="9.2" r="2" fill={P.rose} />
          <circle cx="19.8" cy="9.4" r="2" fill={P.lavender} />
        </g>
      );

    // 51. Tähklavendel — trio of silvery-sage stems topped with tiered dusty-lavender spikes
    case 'lavendel':
      return (
        <g>
          <path d="M16 28 L16 14 M15.2 28 L10.2 16 M16.8 28 L21.8 16.4" stroke={P.sage} strokeWidth="1.5" />
          {/* Tiered lavender blossom spikes */}
          <ellipse cx="16" cy="12" rx="2.1" ry="1.8" fill={P.lavender} />
          <ellipse cx="16" cy="9" rx="2" ry="1.8" fill={P.plumLight} />
          <ellipse cx="16" cy="6" rx="1.6" ry="1.7" fill={P.lavender} />

          <ellipse cx="9.8" cy="14.2" rx="1.8" ry="1.6" transform="rotate(-18 9.8 14.2)" fill={P.lavender} />
          <ellipse cx="8.8" cy="11.2" rx="1.6" ry="1.6" transform="rotate(-18 8.8 11.2)" fill={P.plumLight} />
          <ellipse cx="8" cy="8.6" rx="1.3" ry="1.4" transform="rotate(-18 8 8.6)" fill={P.lavender} />

          <ellipse cx="22.2" cy="14.6" rx="1.8" ry="1.6" transform="rotate(18 22.2 14.6)" fill={P.lavender} />
          <ellipse cx="23.2" cy="11.6" rx="1.6" ry="1.6" transform="rotate(18 23.2 11.6)" fill={P.plumLight} />
          <ellipse cx="24" cy="9" rx="1.3" ry="1.4" transform="rotate(18 24 9)" fill={P.lavender} />
        </g>
      );

    // 52. Harilik iisop (Hyssop) — narrow lance leaves crowned by rich indigo-slate blossom whorl
    case 'iisop':
      return (
        <g>
          <path d="M16 27.8 L16 8.2" stroke={P.stem} strokeWidth="1.6" />
          {/* Narrow opposite hyssop leaves */}
          <path d="M15.4 23.8 L9.6 20.6 M16.6 23.8 L22.4 20.6 M15.4 19.6 L10.2 16.6 M16.6 19.6 L21.8 16.6" stroke={P.leaf} strokeWidth="2.1" />
          {/* Deep indigo-blue floral spire */}
          <ellipse cx="14.4" cy="13.4" rx="2.4" ry="1.6" fill={P.indigo} />
          <ellipse cx="17.8" cy="12.6" rx="2.3" ry="1.6" fill={P.sky} />
          <ellipse cx="14.4" cy="9.8" rx="2.2" ry="1.6" fill={P.sky} />
          <ellipse cx="17.6" cy="9.2" rx="2.1" ry="1.5" fill={P.indigo} />
          <circle cx="16" cy="6.2" r="2.1" fill={P.indigo} />
        </g>
      );

    // 53. Pak-choi — spoon-shaped creamy-ivory crisp petioles fanning into deep-green leaves
    case 'pakchoi':
      return (
        <g>
          {/* Deep green upper spoon leaves */}
          <path d="M13.6 15.4 C9 14.8 6.4 11.2 8.2 7.8 C10.4 5.8 13.6 8.4 14.6 13.8 Z" fill={P.leaf} />
          <path d="M18.4 15.4 C23 14.8 25.6 11.2 23.8 7.8 C21.6 5.8 18.4 8.4 17.4 13.8 Z" fill={P.leafDeep} />
          <path d="M16 14.2 C12.4 12.4 11.8 7.6 16 4.8 C20.2 7.6 19.6 12.4 16 14.2 Z" fill={P.leafBright} />
          {/* Crisp ivory bulbous petioles */}
          <path
            d="M11 14.6 C9.6 19.4 11.2 25.6 13.4 27.6 L18.6 27.6 C20.8 25.6 22.4 19.4 21 14.6 C19 16 17.6 16.4 16 16.4 C14.4 16.4 13 16 11 14.6 Z"
            fill={P.ivory}
          />
          <path d="M14.2 15.4 C13.8 19.8 14 24.4 14.8 27.2 M17.8 15.4 C18.2 19.8 18 24.4 17.2 27.2" stroke={P.sagePale} strokeWidth="1.2" />
        </g>
      );

    // 54. Mizuna — graceful feathery deeply-serrated Japanese mustard rosette
    case 'mizuna':
      return (
        <g>
          <path d="M16 27.6 L16 8.4 M15.6 26.8 L10.2 12.4 M16.4 26.8 L21.8 12.4" stroke={P.sagePale} strokeWidth="1.7" />
          {/* Feathery serrated mustard fronds */}
          <path d="M15.4 20.6 L9 17.4 L11.4 15.8 L7.6 12.6 L11.6 12.2 L9.6 8.6 L14.4 11.4 Z" fill={P.leaf} />
          <path d="M16.6 20.6 L23 17.4 L20.6 15.8 L24.4 12.6 L20.4 12.2 L22.4 8.6 L17.6 11.4 Z" fill={P.leafDeep} />
          <path d="M16 15.4 L12.4 10.8 L14.8 10 L13.8 6.4 L16 8.2 L18.2 6.4 L17.2 10 L19.6 10.8 Z" fill={P.leafBright} />
        </g>
      );

    // 55. Varemerohi (Comfrey) — broad textured lance leaves & drooping violet-bellflower cluster
    case 'varemerohi':
      return (
        <g>
          <path d="M15.4 27.8 C15.2 20 15.4 13.8 18.8 9.2" stroke={P.stem} strokeWidth="1.7" />
          {/* Broad veined comfrey leaves */}
          <path d="M15 24.4 C9.6 23.8 6.6 19.2 8.2 14.4 C11.4 15 14.2 18.6 15.2 22.8 Z" fill={P.leafDeep} />
          <path d="M15.6 23.8 C20.8 23.4 24.2 19.4 23 15 C19.8 15.4 17 18.6 15.6 22.4 Z" fill={P.leaf} />
          {/* Curled scorpioid bellflowers */}
          <path d="M18.8 9.2 C21.2 7.2 23.6 8.4 23.4 11.2" stroke={P.stem} strokeWidth="1.35" fill="none" />
          <ellipse cx="18.2" cy="11.2" rx="1.8" ry="2.6" fill={P.lavender} />
          <ellipse cx="21.4" cy="11.4" rx="1.7" ry="2.5" fill={P.plum} />
          <ellipse cx="23.4" cy="13.4" rx="1.5" ry="2.2" fill={P.plumLight} />
        </g>
      );

    // 56. Leeskputk (Lovage) — stately hollow green stem with bold celery-like glossy diamond leaves
    case 'leeskputk':
      return (
        <g>
          <path d="M16 28 L16 8.2 M16 20.6 L10.6 14.8 M16 20.6 L21.4 14.8" stroke={P.leafBright} strokeWidth="2.1" />
          <path d="M10.8 16.4 L6.8 12.2 L10.2 9.2 L13.4 12.8 Z" fill={P.leaf} />
          <path d="M21.2 16.4 L25.2 12.2 L21.8 9.2 L18.6 12.8 Z" fill={P.leafDeep} />
          <path d="M16 13.6 L11.4 8.2 L16 4.4 L20.6 8.2 Z" fill={P.leafBright} />
          <path d="M16 12.6 L16 6.4" stroke={P.sagePale} strokeWidth="1" opacity="0.7" />
        </g>
      );

    // 57. Kikkaputk (Garden Angelica) — stout ribbed stem crowned by dramatic spherical chartreuse umbel
    case 'kikkaputk':
      return (
        <g>
          <path d="M16 28 L16 12.8" stroke={P.stem} strokeWidth="2.3" />
          <path d="M15.4 23.6 C10.8 22.8 8.4 20.2 8.8 17.6 C11.8 17.8 14.2 19.6 15.6 22.2 Z" fill={P.leaf} />
          <path d="M16.6 23.6 C21.2 22.8 23.6 20.2 23.2 17.6 C20.2 17.8 17.8 19.6 16.4 22.2 Z" fill={P.leafDeep} />
          {/* Architectural spherical chartreuse flower umbel */}
          <circle cx="16" cy="10.4" r="5.6" fill={P.sagePale} />
          <circle cx="13.4" cy="8.8" r="2.2" fill={P.leafBright} />
          <circle cx="18.6" cy="8.8" r="2.2" fill={P.sage} />
          <circle cx="16" cy="6.4" r="2.1" fill={P.ochreLight} />
          <circle cx="16" cy="12.2" r="2.2" fill={P.leafBright} />
        </g>
      );

    // 58. Kassimünt (Catnip) — soft silver-sage scalloped heart leaves with pale lavender flower whorl
    case 'kassimunt':
      return (
        <g>
          <path d="M16 28 L16 9.8" stroke={P.sage} strokeWidth="1.6" />
          <path d="M15.4 23.2 C10.4 23.4 7.8 20.2 8.8 16.8 C11.6 16.2 14.2 18.4 15.4 21.6 Z" fill={P.sage} />
          <path d="M16.6 23.2 C21.6 23.4 24.2 20.2 23.2 16.8 C20.4 16.2 17.8 18.4 16.6 21.6 Z" fill={P.blueGreen} />
          <path d="M15.4 16.8 C11.6 16.4 9.8 14 10.6 11.6 C12.8 11.6 14.6 13.4 15.4 15.4 Z" fill={P.sagePale} />
          <path d="M16.6 16.8 C20.4 16.4 22.2 14 21.4 11.6 C19.2 11.6 17.4 13.4 16.6 15.4 Z" fill={P.sage} />
          {/* Soft lilac-ivory flower tip */}
          <circle cx="16" cy="8.6" r="2.5" fill={P.ivory} />
          <circle cx="14.6" cy="6.6" r="1.5" fill={P.lavender} />
          <circle cx="17.4" cy="6.6" r="1.5" fill={P.lavender} />
          <circle cx="16" cy="5.2" r="1.4" fill={P.plumLight} />
        </g>
      );

    // 59. Apteegitill (Medicinal Fennel) — feathery blue-green fronds & golden seed umbel over pale bulb base
    case 'apteegitill':
      return (
        <g>
          {/* Subtle pale fennel base */}
          <ellipse cx="16" cy="24.6" rx="4.2" ry="3.2" fill={P.cream} />
          <path d="M16 22.2 L16 8.2 M16 17.2 L10.2 11.8 M16 17.2 L21.8 11.8" stroke={P.blueGreen} strokeWidth="1.5" />
          {/* Feathery fronds */}
          <path d="M12.6 14.2 L8.8 14.4 M19.4 14.2 L23.2 14.4 M13.4 19.2 L9.4 18.6 M18.6 19.2 L22.6 18.6" stroke={P.sage} strokeWidth="1.2" />
          {/* Golden fennel seed umbels */}
          <circle cx="16" cy="6.8" r="2.2" fill={P.ochre} />
          <circle cx="10.2" cy="10.8" r="1.8" fill={P.amber} />
          <circle cx="21.8" cy="10.8" r="1.8" fill={P.amber} />
          <circle cx="13.2" cy="8.2" r="1.3" fill={P.ochreLight} />
          <circle cx="18.8" cy="8.2" r="1.3" fill={P.ochreLight} />
        </g>
      );

    default:
      return null;
  }
}

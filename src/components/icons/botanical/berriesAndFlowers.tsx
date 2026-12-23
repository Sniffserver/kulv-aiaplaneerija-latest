import React from 'react';
import { BOTANICAL_PALETTE as P, type PlantLogoKey } from './palette';

/**
 * Group E (Berries & Orchard Fruit — 14 crops) &
 * Group F (Companion Flowers — 6 crops + General Sprout)
 * Flat botanical illustrations in warm earthy tones on a 32x32 grid.
 */
export function renderBerriesOrFlowersLogo(key: PlantLogoKey): React.ReactNode | null {
  switch (key) {
    // 53. Aedmaasikas — plump heart-shaped crimson garden strawberry with golden seeds
    case 'maasikas':
      return (
        <g>
          <path d="M16 9.8 L16 4.8" stroke={P.stem} strokeWidth="1.8" />
          <path
            d="M10.2 10.6 C7.6 13.8 9.2 21.8 15.2 27 C15.7 27.5 16.3 27.5 16.8 27 C22.8 21.8 24.4 13.8 21.8 10.6 C19.2 11.4 12.8 11.4 10.2 10.6 Z"
            fill={P.berry}
          />
          <path
            d="M19.8 11.2 C22.2 13.8 21.6 20.6 16.8 26.8 C22.2 22 24 14.4 21.8 10.8 Z"
            fill={P.berryDeep}
            opacity="0.45"
          />
          {/* Leafy calyx crown */}
          <path
            d="M16 9.2 L10.2 8.8 L12.8 11.4 L9.6 13 L14.4 12 L16 14 L17.6 12 L22.4 13 L19.2 11.4 L21.8 8.8 Z"
            fill={P.leaf}
          />
          {/* Golden achenes */}
          <circle cx="13" cy="15.4" r="0.85" fill={P.ochreLight} />
          <circle cx="16" cy="16" r="0.85" fill={P.ochreLight} />
          <circle cx="19" cy="15.4" r="0.85" fill={P.ochreLight} />
          <circle cx="14.2" cy="19.6" r="0.85" fill={P.ochreLight} />
          <circle cx="17.8" cy="19.6" r="0.85" fill={P.ochreLight} />
          <circle cx="16" cy="23.4" r="0.85" fill={P.ochreLight} />
        </g>
      );

    // 54. Metsmaasikas — woodland sprig with two petite pointed ruby berries & white blossom
    case 'metsmaasikas':
      return (
        <g>
          <path
            d="M16 26.8 L16 13.2 M16 17.8 L10.8 12.6 M16 16.6 L21.8 12.8"
            stroke={P.stem}
            strokeWidth="1.45"
          />
          {/* Woodland trifoliate leaf */}
          <ellipse cx="12.2" cy="22.8" rx="3.4" ry="2.2" transform="rotate(-24 12.2 22.8)" fill={P.leaf} />
          <ellipse cx="19.8" cy="22.8" rx="3.4" ry="2.2" transform="rotate(24 19.8 22.8)" fill={P.leafBright} />
          {/* Petite hanging wild berries */}
          <path d="M8.6 13.4 C7.4 15.6 8.4 18.8 10.6 20.6 C12.8 18.8 13.8 15.6 12.6 13.4 Z" fill={P.berry} />
          <path d="M8.8 13.4 L10.6 14.8 L12.4 13.4 L10.6 12.2 Z" fill={P.leaf} />
          <path d="M20 14.4 C19 16.2 19.8 19 21.8 20.4 C23.8 19 24.6 16.2 23.6 14.4 Z" fill={P.berry} />
          <path d="M20.2 14.4 L21.8 15.6 L23.4 14.4 L21.8 13.2 Z" fill={P.leaf} />
          {/* Tiny 5-petal white wild strawberry blossom */}
          <circle cx="16" cy="6.2" r="1.8" fill={P.ivory} />
          <circle cx="13.8" cy="8.2" r="1.8" fill={P.ivory} />
          <circle cx="18.2" cy="8.2" r="1.8" fill={P.ivory} />
          <circle cx="14.6" cy="10.4" r="1.7" fill={P.ivory} />
          <circle cx="17.4" cy="10.4" r="1.7" fill={P.ivory} />
          <circle cx="16" cy="8.6" r="1.5" fill={P.ochre} />
        </g>
      );

    // 55. Harilik vaarikas — clustered rose-crimson drupelets with serrated green calyx
    case 'vaarikas':
      return (
        <g>
          <path d="M16 9 L16 4.8" stroke={P.stem} strokeWidth="1.75" />
          <path d="M10.4 9.6 L16 11.4 L21.6 9.6 L19.4 7.8 L16 9.2 L12.6 7.8 Z" fill={P.leaf} />
          {/* Layered drupelet dome */}
          <circle cx="11.6" cy="13.8" r="2.8" fill={P.berry} />
          <circle cx="16" cy="13.2" r="2.9" fill={P.rose} />
          <circle cx="20.4" cy="13.8" r="2.8" fill={P.berryDeep} />
          <circle cx="10.8" cy="18" r="2.8" fill={P.berry} />
          <circle cx="14.6" cy="17.8" r="2.9" fill={P.berry} />
          <circle cx="18.2" cy="17.8" r="2.9" fill={P.berryDeep} />
          <circle cx="21.2" cy="18" r="2.6" fill={P.berryDeep} />
          <circle cx="13" cy="22" r="2.7" fill={P.berry} />
          <circle cx="16.4" cy="22.4" r="2.8" fill={P.berry} />
          <circle cx="19.2" cy="21.8" r="2.6" fill={P.berryDeep} />
          <circle cx="16" cy="25.2" r="2.5" fill={P.berry} />
          <circle cx="14" cy="17" r="0.7" fill={P.ivory} opacity="0.45" />
          <circle cx="15.8" cy="12.6" r="0.7" fill={P.ivory} opacity="0.45" />
        </g>
      );

    // 56. Must sõstar — drooping raceme of glossy blackcurrants under 3-lobed currant leaf
    case 'mustsorstar':
      return (
        <g>
          {/* Classic 3-lobed currant leaf */}
          <path
            d="M15.8 11.8 C11.4 11.6 8.2 9.4 8.6 6.2 L12.2 7.2 L13.8 4.2 L16.4 6.6 L19.8 4.8 L20.4 8.2 C22.8 8.8 23.2 11.4 19.6 12 Z"
            fill={P.leaf}
          />
          <path d="M16 11.4 C15.2 16 15.8 20.6 17.6 25.2" stroke={P.stem} strokeWidth="1.4" />
          {/* Glossy dark plum-indigo blackcurrants */}
          <circle cx="12.8" cy="15.6" r="3.1" fill={P.indigoDeep} />
          <circle cx="18.8" cy="16.4" r="3.1" fill={P.plumDeep} />
          <circle cx="14.2" cy="21" r="3.2" fill={P.indigoDeep} />
          <circle cx="20" cy="21.6" r="2.8" fill={P.plumDeep} />
          <circle cx="17.2" cy="25.6" r="2.6" fill={P.indigoDeep} />
          <circle cx="11.8" cy="14.6" r="0.85" fill={P.ivory} opacity="0.55" />
          <circle cx="13.2" cy="20" r="0.85" fill={P.ivory} opacity="0.55" />
          <circle cx="18" cy="15.4" r="0.75" fill={P.ivory} opacity="0.45" />
        </g>
      );

    // 57. Punane sõstar — airy cascading translucent coral-red currant cluster
    case 'punanesorstar':
      return (
        <g>
          <path d="M10.4 5.4 C14.6 7.4 17.8 12.2 19.6 24.4" stroke={P.stem} strokeWidth="1.4" />
          <ellipse cx="14.8" cy="7.2" rx="3.4" ry="2" transform="rotate(-12 14.8 7.2)" fill={P.leafBright} />
          {/* Translucent redcurrants */}
          <circle cx="12.2" cy="12.2" r="2.9" fill={P.berry} />
          <circle cx="18.2" cy="13" r="2.9" fill={P.berry} />
          <circle cx="13.6" cy="17.4" r="3" fill={P.terra} />
          <circle cx="19.6" cy="18.2" r="2.8" fill={P.berry} />
          <circle cx="15.8" cy="22.4" r="2.7" fill={P.berry} />
          <circle cx="19.6" cy="25.4" r="2.4" fill={P.berryDeep} />
          <circle cx="11.4" cy="11.4" r="0.9" fill={P.ivory} opacity="0.65" />
          <circle cx="12.8" cy="16.6" r="0.9" fill={P.ivory} opacity="0.65" />
          <circle cx="17.4" cy="12.2" r="0.85" fill={P.ivory} opacity="0.6" />
        </g>
      );

    // 58. Karusmari (Tikker) — twin oval veined sage-gold gooseberries on twig
    case 'karusmari':
      return (
        <g>
          <path d="M7.2 7.6 L24.8 7.6 M12.2 7.6 L11.8 13.4 M19.6 7.6 L20.2 14.4" stroke={P.soil} strokeWidth="1.6" />
          <path d="M15.8 7.6 L14.2 5 M15.8 7.6 L18 5.2" stroke={P.leaf} strokeWidth="1.4" />
          {/* Left gooseberry */}
          <ellipse cx="11.8" cy="19.4" rx="5.2" ry="6.2" fill={P.sagePale} />
          <path d="M11.8 13.4 L11.8 25.4 M9.4 14.4 C8.4 18 8.4 21 9.4 24.4 M14.2 14.4 C15.2 18 15.2 21 14.2 24.4" stroke={P.leaf} strokeWidth="0.95" opacity="0.65" />
          <path d="M11 25.6 L12.6 25.6 L11.8 27 Z" fill={P.soil} />
          {/* Right gooseberry */}
          <ellipse cx="20.4" cy="20.2" rx="4.8" ry="5.6" fill={P.ochreLight} />
          <path d="M20.4 14.8 L20.4 25.6 M18.4 15.6 C17.6 18.8 17.6 21.6 18.4 24.6 M22.4 15.6 C23.2 18.8 23.2 21.6 22.4 24.6" stroke={P.leafBright} strokeWidth="0.95" opacity="0.65" />
          <path d="M19.6 25.8 L21.2 25.8 L20.4 27.2 Z" fill={P.soil} />
        </g>
      );

    // 59. Aedmustikas — dusty slate-indigo blueberries with 5-point star crowns & oval leaves
    case 'mustikas':
      return (
        <g>
          {/* Oval blueberry leaves */}
          <path d="M15.6 12.6 C11 10.6 8.4 7.6 9.8 5.2 C12.8 5.2 15.4 7.8 16 11.4 Z" fill={P.leaf} />
          <path d="M16.4 12.6 C21 10.6 23.6 7.6 22.2 5.2 C19.2 5.2 16.6 7.8 16 11.4 Z" fill={P.leafBright} />
          {/* Three plump dusty blueberries */}
          <circle cx="11.6" cy="18.2" r="4.8" fill={P.indigo} />
          <circle cx="20.4" cy="18.6" r="4.6" fill={P.indigoDeep} />
          <circle cx="16" cy="22.4" r="5" fill={P.indigo} />
          {/* Soft bloom highlights */}
          <circle cx="10.2" cy="16.8" r="1.3" fill={P.sky} opacity="0.7" />
          <circle cx="14.4" cy="21" r="1.4" fill={P.sky} opacity="0.7" />
          {/* Star crowns */}
          <circle cx="16" cy="24.2" r="1.2" fill={P.indigoDeep} />
          <circle cx="20.8" cy="20" r="1" fill={P.plumDeep} />
        </g>
      );

    // 60. Viinapuu — triangular cluster of mulberry-plum grapes beneath lobed leaf & tendril
    case 'viinapuu':
      return (
        <g>
          <path d="M16 4.4 L16 10.2 M16 6.8 C19.4 5.2 22.4 6.2 21.6 8.6" stroke={P.stem} strokeWidth="1.5" />
          <path d="M9.6 8.8 C10.4 5.6 13.6 5.4 15.6 8.4 L12.4 10.8 Z" fill={P.leaf} />
          {/* Grape cluster pyramid */}
          <circle cx="11.4" cy="13.4" r="2.8" fill={P.plum} />
          <circle cx="16" cy="13" r="2.8" fill={P.plumLight} />
          <circle cx="20.6" cy="13.4" r="2.8" fill={P.plumDeep} />
          <circle cx="12.8" cy="17.8" r="2.8" fill={P.plumDeep} />
          <circle cx="17.2" cy="17.8" r="2.8" fill={P.plum} />
          <circle cx="20" cy="17.8" r="2.4" fill={P.plumDeep} />
          <circle cx="14.4" cy="22" r="2.7" fill={P.plum} />
          <circle cx="18" cy="22" r="2.6" fill={P.plumDeep} />
          <circle cx="16.2" cy="25.6" r="2.5" fill={P.plum} />
          <circle cx="15.2" cy="12.2" r="0.75" fill={P.ivory} opacity="0.5" />
          <circle cx="16.4" cy="17" r="0.75" fill={P.ivory} opacity="0.45" />
        </g>
      );

    // 61. Harilik astelpaju — woody twig hugged by amber-orange sea buckthorn berries & narrow silver leaves
    case 'astelpaju':
      return (
        <g>
          <path d="M7.6 25.4 L24.6 7.4" stroke={P.soil} strokeWidth="2.1" />
          {/* Narrow silvery-sage willow-like leaves */}
          <ellipse cx="11.2" cy="15.2" rx="1.5" ry="4.4" transform="rotate(-24 11.2 15.2)" fill={P.sage} />
          <ellipse cx="16.4" cy="10.4" rx="1.4" ry="4.2" transform="rotate(-18 16.4 10.4)" fill={P.sagePale} />
          <ellipse cx="21.4" cy="16.8" rx="1.5" ry="4.4" transform="rotate(64 21.4 16.8)" fill={P.sage} />
          <ellipse cx="16.8" cy="22" rx="1.4" ry="4" transform="rotate(58 16.8 22)" fill={P.blueGreen} />
          {/* Dense glowing amber-orange berries along the branch */}
          <circle cx="12.2" cy="20.4" r="2.3" fill={P.terra} />
          <circle cx="15.4" cy="19.6" r="2.4" fill={P.ochre} />
          <circle cx="15.2" cy="16" r="2.4" fill={P.terra} />
          <circle cx="18.6" cy="15.6" r="2.3" fill={P.ochre} />
          <circle cx="18.8" cy="12" r="2.3" fill={P.terra} />
          <circle cx="21.8" cy="11.8" r="2.2" fill={P.ochre} />
          <circle cx="14.6" cy="15.4" r="0.65" fill={P.ivory} opacity="0.65" />
          <circle cx="18.2" cy="11.4" r="0.65" fill={P.ivory} opacity="0.65" />
        </g>
      );

    // 62. Must aroonia — flat corymb umbel of dark glossy aronia berries on reddish stalks
    case 'aroonia':
      return (
        <g>
          {/* Glossy oval serrated leaf */}
          <path d="M16.4 14.8 C19.8 11.2 23.6 7.8 24.4 5.4 C20.4 5.2 16.6 8.4 15.4 13.4 Z" fill={P.leaf} />
          <path d="M16.2 13.4 L22.2 7.4" stroke={P.sagePale} strokeWidth="0.95" opacity="0.65" />
          {/* Reddish corymb branching stalks */}
          <path
            d="M15.4 12.2 L10.2 18.4 M15.4 12.2 L14.4 20.6 M15.4 12.2 L18.8 20.4 M15.4 12.2 L22 18.6"
            stroke={P.berry}
            strokeWidth="1.3"
          />
          {/* Flat cluster of dark purple-black chokeberries */}
          <circle cx="9.8" cy="19.8" r="3" fill={P.plumDeep} />
          <circle cx="14.2" cy="22.4" r="3.2" fill={P.indigoDeep} />
          <circle cx="19.2" cy="22.2" r="3.1" fill={P.plumDeep} />
          <circle cx="22.4" cy="19.8" r="2.8" fill={P.indigoDeep} />
          <circle cx="16.6" cy="25.2" r="2.8" fill={P.plumDeep} />
          <circle cx="13.2" cy="21.4" r="0.85" fill={P.ivory} opacity="0.55" />
          <circle cx="18.4" cy="21.2" r="0.8" fill={P.ivory} opacity="0.5" />
        </g>
      );

    // 63. Söödav kuslapuu (Honeyberry) — signature elongated teardrop dusty-blue haskap berries
    case 'kuslapuu':
      return (
        <g>
          <path d="M16 5.4 L16 12.4 M16 10.6 L11.4 14 M16 10.6 L20.6 14" stroke={P.stem} strokeWidth="1.5" />
          {/* Opposite oval leaves */}
          <ellipse cx="10.4" cy="9.4" rx="4" ry="2.2" transform="rotate(-18 10.4 9.4)" fill={P.leaf} />
          <ellipse cx="21.6" cy="9.4" rx="4" ry="2.2" transform="rotate(18 21.6 9.4)" fill={P.leafBright} />
          {/* Elongated cylindrical dusty-blue honeyberries */}
          <path
            d="M9.6 14.4 C7.4 16.4 7.6 22.8 10.6 26.2 C12.4 27.4 14.4 25.8 14.8 22.6 C15.2 19 13.8 15 11.4 14 Z"
            fill={P.indigo}
          />
          <path
            d="M22.4 14.4 C24.6 16.4 24.4 22.8 21.4 26.2 C19.6 27.4 17.6 25.8 17.2 22.6 C16.8 19 18.2 15 20.6 14 Z"
            fill={P.indigoDeep}
          />
          <path d="M10.4 16.8 C9.8 19.4 10 21.8 10.8 23.6" stroke={P.sky} strokeWidth="1.4" opacity="0.75" />
          <path d="M20.2 16.8 C19.8 19.4 20 21.8 20.6 23.4" stroke={P.sky} strokeWidth="1.2" opacity="0.6" />
        </g>
      );

    // 64. Õunapuu — classic warm crimson & ochre-blushed heirloom orchard apple
    case 'ounapuu':
      return (
        <g>
          <path d="M16 10.4 C16 7.4 17 5.4 18.6 4.4" stroke={P.soilDeep} strokeWidth="2" />
          <path d="M16.8 8.4 C19.4 5.8 22.8 5.6 23.6 7.8 C22.2 10.2 19 10.4 16.8 8.4 Z" fill={P.leaf} />
          {/* Plump apple body */}
          <path
            d="M16 10.8 C13.2 9.4 8.2 10.6 7.4 16.4 C6.6 22 10.2 27.4 14.2 27.4 C15.2 27.4 15.6 26.8 16 26.8 C16.4 26.8 16.8 27.4 17.8 27.4 C21.8 27.4 25.4 22 24.6 16.4 C23.8 10.6 18.8 9.4 16 10.8 Z"
            fill={P.berry}
          />
          {/* Warm ochre orchard blush */}
          <path
            d="M9.8 12.6 C8.4 15 8.4 19.6 10.2 23.2 C11.8 21.8 12.8 18.4 12.6 14.8 C12.4 13.4 11.2 12.4 9.8 12.6 Z"
            fill={P.ochre}
            opacity="0.5"
          />
          <path d="M10.8 14.8 C10.4 16.4 10.4 18.2 10.8 19.6" stroke={P.ivory} strokeWidth="1.5" opacity="0.55" />
        </g>
      );

    // 65. Ploomipuu — oval dusty-violet Nordic plum with cleft crease & pointed leaf
    case 'ploomipuu':
      return (
        <g>
          <path d="M16 9.8 C16 7 16.8 5.2 18.4 4.2" stroke={P.soilDeep} strokeWidth="1.9" />
          <path d="M16.8 8 C19.6 5.6 22.8 5.8 23.2 8.2 C21.2 10.2 18.4 10 16.8 8 Z" fill={P.leafBright} />
          {/* Oval dusty-violet plum */}
          <path
            d="M16 9.6 C10.8 9.6 8.2 14 8.6 19.4 C9 24.4 12.8 27.6 16 27.6 C19.2 27.6 23 24.4 23.4 19.4 C23.8 14 21.2 9.6 16 9.6 Z"
            fill={P.plum}
          />
          <path
            d="M16 9.8 C18.8 12.2 19.4 16.8 18.8 21.8 C18.4 24.6 17.4 26.4 16 27.4 C19.4 27.2 22.8 24 23.2 19.2 C23.6 14 21 9.8 16 9.8 Z"
            fill={P.plumDeep}
            opacity="0.55"
          />
          {/* Signature plum crease */}
          <path d="M16 10.4 C17.4 14.8 17.4 22.2 16 26.8" stroke={P.plumDeep} strokeWidth="1.2" opacity="0.65" />
          <path d="M11.6 14.2 C10.8 16.4 10.8 19.2 11.6 21.2" stroke={P.lavender} strokeWidth="1.6" opacity="0.65" />
        </g>
      );

    // 66. Kirsipuu — twin glossy ruby cherries joined by arched stems & serrated leaf
    case 'kirsipuu':
      return (
        <g>
          <path d="M16.4 5.6 C13.2 9.8 11.4 14 11 18.2 M16.4 5.6 C19.2 9.8 20.6 14.2 21 18.8" stroke={P.stem} strokeWidth="1.6" />
          <path d="M16.4 6 C19.6 4.4 23.2 5.4 23.8 8 C21.2 9.4 18 8.4 16.4 6 Z" fill={P.leaf} />
          {/* Twin ruby cherries */}
          <circle cx="11" cy="21.4" r="5.4" fill={P.berry} />
          <circle cx="20.8" cy="22.2" r="5.2" fill={P.berryDeep} />
          <circle cx="9.4" cy="19.6" r="1.4" fill={P.ivory} opacity="0.5" />
          <circle cx="19.4" cy="20.4" r="1.3" fill={P.ivory} opacity="0.45" />
        </g>
      );

    // 67. Harilik saialill (Calendula) — warm golden-amber multi-ray blossom
    case 'saialill':
      return (
        <g>
          <path d="M16 28 L16 18.6" stroke={P.leaf} strokeWidth="1.8" />
          <ellipse cx="13.2" cy="24" rx="2.6" ry="1.3" transform="rotate(-24 13.2 24)" fill={P.leafBright} />
          {/* Outer warm orange petals */}
          <ellipse cx="16" cy="7.2" rx="2.2" ry="4.2" fill={P.terra} />
          <ellipse cx="16" cy="19.6" rx="2.2" ry="4.2" fill={P.terra} />
          <ellipse cx="9.8" cy="13.4" rx="4.2" ry="2.2" fill={P.terra} />
          <ellipse cx="22.2" cy="13.4" rx="4.2" ry="2.2" fill={P.terra} />
          {/* Diagonal golden petals */}
          <ellipse cx="11.6" cy="9" rx="2.1" ry="4" transform="rotate(-45 11.6 9)" fill={P.ochre} />
          <ellipse cx="20.4" cy="9" rx="2.1" ry="4" transform="rotate(45 20.4 9)" fill={P.ochre} />
          <ellipse cx="11.6" cy="17.8" rx="2.1" ry="4" transform="rotate(45 11.6 17.8)" fill={P.ochre} />
          <ellipse cx="20.4" cy="17.8" rx="2.1" ry="4" transform="rotate(-45 20.4 17.8)" fill={P.ochre} />
          {/* Warm amber disk center */}
          <circle cx="16" cy="13.4" r="3.6" fill={P.terraDeep} />
          <circle cx="16" cy="13.4" r="2" fill={P.ochreLight} />
        </g>
      );

    // 68. Peiulill (Tagetes / French Marigold) — ruffled dense terracotta-ochre pom-pom
    case 'tagetes':
      return (
        <g>
          <path d="M16 28 L16 19.6" stroke={P.leafDeep} strokeWidth="1.8" />
          <path d="M16 24.4 L11.4 22.6 M16 24.4 L20.6 22.6 M16 22.2 L12.4 20.6 M16 22.2 L19.6 20.6" stroke={P.leaf} strokeWidth="1.5" />
          {/* Ruffled outer terracotta layer */}
          <circle cx="16" cy="12.6" r="7.4" fill={P.terraDeep} />
          <circle cx="11.2" cy="10.4" r="3" fill={P.terra} />
          <circle cx="20.8" cy="10.4" r="3" fill={P.terra} />
          <circle cx="10.8" cy="15.2" r="2.8" fill={P.terra} />
          <circle cx="21.2" cy="15.2" r="2.8" fill={P.terra} />
          <circle cx="16" cy="7.4" r="3" fill={P.terra} />
          <circle cx="16" cy="17.6" r="2.8" fill={P.terra} />
          {/* Inner golden ruffled crown */}
          <circle cx="16" cy="12.6" r="4.4" fill={P.ochre} />
          <circle cx="14.2" cy="11.2" r="1.8" fill={P.ochreLight} />
          <circle cx="17.8" cy="11.8" r="1.6" fill={P.ochreLight} />
          <circle cx="15.8" cy="14" r="1.7" fill={P.ochreLight} />
        </g>
      );

    // 69. Harilik kurgirohi (Borage) — iconic 5-pointed cornflower-blue star flower
    case 'kurgirohi':
      return (
        <g>
          <path d="M16 28 L16 19.4" stroke={P.sage} strokeWidth="1.8" />
          {/* Green fuzzy sepals peeking between star points */}
          <path d="M16 14 L12 8.8 L16 11 L20 8.8 Z" fill={P.leaf} />
          <path d="M16 14 L10.2 17.6 L16 16.4 L21.8 17.6 Z" fill={P.leaf} />
          {/* 5-pointed sky-blue borage star */}
          <path
            d="M16 4.4 L18.2 11.4 L25.6 11.8 L19.8 16.2 L21.8 23.2 L16 18.8 L10.2 23.2 L12.2 16.2 L6.4 11.8 L13.8 11.4 Z"
            fill={P.sky}
          />
          <circle cx="16" cy="14.4" r="2.6" fill={P.ivory} />
          {/* Dark pointed anther cone */}
          <circle cx="16" cy="14.4" r="1.5" fill={P.indigoDeep} />
        </g>
      );

    // 70. Suur mungalill (Nasturtium) — vivid vermilion-apricot bloom + round shield leaf
    case 'mungalill':
      return (
        <g>
          {/* Iconic round shield-like peltate leaf */}
          <circle cx="11.6" cy="20.4" r="6" fill={P.leaf} />
          <path d="M11.6 20.4 L8.4 16.8 M11.6 20.4 L15.4 17.2 M11.6 20.4 L11.6 25.4" stroke={P.sagePale} strokeWidth="0.95" opacity="0.7" />
          {/* Vivid 5-petal nasturtium blossom */}
          <circle cx="18.6" cy="8.4" r="3.4" fill={P.terra} />
          <circle cx="23.4" cy="12" r="3.4" fill={P.berry} />
          <circle cx="21.8" cy="17.2" r="3.3" fill={P.terra} />
          <circle cx="16.2" cy="16.8" r="3.2" fill={P.ochre} />
          <circle cx="14.6" cy="11.6" r="3.3" fill={P.berry} />
          <circle cx="19" cy="13.2" r="2.3" fill={P.ochreLight} />
          <circle cx="19" cy="13.2" r="1" fill={P.terraDeep} />
        </g>
      );

    // 71. Harilik päevalill (Sunflower) — chocolate-earth seed disk with crisp golden rays
    case 'paevalill':
      return (
        <g>
          <path d="M16 28.4 L16 19.8" stroke={P.leaf} strokeWidth="2.1" />
          <path d="M15.8 25 C12.4 25 10.6 23.2 11.4 21.4 C13.2 21.4 15 22.8 15.8 25 Z" fill={P.leafBright} />
          {/* Crisp golden petals */}
          <ellipse cx="16" cy="5.8" rx="1.9" ry="3.8" fill={P.ochre} />
          <ellipse cx="16" cy="20.6" rx="1.9" ry="3.8" fill={P.ochre} />
          <ellipse cx="8.6" cy="13.2" rx="3.8" ry="1.9" fill={P.ochre} />
          <ellipse cx="23.4" cy="13.2" rx="3.8" ry="1.9" fill={P.ochre} />
          <ellipse cx="10.8" cy="8" rx="1.8" ry="3.6" transform="rotate(-45 10.8 8)" fill={P.ochreLight} />
          <ellipse cx="21.2" cy="8" rx="1.8" ry="3.6" transform="rotate(45 21.2 8)" fill={P.ochreLight} />
          <ellipse cx="10.8" cy="18.4" rx="1.8" ry="3.6" transform="rotate(45 10.8 18.4)" fill={P.ochreLight} />
          <ellipse cx="21.2" cy="18.4" rx="1.8" ry="3.6" transform="rotate(-45 21.2 18.4)" fill={P.ochreLight} />
          {/* Wide chocolate-earth seed disk */}
          <circle cx="16" cy="13.2" r="4.8" fill={P.soilDeep} />
          <circle cx="14.6" cy="12" r="0.7" fill={P.ochre} opacity="0.75" />
          <circle cx="17.4" cy="12" r="0.7" fill={P.ochre} opacity="0.75" />
          <circle cx="16" cy="14.6" r="0.7" fill={P.ochre} opacity="0.75" />
          <circle cx="13.8" cy="14.2" r="0.65" fill={P.soilLight} opacity="0.65" />
          <circle cx="18.2" cy="14.2" r="0.65" fill={P.soilLight} opacity="0.65" />
        </g>
      );

    // 72. Teekummel (Chamomile) — dainty white daisy petals around domed honey-gold button
    case 'kummel':
      return (
        <g>
          <path d="M16 28 L16 17.8 M16 23.6 L11.4 21.6 M16 22 L20.4 20.4" stroke={P.leaf} strokeWidth="1.5" />
          {/* Dainty white chamomile petals */}
          <ellipse cx="16" cy="6.6" rx="1.8" ry="3.6" fill={P.ivory} />
          <ellipse cx="16" cy="18.6" rx="1.8" ry="3.6" fill={P.ivory} />
          <ellipse cx="9.8" cy="12.6" rx="3.6" ry="1.8" fill={P.ivory} />
          <ellipse cx="22.2" cy="12.6" rx="3.6" ry="1.8" fill={P.ivory} />
          <ellipse cx="11.6" cy="8.2" rx="1.7" ry="3.4" transform="rotate(-45 11.6 8.2)" fill={P.cream} />
          <ellipse cx="20.4" cy="8.2" rx="1.7" ry="3.4" transform="rotate(45 20.4 8.2)" fill={P.cream} />
          <ellipse cx="11.6" cy="17" rx="1.7" ry="3.4" transform="rotate(45 11.6 17)" fill={P.cream} />
          <ellipse cx="20.4" cy="17" rx="1.7" ry="3.4" transform="rotate(-45 20.4 17)" fill={P.cream} />
          {/* Prominent domed golden-honey center */}
          <circle cx="16" cy="12.6" r="3.8" fill={P.ochre} />
          <circle cx="15" cy="11.6" r="1.4" fill={P.ochreLight} opacity="0.85" />
        </g>
      );

    // 73. Punane siilkübar (Echinacea) — sweeping rose-plum petals drooping from spiky terracotta-copper cone
    case 'siilkubar':
      return (
        <g>
          <path d="M16 28 L16 14.6" stroke={P.stem} strokeWidth="1.7" />
          {/* Sweeping reflexed echinacea petals */}
          <path d="M13.2 13.8 C9.2 15.6 6.8 18.6 7.4 20.8 C9.6 20.6 12.2 18.2 14.4 15.2 Z" fill={P.rose} />
          <path d="M18.8 13.8 C22.8 15.6 25.2 18.6 24.6 20.8 C22.4 20.6 19.8 18.2 17.6 15.2 Z" fill={P.plumLight} />
          <path d="M12.4 12.2 C8.4 12.2 6.2 14.2 6.4 16.2 C8.8 16.4 11.4 14.8 13.6 13.4 Z" fill={P.plumLight} />
          <path d="M19.6 12.2 C23.6 12.2 25.8 14.2 25.6 16.2 C23.2 16.4 20.6 14.8 18.4 13.4 Z" fill={P.rose} />
          <path d="M14.8 14.8 C13.2 18.8 12.8 21.8 14.4 22.8 C15.6 21.6 16 18.6 16 15.4 Z" fill={P.plum} opacity="0.85" />
          {/* Prominent coppery-orange spiky central cone */}
          <path d="M12 12.8 C12 7.6 14 5.4 16 5.4 C18 5.4 20 7.6 20 12.8 Z" fill={P.terraDeep} />
          <ellipse cx="16" cy="11.8" rx="4" ry="1.8" fill={P.terra} />
          <circle cx="15" cy="8.4" r="1.2" fill={P.ochre} opacity="0.8" />
        </g>
      );

    // 74. Harilik raudrohi (Yarrow) — flat ivory-cream compound corymb over feathery foliage
    case 'raudrohi':
      return (
        <g>
          <path d="M16 28 L16 12 M16 15.2 L10.8 11.6 M16 15.2 L21.2 11.6" stroke={P.stem} strokeWidth="1.6" />
          {/* Feathery yarrow leaves */}
          <path d="M15.4 24.4 L10.4 22.2 M16.6 24.4 L21.6 22.2 M15.4 20.8 L11 19 M16.6 20.8 L21 19" stroke={P.leaf} strokeWidth="2" />
          {/* Flat-topped compound creamy-white corymb */}
          <circle cx="10.2" cy="10.2" r="2.7" fill={P.ivory} />
          <circle cx="14" cy="8.8" r="2.9" fill={P.cream} />
          <circle cx="18" cy="8.8" r="2.9" fill={P.ivory} />
          <circle cx="21.8" cy="10.2" r="2.7" fill={P.cream} />
          <circle cx="16" cy="10.8" r="2.4" fill={P.ivory} />
          <circle cx="14" cy="8.8" r="0.9" fill={P.ochre} />
          <circle cx="18" cy="8.8" r="0.9" fill={P.ochre} />
          <circle cx="10.2" cy="10.2" r="0.8" fill={P.ochre} />
          <circle cx="21.8" cy="10.2" r="0.8" fill={P.ochre} />
        </g>
      );

    // 75. Liht-naistepuna (St. John's Wort) — radiant five-petal golden star blossom with airy stamens
    case 'naistepuna':
      return (
        <g>
          <path d="M16 28 L16 16.4" stroke={P.stem} strokeWidth="1.6" />
          <ellipse cx="12.2" cy="22.8" rx="3" ry="1.5" transform="rotate(-24 12.2 22.8)" fill={P.leaf} />
          <ellipse cx="19.8" cy="22.8" rx="3" ry="1.5" transform="rotate(24 19.8 22.8)" fill={P.leafDeep} />
          {/* Five golden star petals */}
          <ellipse cx="16" cy="7.4" rx="2.2" ry="4" fill={P.ochre} />
          <ellipse cx="11.2" cy="10.8" rx="2.1" ry="3.8" transform="rotate(-70 11.2 10.8)" fill={P.ochreLight} />
          <ellipse cx="20.8" cy="10.8" rx="2.1" ry="3.8" transform="rotate(70 20.8 10.8)" fill={P.ochre} />
          <ellipse cx="13" cy="15.8" rx="2.1" ry="3.8" transform="rotate(-140 13 15.8)" fill={P.ochre} />
          <ellipse cx="19" cy="15.8" rx="2.1" ry="3.8" transform="rotate(140 19 15.8)" fill={P.ochreLight} />
          {/* Warm amber stamen burst */}
          <circle cx="16" cy="12" r="2.8" fill={P.amber} />
          <circle cx="16" cy="12" r="1.2" fill={P.terraDeep} />
        </g>
      );

    // 76. Harilik palderjan (Valerian) — tall slender stem with soft blush-pink airy flower cloud & root accent
    case 'palderjan':
      return (
        <g>
          {/* Subtle aromatic root curls at base */}
          <path d="M16 25.4 C14.2 26.8 13.4 28.4 12.6 29.6 M16 25.4 C17.8 26.8 18.6 28.4 19.4 29.6 M16 25.4 L16 29.8" stroke={P.soil} strokeWidth="1.3" />
          <path d="M16 25.4 L16 11.4 M16 14.6 L11.4 10.8 M16 14.6 L20.6 10.8" stroke={P.leaf} strokeWidth="1.6" />
          <path d="M15.4 21.4 L11 19.2 M16.6 21.4 L21 19.2" stroke={P.leafDeep} strokeWidth="2.1" />
          {/* Airy blush-pink & ivory valerian blossom cluster */}
          <circle cx="11.2" cy="9.8" r="2.6" fill={P.rose} opacity="0.85" />
          <circle cx="20.8" cy="9.8" r="2.6" fill={P.rose} opacity="0.85" />
          <circle cx="16" cy="7.6" r="3" fill={P.ivory} />
          <circle cx="14" cy="10.4" r="2.2" fill={P.cream} />
          <circle cx="18" cy="10.4" r="2.2" fill={P.rose} opacity="0.7" />
        </g>
      );

    // 77. Aedmonarda (Bee Balm) — vibrant tufted scarlet-berry crown blossom over aromatic leaves
    case 'monarda':
      return (
        <g>
          <path d="M16 28 L16 13.6" stroke={P.stem} strokeWidth="1.7" />
          <path d="M15.4 23.6 C10.8 23.4 8.2 20.6 8.8 18 C11.4 18 14 19.8 15.4 22.2 Z" fill={P.leaf} />
          <path d="M16.6 23.6 C21.2 23.4 23.8 20.6 23.2 18 C20.6 18 18 19.8 16.6 22.2 Z" fill={P.leafDeep} />
          {/* Shaggy scarlet-crimson bergamot firework crown */}
          <path d="M16 13.8 L8.4 12.2 L12.8 10.8 L9.4 7.4 L14.4 9.6 L16 4.8 L17.6 9.6 L22.6 7.4 L19.2 10.8 L23.6 12.2 Z" fill={P.berry} />
          <path d="M16 14.6 L11.4 14.2 L14.4 11.4 L16 8.4 L17.6 11.4 L20.6 14.2 Z" fill={P.berryDeep} opacity="0.7" />
          <circle cx="16" cy="13.2" r="2" fill={P.plumDeep} />
        </g>
      );

    // 78. Mustköömen (Nigella sativa) — airy sky-blue star blossom framed by wispy fennel-like bracts
    case 'mustkoomen':
      return (
        <g>
          <path d="M16 28 L16 15.6" stroke={P.leaf} strokeWidth="1.5" />
          {/* Wispy Nigella bracts */}
          <path d="M16 19.8 L9.6 17.6 M16 19.8 L22.4 17.6 M16 23.4 L11.4 22.4 M16 23.4 L20.6 22.4" stroke={P.sage} strokeWidth="1.3" />
          {/* Sky-blue & ivory five-pointed blossom */}
          <path d="M16 5.4 L18.2 10.6 L23.4 11.2 L19.2 14.4 L20.6 19.4 L16 16.2 L11.4 19.4 L12.8 14.4 L8.6 11.2 L13.8 10.6 Z" fill={P.sky} />
          <circle cx="16" cy="12.6" r="2.8" fill={P.indigoDeep} />
          <circle cx="16" cy="12.6" r="1.2" fill={P.ivory} />
        </g>
      );

    // 79. General Sprout fallback / default custom plant
    case 'sprout':
      return (
        <g>
          <path d="M9.2 26.8 Q16 24.4 22.8 26.8" stroke={P.soil} strokeWidth="2" />
          <path d="M16 25.4 C16 19.6 15.6 15.2 15.8 11.8" stroke={P.stem} strokeWidth="2" />
          <path
            d="M15.4 14.8 C10.4 14.2 7.2 10.6 9 7.6 C12.2 6.8 15 10 15.6 13.6 Z"
            fill={P.leaf}
          />
          <path
            d="M16.2 13 C20.8 12.2 24.2 8.8 22.4 5.8 C19.2 5.2 16.6 8.4 16 11.8 Z"
            fill={P.leafBright}
          />
          <path d="M14.4 13 L10.8 9.6 M17.2 11.2 L20.6 8" stroke={P.sagePale} strokeWidth="0.95" opacity="0.7" />
        </g>
      );

    default:
      return null;
  }
}

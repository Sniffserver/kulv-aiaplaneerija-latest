import React from 'react';
import type { BlogSvgPlateId } from '../../data/blogArticles';

export interface BotanicalArticleSvgPlateProps {
  plateId: BlogSvgPlateId;
  alt: string;
}

/**
 * Handcrafted museum-grade 4:3 Nordic botanical herbarium plates rendered inline as SVG.
 * Uses KÜLV's archival paper, forest-green ink (#3E5637), leaf green (#4F6B45),
 * sage (#A9B89A), soil brown (#79634F), and berry/terracotta washes with full light/dark support.
 */
export const BotanicalArticleSvgPlate: React.FC<BotanicalArticleSvgPlateProps> = ({
  plateId,
  alt
}) => {
  if (plateId === 'estonian-berries-polli') {
    return (
      <svg
        role="img"
        aria-label={alt}
        viewBox="0 0 640 480"
        className="w-full h-full block select-none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id="polliPaperBg" cx="50%" cy="46%" r="62%">
            <stop offset="0%" stopColor="#FFFDF8" />
            <stop offset="100%" stopColor="#F3ECE0" />
          </radialGradient>
          <radialGradient id="blackcurrantShine" cx="34%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#5D4B66" />
            <stop offset="45%" stopColor="#2B2233" />
            <stop offset="100%" stopColor="#16111B" />
          </radialGradient>
          <radialGradient id="raspberryWash" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#E66B6B" />
            <stop offset="65%" stopColor="#B83B46" />
            <stop offset="100%" stopColor="#85222C" />
          </radialGradient>
          <radialGradient id="strawberryWash" cx="35%" cy="28%" r="72%">
            <stop offset="0%" stopColor="#EC7A4A" />
            <stop offset="60%" stopColor="#C94635" />
            <stop offset="100%" stopColor="#942C22" />
          </radialGradient>
        </defs>

        {/* Archival paper sheet */}
        <rect width="640" height="480" fill="url(#polliPaperBg)" />
        {/* Delicate herbarium hairline rule */}
        <rect
          x="22"
          y="22"
          width="596"
          height="436"
          rx="8"
          fill="none"
          stroke="#C9BFA9"
          strokeWidth="1.2"
        />

        {/* Soft botanical wash shadows */}
        <ellipse cx="195" cy="245" rx="115" ry="125" fill="#A9B89A" opacity="0.16" />
        <ellipse cx="445" cy="255" rx="120" ry="118" fill="#E08A3C" opacity="0.12" />

        {/* LEFT SPECIMEN: Blackcurrant branch (Ribes nigrum — Varmas / Mulgi must) */}
        <g stroke="#3E5637" strokeLinecap="round" strokeLinejoin="round">
          {/* Woody stem */}
          <path d="M98 375 C130 295 162 215 215 110" fill="none" stroke="#6D5844" strokeWidth="4.2" />
          <path d="M168 205 C140 175 116 142 98 106" fill="none" stroke="#6D5844" strokeWidth="2.4" />
          <path d="M192 158 C230 144 264 136 292 122" fill="none" stroke="#6D5844" strokeWidth="2.2" />

          {/* Characteristic 3-5 lobed Ribes leaves */}
          <path
            d="M150 184 C112 175 84 152 80 120 C106 116 122 126 130 100 C152 114 168 136 168 166 Z"
            fill="#6D8C5E"
            fillOpacity="0.82"
            strokeWidth="1.8"
          />
          <path d="M150 180 L108 134 M134 156 L128 118 M132 162 L98 148" fill="none" strokeWidth="1.2" opacity="0.7" />

          <path
            d="M206 144 C228 106 266 86 300 94 C290 118 278 130 294 148 C264 160 232 162 206 144 Z"
            fill="#4F6B45"
            fillOpacity="0.78"
            strokeWidth="1.8"
          />
          <path d="M210 142 L276 112 M242 128 L254 102 M248 128 L272 140" fill="none" strokeWidth="1.2" opacity="0.7" />

          <path
            d="M136 286 C94 274 68 248 64 218 C92 216 108 224 118 202 C140 218 152 246 146 276 Z"
            fill="#88A478"
            fillOpacity="0.78"
            strokeWidth="1.8"
          />
          <path d="M136 280 L92 234" fill="none" strokeWidth="1.2" opacity="0.7" />

          {/* Drooping raceme of glossy blackcurrants */}
          <path d="M180 190 C196 226 205 278 198 336" fill="none" stroke="#4F6B45" strokeWidth="1.8" />
          {[
            [176, 224, 15],
            [202, 232, 16],
            [174, 258, 16],
            [205, 268, 15.5],
            [180, 294, 15],
            [204, 304, 14.5],
            [188, 330, 14],
            [212, 336, 12.5]
          ].map(([cx, cy, r], idx) => (
            <g key={idx}>
              <circle cx={cx} cy={cy} r={r} fill="url(#blackcurrantShine)" stroke="#241D29" strokeWidth="1.4" />
              <ellipse cx={cx - r * 0.3} cy={cy - r * 0.28} rx={r * 0.22} ry={r * 0.14} fill="#FFFFFF" opacity="0.45" stroke="none" />
              {/* Tiny dry calyx crown */}
              <path
                d={`M${cx - 2.5} ${cy + r - 1} L${cx} ${cy + r + 3} L${cx + 2.5} ${cy + r - 1}`}
                fill="none"
                stroke="#5A4A3A"
                strokeWidth="1.2"
              />
            </g>
          ))}
        </g>

        {/* CENTER-RIGHT TOP: Raspberry cane & berries (Rubus idaeus) */}
        <g stroke="#3E5637" strokeLinecap="round" strokeLinejoin="round">
          <path d="M358 290 C376 225 408 164 468 96" fill="none" stroke="#79634F" strokeWidth="3.2" />
          {/* Trifoliate serrated leaves */}
          <path
            d="M412 162 C446 130 492 122 526 142 C498 168 456 180 412 162 Z"
            fill="#6D8C5E"
            fillOpacity="0.82"
            strokeWidth="1.7"
          />
          <path d="M416 160 L504 144" fill="none" strokeWidth="1.1" opacity="0.7" />
          <path
            d="M394 186 C356 162 332 132 334 98 C366 108 392 136 394 186 Z"
            fill="#88A478"
            fillOpacity="0.78"
            strokeWidth="1.7"
          />
          <path d="M392 180 L350 118" fill="none" strokeWidth="1.1" opacity="0.7" />

          {/* Two textured drupelet raspberries */}
          {[
            { x: 422, y: 214, scale: 1 },
            { x: 478, y: 196, scale: 0.86 }
          ].map((berry, idx) => (
            <g key={idx} transform={`translate(${berry.x}, ${berry.y}) scale(${berry.scale})`}>
              {/* Sepal star */}
              <path d="M-16 -24 L-4 -14 L0 -26 L6 -14 L18 -22 L10 -10 L-12 -10 Z" fill="#4F6B45" strokeWidth="1.3" />
              {/* Berry silhouette */}
              <path
                d="M-16 -12 C-20 8 -14 28 0 32 C14 28 20 8 16 -12 Z"
                fill="url(#raspberryWash)"
                stroke="#6E1E26"
                strokeWidth="1.5"
              />
              {/* Drupelet highlights */}
              {[
                [-8, -5],
                [0, -6],
                [8, -5],
                [-10, 5],
                [-2, 6],
                [6, 6],
                [11, 4],
                [-6, 16],
                [2, 17],
                [8, 15],
                [0, 24]
              ].map(([dx, dy], dIdx) => (
                <circle key={dIdx} cx={dx} cy={dy} r="4.2" fill="#D94B57" stroke="#7A212B" strokeWidth="0.9" />
              ))}
            </g>
          ))}
        </g>

        {/* BOTTOM-RIGHT SPECIMEN: Organic Strawberry plant with blossom & ripe fruit */}
        <g stroke="#3E5637" strokeLinecap="round" strokeLinejoin="round">
          {/* Arching stems */}
          <path d="M350 400 C382 356 416 332 458 320" fill="none" stroke="#4F6B45" strokeWidth="2.2" />
          <path d="M388 372 C426 378 468 374 514 352" fill="none" stroke="#4F6B45" strokeWidth="2" />
          <path d="M366 386 C340 344 316 318 292 310" fill="none" stroke="#4F6B45" strokeWidth="1.8" />

          {/* Strawberry leaf cluster */}
          <path
            d="M358 394 C324 378 308 352 316 328 C346 334 366 356 358 394 Z"
            fill="#4F6B45"
            fillOpacity="0.82"
            strokeWidth="1.7"
          />
          <path
            d="M368 396 C386 364 416 352 440 366 C424 394 396 408 368 396 Z"
            fill="#789969"
            fillOpacity="0.8"
            strokeWidth="1.7"
          />

          {/* White 5-petal strawberry flower */}
          <g transform="translate(294, 306)">
            {[0, 72, 144, 216, 288].map((deg) => (
              <ellipse
                key={deg}
                cx="0"
                cy="-11"
                rx="6.5"
                ry="9"
                fill="#FFFDF8"
                stroke="#4F6B45"
                strokeWidth="1.2"
                transform={`rotate(${deg})`}
              />
            ))}
            <circle cx="0" cy="0" r="6" fill="#E3B13E" stroke="#9E7318" strokeWidth="1.1" />
          </g>

          {/* Ripe Estonian strawberry (Polka / Sonata) */}
          <g transform="translate(508, 344) rotate(12)">
            <path
              d="M0 -24 C22 -24 28 -4 18 18 C11 32 4 38 0 39 C-4 38 -11 32 -18 18 C-28 -4 -22 -24 0 -24 Z"
              fill="url(#strawberryWash)"
              stroke="#7A221A"
              strokeWidth="1.6"
            />
            {/* Calyx crown */}
            <path d="M-18 -20 L-7 -12 L0 -26 L7 -12 L18 -20 L12 -8 L-12 -8 Z" fill="#4F6B45" strokeWidth="1.3" />
            {/* Golden achenes (seeds) */}
            {[
              [-9, -6],
              [0, -4],
              [9, -6],
              [-11, 5],
              [-3, 7],
              [5, 7],
              [11, 4],
              [-7, 17],
              [1, 18],
              [7, 16],
              [-2, 27],
              [3, 27]
            ].map(([sx, sy], sIdx) => (
              <ellipse key={sIdx} cx={sx} cy={sy} rx="1.3" ry="2.2" fill="#F6D47D" stroke="none" />
            ))}
          </g>
        </g>

        {/* Subtle botanical corner cross-marks */}
        <g stroke="#B8AC95" strokeWidth="1" opacity="0.7">
          <path d="M36 44 H52 M44 36 V52" />
          <path d="M588 44 H604 M596 36 V52" />
          <path d="M36 436 H52 M44 428 V444" />
          <path d="M588 436 H604 M596 428 V444" />
        </g>
      </svg>
    );
  }

  // plateId === 'berta-moon-sowing'
  return (
    <svg
      role="img"
      aria-label={alt}
      viewBox="0 0 640 480"
      className="w-full h-full block select-none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="bertaSkyWash" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E9EFE7" />
          <stop offset="58%" stopColor="#FAF5EA" />
          <stop offset="100%" stopColor="#F2E9D8" />
        </linearGradient>
        <linearGradient id="bertaSoilWash" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6D5844" />
          <stop offset="55%" stopColor="#584534" />
          <stop offset="100%" stopColor="#433427" />
        </linearGradient>
        <linearGradient id="bertaCarrotWash" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E98B3E" />
          <stop offset="70%" stopColor="#D46927" />
          <stop offset="100%" stopColor="#A94B18" />
        </linearGradient>
      </defs>

      {/* Warm archival sky + horizon */}
      <rect width="640" height="480" fill="url(#bertaSkyWash)" />
      <rect
        x="22"
        y="22"
        width="596"
        height="436"
        rx="8"
        fill="none"
        stroke="#C9BFA9"
        strokeWidth="1.2"
      />

      {/* Celestial lunar arc connecting waxing & waning moon */}
      <path
        d="M118 174 A215 128 0 0 1 522 174"
        fill="none"
        stroke="#A9B89A"
        strokeWidth="1.6"
        strokeDasharray="5 6"
      />
      <line x1="320" y1="54" x2="320" y2="438" stroke="#C9BFA9" strokeWidth="1" strokeDasharray="3 5" />

      {/* Center Full Moon medallion */}
      <circle cx="320" cy="82" r="24" fill="#F8E9BE" stroke="#9C7A3C" strokeWidth="1.5" />
      <circle cx="312" cy="76" r="5" fill="#E6CF95" opacity="0.55" />
      <circle cx="328" cy="88" r="7" fill="#E6CF95" opacity="0.45" />

      {/* LEFT SKY: Waxing Crescent (Noorkuu — above-ground crops) */}
      <g transform="translate(178, 126)">
        <circle cx="0" cy="0" r="32" fill="#EFE6D4" stroke="#8C7B63" strokeWidth="1.2" opacity="0.55" />
        <path
          d="M4 -31 A31 31 0 1 1 4 31 A23 31 0 1 0 4 -31 Z"
          fill="#E6B85C"
          stroke="#7A571E"
          strokeWidth="1.6"
        />
        {/* Upward gentle growth rays */}
        <path
          d="M0 44 L0 68 M-7 52 L0 44 L7 52"
          fill="none"
          stroke="#4F6B45"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* RIGHT SKY: Waning Crescent (Vanakuu — root crops) */}
      <g transform="translate(462, 126)">
        <circle cx="0" cy="0" r="32" fill="#EFE6D4" stroke="#8C7B63" strokeWidth="1.2" opacity="0.55" />
        <path
          d="M-4 -31 A31 31 0 1 0 -4 31 A23 31 0 1 1 -4 -31 Z"
          fill="#D9A34E"
          stroke="#7A571E"
          strokeWidth="1.6"
        />
        {/* Downward rooting indicator */}
        <path
          d="M0 44 L0 68 M-7 60 L0 68 L7 60"
          fill="none"
          stroke="#8C4E27"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Dark organic soil cross-section across lower half */}
      <path
        d="M36 312 Q180 302 320 310 Q460 318 604 308 L604 446 L36 446 Z"
        fill="url(#bertaSoilWash)"
        stroke="#3E5637"
        strokeWidth="1.6"
      />
      {/* Soil pebble & humus speckles */}
      {[
        [92, 344, 3],
        [142, 382, 2.5],
        [238, 355, 3.2],
        [278, 410, 2.8],
        [364, 348, 3],
        [406, 396, 2.4],
        [528, 362, 3.2],
        [552, 412, 2.6]
      ].map(([cx, cy, r], idx) => (
        <circle key={idx} cx={cx} cy={cy} r={r} fill="#A68F76" opacity="0.4" />
      ))}

      {/* LEFT PLANT (Noorkuu): Climbing pea & leafy shoot thriving above ground */}
      <g stroke="#3E5637" strokeLinecap="round" strokeLinejoin="round">
        {/* Fine shallow roots */}
        <path
          d="M178 310 C172 336 160 354 146 372 M178 310 C186 338 198 358 214 374 M178 310 L176 382"
          fill="none"
          stroke="#D7C7AF"
          strokeWidth="1.5"
        />
        {/* Tall ascending stem */}
        <path d="M178 310 C174 265 184 226 178 198" fill="none" stroke="#4F6B45" strokeWidth="3.2" />
        {/* Pea leaves & curling tendrils */}
        <path d="M177 278 C144 274 128 256 132 238 C156 242 172 258 177 278 Z" fill="#6D8C5E" strokeWidth="1.6" />
        <path d="M179 266 C210 260 226 242 222 224 C198 228 184 246 179 266 Z" fill="#88A478" strokeWidth="1.6" />
        <path d="M178 232 C152 222 142 206 148 190 C166 196 176 212 178 232 Z" fill="#4F6B45" strokeWidth="1.6" />
        <path d="M180 218 C202 206 214 192 208 178 C192 184 182 200 180 218 Z" fill="#6D8C5E" strokeWidth="1.6" />
        {/* Pod & curling tendril */}
        <path
          d="M182 246 C206 254 220 278 212 300 C196 292 184 272 182 246 Z"
          fill="#98B57C"
          strokeWidth="1.6"
        />
        <path d="M178 198 C166 184 186 172 176 164" fill="none" stroke="#4F6B45" strokeWidth="1.5" />
      </g>

      {/* RIGHT PLANT (Vanakuu): Deep, strong carrot root swelling below ground */}
      <g stroke="#3E5637" strokeLinecap="round" strokeLinejoin="round">
        {/* Compact feathery foliage above soil */}
        <path d="M462 312 C454 282 436 258 416 244" fill="none" stroke="#4F6B45" strokeWidth="2.2" />
        <path d="M462 312 C462 276 462 248 462 224" fill="none" stroke="#4F6B45" strokeWidth="2.4" />
        <path d="M462 312 C472 282 488 258 508 244" fill="none" stroke="#4F6B45" strokeWidth="2.2" />
        {[
          [432, 260, -28],
          [444, 276, -24],
          [462, 240, 0],
          [462, 262, 0],
          [490, 260, 28],
          [480, 278, 24]
        ].map(([lx, ly, rot], idx) => (
          <ellipse
            key={idx}
            cx={lx}
            cy={ly}
            rx="7"
            ry="13"
            fill="#6D8C5E"
            fillOpacity="0.85"
            strokeWidth="1.3"
            transform={`rotate(${rot} ${lx} ${ly})`}
          />
        ))}

        {/* Deep orange carrot root */}
        <path
          d="M442 312 C440 344 448 390 462 426 C476 390 484 344 482 312 Z"
          fill="url(#bertaCarrotWash)"
          stroke="#7A3612"
          strokeWidth="1.7"
        />
        {/* Horizontal root striations + fine root hairs */}
        <path
          d="M448 334 H460 M466 348 H478 M450 364 H464 M458 386 H470"
          fill="none"
          stroke="#9E481A"
          strokeWidth="1.2"
          opacity="0.7"
        />
        <path
          d="M445 352 C432 358 424 366 418 374 M478 362 C492 368 500 378 506 386 M462 426 L462 438"
          fill="none"
          stroke="#E8D8BE"
          strokeWidth="1.3"
        />
      </g>

      {/* Subtle decorative stars */}
      <g fill="#B3924E" opacity="0.65">
        <circle cx="104" cy="84" r="2.2" />
        <circle cx="242" cy="70" r="1.8" />
        <circle cx="398" cy="72" r="1.8" />
        <circle cx="536" cy="86" r="2.2" />
      </g>
    </svg>
  );
};

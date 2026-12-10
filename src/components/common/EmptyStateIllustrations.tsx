import React, { useState } from 'react';
import {
  KULV_ILLUSTRATIONS,
  KULV_ILLUSTRATION_DARK_LIFT_CLASS,
  type KulvIllustrationKey
} from '../../data/kulvIllustrations';

interface BotanicalArtworkProps {
  src: string;
  fallback: React.ReactNode;
  alt?: string;
  className?: string;
  illustrationKey?: KulvIllustrationKey;
  testId?: string;
}

function BotanicalArtwork({
  src,
  fallback,
  alt = '',
  className = '',
  illustrationKey,
  testId
}: BotanicalArtworkProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return <>{fallback}</>;
  }

  return (
    <div
      data-testid={testId}
      data-illustration-key={illustrationKey}
      className={`flex items-center justify-center bg-transparent ${className}`}
    >
      <img
        src={src}
        alt={alt}
        width={640}
        height={480}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className={`w-full max-w-[236px] sm:max-w-[264px] aspect-[4/3] object-contain select-none ${KULV_ILLUSTRATION_DARK_LIFT_CLASS} transition-transform duration-200 motion-reduce:transition-none hover:scale-[1.02]`}
      />
    </div>
  );
}

function BotanicalGuideFallbackSvg({ testId }: { testId?: string }) {
  return (
    <svg
      data-testid={testId}
      viewBox="0 0 240 160"
      role="presentation"
      aria-hidden="true"
      className={`w-full h-full max-h-[144px] ${KULV_ILLUSTRATION_DARK_LIFT_CLASS}`}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M72 120c18-12 78-12 96 0" fill="#79634F" stroke="#3E5637" strokeWidth="3" />
      <path d="M120 112V64" stroke="#3E5637" strokeWidth="3" />
      <path d="M120 88c-14-10-26-8-30 2 10 8 20 8 30-2Z" fill="#4F6B45" stroke="#3E5637" strokeWidth="2.8" />
      <path d="M120 78c14-10 26-8 30 2-10 8-20 8-30-2Z" fill="#A9B89A" stroke="#3E5637" strokeWidth="2.8" />
      <circle cx="120" cy="50" r="6" fill="#E08A3C" stroke="#3E5637" strokeWidth="2.5" />
    </svg>
  );
}

export function GardenEmptyIllustration() {
  const svgFallback = (
    <svg
      viewBox="0 0 240 160"
      role="presentation"
      aria-hidden="true"
      className="w-full h-full max-h-[150px]"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="48" y="84" width="144" height="46" rx="10" fill="#A9B89A" stroke="#3E5637" strokeWidth="3" />
      <rect x="60" y="94" width="120" height="24" rx="6" fill="#79634F" stroke="#3E5637" strokeWidth="2.5" />
      <path d="M100 94V72" stroke="#3E5637" strokeWidth="3" />
      <path d="M100 74c-9-6-16-4-19 2 6 5 13 4 19-2Z" fill="#4F6B45" stroke="#3E5637" strokeWidth="2.5" />
      <path d="M100 74c9-6 16-4 19 2-6 5-13 4-19-2Z" fill="#4F6B45" stroke="#3E5637" strokeWidth="2.5" />
      <circle cx="144" cy="106" r="4.5" fill="#E08A3C" stroke="#3E5637" strokeWidth="2" />
      <circle cx="158" cy="102" r="4.5" fill="#E08A3C" stroke="#3E5637" strokeWidth="2" />
    </svg>
  );

  return (
    <BotanicalArtwork
      src={KULV_ILLUSTRATIONS.emptyGarden.src}
      illustrationKey="emptyGarden"
      testId="illustration_empty_garden"
      fallback={svgFallback}
      alt=""
    />
  );
}

export function PlantsEmptyIllustration() {
  const svgFallback = (
    <svg
      viewBox="0 0 240 160"
      role="presentation"
      aria-hidden="true"
      className="w-full h-full max-h-[150px]"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M76 86h44l-6 42H82l-6-42Z" fill="#E08A3C" stroke="#3E5637" strokeWidth="3" />
      <rect x="72" y="78" width="52" height="10" rx="4" fill="#E08A3C" stroke="#3E5637" strokeWidth="3" />
      <path d="M98 78V54" stroke="#3E5637" strokeWidth="3" />
      <path d="M98 60c-10-6-18-3-20 3 7 5 14 4 20-3Z" fill="#4F6B45" stroke="#3E5637" strokeWidth="2.5" />
      <path d="M98 56c10-6 18-3 20 3-7 5-14 4-20-3Z" fill="#4F6B45" stroke="#3E5637" strokeWidth="2.5" />
      <circle cx="152" cy="70" r="18" fill="#FFFDF8" stroke="#3E5637" strokeWidth="3" />
      <path d="M165 83l16 16" stroke="#3E5637" strokeWidth="4" />
    </svg>
  );

  return (
    <BotanicalArtwork
      src={KULV_ILLUSTRATIONS.emptyPlants.src}
      illustrationKey="emptyPlants"
      testId="illustration_empty_plants"
      fallback={svgFallback}
      alt=""
    />
  );
}

export function CalendarEmptyIllustration() {
  const svgFallback = (
    <svg
      viewBox="0 0 240 160"
      role="presentation"
      aria-hidden="true"
      className="w-full h-full max-h-[150px]"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="58" y="38" width="124" height="88" rx="12" fill="#FFFDF8" stroke="#3E5637" strokeWidth="3" />
      {[0, 1, 2].map((row) =>
        [0, 1, 2, 3].map((column) => (
          <rect
            key={`${row}-${column}`}
            x={94 + column * 20}
            y={52 + row * 20}
            width="14"
            height="14"
            rx="3.5"
            fill="#A9B89A"
            stroke="#3E5637"
            strokeWidth="2"
          />
        ))
      )}
      <circle cx="121" cy="79" r="4.5" fill="#E08A3C" />
      <path d="M78 126c-6-26-4-58 4-82" stroke="#3E5637" strokeWidth="2.5" fill="none" />
      <path d="M78 72c-8-4-14-1-15 4 5 4 11 3 15-4Z" fill="#4F6B45" stroke="#3E5637" strokeWidth="2" />
      <path d="M80 96c8-4 14-1 15 4-5 4-11 3-15-4Z" fill="#A9B89A" stroke="#3E5637" strokeWidth="2" />
    </svg>
  );

  return (
    <BotanicalArtwork
      src={KULV_ILLUSTRATIONS.emptyCalendar.src}
      illustrationKey="emptyCalendar"
      testId="illustration_empty_calendar"
      fallback={svgFallback}
      alt=""
    />
  );
}

export function JournalEmptyIllustration() {
  const svgFallback = (
    <svg
      viewBox="0 0 240 160"
      role="presentation"
      aria-hidden="true"
      className="w-full h-full max-h-[150px]"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="54" y="42" width="132" height="80" rx="10" fill="#A9B89A" stroke="#3E5637" strokeWidth="3" />
      <rect x="62" y="48" width="116" height="68" rx="6" fill="#FFFDF8" stroke="#3E5637" strokeWidth="2.5" />
      <path d="M120 48v68" stroke="#3E5637" strokeWidth="2.5" />
      <path d="M124 116v18l6-5 6 5v-18" fill="#E08A3C" stroke="#3E5637" strokeWidth="2.5" />
      <path d="M158 60l-12 44" stroke="#4F6B45" strokeWidth="6" />
      <path d="M158 60l-12 44" stroke="#3E5637" strokeWidth="2" />
    </svg>
  );

  return (
    <BotanicalArtwork
      src={KULV_ILLUSTRATIONS.emptyJournal.src}
      illustrationKey="emptyJournal"
      testId="illustration_empty_journal"
      fallback={svgFallback}
      alt=""
    />
  );
}

export function OfflineIllustration() {
  return (
    <svg
      viewBox="0 0 240 160"
      role="presentation"
      aria-hidden="true"
      className={`w-full h-full max-h-[150px] ${KULV_ILLUSTRATION_DARK_LIFT_CLASS}`}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M90 54c0-14 13-24 30-24s30 10 30 24" stroke="#3E5637" strokeWidth="3" fill="none" />
      <path d="M102 62c0-8 8-14 18-14s18 6 18 14" stroke="#A9B89A" strokeWidth="3" fill="none" />
      <path d="M120 104V76" stroke="#3E5637" strokeWidth="3" />
      <path d="M120 79c-10-6-18-3-20 3 7 5 14 4 20-3Z" fill="#4F6B45" stroke="#3E5637" strokeWidth="2.5" />
      <path d="M120 76c10-6 18-3 20 3-7 5-14 4-20-3Z" fill="#4F6B45" stroke="#3E5637" strokeWidth="2.5" />
      <path d="M98 104h44l-5 28h-34l-5-28Z" fill="#E08A3C" stroke="#3E5637" strokeWidth="3" />
      <rect x="94" y="98" width="52" height="9" rx="4" fill="#E08A3C" stroke="#3E5637" strokeWidth="3" />
      <rect x="154" y="88" width="34" height="36" rx="6" fill="#FFFDF8" stroke="#3E5637" strokeWidth="2.8" />
      <rect x="166" y="82" width="7" height="16" rx="3" fill="#A9B89A" stroke="#3E5637" strokeWidth="2.2" />
    </svg>
  );
}

// Soil recipes & layered bed building artwork (unified 4:3 transparent cutout)
export function SoilRecipesIllustration() {
  return (
    <BotanicalArtwork
      src={KULV_ILLUSTRATIONS.guideSoilRecipes.src}
      illustrationKey="guideSoilRecipes"
      testId="illustration_guide_soil_recipes"
      fallback={<BotanicalGuideFallbackSvg testId="illustration_guide_soil_recipes_fallback" />}
      alt={KULV_ILLUSTRATIONS.guideSoilRecipes.altEt}
    />
  );
}

// Greenhouse structure artwork (unified 4:3 transparent cutout)
export function GreenhouseIllustration() {
  return (
    <BotanicalArtwork
      src={KULV_ILLUSTRATIONS.guideGreenhouse.src}
      illustrationKey="guideGreenhouse"
      testId="illustration_guide_greenhouse"
      fallback={<BotanicalGuideFallbackSvg testId="illustration_guide_greenhouse_fallback" />}
      alt={KULV_ILLUSTRATIONS.guideGreenhouse.altEt}
    />
  );
}

// Watering & garden tasks artwork (unified 4:3 transparent cutout)
export function WateringIllustration() {
  return (
    <BotanicalArtwork
      src={KULV_ILLUSTRATIONS.homeWatering.src}
      illustrationKey="homeWatering"
      testId="illustration_guide_watering"
      fallback={<BotanicalGuideFallbackSvg testId="illustration_guide_watering_fallback" />}
      alt={KULV_ILLUSTRATIONS.homeWatering.altEt}
    />
  );
}

// Seed collection & sorting tray artwork (unified 4:3 transparent cutout, zero packaging)
export function SeedInventoryIllustration() {
  return (
    <BotanicalArtwork
      src={KULV_ILLUSTRATIONS.guideSeeds.src}
      illustrationKey="guideSeeds"
      testId="illustration_guide_seeds"
      fallback={<BotanicalGuideFallbackSvg testId="illustration_guide_seeds_fallback" />}
      alt={KULV_ILLUSTRATIONS.guideSeeds.altEt}
    />
  );
}

// Add new bed & sowing artwork (unified 4:3 transparent cutout)
export function AddBedIllustration() {
  return (
    <BotanicalArtwork
      src={KULV_ILLUSTRATIONS.homeGarden.src}
      illustrationKey="homeGarden"
      testId="illustration_guide_add_bed"
      fallback={<BotanicalGuideFallbackSvg testId="illustration_guide_add_bed_fallback" />}
      alt={KULV_ILLUSTRATIONS.homeGarden.altEt}
    />
  );
}

// Harvest artwork (unified 4:3 transparent cutout with clean handle arch)
export function HarvestIllustration() {
  return (
    <BotanicalArtwork
      src={KULV_ILLUSTRATIONS.guideHarvest.src}
      illustrationKey="guideHarvest"
      testId="illustration_guide_harvest"
      fallback={<BotanicalGuideFallbackSvg testId="illustration_guide_harvest_fallback" />}
      alt={KULV_ILLUSTRATIONS.guideHarvest.altEt}
    />
  );
}

// Berry bush artwork (unified 4:3 transparent cutout with terracotta currant berries)
export function BerryBushIllustration() {
  return (
    <BotanicalArtwork
      src={KULV_ILLUSTRATIONS.guideBerryBush.src}
      illustrationKey="guideBerryBush"
      testId="illustration_guide_berry_bush"
      fallback={<BotanicalGuideFallbackSvg testId="illustration_guide_berry_bush_fallback" />}
      alt={KULV_ILLUSTRATIONS.guideBerryBush.altEt}
    />
  );
}

// Fruit trees artwork (unified 4:3 transparent cutout with clean trunk fork)
export function FruitTreeIllustration() {
  return (
    <BotanicalArtwork
      src={KULV_ILLUSTRATIONS.guideFruitTree.src}
      illustrationKey="guideFruitTree"
      testId="illustration_guide_fruit_tree"
      fallback={<BotanicalGuideFallbackSvg testId="illustration_guide_fruit_tree_fallback" />}
      alt={KULV_ILLUSTRATIONS.guideFruitTree.altEt}
    />
  );
}

// Rainwater barrel artwork (unified 4:3 transparent cutout, side 3/4 view)
export function WaterBarrelIllustration() {
  return (
    <BotanicalArtwork
      src={KULV_ILLUSTRATIONS.guideWaterBarrel.src}
      illustrationKey="guideWaterBarrel"
      testId="illustration_guide_water_barrel"
      fallback={<BotanicalGuideFallbackSvg testId="illustration_guide_water_barrel_fallback" />}
      alt={KULV_ILLUSTRATIONS.guideWaterBarrel.altEt}
    />
  );
}

// Winter garden artwork (unified 4:3 transparent cutout with clean trellis)
export function WinterGardenIllustration() {
  return (
    <BotanicalArtwork
      src={KULV_ILLUSTRATIONS.guideWinterGarden.src}
      illustrationKey="guideWinterGarden"
      testId="illustration_guide_winter_garden"
      fallback={<BotanicalGuideFallbackSvg testId="illustration_guide_winter_garden_fallback" />}
      alt={KULV_ILLUSTRATIONS.guideWinterGarden.altEt}
    />
  );
}

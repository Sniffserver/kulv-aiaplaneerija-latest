import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import {
  ALL_BOTANICAL_LOGO_PRESETS,
  BotanicalPlantIcon,
  resolvePlantLogoKey,
} from '../icons/BotanicalPlantIcon';
import { PlantIcon } from '../icons/PlantIcon';
import { GardenProvider } from '../../context/GardenContext';
import { PlantCard } from '../PlantCard';
import { AddPlantDialog } from '../dialogs/AddPlantDialog';
import { SeedPacketEditorSheet } from '../dialogs/SeedPacketEditorSheet';
import { AddJournalDialog } from '../dialogs/AddJournalDialog';

describe('Round 45 — Unified 90 Botanical Plant Logos & Cross-Page Consistency', () => {
  it('provides a dedicated non-fallback botanical flat logo for all 90 catalog plants', () => {
    expect(DEFAULT_PLANTS.length).toBe(90);

    const resolvedKeys = new Map<string, string>();
    for (const plant of DEFAULT_PLANTS) {
      const logoKey = resolvePlantLogoKey({
        plantId: plant.id,
        plantName: plant.name,
        plantIcon: plant.icon,
      });
      expect(logoKey, `Plant "${plant.id}" (${plant.name}) must not fall back to generic sprout`).not.toBe('sprout');
      resolvedKeys.set(plant.id, logoKey);
    }

    // 89 distinct species logos (salat is an intentional alias of lehtsalat)
    const uniqueLogos = new Set(resolvedKeys.values());
    expect(uniqueLogos.size).toBe(89);
    expect(resolvedKeys.get('salat')).toBe('lehtsalat');
  });

  it('distinguishes visually adjacent species across brassicas, alliums, greenhouse crops, medicinal herbs, berries, and flowers', () => {
    const groups: string[][] = [
      ['kapsas', 'lehtkapsas', 'brokoli', 'lillkapsas', 'nuikapsas', 'pakchoi', 'mizuna'],
      ['tomat', 'baklazaan', 'tomatillo', 'paprika', 'tsilli', 'jalapeno', 'habanero'],
      ['sibul', 'kuuslauk', 'porrulauk', 'murulauk'],
      ['porgand', 'pastinaak', 'lehtpetersell', 'seller_juur', 'kaalikas', 'naeris', 'peet', 'redis'],
      ['basiilik', 'till', 'petersell', 'koriander', 'piparmunt', 'meliss', 'tuumian', 'rosmariin', 'salvei', 'oregano', 'lavendel', 'iisop', 'varemerohi', 'leeskputk', 'kikkaputk', 'kassimunt', 'apteegitill'],
      ['maasikas', 'metsmaasikas', 'vaarikas', 'mustsorstar', 'punanesorstar', 'karusmari', 'mustikas', 'viinapuu', 'astelpaju', 'aroonia', 'kuslapuu'],
      ['ounapuu', 'ploomipuu', 'kirsipuu'],
      ['saialill', 'tagetes', 'kurgirohi', 'mungalill', 'paevalill', 'kummel', 'siilkubar', 'raudrohi', 'naistepuna', 'palderjan', 'monarda', 'mustkoomen'],
    ];

    for (const group of groups) {
      const keys = group.map((id) => resolvePlantLogoKey({ plantId: id }));
      expect(new Set(keys).size).toBe(group.length);
    }
  });

  it('renders valid SVG artwork with distinct data-plant-logo for every catalog plant and supports nested SVG coordinates', () => {
    const { container } = render(
      <div>
        {DEFAULT_PLANTS.map((plant) => (
          <BotanicalPlantIcon
            key={plant.id}
            plantId={plant.id}
            plantName={plant.name}
            plantIcon={plant.icon}
            size={28}
          />
        ))}
        <svg viewBox="0 0 100 100">
          <BotanicalPlantIcon plantId="astelpaju" plantName="Astelpaju" x={12} y={18} size={24} />
        </svg>
      </div>
    );

    const svgs = container.querySelectorAll('svg[data-plant-logo]');
    expect(svgs.length).toBe(91);
    svgs.forEach((svg) => {
      expect(svg.getAttribute('viewBox')).toBe('0 0 32 32');
      expect(svg.querySelector('g')).toBeTruthy();
    });

    const nested = container.querySelector('svg[data-plant-logo="astelpaju"][x="12"][y="18"]');
    expect(nested).toBeTruthy();
  });

  it('delegates legacy PlantIcon directly to BotanicalPlantIcon', () => {
    const { container } = render(<PlantIcon plantKey="brokoli" size={24} />);
    const svg = container.querySelector('svg[data-plant-logo="brokoli"]');
    expect(svg).toBeTruthy();
  });

  it('replaces emoji picker with full 90-logo categorized BotanicalLogoPicker in AddPlantDialog', () => {
    const onConfirm = vi.fn();
    const { container } = render(
      <GardenProvider>
        <AddPlantDialog isOpen onDismiss={vi.fn()} onConfirm={onConfirm} />
      </GardenProvider>
    );

    expect(ALL_BOTANICAL_LOGO_PRESETS.length).toBe(90);
    expect(screen.getByTestId('botanical_logo_picker')).toBeTruthy();
    expect(container.textContent).not.toMatch(/[🍅🥒🥕🧅🧄🥔🥦🥬🫛🫘🍓🎃🫑🌶🍉🍈🌽🍇🍒🫐🍎🌻🌺🌼🌸]/);

    // Filter to Berries & Orchard and pick Sea Buckthorn (astelpaju)
    fireEvent.click(screen.getByRole('tab', { name: /Marjad ja viljapuud/i }));
    fireEvent.click(screen.getByTestId('plant_icon_option_astelpaju'));
    fireEvent.change(screen.getByTestId('add_custom_plant_name_input'), {
      target: { value: 'Kuldne astelpaju' },
    });
    fireEvent.click(screen.getByTestId('confirm_add_custom_plant_btn'));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onConfirm.mock.calls[0][2]).toBe('logo:astelpaju');
  });

  it('renders frameless BotanicalPlantIcon across PlantCard, SeedPacketEditorSheet, and AddJournalDialog with zero raw plant emojis', () => {
    const plant = DEFAULT_PLANTS.find((p) => p.id === 'kurgirohi')!;
    const { container: cardContainer } = render(
      <GardenProvider>
        <PlantCard plant={plant} onClick={vi.fn()} />
      </GardenProvider>
    );
    expect(cardContainer.querySelector('svg[data-plant-logo="kurgirohi"]')).toBeTruthy();

    const { container: seedContainer } = render(
      <SeedPacketEditorSheet
        isOpen
        onClose={vi.fn()}
        allPlants={DEFAULT_PLANTS}
        referenceYear={2026}
        language="et"
        initialPlant={plant}
        onSave={vi.fn()}
      />
    );
    expect(seedContainer.querySelector('svg[data-plant-logo="kurgirohi"]')).toBeTruthy();
    expect(seedContainer.textContent).not.toMatch(/[🍅🥒🥕🧅🧄🥔🥦🥬🫛🫘🍓🎃🫑🌶🍉🍈🌽🍇🍒🫐🍎🌻🌺🌼🌸]/);

    const { container: journalContainer } = render(
      <GardenProvider>
        <AddJournalDialog isOpen onDismiss={vi.fn()} onConfirm={vi.fn()} />
      </GardenProvider>
    );
    expect(journalContainer.querySelector('svg[data-plant-logo]')).toBeTruthy();
    expect(journalContainer.textContent).not.toMatch(/[🍅🥒🥕🧅🧄🥔🥦🥬🫛🫘🍓🎃🫑🌶🍉🍈🌽🍇🍒🫐🍎🌻🌺🌼🌸]/);
  });
});

import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { DEFAULT_PLANTS } from '../data/defaultPlants';
import {
  buildVarietyMilestoneTaskDrafts,
  computeVarietySchedule,
  getEstonianVarietiesForPlant
} from '../data/estonianVarieties';
import { buildFrostTunedStarterTasks } from './starterGardenPresets';
import { GardenProvider } from '../context/GardenContext';
import { PlantsCatalogScreen } from '../screens/PlantsCatalogScreen';
import { PlantDetailDialog } from '../components/dialogs/PlantDetailDialog';

describe('Estonian Variety Registry, Greenhouse Crops & Medicinal Herbs', () => {
  it('registers all 12 METK/Jõgeva and 5 classic tomato cultivars in the structured Estonian registry', () => {
    const tomatoVarieties = getEstonianVarietiesForPlant('tomat');
    expect(tomatoVarieties.length).toBe(17);

    const names = tomatoVarieties.map((v) => v.name);
    for (const expected of [
      'Malle F1',
      'Valve',
      'Koit',
      'Evelle',
      'Visa F1',
      'Varto',
      'Maike',
      'Terma',
      'Mato',
      'Vilja',
      'Erk',
      'Piibe',
      'Härjasüda (Oxheart)',
      'Tolstoi F1',
      'Sungold F1',
      'Venus',
      'Black Cherry'
    ]) {
      expect(names).toContain(expected);
    }

    const metkCount = tomatoVarieties.filter((v) => v.origin === 'metk_jogeva').length;
    expect(metkCount).toBe(12);
  });

  it('includes the 6 new greenhouse crops and 11 new Estonian medicinal herbs in DEFAULT_PLANTS', () => {
    const byId = new Map(DEFAULT_PLANTS.map((p) => [p.id, p]));

    for (const ghId of ['baklazaan', 'tomatillo', 'pakchoi', 'mizuna', 'jalapeno', 'habanero']) {
      const plant = byId.get(ghId);
      expect(plant, `Missing greenhouse crop ${ghId}`).toBeDefined();
      expect(plant?.isGreenhouseCrop).toBe(true);
      expect(plant?.prickOutDaysAfterSow).toBeGreaterThan(0);
    }

    for (const medId of [
      'siilkubar',
      'raudrohi',
      'naistepuna',
      'palderjan',
      'monarda',
      'varemerohi',
      'leeskputk',
      'kikkaputk',
      'kassimunt',
      'apteegitill',
      'mustkoomen'
    ]) {
      const plant = byId.get(medId);
      expect(plant, `Missing medicinal herb ${medId}`).toBeDefined();
      expect(plant?.isMedicinalHerb).toBe(true);
    }
  });

  it('calibrates variety Ettekülv, Pikeerimine, and Mahapanek dates to Estonian county frost date & environment', () => {
    const valve = getEstonianVarietiesForPlant('tomat').find((v) => v.id === 'tomat-valve')!;
    expect(valve).toBeDefined();

    const saaremaaGh = computeVarietySchedule({
      variety: valve,
      springFrostDate: '05-05',
      todayIso: '2026-02-20',
      targetEnvironment: 'greenhouse'
    });
    const tartumaaGh = computeVarietySchedule({
      variety: valve,
      springFrostDate: '05-24',
      todayIso: '2026-02-20',
      targetEnvironment: 'greenhouse'
    });
    const tartumaaOpen = computeVarietySchedule({
      variety: valve,
      springFrostDate: '05-24',
      todayIso: '2026-02-20',
      targetEnvironment: 'openGround'
    });

    // Saaremaa frost is 19 days earlier than Tartumaa
    expect(saaremaaGh.sowDateIso < tartumaaGh.sowDateIso).toBe(true);
    expect(saaremaaGh.prickOutDateIso < tartumaaGh.prickOutDateIso).toBe(true);
    expect(saaremaaGh.plantOutDateIso < tartumaaGh.plantOutDateIso).toBe(true);

    // Greenhouse planting is earlier than open-ground planting
    expect(tartumaaGh.plantOutDateIso < tartumaaOpen.plantOutDateIso).toBe(true);

    // Order: sow -> prickOut -> plantOut -> harvest
    expect(tartumaaGh.sowDateIso < tartumaaGh.prickOutDateIso).toBe(true);
    expect(tartumaaGh.prickOutDateIso < tartumaaGh.plantOutDateIso).toBe(true);
    expect(tartumaaGh.plantOutDateIso < tartumaaGh.harvestStartIso).toBe(true);

    // Draft generation creates 3 tasks and deduplicates cleanly
    const drafts = buildVarietyMilestoneTaskDrafts({
      variety: valve,
      plantName: 'Tomat',
      springFrostDate: '05-15',
      todayIso: '2026-02-20',
      targetEnvironment: 'greenhouse',
      language: 'et'
    });
    expect(drafts).toHaveLength(3);
    expect(drafts[0].title).toContain('Ettekülv: Valve');
    expect(drafts[1].title).toContain('Pikeerimine: Valve');
    expect(drafts[2].title).toContain('Mahapanek (kasvuhoonesse): Valve');
  });

  it('auto-generates Ettekülv, Pikeerimine, and Mahapanek tasks when creating a greenhouse bed', () => {
    const drafts = buildFrostTunedStarterTasks({
      bedId: 'gh_bed_1',
      bedName: 'Kütteta kasvuhoone',
      coverType: 'greenhouse',
      plantIds: ['tomat', 'baklazaan'],
      catalogPlants: DEFAULT_PLANTS,
      springFrostDate: '05-15',
      todayIso: '2026-02-10',
      language: 'et'
    });

    const tomatoTasks = drafts.filter((d) => d.plantId === 'tomat');
    const eggplantTasks = drafts.filter((d) => d.plantId === 'baklazaan');

    expect(tomatoTasks).toHaveLength(3);
    expect(tomatoTasks.some((t) => t.title.includes('Ettekülv'))).toBe(true);
    expect(tomatoTasks.some((t) => t.title.includes('Pikeeri'))).toBe(true);
    expect(tomatoTasks.some((t) => t.title.includes('kasvuhoonesse'))).toBe(true);

    expect(eggplantTasks).toHaveLength(3);
    expect(eggplantTasks.some((t) => t.title.includes('Pikeeri'))).toBe(true);

    // Deduplication prevents duplicates if triggered again with existing tasks
    const existingTasks = drafts.map((d, idx) => ({
      id: `t_${idx}`,
      title: d.title,
      dueDate: d.dueDate,
      completed: false,
      category: d.category,
      plantId: d.plantId,
      bedId: d.bedId,
      bedName: d.bedName,
      createdAt: '2026-02-10'
    }));
    const secondPass = buildFrostTunedStarterTasks({
      bedId: 'gh_bed_1',
      bedName: 'Kütteta kasvuhoone',
      coverType: 'greenhouse',
      plantIds: ['tomat', 'baklazaan'],
      catalogPlants: DEFAULT_PLANTS,
      springFrostDate: '05-15',
      todayIso: '2026-02-10',
      language: 'et',
      existingTasks
    });
    expect(secondPass).toHaveLength(0);
  });

  it('filters Kasvuhoone and Ravimtaimed in PlantsCatalogScreen and finds Tomat when searching Valve', () => {
    render(
      <GardenProvider>
        <PlantsCatalogScreen onSelectPlant={vi.fn()} onOpenAddCustomPlant={vi.fn()} />
      </GardenProvider>
    );

    // Open category filters (collapsed by default for calmer scanning)
    fireEvent.click(screen.getByTestId('toggle_advanced_filters'));

    // Greenhouse filter shows Baklažaan & Jalapeno
    fireEvent.click(screen.getByTestId('plant_category_greenhouse'));
    expect(screen.getByText(/Baklažaan/i)).toBeTruthy();
    expect(screen.getByText(/Jalapeno pipar/i)).toBeTruthy();

    // Medicinal filter shows Punane siilkübar & Harilik naistepuna
    fireEvent.click(screen.getByTestId('plant_category_medicinal'));
    expect(screen.getByText('Punane siilkübar')).toBeTruthy();
    expect(screen.getByText('Harilik naistepuna')).toBeTruthy();

    // Reset to all & search METK variety name "Valve" -> matches Tomat
    fireEvent.click(screen.getByTestId('plant_category_all'));
    fireEvent.change(screen.getByTestId('plant_search_field'), { target: { value: 'Valve' } });
    expect(screen.getByText(/^Tomat$/i)).toBeTruthy();
  });

  it('renders the structured Estonian Variety Registry in PlantDetailDialog, schedules variety tasks, and passes axe a11y', async () => {
    const tomato = DEFAULT_PLANTS.find((p) => p.id === 'tomat')!;
    const { container } = render(
      <GardenProvider>
        <PlantDetailDialog plant={tomato} onDismiss={vi.fn()} />
      </GardenProvider>
    );

    expect(screen.getByTestId('estonian_variety_registry')).toBeTruthy();
    expect(screen.getByTestId('variety_row_tomat-valve')).toBeTruthy();
    expect(screen.getByTestId('variety_row_tomat-harjasuda')).toBeTruthy();

    // Filter to METK / Jõgeva only
    fireEvent.click(screen.getByTestId('variety_filter_metk'));
    expect(screen.getByTestId('variety_row_tomat-valve')).toBeTruthy();
    expect(screen.queryByTestId('variety_row_tomat-harjasuda')).toBeNull();

    // 1-click schedule Valve tasks
    fireEvent.click(screen.getByTestId('variety_add_tasks_btn_tomat-valve'));
    expect(screen.getByTestId('plant_detail_feedback_toast')).toBeTruthy();
    expect(screen.getByTestId('plant_detail_feedback_toast').textContent).toContain('Valve');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });
});

import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { QuickJumpPalette } from '../layout/QuickJumpPalette';
import { CalmTodayHeader } from '../home/CalmTodayHeader';
import { CalendarScreen } from '../../screens/CalendarScreen';
import { GardenProvider } from '../../context/GardenContext';
import { INITIAL_JOURNAL } from '../../data/defaultData';
import { DEFAULT_COMFORT_PREFS } from '../../logic/comfortPreferences';

describe('Round 50: Live Desktop & Mobile Visual Polish and Care Discoverability', () => {
  it('surfaces Soil & Compost and Orchard & Berries in Quick Jump with diacritic-insensitive Estonian search', async () => {
    const onOpenCareWorkspace = vi.fn();
    const onClose = vi.fn();

    const { container } = render(
      <QuickJumpPalette
        isOpen={true}
        language="et"
        isDarkMode={false}
        comfortPrefs={DEFAULT_COMFORT_PREFS}
        beds={[]}
        plants={[]}
        isCloudAvailable={false}
        onClose={onClose}
        onNavigate={vi.fn()}
        onSelectPlant={vi.fn()}
        onOpenAddTask={vi.fn()}
        onOpenAddBed={vi.fn()}
        onOpenSeedPlanner={vi.fn()}
        onOpenPlantClinic={vi.fn()}
        onOpenCareWorkspace={onOpenCareWorkspace}
        onOpenSoilRecipes={vi.fn()}
        onOpenBinder={vi.fn()}
        onOpenShareGarden={vi.fn()}
        onOpenSettings={vi.fn()}
        onToggleDarkMode={vi.fn()}
        onToggleCalmFocus={vi.fn()}
        onToggleEasyRead={vi.fn()}
        onToggleReducedMotion={vi.fn()}
      />
    );

    const searchInput = screen.getByRole('combobox');
    fireEvent.change(searchInput, { target: { value: 'dolomiit' } });

    const soilOption = await screen.findByText('Muld, kompost ja maheväetised');
    fireEvent.click(soilOption);
    expect(onOpenCareWorkspace).toHaveBeenCalledWith('soil');
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.change(searchInput, { target: { value: 'loikus' } });
    const orchardOption = await screen.findByText('Viljapuud ja marjapõõsad');
    fireEvent.click(orchardOption);
    expect(onOpenCareWorkspace).toHaveBeenCalledWith('orchard');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('opens Calendar Care directly into Soil & Compost or Orchard & Berries via careFocusRequest.subTab and labels tab Hooldus', async () => {
    const { rerender } = render(
      <GardenProvider>
        <CalendarScreen careFocusRequest={{ subTab: 'soil', nonce: 1 }} />
      </GardenProvider>
    );

    const careTab = screen.getByTestId('calendar_tab_care');
    expect(careTab.textContent).toContain('Hooldus');
    expect(careTab.getAttribute('aria-selected')).toBe('true');

    await waitFor(() => {
      expect(screen.getByTestId('care_subtab_soil').getAttribute('aria-selected')).toBe('true');
      expect(screen.getByTestId('soil_compost_care_panel')).toBeTruthy();
    }, { timeout: 10_000 });

    rerender(
      <GardenProvider>
        <CalendarScreen careFocusRequest={{ subTab: 'orchard', nonce: 2 }} />
      </GardenProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('care_subtab_orchard').getAttribute('aria-selected')).toBe('true');
      expect(screen.getByTestId('orchard_perennial_care_panel')).toBeTruthy();
    }, { timeout: 10_000 });
  });

  it('ensures CalmTodayHeader weather and frost triggers keep 44px touch target classes and pass axe', async () => {
    const onOpenClimateDrawer = vi.fn();
    const { container } = render(
      <CalmTodayHeader
        formattedDate="14. detsember"
        locationName="Tallinn"
        temperature={-1.5}
        weatherDescription="Mõõdukas lumesadu"
        frostAlertCount={2}
        activeTaskCount={3}
        completedTaskCount={1}
        language="et"
        onOpenAddTask={vi.fn()}
        onOpenClimateDrawer={onOpenClimateDrawer}
      />
    );

    const weatherBtn = screen.getByTestId('home_header_weather_glance');
    expect(weatherBtn.className).toContain('min-h-[44px]');
    fireEvent.click(weatherBtn);
    expect(onOpenClimateDrawer).toHaveBeenCalledTimes(1);

    const frostBtn = screen.getByRole('button', { name: 'Öökülmaoht' });
    expect(frostBtn.className).toContain('min-h-[44px]');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('uses natural Estonian conjunction "ja" instead of "&" in default journal titles', () => {
    const offending = INITIAL_JOURNAL.filter((entry) => entry.title.includes(' & '));
    expect(offending).toHaveLength(0);
  });
});

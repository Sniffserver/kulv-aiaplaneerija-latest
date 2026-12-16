import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import axe from 'axe-core';
import { SharedGardenViewer } from '../garden/SharedGardenViewer';
import { YardPlanToolbar } from '../garden/YardPlanToolbar';
import { BedDetailDrawer } from '../garden/BedDetailDrawer';
import { PwaLifecycleBanner } from '../pwa/PwaLifecycleBanner';
import { GardenProvider } from '../../context/GardenContext';
import { pwaLifecycle } from '../../lib/pwa/registerSw';
import type { GardenBed, Plant } from '../../types';
import type { SharedGardenRecord } from '../../services/sharedGardenService';

const ROOT_DIR = path.resolve(__dirname, '../../..');

const SAMPLE_SHARE: SharedGardenRecord = {
  shareId: 'kulv-demo-2026',
  title: 'Pärnu ürdiaed 2026',
  regionLabel: 'Lääne-Eesti',
  seasonYear: 2026,
  bedCount: 1,
  plantCount: 3,
  updatedAtIso: '2026-05-01T08:00:00Z',
  snapshot: {
    yardWidthM: 12,
    yardLengthM: 16,
    beds: [
      {
        id: 'bed-1',
        name: 'Kasvuhoone peenar',
        type: 'greenhouse',
        width: 1.2,
        length: 3,
        x: 2,
        y: 2,
        rotation: 0,
        coverType: 'greenhouse',
        crops: [
          { plantId: 'tomat', plantName: 'Tomat', plantIcon: 'logo:tomat', count: 2 },
          { plantId: 'basiilik', plantName: 'Basiilik', plantIcon: 'logo:basiilik', count: 1 }
        ]
      }
    ]
  }
};

const SAMPLE_PLANT: Plant = {
  id: 'tomat',
  name: 'Tomat',
  nameEn: 'Tomato',
  scientificName: 'Solanum lycopersicum',
  family: 'Solanaceae',
  icon: 'logo:tomat',
  varieties: ['Malle F1'],
  optimalSowDateStart: '03-15',
  optimalPlantOutDate: '05-20',
  optimalHarvestDate: '08-01',
  spacingCm: 50,
  rowSpacingCm: 60,
  depthCm: 1,
  daysToMaturity: 75,
  sunNeed: 'full',
  sunHoursMin: 6,
  waterNeed: 'medium',
  weeksBeforeFrostSowIndoors: 8,
  weeksAfterFrostPlantOut: 1,
  greenhouseShiftWeeks: -3,
  companionsGood: ['basiilik'],
  companionsBad: ['kartul'],
  description: 'Päikeseline kasvuhoonetomat.',
  isNordicSuitable: true
};

const SAMPLE_BED: GardenBed = {
  id: 'bed-1',
  name: 'Kasvuhoone peenar',
  type: 'greenhouse',
  width: 1.2,
  length: 3,
  height: 0.4,
  coverType: 'greenhouse',
  notes: '',
  x: 1,
  y: 1,
  rotation: 0,
  calculatedSunHours: 7,
  plantings: [
    {
      id: 'p1',
      bedId: 'bed-1',
      plantId: 'tomat',
      plantName: 'Tomat',
      plantIcon: 'logo:tomat',
      gridX: 0,
      gridY: 0,
      year: 2026,
      dateAdded: '2026-05-01'
    },
    {
      id: 'p2',
      bedId: 'bed-1',
      plantId: 'basiilik',
      plantName: 'Basiilik',
      plantIcon: 'logo:basiilik',
      gridX: 1,
      gridY: 0,
      year: 2026,
      dateAdded: '2026-05-01'
    }
  ]
};

describe('Round 46 — Performance, PWA, Print/Share & Yard Ergonomics', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('configures PWA shortcuts in public/manifest.json and bounded network timeouts in public/sw.js', () => {
    const manifest = JSON.parse(
      fs.readFileSync(path.join(ROOT_DIR, 'public/manifest.json'), 'utf8')
    );
    const swSource = fs.readFileSync(path.join(ROOT_DIR, 'public/sw.js'), 'utf8');

    expect(manifest.display).toBe('standalone');
    expect(Array.isArray(manifest.shortcuts)).toBe(true);
    expect(manifest.shortcuts.length).toBeGreaterThanOrEqual(4);
    expect(manifest.shortcuts.some((s: { url: string }) => s.url === '/#garden')).toBe(true);
    expect(manifest.shortcuts.some((s: { url: string }) => s.url === '/#calendar')).toBe(true);

    expect(swSource).toContain('NAVIGATION_NETWORK_TIMEOUT_MS');
    expect(swSource).toContain('WEATHER_NETWORK_TIMEOUT_MS');
    expect(swSource).toContain('fetchWithTimeout');
    expect(swSource).toContain("url.hostname === 'fonts.googleapis.com'");
    expect(swSource).toContain("url.hostname === 'fonts.gstatic.com'");
    expect(swSource).not.toContain("url.hostname.includes('googleapis.com')");
    expect(swSource).not.toContain("url.hostname.includes('gstatic.com')");
    expect(swSource).toContain("url.hostname === 'firestore.googleapis.com'");
    expect(swSource).toContain("url.hostname === 'identitytoolkit.googleapis.com'");
    expect(swSource).toContain("url.pathname === '/health'");
    expect(swSource).toContain("url.pathname === '/readyz'");

    const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    expect(indexHtml).toContain('href="/manifest.json"');
    expect(indexHtml).toContain('href="/favicon.ico"');
    expect(indexHtml).toContain('href="/icon.svg"');
    expect(indexHtml).toContain('href="/apple-touch-icon.png"');
  });

  it('includes theme-proof archival paper print tokens and exact-color SVG preservation in src/index.css', () => {
    const css = fs.readFileSync(path.join(ROOT_DIR, 'src/index.css'), 'utf8');
    expect(css).toContain('html.dark,');
    expect(css).toContain('print-color-adjust: exact !important;');
    expect(css).toContain('display: table-header-group;');
    expect(css).toContain('overflow-x: clip;');
  });

  it('marks PWA lifecycle offline banner as non-printable (kulv-no-print) with zero axe violations', async () => {
    vi.spyOn(pwaLifecycle, 'getState').mockReturnValue({
      updateAvailable: false,
      isUpdating: false,
      canInstall: false,
      isStandalone: false,
      isIOS: false,
      isOnline: false
    });
    vi.spyOn(pwaLifecycle, 'subscribe').mockImplementation((listener) => {
      listener({
        updateAvailable: false,
        isUpdating: false,
        canInstall: false,
        isStandalone: false,
        isIOS: false,
        isOnline: false
      });
      return () => {};
    });

    const { container } = render(<PwaLifecycleBanner language="et" />);
    const banner = screen.getByTestId('pwa_offline_banner');
    expect(banner.className).toContain('kulv-no-print');

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it('adds Copy Link and Print/PDF controls to SharedGardenViewer with zero axe violations', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText }
    });
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});

    const { container } = render(
      <SharedGardenViewer
        shareId={SAMPLE_SHARE.shareId}
        language="et"
        onExitShare={vi.fn()}
        initialRecord={SAMPLE_SHARE}
      />
    );

    const copyBtn = screen.getByTestId('shared_garden_copy_btn');
    const printBtn = screen.getByTestId('shared_garden_print_btn');
    expect(copyBtn.className).toContain('min-h-[44px]');
    expect(printBtn.className).toContain('min-h-[44px]');

    fireEvent.click(copyBtn);
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(expect.stringContaining('#share=kulv-demo-2026'));
    });

    fireEvent.click(printBtn);
    expect(printSpy).toHaveBeenCalledTimes(1);

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it('shows live tabular zoom readout and 0.5m snap increment in YardPlanToolbar with zero axe violations', async () => {
    const { container } = render(
      <YardPlanToolbar
        language="et"
        t={(k) => k}
        canUndo={true}
        canRedo={false}
        onUndo={vi.fn()}
        onRedo={vi.fn()}
        showShortcutsModal={false}
        onOpenShortcuts={vi.fn()}
        showPresetsModal={false}
        onOpenPresets={vi.fn()}
        onOpenCadastral={vi.fn()}
        onOpenBinder={vi.fn()}
        onZoomIn={vi.fn()}
        onZoomOut={vi.fn()}
        onFitView={vi.fn()}
        zoomPercentage={125}
        snapToGrid={true}
        onToggleSnap={vi.fn()}
        toolMode="select"
        onSelectTool={vi.fn()}
        deletedCount={0}
        showTrashDrawer={false}
        onToggleTrash={vi.fn()}
        showSunHeatmap={false}
        onToggleSunHeatmap={vi.fn()}
        showCompanionOverlay={false}
        onToggleCompanionOverlay={vi.fn()}
        solarHour={12}
        onChangeSolarHour={vi.fn()}
        solarAltitude={48}
        solarSeasonId="midsummer"
        onChangeSolarSeason={vi.fn()}
      />
    );

    expect(screen.getByTestId('toolbar_zoom_readout').textContent).toBe('125%');
    fireEvent.click(screen.getByTestId('yard_tools_drawer_toggle'));
    expect(screen.getByTestId('toolbar_snap_increment').textContent).toContain('0,5 m');

    const results = await axe.run(container);
    expect(results.violations).toEqual([]);
  });

  it('renders active bed botanical crop preview icons inside BedDetailDrawer header', () => {
    render(
      <GardenProvider>
        <BedDetailDrawer
          isOpen={true}
          onClose={vi.fn()}
          beds={[SAMPLE_BED]}
          currentBed={SAMPLE_BED}
          onSelectBed={vi.fn()}
          onOpenAddBed={vi.fn()}
          onRequestDeleteBed={vi.fn()}
          allPlants={[SAMPLE_PLANT]}
          onPlantInCell={vi.fn()}
          onRemoveFromCell={vi.fn()}
          language="et"
        />
      </GardenProvider>
    );

    const preview = screen.getByTestId('bed_drawer_crop_preview');
    expect(preview).toBeTruthy();
    expect(preview.querySelectorAll('[data-plant-logo]').length).toBe(2);
  });
});

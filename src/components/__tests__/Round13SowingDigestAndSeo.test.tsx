import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { buildEstonianSeasonalDigest } from '../../logic/estonianSowingDigestEngine';
import { dispatchBrowserReminderAlert } from '../../services/browserReminderService';
import { EstonianSowingDigestCard } from '../home/EstonianSowingDigestCard';
import { SocialSharePreviewCard } from '../monetization/SocialSharePreviewCard';
import { syncSeoMetadata } from '../../lib/seoMetadata';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import { useSeedInventoryStore } from '../../stores/seedInventoryStore';
import type { DailyForecastItem, GardenBed } from '../../types';

const tomato = DEFAULT_PLANTS.find((p) => p.id === 'tomat') || DEFAULT_PLANTS[0];
const radish = DEFAULT_PLANTS.find((p) => p.id === 'redis') || DEFAULT_PLANTS[1];

const sampleBed: GardenBed = {
  id: 'bed-r13-1',
  name: 'Lõunapeenar',
  type: 'raisedBed',
  width: 1.2,
  length: 2.4,
  height: 0.35,
  x: 1,
  y: 1,
  rotation: 0,
  coverType: 'none',
  notes: '',
  calculatedSunHours: 8,
  plantings: [
    {
      id: 'p-r13-1',
      bedId: 'bed-r13-1',
      plantId: tomato.id,
      plantName: tomato.name,
      plantIcon: tomato.icon,
      gridX: 0,
      gridY: 0,
      year: 2026,
      dateAdded: '2026-03-01',
      seasonWave: 'spring',
      count: 4
    },
    {
      id: 'p-r13-2',
      bedId: 'bed-r13-1',
      plantId: radish.id,
      plantName: radish.name,
      plantIcon: radish.icon,
      gridX: 1,
      gridY: 0,
      year: 2026,
      dateAdded: '2026-03-01',
      seasonWave: 'spring',
      count: 16
    }
  ]
};

const frostForecast: DailyForecastItem[] = [
  {
    date: '2026-05-10',
    dayName: 'P',
    tempMin: -1.0,
    tempMax: 11.0,
    precipitationSum: 0,
    weatherCode: 0,
    weatherDescription: 'Selge',
    icon: 'sun'
  },
  {
    date: '2026-05-11',
    dayName: 'E',
    tempMin: 3.5,
    tempMax: 14.0,
    precipitationSum: 1,
    weatherCode: 2,
    weatherDescription: 'Vahelduv pilvisus',
    icon: 'cloud-sun'
  }
];

describe('Round 13: Estonian Seasonal Sowing Digest, Browser Alerts & SEO Share Cards', () => {
  beforeEach(() => {
    window.localStorage.clear();
    useSeedInventoryStore.setState({
      packets: [],
      shoppingChecks: {},
      customItems: [],
      preferredEstonianStore: 'auto'
    });
  });

  it('detects frost threats against threshold and generates deduplicated reminder alert candidates', async () => {
    const digest = buildEstonianSeasonalDigest({
      regionId: 'central',
      dailyForecast: frostForecast,
      beds: [sampleBed],
      allPlants: DEFAULT_PLANTS,
      tasks: [],
      packets: [],
      shoppingChecks: {},
      customItems: [],
      todayIso: '2026-05-10',
      year: 2026,
      language: 'et',
      frostThresholdC: 2
    });

    expect(digest.hasFrostThreat).toBe(true);
    expect(digest.frostAlertCount).toBe(1);
    expect(digest.alertCandidates.some((c) => c.kind === 'frost')).toBe(true);

    const frostCandidate = digest.alertCandidates.find((c) => c.kind === 'frost')!;
    const firstDispatch = await dispatchBrowserReminderAlert(
      {
        alertKey: frostCandidate.alertKey,
        title: frostCandidate.titleEt,
        body: frostCandidate.bodyEt
      },
      { todayIso: '2026-05-10' }
    );
    expect(['notification', 'service_worker', 'in_app_fallback']).toContain(
      firstDispatch.result.deliveredVia
    );

    // Same alert on the same day must be deduplicated
    const secondDispatch = await dispatchBrowserReminderAlert(
      {
        alertKey: frostCandidate.alertKey,
        title: frostCandidate.titleEt,
        body: frostCandidate.bodyEt
      },
      { todayIso: '2026-05-10', prefs: firstDispatch.updatedPrefs }
    );
    expect(secondDispatch.result.deliveredVia).toBe('deduplicated');
  });

  it('renders EstonianSowingDigestCard, filters frost alerts, sends a test alert, and creates a digest task', async () => {
    const onAddDigestTask = vi.fn();
    const onOpenShoppingList = vi.fn();
    const onOpenCalendar = vi.fn();

    render(
      <EstonianSowingDigestCard
        regionId="central"
        dailyForecast={frostForecast}
        beds={[sampleBed]}
        plants={DEFAULT_PLANTS}
        tasks={[]}
        language="et"
        onAddDigestTask={onAddDigestTask}
        onOpenShoppingList={onOpenShoppingList}
        onOpenCalendar={onOpenCalendar}
        now={new Date('2026-05-10T09:00:00Z')}
      />
    );

    expect(screen.getByTestId('estonian_sowing_digest_card')).toBeInTheDocument();

    // Open browser reminder settings and send a test alert
    fireEvent.click(screen.getByTestId('digest_reminders_panel_toggle'));
    expect(screen.getByTestId('digest_reminder_settings_panel')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('digest_send_test_alert_btn'));
    await waitFor(() => {
      expect(screen.getByTestId('digest_in_app_alert_banner')).toBeInTheDocument();
    });

    // Filter to frost items and add frost protection task
    fireEvent.click(screen.getByTestId('digest_filter_frost'));
    const addFrostBtn = screen.getByTestId('digest_add_task_digest_frost_2026-05-10');
    fireEvent.click(addFrostBtn);
    expect(onAddDigestTask).toHaveBeenCalledTimes(1);
  });

  it('synchronizes bilingual SEO head metadata and renders the 16:9 SocialSharePreviewCard', () => {
    syncSeoMetadata('pricing', 'et');
    expect(document.documentElement.lang).toBe('et');
    expect(document.title).toContain('KÜLV Pro hinnakiri');
    expect(
      document.querySelector('meta[property="og:locale"]')?.getAttribute('content')
    ).toBe('et_EE');

    syncSeoMetadata('home', 'en');
    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toContain('Dashboard & Frost Digest');
    expect(
      document.querySelector('meta[property="og:locale"]')?.getAttribute('content')
    ).toBe('en_US');

    render(<SocialSharePreviewCard language="et" />);
    expect(screen.getByTestId('social_share_preview_card')).toBeInTheDocument();
    expect(screen.getByTestId('social_share_native_btn')).toBeInTheDocument();
    expect(screen.getByTestId('social_share_copy_link_btn')).toBeInTheDocument();
  });
});

import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { CalmTodayHeader } from '../home/CalmTodayHeader';
import { OneStepFocusCard } from '../home/OneStepFocusCard';
import { TaskCard } from '../TaskCard';
import { WeatherWidget } from '../WeatherWidget';
import { PlantDetailDialog } from '../dialogs/PlantDetailDialog';
import { EstonianCheckoutSheet } from '../monetization/EstonianCheckoutSheet';
import { EstonianVatReceiptModal } from '../monetization/EstonianVatReceiptModal';
import { SocialSharePreviewCard } from '../monetization/SocialSharePreviewCard';
import { DEFAULT_BILLING_CATALOG } from '../../services/billingClient';
import { useSeedInventoryStore } from '../../stores/seedInventoryStore';
import type { Plant, Task, WeatherInfo } from '../../types';
import type { BillingReceiptSummary } from '../../types/billing';

const MOCK_PLANT: Plant = {
  id: 'tomat',
  name: 'Tomat',
  nameEn: 'Tomato',
  scientificName: 'Solanum lycopersicum',
  family: 'Solanaceae',
  icon: '🍅',
  varieties: ['Malle F1', 'Mato'],
  optimalSowDateStart: '03-15',
  optimalPlantOutDate: '05-25',
  optimalHarvestDate: '08-10',
  spacingCm: 50,
  rowSpacingCm: 60,
  depthCm: 1,
  daysToMaturity: 75,
  sunNeed: 'full',
  sunHoursMin: 6,
  waterNeed: 'high',
  weeksBeforeFrostSowIndoors: 8,
  weeksAfterFrostPlantOut: 1,
  greenhouseShiftWeeks: 3,
  companionsGood: ['basiilik'],
  companionsBad: ['kartul'],
  description: 'Eesti kasvuhoonetomat.',
  isNordicSuitable: true
};

vi.mock('../../context/GardenContext', () => ({
  useGarden: () => ({
    language: 'et' as const,
    weather: null,
    plants: [MOCK_PLANT],
    beds: [],
    settings: {
      springFrostDate: '05-20',
      autumnFrostDate: '09-25',
      locationName: 'Tartu'
    },
    addTask: vi.fn()
  })
}));

describe('Round 44: Home, Weather, Tasks, Plant Detail & Billing Visual Craft', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSeedInventoryStore.setState({ packets: [] });
  });

  it('CalmTodayHeader, TaskCard, and OneStepFocusCard use plain Estonian aiatöö copy, singular/plural grammar, and pass axe', async () => {
    const sampleTask: Task = {
      id: 't-44',
      title: 'Kasta kasvuhoone tomateid enne lõunat',
      category: 'water',
      dueDate: '2026-05-19',
      completed: false,
      createdAt: '2026-05-19T07:30:00Z'
    };

    const { container } = render(
      <div>
        <CalmTodayHeader
          formattedDate="T, 19. mai"
          locationName="Tartu"
          temperature={15}
          weatherDescription="Vahelduv pilvisus"
          frostAlertCount={1}
          activeTaskCount={2}
          completedTaskCount={1}
          language="et"
          onOpenAddTask={vi.fn()}
          onOpenQuickHarvest={vi.fn()}
          onOpenClimateDrawer={vi.fn()}
          onToggleCalmFocus={vi.fn()}
        />
        <h2 className="sr-only">Tänased aiatööd</h2>
        <TaskCard
          task={sampleTask}
          onToggle={vi.fn()}
          onDelete={vi.fn()}
          onDeferTomorrow={vi.fn()}
          language="et"
        />
        <OneStepFocusCard
          task={sampleTask}
          remainingCount={1}
          language="et"
          defaultSprintMinutes={10}
          onComplete={vi.fn()}
          onDeferTomorrow={vi.fn()}
          onSkipNext={vi.fn()}
        />
      </div>
    );

    expect(screen.getByRole('button', { name: /Lisa aiatöö/i })).toBeInTheDocument();
    expect(screen.getByTestId('task_checkbox_t-44')).toHaveAttribute(
      'aria-label',
      'Märgi aiatöö tehtuks: Kasta kasvuhoone tomateid enne lõunat'
    );
    expect(screen.getByText('1 töö ootab rahulikult')).toBeInTheDocument();

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('WeatherWidget renders Päev / Öö label, selected-day gardening takeaway across forecast days, and passes axe', async () => {
    const user = userEvent.setup();
    const weather: WeatherInfo = {
      locationName: 'Tartu',
      lat: 58.38,
      lng: 26.72,
      temperature: 14.2,
      apparentTemperature: 13.5,
      tempMax: 16,
      tempMin: 6,
      relativeHumidity: 62,
      windSpeed: 3.2,
      precipitation: 0,
      weatherDescription: 'Selge',
      icon: '☀️',
      isLive: true,
      dailyForecast: [
        {
          date: '2026-05-19',
          dayName: 'Täna',
          weatherCode: 0,
          tempMax: 17,
          tempMin: 7,
          precipitationSum: 0,
          precipitationProbability: 10,
          weatherDescription: 'Päikeseline',
          icon: '☀️',
          frostRisk: 'none'
        },
        {
          date: '2026-05-20',
          dayName: 'Homme',
          weatherCode: 3,
          tempMax: 9,
          tempMin: -1,
          precipitationSum: 0,
          precipitationProbability: 15,
          weatherDescription: 'Selge ja külm',
          icon: '❄️',
          frostRisk: 'moderate'
        }
      ],
      alerts: [],
      tips: []
    };

    const { container } = render(<WeatherWidget weather={weather} language="et" />);

    expect(screen.getByText('Päev / Öö')).toBeInTheDocument();
    expect(screen.getByTestId('weather_selected_day_takeaway')).toHaveTextContent(
      /Hea päev külviks/i
    );

    await user.click(screen.getByTestId('weather_forecast_day_1'));
    expect(screen.getByTestId('weather_selected_day_takeaway')).toHaveTextContent(
      /Kata külmaõrnad taimed kattelooriga/i
    );

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('PlantDetailDialog shows at-a-glance planting facts, plain Estonian tabs without &, singular vault count, and passes axe', async () => {
    useSeedInventoryStore.setState({
      packets: [
        {
          id: 'pkt-1',
          plantId: 'tomat',
          cropName: 'Tomat',
          variety: 'Malle F1',
          packetsRemaining: 1,
          seedsPerPacket: 20,
          purchaseYear: 2025,
          expiryYear: 2028,
          updatedAt: '2026-03-01T10:00:00Z'
        }
      ]
    });

    const { container } = render(<PlantDetailDialog plant={MOCK_PLANT} onDismiss={vi.fn()} />);

    const facts = screen.getByTestId('plant_detail_quick_facts');
    expect(facts).toHaveTextContent(/Külviaeg/i);
    expect(facts).toHaveTextContent(/~75 päeva/i);
    expect(facts).toHaveTextContent(/50 cm/i);
    expect(facts).toHaveTextContent(/Põhjamaine/i);

    expect(screen.getByTestId('plant_detail_vault_status')).toHaveTextContent('1 pakk varus');
    expect(screen.getByTestId('plant_detail_tab_healthProblems')).toHaveTextContent(
      'Tervis ja kahjurid'
    );
    expect(screen.getByTestId('plant_detail_tab_reliability')).toHaveTextContent(
      'Allikad ja teadus'
    );

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('EstonianCheckoutSheet, EstonianVatReceiptModal, and SocialSharePreviewCard use theme-aware dark primary tokens and pass axe', async () => {
    const receipt: BillingReceiptSummary = {
      merchantReference: 'KULV-2026-0519',
      planId: 'pro_annual',
      provider: 'montonio',
      paymentMethod: 'swedbank',
      currency: 'EUR',
      originalCents: 2900,
      discountCents: 0,
      grossCents: 2900,
      netCents: 2339,
      vatCents: 561,
      vatRatePercent: 24,
      issuedAt: '2026-05-19T10:00:00Z',
      expiresAt: '2027-05-19T10:00:00Z',
      seller: {
        name: 'KÜLV OÜ',
        regCode: '16900001',
        vatNumber: 'EE102700001',
        address: 'Tallinn, Eesti',
        supportEmail: 'tugi@kulv.ee',
        configured: true
      }
    };

    const { container: checkoutContainer } = render(
      <EstonianCheckoutSheet
        isOpen
        initialPlanId="pro_annual"
        language="et"
        catalog={DEFAULT_BILLING_CATALOG}
        onClose={vi.fn()}
        onOpenLegal={vi.fn()}
      />
    );

    expect(screen.getByTestId('checkout_step_guide')).toHaveTextContent(/1\. Vali pakett/i);
    expect(checkoutContainer.innerHTML).not.toContain('dark:text-[#A7C080]');
    expect((await axe(checkoutContainer)).violations).toHaveLength(0);

    const { container: receiptAndShare } = render(
      <div>
        <EstonianVatReceiptModal receipt={receipt} language="et" onClose={vi.fn()} />
        <SocialSharePreviewCard language="et" />
      </div>
    );

    expect(screen.getByTestId('vat_receipt_gross_amount').className).toContain(
      'dark:text-[var(--kulv-primary,#A7C080)]'
    );
    expect(screen.getByTestId('vat_receipt_print_btn').className).toContain('w-full sm:w-auto');
    expect(receiptAndShare.innerHTML).not.toContain('dark:text-[#A7C080]');
    expect((await axe(receiptAndShare)).violations).toHaveLength(0);
  });
});

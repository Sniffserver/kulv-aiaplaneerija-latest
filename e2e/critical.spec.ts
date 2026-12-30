import { test, expect } from '@playwright/test';
import {
  expandPlantsSecondaryViews,
  mockWeatherApis,
  navigateToScreen,
  openHomeMoreDrawerTab,
  openSettingsModal
} from './helpers';

test.describe('KÜLV Critical Flows', () => {
  test.beforeEach(async ({ page }) => {
    await mockWeatherApis(page);
  });

  test('1. Rakendus käivitub ja pealkiri on nähtav', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/KÜLV/i);
  });

  test('2. Aiapäeviku avamine ja kirje lisamine', async ({ page }) => {
    await page.goto('/');
    await navigateToScreen(page, 'journal');
    await expect(page.locator('text=Uus sissekanne').first()).toBeVisible();
  });

  test('3. Seadete modaali avamine ja sulgemine ESC klahviga', async ({ page }) => {
    await page.goto('/');
    await openSettingsModal(page);
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).not.toBeVisible();
  });

  test('4. 2D aia plaanil on päikese soojuskaart, peenra sahtel ja 3D vaade on eemaldatud', async ({ page }) => {
    await page.goto('/');
    await navigateToScreen(page, 'garden');

    await expect(page.getByTestId('planner_mode_yard_btn')).toBeVisible();
    await expect(page.getByTestId('planner_mode_3d_btn')).toHaveCount(0);

    // Toggle seasonal sun-exposure heatmap
    await page.getByTestId('yard_tools_drawer_toggle').click();
    await page.getByTestId('sun_heatmap_toggle_btn').click();
    await expect(page.getByTestId('sun_heatmap_legend')).toBeVisible();
    await expect(page.getByTestId('sun_heatmap_overlay_layer')).toBeVisible();

    // Open quick Bed Detail Drawer
    await page.getByTestId('planner_mode_bed_btn').click();
    await expect(page.getByTestId('bed_detail_drawer')).toBeVisible();
    await page.getByTestId('close_bed_drawer_btn').click();
    await expect(page.getByTestId('bed_detail_drawer')).not.toBeVisible();

    // Switch to Beds & Tracker overview and back to 2D Layout
    await page.getByTestId('planner_mode_tracker_btn').click();
    await expect(page.getByTestId('garden_bed_tracker_panel')).toBeVisible();
    await page.getByTestId('planner_mode_yard_btn').click();
    await expect(page.getByTestId('planner_mode_yard_btn')).toHaveAttribute('aria-selected', 'true');
  });

  test('5. Ehitised ja Taristu & Vesi on tavarežiimis peidetud ning avanevad Seadete Täiustatud režiimist', async ({
    page
  }) => {
    await page.goto('/');
    await navigateToScreen(page, 'garden');

    await expect(page.getByTestId('yard_object_dock')).toBeVisible();
    // On mobile (< 768px), YardObjectDock starts collapsed to keep the 2D canvas uncluttered
    const dockToggle = page.getByTestId('dock_collapse_toggle');
    if ((await dockToggle.getAttribute('aria-expanded')) === 'false') {
      await dockToggle.click();
    }

    await expect(page.getByTestId('dock_tab_structures')).toHaveCount(0);
    await expect(page.getByTestId('dock_tab_infrastructure')).toHaveCount(0);
    await expect(page.getByTestId('tool_polygon_btn')).toHaveCount(0);
    await expect(page.getByTestId('tool_polyline_btn')).toHaveCount(0);
    await expect(page.getByTestId('yard_open_cadastral_search_btn')).toHaveCount(0);
    await expect(page.getByTestId('preset_card_preset_greenhouse')).toBeVisible();

    // Open Settings and enable Advanced Mode
    await openSettingsModal(page);
    const toggle = page.getByTestId('settings_advanced_mode_toggle');
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-checked', 'true');
    await page.getByTestId('settings_save_btn').click();

    // Dock and toolbar now unlock Advanced pro tools
    if ((await dockToggle.getAttribute('aria-expanded')) === 'false') {
      await dockToggle.click();
    }
    const expandCatalogBtn = page.getByTestId('dock_expand_catalog_btn');
    if (await expandCatalogBtn.isVisible() && (await expandCatalogBtn.getAttribute('aria-expanded')) === 'false') {
      await expandCatalogBtn.click();
    }
    await expect(page.getByTestId('dock_tab_structures')).toBeVisible();
    await expect(page.getByTestId('dock_tab_infrastructure')).toBeVisible();
    await expect(page.getByTestId('tool_polygon_btn')).toBeVisible();
    await expect(page.getByTestId('tool_polyline_btn')).toBeVisible();
    await page.getByTestId('yard_tools_drawer_toggle').click();
    await expect(page.getByTestId('yard_open_cadastral_search_btn')).toBeVisible();
    await page.getByTestId('dock_tab_structures').click();
    await expect(page.getByTestId('preset_card_preset_house')).toBeVisible();
  });

  test('6. Kiire saagikoristus ja peenarde saagikuse progressi vaade töötavad laua- ja mobiilivaates', async ({
    page
  }) => {
    await page.goto('/');

    // Open Quick Harvest Sheet from Home More -> Overview glance rail
    await openHomeMoreDrawerTab(page, 'overview');
    await page.getByTestId('home_quick_harvest_btn').click();
    await expect(page.getByTestId('quick_harvest_sheet')).toBeVisible();

    // Increment weight via +1 stepper and save
    await page.getByTestId('quick_harvest_step_1').click();
    await page.getByTestId('quick_harvest_submit_btn').click();
    await expect(page.getByTestId('quick_harvest_sheet')).not.toBeVisible();

    // Navigate to Journal -> Bed Yield & Progress tab and verify live harvest total & charts
    await navigateToScreen(page, 'journal');
    await page.getByTestId('journal_tab_yield').click();
    await expect(page.getByTestId('bed_yield_progress_dashboard')).toBeVisible();
    await expect(page.getByTestId('yield_kpi_total_kg')).not.toHaveText('0.00 kg');
    await expect(page.getByTestId('yield_bar_chart_container')).toBeVisible();
    await expect(page.getByTestId('yield_curve_chart_container')).toBeVisible();
  });

  test('7. Mitmeaastase viljavahelduse konfliktid, peenra ajaloo muutmine ja järgmise hooaja soovitused töötavad laua- ja mobiilivaates', async ({
    page
  }) => {
    await page.goto('/');

    // Home surfaces active Solanaceae conflict on bed_2 and deep-links straight into Rotation Matrix
    await expect(page.getByTestId('home_rotation_conflict_banner')).toBeVisible();
    await page.getByTestId('home_rotation_conflict_btn').click();

    await expect(page.getByTestId('rotation_matrix_panel')).toBeVisible();
    await expect(page.getByTestId('rotation_kpi_conflicts')).not.toHaveText('0');

    // Open Edit History sheet using whichever responsive trigger is visible (desktop vs mobile)
    const desktopEditBtn = page.getByTestId('rotation_edit_history_bed_2');
    const mobileEditBtn = page.getByTestId('rotation_mobile_edit_history_bed_2');
    if (await desktopEditBtn.isVisible()) {
      await desktopEditBtn.click();
    } else {
      await mobileEditBtn.click();
    }

    await expect(page.getByTestId('bed_history_editor_sheet')).toBeVisible();
    await page.getByTestId('bed_history_year_2023').click();
    await page.getByTestId('bed_history_save_btn').click();
    await expect(page.getByTestId('bed_history_editor_sheet')).not.toBeVisible();
    await expect(page.getByTestId('rotation_status_notice')).toBeVisible();

    // Schedule a recommended next-season crop with 1 tap
    const desktopPlanBtn = page.locator('[data-testid^="rotation_plan_next_bed_2_"]').first();
    const mobilePlanBtn = page.locator('[data-testid^="rotation_mobile_plan_bed_2_"]').first();
    if (await desktopPlanBtn.isVisible()) {
      await desktopPlanBtn.click();
    } else {
      await mobilePlanBtn.click();
    }
    await expect(page.getByTestId('rotation_status_notice')).toBeVisible();

    // Switch cleanly to Seasonal Succession Gantt and verify zero horizontal overflow
    await page.getByTestId('rotation_subtab_gantt').click();
    await expect(page.getByTestId('rotation_subtab_gantt')).toHaveAttribute('aria-selected', 'true');
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(hasOverflow).toBe(false);
  });

  test('8. Mobiilse sahtli z-index, dünaamiline Aia pealkiri, tabelivaade ja EN keel töötavad ilma ülevooluta', async ({
    page
  }) => {
    await page.goto('/');

    // Switch language to English via Settings modal (works identically on desktop & mobile)
    await openSettingsModal(page);
    await page.getByRole('button', { name: /English/i }).click();
    await page.getByTestId('settings_save_btn').click();

    // Verify Garden dynamic workspace title & elevated BedDetailDrawer z-index (> bottom nav 100)
    await navigateToScreen(page, 'garden');
    await expect(page.getByTestId('garden_workspace_title')).toHaveText(/2D Yard Master Plan/i);

    await page.getByTestId('planner_mode_bed_btn').click();
    const drawerBackdrop = page.getByTestId('bed_detail_drawer_backdrop');
    await expect(drawerBackdrop).toBeVisible();
    const drawerZ = await drawerBackdrop.evaluate((el) => Number(window.getComputedStyle(el).zIndex));
    expect(drawerZ).toBeGreaterThanOrEqual(1120);
    await page.getByTestId('close_bed_drawer_btn').click();
    await expect(page.getByTestId('bed_detail_drawer')).not.toBeVisible();

    // Switch to Beds & Tracker -> Table view and verify Harvest & Rotation actions
    await page.getByTestId('planner_mode_tracker_btn').click();
    await expect(page.getByTestId('garden_workspace_title')).toHaveText(/Beds & Season Tracker/i);
    await page.getByTestId('tracker_layout_table_btn').click();
    await expect(page.getByTestId('tracker_table_view')).toBeVisible();
    const tableHarvestBtn = page.locator('[data-testid^="tracker_table_harvest_"]').first();
    await expect(tableHarvestBtn).toBeVisible();
    await tableHarvestBtn.click();
    await expect(page.getByTestId('quick_harvest_sheet')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('quick_harvest_sheet')).not.toBeVisible();

    // Switch to Crop Rotation tab and verify dynamic heading
    await page.getByTestId('planner_mode_timeline_btn').click();
    await expect(page.getByTestId('garden_workspace_title')).toHaveText(/Crop Rotation/i);

    // Verify Calendar (including English weather forecast), Journal, Plants Catalog, and Blog titles & zero overflow
    for (const check of [
      { screen: 'calendar' as const, titleId: 'calendar_screen_title', expected: /Nordic Sowing Calendar & 7-Day Forecast/i },
      { screen: 'journal' as const, titleId: 'journal_screen_title', expected: /Garden Journal & Harvest Timeline/i },
      { screen: 'plants' as const, titleId: 'plants_catalog_title', expected: /Plant Encyclopedia & Cultivars/i },
      { screen: 'blog' as const, titleId: 'blog_screen_title', expected: /Nordic Agro-Science Blog/i }
    ]) {
      await navigateToScreen(page, check.screen);
      await expect(page.getByTestId(check.titleId)).toHaveText(check.expected);
      if (check.screen === 'calendar') {
        await expect(page.getByText('Today').locator('visible=true').first()).toBeVisible();
        await expect(page.getByText('Tomorrow').locator('visible=true').first()).toBeVisible();
        await expect(page.getByText(/Vahelduv pilvisus/i)).toHaveCount(0);
      }
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      expect(hasOverflow).toBe(false);
    }
  });

  test('9. Seemnevaru, ostunimekiri, pakkide lisamine ja taimedetailist varusse salvestamine töötavad laua- ja mobiilivaates', async ({
    page
  }) => {
    await page.goto('/');

    // Home displays Seed Readiness Strip inside More -> Season and deep-links directly to Seed Vault
    await openHomeMoreDrawerTab(page, 'season');
    await expect(page.getByTestId('home_seed_readiness_banner')).toBeVisible();
    await page.getByTestId('home_open_seed_vault_btn').click();

    await expect(page.getByTestId('calendar_seed_shopping_view')).toBeVisible();
    await expect(page.getByTestId('seed_vault_view')).toBeVisible();

    // Add a new seed packet via SeedPacketEditorSheet
    await page.getByTestId('seed_add_packet_btn').click();
    await expect(page.getByTestId('seed_packet_editor_form')).toBeVisible();
    await page.getByTestId('seed_packet_crop_input').fill('Suvikõrvits');
    await page.getByTestId('seed_packet_variety_input').fill('Black Beauty');
    await page.getByTestId('seed_packet_save_btn').click();
    await expect(page.getByTestId('seed_packet_editor_form')).not.toBeVisible();
    await expect(page.getByTestId('seed_planner_status_notice')).toBeVisible();
    await expect(
      page
        .getByTestId('seed_vault_view')
        .getByText('Black Beauty')
        .locator('visible=true')
        .first()
    ).toBeVisible();

    // Switch to Shopping List, filter to items needing purchase, check off one, add custom supply, and move purchased to vault
    await page.getByTestId('seed_tab_ledger').click();
    await expect(page.getByTestId('seed_shopping_list_view')).toBeVisible();
    await page.getByTestId('seed_filter_only_missing_btn').click();

    const desktopCheck = page.locator('[data-testid^="seed_check_"]').first();
    const mobileCheck = page.locator('[data-testid^="seed_mobile_check_"]').first();
    if (await desktopCheck.isVisible()) {
      await desktopCheck.click();
    } else if (await mobileCheck.isVisible()) {
      await mobileCheck.click();
    }

    await page.getByTestId('custom_shopping_name_input').fill('Katteloor 10m');
    await page.getByTestId('custom_shopping_add_btn').click();
    await expect(
      page.locator('[data-testid^="custom_shopping_item_"]').filter({ hasText: 'Katteloor 10m' })
    ).toBeVisible();

    const moveBtn = page.getByTestId('seed_move_purchased_to_vault_btn');
    await expect(moveBtn).toBeVisible();
    await moveBtn.click();
    await expect(page.getByTestId('seed_planner_status_notice')).toBeVisible();

    const hasSeedOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(hasSeedOverflow).toBe(false);

    // Quick-add to Seed Vault from Plant Detail Dialog
    await navigateToScreen(page, 'plants');
    await page.locator('[data-testid^="plant_card_"]').first().click();
    await expect(page.getByTestId('plant_detail_add_seed_vault_btn')).toBeVisible();
    await page.getByTestId('plant_detail_add_seed_vault_btn').click();
    await expect(page.getByTestId('seed_packet_editor_form')).toBeVisible();
    await page.getByTestId('seed_packet_variety_input').fill('Nordic Select');
    await page.getByTestId('seed_packet_save_btn').click();
    await expect(page.getByTestId('plant_detail_feedback_toast')).toBeVisible();
  });

  test('10. Kaaslastaimede maatriks, põhjamaised kooslused ja peenra automaatne optimeerija töötavad laua- ja mobiilivaates', async ({
    page
  }) => {
    await page.goto('/');

    // 1. Plants Catalog -> Companion Matrix 2-crop comparison
    await navigateToScreen(page, 'plants');
    await expandPlantsSecondaryViews(page);
    await page.getByTestId('plants_tab_companion_matrix').click();
    await expect(page.getByTestId('companion_matrix_explorer')).toBeVisible();
    await expect(page.getByTestId('companion_compare_verdict')).toBeVisible();

    await page.getByTestId('companion_compare_select_b').selectOption('kartul');
    await expect(page.getByTestId('companion_compare_verdict')).toContainText(/Ebasoodne|Incompatible/i);

    const matrixOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(matrixOverflow).toBe(false);

    // 2. Switch to Nordic Guilds -> Preview & Apply to Bed + Undo
    await expandPlantsSecondaryViews(page);
    await page.getByTestId('plants_tab_nordic_guilds').click();
    await expect(page.getByTestId('nordic_guilds_explorer')).toBeVisible();
    await page.getByTestId('guild_preview_apply_btn_root-allium-shield').click();
    await expect(page.getByTestId('guild_apply_dialog')).toBeVisible();
    await page.getByTestId('guild_confirm_apply_btn').click();
    await expect(page.getByTestId('guild_apply_dialog')).not.toBeVisible();
    await expect(page.getByTestId('guild_status_banner')).toBeVisible();
    await page.getByTestId('guild_undo_apply_btn').click();

    // 3. Garden -> Bed Detail Drawer -> Growing -> Auto-Layout Optimizer (Before/After Preview + Apply + Undo)
    await navigateToScreen(page, 'garden');
    await page.getByTestId('planner_mode_bed_btn').click();
    await expect(page.getByTestId('bed_detail_drawer')).toBeVisible();

    await page.getByTestId('bed_designer_mode_growing').click();
    await page.getByTestId('bed_designer_tab_arrange').click();
    await expect(page.getByTestId('bed_auto_arrange_panel')).toBeVisible();
    await expect(page.getByTestId('optimizer_preview_card')).toBeVisible();

    await page.getByTestId('auto_arrange_apply_btn').click();
    await expect(page.getByTestId('auto_arrange_explanation')).toBeVisible();
    await expect(page.getByTestId('auto_arrange_undo_btn')).toBeVisible();
    await page.getByTestId('auto_arrange_undo_btn').click();

    const drawerOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(drawerOverflow).toBe(false);
  });

  test('11. Kaaslastaimede kõverad seosejooned (roheline/punane) töötavad peenrakujundajas (ruudustik & vabapaigutus) ja krundiplaanil', async ({
    page
  }) => {
    await page.goto('/');
    await navigateToScreen(page, 'garden');

    // Open Bed Detail Designer (Grid 50cm mode)
    await page.getByTestId('planner_mode_bed_btn').click();
    await expect(page.getByTestId('bed_detail_drawer')).toBeVisible();

    // Plant Tomat, Basiilik (beneficial), and Kartul (incompatible) in adjacent grid cells
    const dockTomat = page.getByTestId('dock_plant_tomat');
    const dockBasiilik = page.getByTestId('dock_plant_basiilik');
    const dockKartul = page.getByTestId('dock_plant_kartul');

    // Ensure target cells are cleared if occupied, then plant all three species
    const plantAtCell = async (dockBtn: ReturnType<typeof page.getByTestId>, c: number, r: number) => {
      const pickerToggle = page.getByTestId('bed_plant_picker_toggle');
      if (
        (await pickerToggle.isVisible()) &&
        (await pickerToggle.getAttribute('aria-expanded')) === 'false'
      ) {
        await pickerToggle.click();
      }
      await dockBtn.click();
      const cell = page.getByTestId(`canvas_cell_${c}_${r}`);
      const removeBtn = cell.locator('..').locator('button[title]:not([data-testid^="canvas_cell_"])').first();
      if (await removeBtn.isVisible()) {
        await removeBtn.click();
      }
      await cell.click();
      const mobileSheet = page.getByTestId('mobile_cell_sheet');
      if (await mobileSheet.isVisible()) {
        const mobileRemove = mobileSheet.getByTestId('mobile_cell_remove');
        if (await mobileRemove.isVisible()) {
          await mobileRemove.click();
          await expect(mobileSheet).toBeHidden();
          await cell.click();
        }
        if (await mobileSheet.isVisible()) {
          await mobileSheet
            .getByRole('button', { name: /Sulge lahtri toimingud|Close cell actions/i })
            .click();
          await expect(mobileSheet).toBeHidden();
        }
      }
    };

    await plantAtCell(dockTomat, 0, 0);
    await plantAtCell(dockBasiilik, 1, 0);
    await plantAtCell(dockKartul, 0, 1);

    // Toggle Companion Links overlay ON
    await page.getByTestId('bed_view_options_toggle').click();
    const linksToggle = page.getByTestId('toggle_companion_links_btn');
    await expect(linksToggle).toBeVisible();
    await linksToggle.click();
    await expect(linksToggle).toHaveAttribute('aria-pressed', 'true');

    // Verify curved green beneficial and red conflict edges render in Grid mode
    const gridOverlay = page.getByTestId('grid_companion_connection_overlay');
    await expect(gridOverlay).toBeVisible();
    await expect(gridOverlay.locator('[data-classification="beneficial"]').first()).toBeVisible();
    await expect(gridOverlay.locator('[data-classification="incompatible"]').first()).toBeVisible();
    await expect(page.getByTestId('grid_companion_links_legend')).toBeVisible();

    // Hover a curved edge hit-path -> concise floating tooltip appears
    const firstConflictHit = gridOverlay
      .locator('[data-classification="incompatible"] [data-testid^="companion_edge_hit_"]')
      .first();
    await firstConflictHit.dispatchEvent('mouseover');
    await expect(page.getByTestId('companion_connection_tooltip')).toBeVisible();

    // Switch to Free (cm) mode -> curved SVG layer renders seamlessly on Free canvas
    await page.getByTestId('bed_mode_free_btn').click();
    const freeLayer = page.getByTestId('free_companion_connection_layer');
    await expect(freeLayer).toBeVisible();
    await expect(freeLayer.locator('[data-classification="beneficial"]').first()).toBeVisible();
    await expect(freeLayer.locator('[data-classification="incompatible"]').first()).toBeVisible();

    // Close Bed Detail Drawer to return to Yard Master Plan 2D Canvas and toggle Companion Overlay
    await page.getByTestId('close_bed_drawer_btn').click();
    await expect(page.getByTestId('bed_detail_drawer')).not.toBeVisible();
    await page.getByTestId('yard_tools_drawer_toggle').click();
    const yardCompanionToggle = page.getByTestId('companion_overlay_toggle_btn');
    await expect(yardCompanionToggle).toBeVisible();
    await yardCompanionToggle.click();
    await expect(page.getByTestId('companion_overlay_layer')).toBeVisible();
    await expect(page.getByTestId('yard_species_connection_layer')).toBeVisible();
    await expect(page.getByTestId('companion_legend_widget')).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(hasOverflow).toBe(false);
  });

  test('12. Külviajatelg ja nädala tööde planeerija (avalehe otsetee, sünk + Undo, kiirlisamine ja Gantt planeerimine)', async ({
    page
  }) => {
    await page.goto('/');

    // 1. Verify Home Weekly Schedule strip and deep-link directly to Weekly Tasks tab
    await openHomeMoreDrawerTab(page, 'season');
    await expect(page.getByTestId('home_weekly_schedule_card')).toBeVisible();
    await page.getByTestId('home_open_weekly_scheduler_btn').click();
    await expect(page.getByTestId('weekly_task_scheduler')).toBeVisible();
    await expect(page.getByTestId('calendar_tab_weekly')).toHaveAttribute('aria-selected', 'true');

    // 2. Switch to Full Catalog scope and jump to an upcoming busy week if current week has no unsynced milestones
    await page.getByTestId('weekly_scope_catalog_btn').click();
    const upcomingBtn = page.locator('[data-testid^="upcoming_week_jump_"]').first();
    if (await upcomingBtn.isVisible()) {
      await upcomingBtn.click();
    }

    // 3. Sync a milestone or whole week -> verify status banner + 1-tap Undo
    const addMilestoneBtn = page.locator('[data-testid^="milestone_add_btn_"]').first();
    await expect(addMilestoneBtn).toBeVisible();
    await addMilestoneBtn.click();
    await expect(page.getByTestId('weekly_scheduler_notice')).toBeVisible();
    await page.getByTestId('weekly_scheduler_undo_btn').click();
    await expect(page.getByTestId('weekly_scheduler_notice')).not.toBeVisible();

    // 4. Inline quick-add custom task and check it off
    const customTaskTitle = 'Kontrolli katteloori kinnitusi';
    await page.getByTestId('weekly_quick_add_title').fill(customTaskTitle);
    await page.getByTestId('weekly_quick_add_submit').click();
    const addedTaskRow = page.locator('[data-testid^="weekly_task_row_"]', { hasText: customTaskTitle }).first();
    await expect(addedTaskRow).toBeVisible();
    await addedTaskRow.locator('[data-testid^="weekly_task_toggle_"]').click();
    await expect(addedTaskRow.locator('[data-testid^="weekly_task_toggle_"]')).toHaveAttribute('aria-pressed', 'true');

    // 5. Switch to Gantt Timeline, test My Planted Beds scope and 1-tap Schedule
    await page.getByTestId('calendar_tab_gantt').click();
    await expect(page.getByTestId('gantt_calendar_view')).toBeVisible();
    await page.getByTestId('gantt_scope_beds_btn').click();
    await expect(page.getByTestId('gantt_scope_beds_btn')).toHaveAttribute('aria-pressed', 'true');

    const firstScheduleBtn = page.locator('[data-testid^="gantt_schedule_btn_"]:not([disabled])').first();
    if (await firstScheduleBtn.isVisible()) {
      await firstScheduleBtn.click();
      await expect(page.getByTestId('gantt_schedule_notice')).toBeVisible();
    }

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(hasOverflow).toBe(false);
  });

  test('13. Hulgivalik: mitme ootel aiatöö korraga märkimine tehtuks ja edasilükkamine (+3p/+7p) koos tagasivõtmisega avalehel ja nädala planeerijas', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    // 1. Home Tasks bulk selection: Select all pending -> Defer +3d -> Undo -> Complete -> Undo
    const homeBulkToggle = page.getByTestId('home_bulk_toggle_btn');
    await expect(homeBulkToggle).toBeVisible();
    await homeBulkToggle.click();

    await expect(page.getByTestId('home_bulk_action_bar')).toBeVisible();
    await page.getByTestId('home_bulk_select_all_btn').click();
    await page.getByTestId('home_bulk_defer_3d_btn').click();

    await expect(page.getByTestId('home_bulk_notice')).toBeVisible();
    await page.getByTestId('home_bulk_undo_btn').click();
    await expect(page.getByTestId('home_bulk_notice')).not.toBeVisible();

    await homeBulkToggle.click();
    await page.getByTestId('home_bulk_select_all_btn').click();
    await page.getByTestId('home_bulk_complete_btn').click();

    await expect(page.getByTestId('home_bulk_notice')).toBeVisible();
    await page.getByTestId('home_bulk_undo_btn').click();
    await expect(homeBulkToggle).toBeVisible();

    // Verify no horizontal overflow on Home with bulk bar open
    await homeBulkToggle.click();
    const homeOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(homeOverflow).toBe(false);
    await page.getByTestId('home_bulk_cancel_btn').click();

    // 2. Weekly Task Scheduler bulk selection: Quick-add 2 tasks in current week -> Defer +7d -> Undo -> Complete
    await openHomeMoreDrawerTab(page, 'season');
    await page.getByTestId('home_open_weekly_scheduler_btn').click();
    await expect(page.getByTestId('weekly_task_scheduler')).toBeVisible();

    await page.getByTestId('weekly_quick_add_title').fill('Hulgi kasta taimi');
    await page.getByTestId('weekly_quick_add_submit').click();
    const bulkRow1 = page.locator('[data-testid^="weekly_task_row_"]', { hasText: 'Hulgi kasta taimi' });
    await expect(bulkRow1).toBeVisible();

    await page.getByTestId('weekly_quick_add_title').fill('Hulgi rohi peenart');
    await page.getByTestId('weekly_quick_add_submit').click();
    const bulkRow2 = page.locator('[data-testid^="weekly_task_row_"]', { hasText: 'Hulgi rohi peenart' });
    await expect(bulkRow2).toBeVisible();

    await page.getByTestId('weekly_bulk_toggle_btn').click();
    await expect(page.getByTestId('weekly_bulk_action_bar')).toBeVisible();
    await page.getByTestId('weekly_bulk_select_all_btn').click();

    const weeklyOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(weeklyOverflow).toBe(false);

    await page.getByTestId('weekly_bulk_defer_7d_btn').click();
    await expect(page.getByTestId('weekly_scheduler_notice')).toBeVisible();
    await expect(bulkRow1).not.toBeVisible();

    // Undo restores both tasks back into the active week
    await page.getByTestId('weekly_scheduler_undo_btn').click();
    await expect(bulkRow1).toBeVisible();
    await expect(bulkRow2).toBeVisible();

    // Complete both in one action
    await page.getByTestId('weekly_bulk_toggle_btn').click();
    await page.getByTestId('weekly_bulk_select_all_btn').click();
    await page.getByTestId('weekly_bulk_complete_btn').click();
    await expect(page.getByTestId('weekly_scheduler_notice')).toBeVisible();
  });

  test('14. Põhjamaised kooslused, Eesti rahvatarkus ja illustreeritud aiandusblogi (kiirlugemine ja nipid)', async ({
    page
  }) => {
    await page.goto('/');

    // 1. Navigate to Plants -> Nordic Guilds and filter by Rahvatarkus
    await navigateToScreen(page, 'plants');
    await expandPlantsSecondaryViews(page);
    await page.getByTestId('plants_tab_nordic_guilds').click();
    await expect(page.getByTestId('nordic_guilds_explorer')).toBeVisible();

    await page.getByTestId('guild_filter_folk').click();
    await expect(page.getByTestId('guild_filter_folk')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('guild_card_folk-homestead-potato-calendula')).toBeVisible();
    await expect(page.getByTestId('guild_folk_badge_folk-homestead-potato-calendula')).toBeVisible();

    // Preview a traditional Estonian guild in the bed dialog
    await page.getByTestId('guild_preview_apply_btn_folk-homestead-potato-calendula').click();
    await expect(page.getByTestId('guild_apply_dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('guild_apply_dialog')).not.toBeVisible();

    // 2. Navigate to Blog -> filter by Rahvatarkus -> open illustrated Nettle & Horsetail article
    await navigateToScreen(page, 'blog');
    await expect(page.getByTestId('blog_screen_title')).toBeVisible();

    await page.getByTestId('blog_filter_folk_wisdom').click();
    await expect(page.getByTestId('blog_filter_folk_wisdom')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('blog_card_folk-nettle-horsetail-brews')).toBeVisible();
    await expect(page.getByTestId('blog_folk_badge_folk-nettle-horsetail-brews')).toBeVisible();
    await expect(page.getByTestId('blog_card_folk-moon-wind-bird-cherry-lore')).toBeVisible();

    await page.getByTestId('blog_card_folk-nettle-horsetail-brews').click();
    await expect(page.locator('article')).toBeVisible();
    await expect(page.getByTestId('article_folk_label')).toBeVisible();
    await expect(page.getByTestId('blog_quick_takeaways')).toBeVisible();
    await expect(page.getByTestId('blog_tips_tricks')).toBeVisible();

    // Verify botanical hero illustration actually loaded
    const heroImgLoaded = await page.locator('article img').first().evaluate((img: HTMLImageElement) => {
      return img.complete && img.naturalWidth > 0;
    });
    expect(heroImgLoaded).toBe(true);

    // Toggle ADHD-friendly Quick Skim mode and verify zero horizontal overflow
    await page.getByTestId('blog_mode_skim').click();
    await expect(page.getByTestId('blog_mode_skim')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('blog_skim_outline')).toBeVisible();
    await expect(page.getByTestId('blog_quick_takeaways')).toBeVisible();
    await expect(page.getByTestId('blog_tips_tricks')).toBeVisible();

    const blogOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(blogOverflow).toBe(false);

    // Return to list via Back button
    await page.getByTestId('blog_back_btn').click();
    await expect(page.getByTestId('blog_screen_title')).toBeVisible();
  });

  test('15. Avalehe Eesti öökülma hoiatused, mikrokliima kalibreerimine ja katte simulaator', async ({
    page
  }) => {
    await page.goto('/');

    await openHomeMoreDrawerTab(page, 'tools');
    await page.getByTestId('home_deep_dive_tab_climate').click();
    const widget = page.getByTestId('estonian_frost_microclimate_widget');
    await expect(widget).toBeVisible();
    await expect(page.getByTestId('frost_7night_strip')).toBeVisible();
    await expect(page.getByTestId('frost_coldest_7d_min')).toHaveText('-1.0°C');

    // Switch Estonian region to Central Estonia and verify climatology updates
    const regionSelect = page.getByTestId('frost_region_select');
    await regionSelect.selectOption('central');
    await expect(regionSelect).toHaveValue('central');
    await expect(widget).toContainText('05-24');

    // Simulate Fleece (+2.0°C) and verify coldest 7d minimum rises from -1.0°C to +1.0°C
    await page.getByTestId('frost_cover_sim_fleece').click();
    await expect(page.getByTestId('frost_cover_sim_fleece')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('frost_coldest_7d_min')).toHaveText('+1.0°C');

    // Reset cover simulation to Open (0°)
    await page.getByTestId('frost_cover_sim_none').click();
    await expect(page.getByTestId('frost_coldest_7d_min')).toHaveText('-1.0°C');

    // Open inline thermometer calibration drawer and log a -2.0°C frost-pocket reading
    await page.getByTestId('frost_toggle_calibrator_btn').click();
    await expect(page.getByTestId('frost_inline_calibrator')).toBeVisible();
    await page.getByTestId('frost_cal_forecast_input').fill('3');
    await page.getByTestId('frost_cal_measured_input').fill('1');
    await page.getByTestId('frost_cal_save_btn').click();

    await expect(page.getByTestId('frost_yard_offset_value')).toHaveText('-2.0°C');
    await expect(page.getByTestId('frost_coldest_7d_min')).toHaveText('-3.0°C');

    // 1-tap schedule frost cover task + Undo
    await page.getByTestId('frost_schedule_task_btn').click();
    await expect(page.getByTestId('frost_widget_notice')).toBeVisible();
    await page.getByTestId('frost_task_undo_btn').click();
    await expect(page.getByTestId('frost_schedule_task_btn')).toBeEnabled();

    // Quick Actions Frost & Climate shortcut is visible in More -> Overview and layout has zero horizontal overflow
    await openHomeMoreDrawerTab(page, 'overview');
    await expect(page.getByTestId('quick_action_frost_alerts')).toBeVisible();
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 2
    );
    expect(hasOverflow).toBe(false);
  });
});






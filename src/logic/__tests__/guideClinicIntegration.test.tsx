import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { axe } from 'vitest-axe';
import { BLOG_ARTICLES } from '../../data/blogArticles';
import { DEFAULT_PLANTS } from '../../data/defaultPlants';
import type { GardenBed, JournalEntry, Task } from '../../types';
import {
  buildClinicEntryMilestoneKey,
  buildClinicStepMilestoneKey,
  getGuideCropMatchSummary,
  getGuideTaskProgress,
  sortGuidesByGardenRelevance
} from '../guideCropMatchEngine';
import { PlantClinicPanel } from '../../components/journal/PlantClinicPanel';
import { CloudSyncProvider } from '../../context/CloudSyncContext';
import { GardenProvider } from '../../context/GardenContext';

const makeBed = (id: string, plantIds: string[]): GardenBed => ({
  id,
  name: `Peenar ${id}`,
  type: 'raisedBed',
  x: 0,
  y: 0,
  width: 2,
  length: 1,
  height: 0.3,
  rotation: 0,
  coverType: 'none',
  notes: '',
  calculatedSunHours: 6,
  plantings: plantIds.map((plantId, idx) => ({
    id: `cell-${id}-${idx}`,
    bedId: id,
    plantId,
    plantName: plantId,
    plantIcon: '🌱',
    gridX: idx,
    gridY: 0,
    year: 2026,
    dateAdded: '2026-05-15'
  }))
});

const makeTask = (id: string, milestoneKey: string | null): Task => ({
  id,
  title: `Task ${id}`,
  dueDate: '2026-06-10',
  category: 'general',
  completed: false,
  milestoneKey,
  createdAt: '2026-06-01T08:00:00.000Z'
});

describe('guideCropMatchEngine', () => {
  it('matches guides to crops actively planted in user beds', () => {
    const companionArticle = BLOG_ARTICLES.find((a) => (a.relatedPlantIds?.length ?? 0) > 0)!;
    const firstRelatedId = companionArticle.relatedPlantIds![0];
    const beds = [makeBed('b1', [firstRelatedId])];

    const summary = getGuideCropMatchSummary(companionArticle, beds, DEFAULT_PLANTS, 'en');
    expect(summary.hasMatches).toBe(true);
    expect(summary.matchedPlantIds).toContain(firstRelatedId);
    expect(summary.matchedNames.length).toBeGreaterThan(0);

    const emptySummary = getGuideCropMatchSummary(companionArticle, [], DEFAULT_PLANTS, 'en');
    expect(emptySummary.hasMatches).toBe(false);
    expect(emptySummary.matchedPlantIds).toEqual([]);
  });

  it('tracks persisted guide task progress using milestoneKey prefixes', () => {
    const tasks = [
      makeTask('t1', 'guide:test-guide:tip:0'),
      makeTask('t2', 'guide:test-guide:tip:1'),
      makeTask('t3', 'guide:test-guide:tip:1'), // duplicate ignored
      makeTask('t4', 'guide:other-guide:tip:0')
    ];

    const partial = getGuideTaskProgress('test-guide', 4, tasks);
    expect(partial).toEqual({ addedCount: 2, totalCount: 4, isFullyAdded: false });

    const full = getGuideTaskProgress('test-guide', 2, tasks);
    expect(full).toEqual({ addedCount: 2, totalCount: 2, isFullyAdded: true });
  });

  it('sorts guides matching active bed crops first', () => {
    const withMatch = BLOG_ARTICLES[BLOG_ARTICLES.length - 1];
    const withoutMatch = BLOG_ARTICLES[0];
    const matchMap = new Map([
      [withoutMatch.id, { matchedPlantIds: [], matchedNames: [], hasMatches: false }],
      [withMatch.id, { matchedPlantIds: ['tomato'], matchedNames: ['Tomato'], hasMatches: true }]
    ]);

    const sorted = sortGuidesByGardenRelevance([withoutMatch, withMatch], matchMap);
    expect(sorted[0].id).toBe(withMatch.id);
    expect(sorted[1].id).toBe(withoutMatch.id);
  });

  it('builds stable clinic milestone keys', () => {
    expect(buildClinicEntryMilestoneKey('entry-42')).toBe('clinic:entry:entry-42');
    expect(buildClinicStepMilestoneKey('Late Blight (Tomato)', 1)).toBe(
      'clinic:step:late_blight_tomato:1'
    );
  });
});

describe('PlantClinicPanel follow-up task linking', () => {
  it('links recent problem entries directly to follow-up tasks and reflects scheduled state with zero axe violations', async () => {
    const problemEntry: JournalEntry = {
      id: 'prob-1',
      title: 'Brown spots on tomato leaves',
      content: 'Lower leaves have dark lesions.',
      category: 'problem',
      date: '2026-06-01',
      plantId: 'tomato',
      plantName: 'Tomato',
      bedId: 'b1',
      bedName: 'Greenhouse North'
    };
    const alreadyScheduledEntry: JournalEntry = {
      id: 'prob-2',
      title: 'Aphids on peppers',
      content: 'Clustered under top shoots.',
      category: 'problem',
      date: '2026-06-02',
      plantId: 'pepper',
      plantName: 'Pepper',
      bedId: 'b1',
      bedName: 'Greenhouse North'
    };

    const onSchedule = vi.fn();
    const { container } = render(
      <GardenProvider>
        <CloudSyncProvider>
          <PlantClinicPanel
            beds={[makeBed('b1', ['tomato'])]}
            plants={DEFAULT_PLANTS}
            journal={[problemEntry, alreadyScheduledEntry]}
            tasks={[makeTask('tk-1', buildClinicEntryMilestoneKey('prob-2'))]}
            language="en"
            onSaveJournalEntry={vi.fn()}
            onScheduleTreatmentTask={onSchedule}
          />
        </CloudSyncProvider>
      </GardenProvider>
    );

    const scheduleBtn = screen.getByTestId('clinic_recent_schedule_btn_prob-1');
    const alreadyBtn = screen.getByTestId('clinic_recent_schedule_btn_prob-2');

    expect(alreadyBtn).toBeDisabled();
    expect(alreadyBtn.textContent).toContain('Follow-up scheduled');
    expect(scheduleBtn).not.toBeDisabled();

    fireEvent.click(scheduleBtn);
    expect(onSchedule).toHaveBeenCalledTimes(1);
    expect(onSchedule.mock.calls[0][0]).toContain('Brown spots on tomato leaves');
    expect(onSchedule.mock.calls[0][3]).toMatchObject({
      plantId: 'tomato',
      bedId: 'b1',
      bedName: 'Greenhouse North',
      milestoneKey: buildClinicEntryMilestoneKey('prob-1')
    });
    expect(scheduleBtn).toBeDisabled();

    const results = await axe(container);
    expect(results.violations).toEqual([]);
  });
});

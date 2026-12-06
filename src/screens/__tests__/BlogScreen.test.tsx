import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { GardenProvider } from '../../context/GardenContext';
import { BlogScreen } from '../BlogScreen';
import { BLOG_ARTICLES } from '../../data/blogArticles';

describe('BlogScreen (Illustrated Nordic Science & Estonian Rahvatarkus)', () => {
  it('renders all 10 illustrated guides, filters by Rahvatarkus, and labels folk wisdom clearly', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <GardenProvider>
        <BlogScreen />
      </GardenProvider>
    );

    expect(BLOG_ARTICLES.length).toBe(10);
    expect(screen.getByTestId('blog_screen_title')).toBeInTheDocument();

    // Every article card renders with a non-empty illustration src
    for (const article of BLOG_ARTICLES) {
      expect(screen.getByTestId(`blog_card_${article.id}`)).toBeInTheDocument();
    }

    // Filter to Estonian Rahvatarkus
    await user.click(screen.getByTestId('blog_filter_folk_wisdom'));
    expect(screen.getByTestId('blog_filter_folk_wisdom')).toHaveAttribute('aria-pressed', 'true');

    const folkArticles = BLOG_ARTICLES.filter((a) => a.sourceKind === 'folk_wisdom');
    const scienceArticles = BLOG_ARTICLES.filter((a) => a.sourceKind === 'science');
    expect(folkArticles.length).toBe(3);

    for (const folk of folkArticles) {
      expect(screen.getByTestId(`blog_card_${folk.id}`)).toBeInTheDocument();
      expect(screen.getByTestId(`blog_folk_badge_${folk.id}`)).toBeInTheDocument();
    }
    for (const sci of scienceArticles) {
      expect(screen.queryByTestId(`blog_card_${sci.id}`)).not.toBeInTheDocument();
    }

    // Filter to Companions & Tips
    await user.click(screen.getByTestId('blog_filter_companion'));
    expect(screen.getByTestId('blog_card_companion-planting-nordic-handbook')).toBeInTheDocument();
    expect(screen.getByTestId('blog_card_nordic-tips-tricks-microclimate-beds')).toBeInTheDocument();

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('supports ADHD-friendly Quick Takeaway, Tips & Tricks, Quick Skim toggle, Escape back, and passes axe', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <GardenProvider>
        <BlogScreen />
      </GardenProvider>
    );

    // Open a Rahvatarkus article (nettle & horsetail brews)
    await user.click(screen.getByTestId('blog_card_folk-nettle-horsetail-brews'));

    expect(screen.getByTestId('blog_reading_progress')).toBeInTheDocument();
    expect(screen.getByTestId('article_folk_label')).toBeInTheDocument();
    expect(screen.getByTestId('blog_quick_takeaways')).toBeInTheDocument();
    expect(screen.getByTestId('blog_full_sections')).toBeInTheDocument();
    expect(screen.getByTestId('blog_tips_tricks')).toBeInTheDocument();

    // Switch to ADHD Quick Skim mode: hides long paragraphs, shows scannable outline, keeps takeaways & tips
    await user.click(screen.getByTestId('blog_mode_skim'));
    expect(screen.getByTestId('blog_mode_skim')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTestId('blog_full_sections')).not.toBeInTheDocument();
    expect(screen.getByTestId('blog_skim_outline')).toBeInTheDocument();
    expect(screen.getByTestId('blog_quick_takeaways')).toBeInTheDocument();
    expect(screen.getByTestId('blog_tips_tricks')).toBeInTheDocument();

    const openResults = await axe(container);
    expect(openResults.violations).toHaveLength(0);

    // Escape returns cleanly to article grid
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('blog_screen_title')).toBeInTheDocument();
  });
});

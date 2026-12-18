import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { GardenProvider } from '../../context/GardenContext';
import { BlogScreen } from '../BlogScreen';
import { BLOG_ARTICLES } from '../../data/blogArticles';

describe('BlogScreen (Illustrated Nordic Science & Estonian Rahvatarkus)', () => {
  it('renders all 21 illustrated guides, filters by Rahvatarkus, and labels folk wisdom clearly', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <GardenProvider>
        <BlogScreen />
      </GardenProvider>
    );

    expect(BLOG_ARTICLES.length).toBe(21);
    expect(screen.getByTestId('blog_screen_title')).toBeInTheDocument();

    // Every article card renders with its bespoke illustration or SVG plate
    for (const article of BLOG_ARTICLES) {
      expect(screen.getByTestId(`blog_card_${article.id}`)).toBeInTheDocument();
    }

    // Filter to Estonian Rahvatarkus
    await user.click(screen.getByTestId('blog_filter_folk_wisdom'));
    expect(screen.getByTestId('blog_filter_folk_wisdom')).toHaveAttribute('aria-pressed', 'true');

    const folkArticles = BLOG_ARTICLES.filter((a) => a.sourceKind === 'folk_wisdom');
    const scienceArticles = BLOG_ARTICLES.filter((a) => a.sourceKind === 'science');
    expect(folkArticles.length).toBe(4);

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
    expect(screen.getByTestId('blog_card_lepse-zeipina-carrot-sage-latvia-trial')).toBeInTheDocument();

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('displays all 8 new curated articles with source evidence badges, supports source search, and renders citation block + SVG plates', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <GardenProvider>
        <BlogScreen />
      </GardenProvider>
    );

    const expectedCurated = [
      { id: 'usda-hardiness-zone-limits', badge: 'Erialane selgitus', source: 'USDA' },
      { id: 'emu-know-your-soil-guide', badge: 'Erialajuhend', source: 'EMÜ mullamaterjalid' },
      { id: 'luke-soil-organisms-guide', badge: 'Teaduspõhine selgitus', source: 'Luke' },
      { id: 'sara-backmo-winter-sowing-coldframe', badge: 'Aedniku kogemus', source: 'Sara Bäckmo' },
      { id: 'nibio-hot-compost-no-dig-bed', badge: 'Praktiline käsitlus', source: 'NIBIO' },
      { id: 'lepse-zeipina-carrot-sage-latvia-trial', badge: 'Teadusuuring', source: 'Lepse ja Zeipiņa' },
      { id: 'polli-estonian-organic-berry-cultivars', badge: 'Kohalik sorditeave', source: 'Polli ja Sordivaramu' },
      { id: 'berta-moon-sowing-estonian-folklore', badge: 'Eesti rahvatarkus', source: 'BERTA' }
    ];

    for (const item of expectedCurated) {
      const card = screen.getByTestId(`blog_card_${item.id}`);
      expect(card).toHaveTextContent(item.badge);
      expect(card).toHaveTextContent(item.source);
    }

    // Search by primary source name (Polli)
    const searchInput = screen.getByTestId('blog_search_input');
    await user.type(searchInput, 'Polli');
    expect(screen.getByTestId('blog_card_polli-estonian-organic-berry-cultivars')).toBeInTheDocument();
    expect(screen.queryByTestId('blog_card_usda-hardiness-zone-limits')).not.toBeInTheDocument();

    // Open Polli berries article (renders custom SVG botanical plate + citation block)
    await user.click(screen.getByTestId('blog_card_polli-estonian-organic-berry-cultivars'));
    expect(screen.getByTestId('blog_source_citation_block')).toBeInTheDocument();
    expect(screen.getByTestId('blog_source_primary_name')).toHaveTextContent('Polli ja Sordivaramu');
    expect(screen.getByTestId('blog_source_evidence_label')).toHaveTextContent('Kohalik sorditeave');
    expect(screen.getByTestId('blog_source_domain_link')).toHaveTextContent('polli.emu.ee');
    expect(screen.getByTestId('blog_source_context_note')).toBeInTheDocument();

    const openPolliResults = await axe(container);
    expect(openPolliResults.violations).toHaveLength(0);

    // Return, clear search, and open BERTA folklore article (custom SVG lunar plate)
    await user.click(screen.getByTestId('blog_back_btn'));
    await user.click(screen.getByTestId('blog_search_clear_btn'));
    await user.click(screen.getByTestId('blog_card_berta-moon-sowing-estonian-folklore'));
    expect(screen.getByTestId('article_folk_label')).toHaveTextContent('Eesti rahvatarkus');
    expect(screen.getByTestId('blog_source_primary_name')).toHaveTextContent('BERTA');
    expect(screen.getByTestId('blog_source_domain_link')).toHaveTextContent('folklore.ee');

    const openBertaResults = await axe(container);
    expect(openBertaResults.violations).toHaveLength(0);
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

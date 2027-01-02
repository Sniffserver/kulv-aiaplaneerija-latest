import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  BLOG_ARTICLES,
  BlogArticle,
  BlogCategory,
  BlogSeason,
  BlogSvgPlateId,
  EvidenceTone,
  getArticleEvidenceMeta,
  getArticleRelatedPlantIds,
  getArticleSeasons
} from '../data/blogArticles';
import { useGarden } from '../context/GardenContext';
import { normalizeEstonianSearch } from '../logic/quickJumpEngine';
import {
  BookMarked,
  BookOpen,
  Clock,
  Calendar,
  Search,
  ArrowRight,
  ShieldCheck,
  ChevronLeft,
  Feather,
  Sparkles,
  CheckCircle2,
  ListChecks,
  FileText,
  Zap,
  X,
  Printer,
  CalendarPlus,
  Sprout,
  ExternalLink,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { BotanicalArticleSvgPlate } from '../components/blog/BotanicalArticleSvgPlate';
import { HerbariumPlateFrame } from '../components/common/HerbariumPlateFrame';
import { BotanicalPlantIcon } from '../components/icons/BotanicalPlantIcon';
import { useComfortPreferences } from '../hooks/useComfortPreferences';
import {
  KULV_ILLUSTRATION_DARK_LIFT_CLASS,
  isKulvTransparentCutoutSrc
} from '../data/kulvIllustrations';
import { clearArticleSeoMetadata, syncArticleSeoMetadata } from '../lib/seoMetadata';
import { addCalendarDays, getTodayInTimeZone } from '../logic/dateTime';
import {
  getGuideCropMatchSummary,
  getGuideTaskProgress,
  sortGuidesByGardenRelevance,
  type GuideCropMatchSummary,
  type GuideTaskProgress
} from '../logic/guideCropMatchEngine';

type ReadingMode = 'full' | 'skim';
type FilterCategory = 'all' | BlogCategory;
type FilterSeason = 'all' | BlogSeason;

interface IllustrationFrameProps {
  src: string;
  svgPlateId?: BlogSvgPlateId;
  alt: string;
  caption?: string;
  aspectClass?: string;
  eager?: boolean;
}

function getEvidenceToneClasses(tone: EvidenceTone): string {
  switch (tone) {
    case 'folk':
      return 'font-bold text-[var(--kulv-warning-text,#7A4B00)]';
    case 'guide':
      return 'font-semibold text-[var(--kulv-info-text,#0F556D)]';
    case 'practice':
      return 'font-semibold text-[var(--kulv-accent-strong,#8F3E14)]';
    default:
      return 'font-semibold text-[var(--kulv-primary-strong,#243D2B)]';
  }
}

function renderEvidenceIcon(tone: EvidenceTone, size: number) {
  switch (tone) {
    case 'folk':
      return <Feather size={size} aria-hidden="true" className="shrink-0" />;
    case 'guide':
      return <BookMarked size={size} aria-hidden="true" className="shrink-0" />;
    case 'practice':
      return <Sprout size={size} aria-hidden="true" className="shrink-0" />;
    default:
      return <ShieldCheck size={size} aria-hidden="true" className="shrink-0" />;
  }
}

const IllustrationFrame: React.FC<IllustrationFrameProps> = ({
  src,
  svgPlateId,
  alt,
  caption,
  aspectClass = 'aspect-[4/3]',
  eager = false
}) => {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [src, svgPlateId]);

  const isCutout = !svgPlateId && isKulvTransparentCutoutSrc(src);

  return (
    <figure className="m-0 flex flex-col gap-2">
      <div
        className={`relative ${aspectClass} w-full overflow-hidden rounded-xl border border-[var(--kulv-border,#C9BFA9)] ${
          isCutout
            ? 'bg-[var(--kulv-bg,#F7F1E8)]/80 dark:bg-[var(--kulv-surface,#1A221B)]/85 p-3'
            : 'bg-[var(--kulv-surface-muted,#EFE6D4)]'
        } flex items-center justify-center`}
      >
        {svgPlateId ? (
          <div className="w-full h-full dark:brightness-[0.88] dark:contrast-[1.04]">
            <BotanicalArticleSvgPlate plateId={svgPlateId} alt={alt} />
          </div>
        ) : !failed && src ? (
          <>
            <img
              src={src}
              alt={alt}
              loading={eager ? 'eager' : 'lazy'}
              decoding="async"
              referrerPolicy="no-referrer"
              onLoad={() => setLoaded(true)}
              onError={() => setFailed(true)}
              className={`w-full h-full block kulv-plate-settle ${
                isCutout
                  ? `object-contain select-none ${KULV_ILLUSTRATION_DARK_LIFT_CLASS}`
                  : 'object-cover dark:brightness-[0.86] dark:contrast-[1.04] dark:saturate-[0.92]'
              } ${loaded ? 'kulv-plate-settle--loaded' : 'kulv-plate-settle--pending'}`}
            />
            {!isCutout && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 hidden dark:block bg-gradient-to-t from-[#131914]/35 via-transparent to-[#131914]/15"
              />
            )}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 p-4 text-[var(--kulv-text-muted,#5F675A)]">
            <BookOpen size={28} aria-hidden="true" />
            <span className="font-serif-display italic text-xs font-medium text-center">{alt}</span>
          </div>
        )}
      </div>
      {caption && (
        <figcaption className="font-serif-display text-xs italic text-[var(--kulv-text-muted,#5F675A)] leading-snug">
          {caption}
        </figcaption>
      )}
    </figure>
  );
};

export const BlogScreen: React.FC = () => {
  const { language, plants = [], beds = [], tasks = [], addTasksBatch, weather } = useGarden();
  const comfortPrefs = useComfortPreferences();
  const [selectedCategory, setSelectedCategory] = useState<FilterCategory>('all');
  const [selectedSeason, setSelectedSeason] = useState<FilterSeason>('all');
  const [onlyMyBedCrops, setOnlyMyBedCrops] = useState<boolean>(false);
  const [showSecondaryFilters, setShowSecondaryFilters] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [activeArticle, setActiveArticle] = useState<BlogArticle | null>(null);
  const [readingMode, setReadingMode] = useState<ReadingMode>('full');
  const [scrollProgress, setScrollProgress] = useState<number>(0);
  const [previewPlantId, setPreviewPlantId] = useState<string | null>(null);
  const [addedTipsArticleIds, setAddedTipsArticleIds] = useState<Record<string, boolean>>({});
  const [taskActionNotice, setTaskActionNotice] = useState<string | null>(null);
  const backButtonRef = useRef<HTMLButtonElement>(null);
  const lastOpenedArticleIdRef = useRef<string | null>(null);
  const cardButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const categories: { id: FilterCategory; labelEt: string; labelEn: string; testId: string }[] = [
    { id: 'all', labelEt: 'Kõik teemad', labelEn: 'All Topics', testId: 'blog_filter_all' },
    { id: 'folk_wisdom', labelEt: 'Rahvatarkus', labelEn: 'Folk Wisdom', testId: 'blog_filter_folk_wisdom' },
    { id: 'companion', labelEt: 'Seltsilistaimed ja nipid', labelEn: 'Companions & Tips', testId: 'blog_filter_companion' },
    { id: 'crop_rotation', labelEt: 'Külvikord', labelEn: 'Crop Rotation', testId: 'blog_filter_crop_rotation' },
    { id: 'soil_health', labelEt: 'Mullatervis', labelEn: 'Soil Health', testId: 'blog_filter_soil_health' },
    { id: 'climate', labelEt: 'Kliima ja öökülm', labelEn: 'Climate & Frost', testId: 'blog_filter_climate' },
    { id: 'ipm', labelEt: 'Taimekaitse ja haigused', labelEn: 'Plant Health & IPM', testId: 'blog_filter_ipm' }
  ];

  const seasons: { id: FilterSeason; labelEt: string; labelEn: string; testId: string }[] = [
    { id: 'all', labelEt: 'Kõik hooajad', labelEn: 'All Seasons', testId: 'blog_season_all' },
    { id: 'spring', labelEt: 'Kevad', labelEn: 'Spring', testId: 'blog_season_spring' },
    { id: 'summer', labelEt: 'Suvi', labelEn: 'Summer', testId: 'blog_season_summer' },
    { id: 'autumn', labelEt: 'Sügis', labelEn: 'Autumn', testId: 'blog_season_autumn' },
    { id: 'winter', labelEt: 'Talv', labelEn: 'Winter', testId: 'blog_season_winter' }
  ];

  const handleCloseArticle = useCallback(() => {
    const returnId = lastOpenedArticleIdRef.current;
    setActiveArticle(null);
    setPreviewPlantId(null);
    setTaskActionNotice(null);
    clearArticleSeoMetadata(language);
    if (returnId) {
      window.requestAnimationFrame(() => {
        cardButtonRefs.current[returnId]?.focus();
      });
    }
  }, [language]);

  const handleOpenArticle = useCallback((article: BlogArticle) => {
    lastOpenedArticleIdRef.current = article.id;
    setActiveArticle(article);
    setPreviewPlantId(null);
    setTaskActionNotice(null);
    setScrollProgress(0);
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  useEffect(() => {
    if (!activeArticle) return;

    const frame = window.requestAnimationFrame(() => {
      backButtonRef.current?.focus();
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleCloseArticle();
      }
    };

    const handleScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const docHeight =
        (document.documentElement.scrollHeight || 0) - (window.innerHeight || document.documentElement.clientHeight || 0);
      if (docHeight <= 0) {
        setScrollProgress(0);
        return;
      }
      setScrollProgress(Math.min(100, Math.max(0, Math.round((scrollTop / docHeight) * 100))));
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleScroll);
    };
  }, [activeArticle, handleCloseArticle]);

  useEffect(() => {
    if (!activeArticle) return;
    syncArticleSeoMetadata({
      id: activeArticle.id,
      title: language === 'en' ? activeArticle.titleEn : activeArticle.titleEt,
      description: language === 'en' ? activeArticle.summaryEn : activeArticle.summaryEt,
      publishedDate: activeArticle.publishedDate,
      author: activeArticle.author,
      imagePath: activeArticle.illustrationUrl,
      keywords: activeArticle.tags,
      language
    });
    return () => {
      clearArticleSeoMetadata(language);
    };
  }, [activeArticle, language]);

  const categoryCounts = useMemo(() => {
    const counts: Record<FilterCategory, number> = {
      all: BLOG_ARTICLES.length,
      folk_wisdom: 0,
      companion: 0,
      crop_rotation: 0,
      soil_health: 0,
      climate: 0,
      ipm: 0
    };
    for (const article of BLOG_ARTICLES) {
      counts[article.category] = (counts[article.category] || 0) + 1;
    }
    return counts;
  }, []);

  const seasonCounts = useMemo(() => {
    const counts: Record<FilterSeason, number> = {
      all: BLOG_ARTICLES.length,
      spring: 0,
      summer: 0,
      autumn: 0,
      winter: 0
    };
    for (const article of BLOG_ARTICLES) {
      for (const s of getArticleSeasons(article)) {
        counts[s] = (counts[s] || 0) + 1;
      }
    }
    return counts;
  }, []);

  const cropMatchMap = useMemo(() => {
    const map = new Map<string, GuideCropMatchSummary>();
    for (const article of BLOG_ARTICLES) {
      map.set(article.id, getGuideCropMatchSummary(article, beds, plants, language));
    }
    return map;
  }, [beds, plants, language]);

  const taskProgressMap = useMemo(() => {
    const map = new Map<string, GuideTaskProgress>();
    for (const article of BLOG_ARTICLES) {
      const tips = language === 'en' ? article.tipsAndTricksEn : article.tipsAndTricksEt;
      map.set(article.id, getGuideTaskProgress(article.id, tips.length, tasks));
    }
    return map;
  }, [tasks, language]);

  const matchingBedsGuideCount = useMemo(() => {
    let count = 0;
    for (const summary of cropMatchMap.values()) {
      if (summary.hasMatches) count += 1;
    }
    return count;
  }, [cropMatchMap]);

  const secondaryFilterCount = (selectedSeason !== 'all' ? 1 : 0) + (onlyMyBedCrops ? 1 : 0);

  const filteredArticles = useMemo(() => {
    const normalizedQuery = normalizeEstonianSearch(searchQuery);
    const matches = BLOG_ARTICLES.filter((article) => {
      if (selectedCategory !== 'all' && article.category !== selectedCategory) {
        return false;
      }
      if (selectedSeason !== 'all' && !getArticleSeasons(article).includes(selectedSeason)) {
        return false;
      }
      if (onlyMyBedCrops && !cropMatchMap.get(article.id)?.hasMatches) {
        return false;
      }
      if (normalizedQuery) {
        const haystack = [
          article.titleEt,
          article.titleEn,
          article.summaryEt,
          article.summaryEn,
          article.author,
          article.institutionalAffiliation,
          article.primarySourceName || '',
          article.primarySourceDomain || '',
          article.evidenceLabelEt || '',
          article.evidenceLabelEn || '',
          ...article.tags,
          ...article.keyTakeawaysEt,
          ...article.keyTakeawaysEn,
          ...article.tipsAndTricksEt,
          ...article.tipsAndTricksEn
        ];
        return haystack.some((entry) => normalizeEstonianSearch(entry).includes(normalizedQuery));
      }
      return true;
    });
    return sortGuidesByGardenRelevance(matches, cropMatchMap);
  }, [selectedCategory, selectedSeason, onlyMyBedCrops, searchQuery, cropMatchMap]);

  const folkCount = useMemo(
    () => BLOG_ARTICLES.filter((a) => a.sourceKind === 'folk_wisdom').length,
    []
  );
  const scienceCount = BLOG_ARTICLES.length - folkCount;

  const plantLookup = useMemo(() => {
    const map = new Map<string, (typeof plants)[number]>();
    for (const plant of plants) {
      map.set(plant.id, plant);
    }
    return map;
  }, [plants]);

  if (activeArticle) {
    const isFolk = activeArticle.sourceKind === 'folk_wisdom';
    const evidence = getArticleEvidenceMeta(activeArticle, language);
    const takeaways = language === 'en' ? activeArticle.keyTakeawaysEn : activeArticle.keyTakeawaysEt;
    const sections = language === 'en' ? activeArticle.sectionsEn : activeArticle.sectionsEt;
    const tips = language === 'en' ? activeArticle.tipsAndTricksEn : activeArticle.tipsAndTricksEt;
    const activeMatch = cropMatchMap.get(activeArticle.id);
    const activeTaskProgress = taskProgressMap.get(activeArticle.id);
    const isChecklistFullyAdded = Boolean(
      activeTaskProgress?.isFullyAdded || addedTipsArticleIds[activeArticle.id]
    );

    return (
      <div className="flex flex-col gap-3.5 sm:gap-5 p-3 sm:p-6 max-w-4xl mx-auto w-full">
        {/* Reading Progress Bar */}
        <div
          aria-hidden="true"
          data-testid="blog_reading_progress"
          className="sticky top-0 z-20 h-1 w-full rounded-full bg-[var(--kulv-surface-muted,#EFE6D4)] overflow-hidden"
        >
          <div
            className="h-full bg-[var(--kulv-primary,#4F6B45)] transition-[width] duration-150 motion-reduce:transition-none"
            style={{ width: `${scrollProgress}%` }}
          />
        </div>

        <article className="kulv-organic-enter rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 sm:p-8 shadow-sm flex flex-col gap-4 sm:gap-6">
          {/* Top Action & Reading Mode Controls */}
          <div className="flex items-center justify-between gap-3 flex-wrap print:hidden">
            <button
              ref={backButtonRef}
              type="button"
              data-testid="blog_back_btn"
              onClick={handleCloseArticle}
              className="kulv-spring-press min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] hover:bg-[var(--kulv-surface,#FFFDF8)] cursor-pointer text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <ChevronLeft size={16} aria-hidden="true" />
              <span>{language === 'en' ? 'Back to all articles' : 'Tagasi artiklite juurde'}</span>
            </button>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                data-testid="blog_print_article_btn"
                onClick={() => {
                  if (typeof window !== 'undefined' && typeof window.print === 'function') {
                    window.print();
                  }
                }}
                className="kulv-spring-press min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)] cursor-pointer text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <Printer size={14} aria-hidden="true" />
                <span>{language === 'en' ? 'Print guide' : 'Prindi juhend'}</span>
              </button>

              <div
                role="group"
                aria-label={language === 'en' ? 'Reading density mode' : 'Lugemisrežiim'}
                className="inline-flex items-center rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)] p-1 gap-1"
              >
                <button
                  type="button"
                  data-testid="blog_mode_full"
                  aria-pressed={readingMode === 'full'}
                  onClick={() => setReadingMode('full')}
                  className={`kulv-spring-press min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer border-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                    readingMode === 'full'
                      ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                  }`}
                >
                  <FileText size={13} aria-hidden="true" />
                  <span>{language === 'en' ? 'Full Read' : 'Täisartikkel'}</span>
                </button>
                <button
                  type="button"
                  data-testid="blog_mode_skim"
                  aria-pressed={readingMode === 'skim'}
                  onClick={() => setReadingMode('skim')}
                  className={`kulv-spring-press min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer border-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                    readingMode === 'skim'
                      ? 'bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                      : 'bg-transparent text-[var(--kulv-text,#2A2E24)]'
                  }`}
                >
                  <Zap size={13} aria-hidden="true" />
                  <span>{language === 'en' ? 'Quick Skim' : 'Kiirlugemine'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Unboxed Metadata & Title */}
          <header className="flex flex-col gap-3">
            <div className="flex items-center gap-2 text-xs text-[var(--kulv-text-muted,#5F675A)] flex-wrap">
              <span
                data-testid={isFolk ? 'article_folk_label' : 'article_evidence_label'}
                className={`inline-flex items-center gap-1 ${getEvidenceToneClasses(evidence.tone)}`}
              >
                {renderEvidenceIcon(evidence.tone, 13)}
                <span>{evidence.label}</span>
              </span>
              {activeArticle.primarySourceName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[var(--kulv-text,#2A2E24)]">
                    {activeArticle.primarySourceName}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Clock size={13} aria-hidden="true" />
                <span>
                  {activeArticle.readTimeMinutes} {language === 'en' ? 'min read' : 'min lugemist'}
                </span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Calendar size={13} aria-hidden="true" />
                <span>{activeArticle.publishedDate}</span>
              </span>
            </div>

            <h1 className="font-serif-display m-0 text-2xl sm:text-3xl font-bold text-[var(--kulv-text,#2A2E24)] leading-tight text-balance">
              {language === 'en' ? activeArticle.titleEn : activeArticle.titleEt}
            </h1>

            <p className="m-0 text-sm sm:text-base text-[var(--kulv-text-muted,#5F675A)] leading-relaxed max-w-prose">
              {language === 'en' ? activeArticle.summaryEn : activeArticle.summaryEt}
            </p>

            {(activeMatch?.hasMatches || (activeTaskProgress && activeTaskProgress.addedCount > 0)) && (
              <div
                data-testid="blog_article_live_status"
                className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs"
              >
                {activeMatch?.hasMatches && (
                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                    <Sprout size={14} aria-hidden="true" />
                    <span>
                      {language === 'en' ? 'In your beds:' : 'Sinu peenardes:'}{' '}
                      {activeMatch.matchedNames.slice(0, 3).join(', ')}
                    </span>
                  </span>
                )}
                {activeTaskProgress && activeTaskProgress.addedCount > 0 && (
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    <CheckCircle2 size={14} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                    <span>
                      {activeTaskProgress.addedCount}/{activeTaskProgress.totalCount}{' '}
                      {language === 'en' ? 'tasks scheduled' : 'tööd lisatud'}
                    </span>
                  </span>
                )}
              </div>
            )}
          </header>

          {/* Framed Botanical Illustration */}
          <IllustrationFrame
            src={activeArticle.illustrationUrl}
            svgPlateId={activeArticle.svgPlateId}
            alt={language === 'en' ? activeArticle.illustrationAltEn : activeArticle.illustrationAltEt}
            caption={language === 'en' ? activeArticle.illustrationCaptionEn : activeArticle.illustrationCaptionEt}
            aspectClass="aspect-[4/3] sm:aspect-[16/10]"
            eager
          />

          {/* Attribution Strip */}
          <div className="flex items-center gap-3 px-4 py-3 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60">
            <span className={getEvidenceToneClasses(evidence.tone)}>
              {renderEvidenceIcon(evidence.tone, 20)}
            </span>
            <div className="min-w-0">
              <div className={`text-xs ${getEvidenceToneClasses(evidence.tone)}`}>
                {activeArticle.primarySourceName
                  ? `${evidence.primarySource} · ${evidence.label}`
                  : isFolk
                    ? language === 'en'
                      ? 'Folk Wisdom · Traditional Estonian Garden Heritage'
                      : 'Rahvatarkus · Eesti taluaia pärimus'
                    : `${activeArticle.author} · ${activeArticle.authorRole}`}
              </div>
              <div className="text-xs text-[var(--kulv-text,#2A2E24)]">
                {activeArticle.institutionalAffiliation}
              </div>
            </div>
          </div>

          {/* ADHD-Friendly 3-Point Quick Takeaway Card */}
          <section
            data-testid="blog_quick_takeaways"
            aria-labelledby="blog-takeaways-heading"
            className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-primary-soft,#E2ECE3)]/45 p-4 sm:p-5 flex flex-col gap-3"
          >
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-[var(--kulv-primary-strong,#243D2B)] shrink-0" aria-hidden="true" />
              <h2
                id="blog-takeaways-heading"
                className="font-serif-display m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)]"
              >
                {language === 'en' ? 'Quick Takeaway (3 Key Points)' : 'Kiirülevaade (3 põhipunkti)'}
              </h2>
            </div>
            <ol className="m-0 p-0 list-none flex flex-col gap-2.5">
              {takeaways.map((point, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm leading-relaxed text-[var(--kulv-text,#2A2E24)]">
                  <span className="font-mono tabular-nums text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] pt-0.5 shrink-0">
                    0{idx + 1}.
                  </span>
                  <span>{point}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* Chunked Content: Full Read vs. Quick Skim */}
          {readingMode === 'full' ? (
            <div data-testid="blog_full_sections" className="flex flex-col gap-6 max-w-prose">
              {sections.map((section, idx) => (
                <section key={idx} className="flex flex-col gap-2">
                  <h2 className="font-serif-display m-0 text-lg sm:text-xl font-bold text-[var(--kulv-text,#2A2E24)] flex items-baseline gap-2">
                    <span className="font-mono tabular-nums text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)]">
                      0{idx + 1}
                    </span>
                    <span>{section.heading}</span>
                  </h2>
                  <p
                    className={`m-0 text-[15px] leading-relaxed text-[var(--kulv-text,#2A2E24)] ${
                      idx === 0
                        ? 'first-letter:font-serif-display first-letter:text-4xl first-letter:font-bold first-letter:float-left first-letter:mr-2.5 first-letter:mt-0.5 first-letter:leading-none first-letter:text-[var(--kulv-primary-strong,#243D2B)] dark:first-letter:text-[var(--kulv-primary,#A7C080)]'
                        : ''
                    }`}
                  >
                    {section.body}
                  </p>
                </section>
              ))}
            </div>
          ) : (
            <section
              data-testid="blog_skim_outline"
              aria-label={language === 'en' ? 'Section outline' : 'Artikli alateemad'}
              className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/35 p-4 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="font-serif-display m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)]">
                  {language === 'en' ? 'Inside This Guide' : 'Selles loos käsitletakse'}
                </h2>
                <button
                  type="button"
                  onClick={() => setReadingMode('full')}
                  className="text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)] underline bg-transparent border-none cursor-pointer px-2 min-h-[44px] rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
                >
                  {language === 'en' ? 'Expand full text' : 'Ava täisartikkel'}
                </button>
              </div>
              <ul className="m-0 p-0 list-none grid grid-cols-1 sm:grid-cols-2 gap-2">
                {sections.map((section, idx) => (
                  <li
                    key={idx}
                    className="flex items-center gap-2 text-sm font-medium text-[var(--kulv-text,#2A2E24)]"
                  >
                    <span className="font-mono tabular-nums text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)]">
                      0{idx + 1}.
                    </span>
                    <span>{section.heading}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Practical Tips & Tricks Checklist (Always Visible) */}
          <section
            data-testid="blog_tips_tricks"
            aria-labelledby="blog-tips-heading"
            className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/50 p-4 sm:p-5 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <ListChecks size={17} className="text-[var(--kulv-primary-strong,#243D2B)] shrink-0" aria-hidden="true" />
                <h2
                  id="blog-tips-heading"
                  className="font-serif-display m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)]"
                >
                  {language === 'en' ? 'Practical Tips & Tricks' : 'Nippe ja praktilisi võtteid'}
                </h2>
              </div>
              <button
                type="button"
                data-testid="blog_add_tips_to_tasks_btn"
                disabled={isChecklistFullyAdded}
                onClick={() => {
                  const baseDate = getTodayInTimeZone(weather?.timezone);
                  const drafts = tips.map((tip, index) => ({
                    title: tip.length > 96 ? `${tip.slice(0, 93)}...` : tip,
                    dueDate: addCalendarDays(baseDate, index + 1),
                    category: 'general' as const,
                    milestoneKey: `guide:${activeArticle.id}:tip:${index}`
                  }));
                  addTasksBatch(drafts);
                  setAddedTipsArticleIds((prev) => ({ ...prev, [activeArticle.id]: true }));
                  setTaskActionNotice(
                    language === 'en'
                      ? `Added ${drafts.length} guide tips to your task list.`
                      : `Lisatud ${drafts.length} praktilist tööd sinu aiatööde nimekirja.`
                  );
                }}
                className="kulv-spring-press print:hidden min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-primary-strong,#243D2B)] text-xs font-bold cursor-pointer disabled:opacity-60 disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <CalendarPlus size={14} aria-hidden="true" />
                <span>
                  {isChecklistFullyAdded
                    ? language === 'en'
                      ? 'Added to tasks'
                      : 'Töödesse lisatud'
                    : activeTaskProgress && activeTaskProgress.addedCount > 0
                      ? language === 'en'
                        ? `Add remaining (${activeTaskProgress.addedCount}/${activeTaskProgress.totalCount})`
                        : `Lisa ülejäänud (${activeTaskProgress.addedCount}/${activeTaskProgress.totalCount})`
                      : language === 'en'
                        ? 'Add checklist to tasks'
                        : 'Lisa kontrollnimekiri töödesse'}
                </span>
              </button>
            </div>
            {taskActionNotice && (
              <div
                role="status"
                data-testid="blog_tips_added_notice"
                className="text-xs font-semibold text-[var(--kulv-primary-strong,#243D2B)]"
              >
                {taskActionNotice}
              </div>
            )}
            <ul className="m-0 p-0 list-none flex flex-col gap-2">
              {tips.map((tip, idx) => (
                <li key={idx} className="flex items-start gap-2.5 text-sm leading-relaxed text-[var(--kulv-text,#2A2E24)]">
                  <CheckCircle2
                    size={16}
                    className="text-[var(--kulv-primary,#4F6B45)] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>{tip}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Related KÜLV Crops with Unified Botanical Logos */}
          {(() => {
            const linkedPlants = getArticleRelatedPlantIds(activeArticle)
              .map((id) => plantLookup.get(id))
              .filter((p): p is NonNullable<typeof p> => Boolean(p));
            if (linkedPlants.length === 0) return null;
            const previewPlant = previewPlantId ? plantLookup.get(previewPlantId) || null : null;
            return (
              <section
                data-testid="blog_related_crops"
                aria-labelledby="blog-related-crops-heading"
                className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-4 sm:p-5 flex flex-col gap-3"
              >
                <h2
                  id="blog-related-crops-heading"
                  className="font-serif-display m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)]"
                >
                  {language === 'en' ? 'Related crops in KÜLV' : 'Seotud taimed KÜLV-i kataloogis'}
                </h2>
                <div className="flex flex-wrap gap-2">
                  {linkedPlants.map((plant) => {
                    const isExpanded = previewPlantId === plant.id;
                    const label = language === 'en' ? plant.nameEn || plant.name : plant.name;
                    return (
                      <button
                        key={plant.id}
                        type="button"
                        data-testid={`blog_related_crop_${plant.id}`}
                        aria-expanded={isExpanded}
                        onClick={() => setPreviewPlantId(isExpanded ? null : plant.id)}
                        className={`min-h-[44px] inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                          isExpanded
                            ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)]'
                            : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45 text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
                        }`}
                      >
                        <BotanicalPlantIcon
                          plantId={plant.id}
                          plantName={plant.name}
                          plantIcon={plant.icon}
                          size={22}
                        />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
                {previewPlant && (
                  <div
                    data-testid="blog_related_crop_preview"
                    className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/45 p-3.5 flex items-start gap-3"
                  >
                    <BotanicalPlantIcon
                      plantId={previewPlant.id}
                      plantName={previewPlant.name}
                      plantIcon={previewPlant.icon}
                      size={32}
                      className="shrink-0"
                    />
                    <div className="min-w-0 flex-1 flex flex-col gap-1 text-xs">
                      <div className="font-bold text-sm text-[var(--kulv-text,#2A2E24)]">
                        {language === 'en' ? previewPlant.nameEn || previewPlant.name : previewPlant.name}
                      </div>
                      <div className="text-[var(--kulv-text-muted,#5F675A)] flex flex-wrap gap-x-3 gap-y-1 font-mono tabular-nums">
                        {previewPlant.spacingCm ? (
                          <span>
                            {language === 'en' ? 'Spacing:' : 'Vahekaugus:'} {previewPlant.spacingCm} cm
                          </span>
                        ) : null}
                        {previewPlant.daysToHarvest ? (
                          <span>
                            {language === 'en' ? 'Harvest:' : 'Saagini:'} ~{previewPlant.daysToHarvest}{' '}
                            {language === 'en' ? 'days' : 'päeva'}
                          </span>
                        ) : null}
                        {previewPlant.targetPh ? <span>pH {previewPlant.targetPh}</span> : null}
                      </div>
                      {previewPlant.soilPreference && (
                        <p className="m-0 text-xs text-[var(--kulv-text,#2A2E24)]">
                          {previewPlant.soilPreference}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </section>
            );
          })()}

          {/* Dedicated Source & Evidence Citation Block (Museum/Editorial Definition List) */}
          <section
            data-testid="blog_source_citation_block"
            aria-labelledby="blog-source-citation-heading"
            className="pt-4 border-t border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-3"
          >
            <h2
              id="blog-source-citation-heading"
              className="font-serif-display m-0 text-base font-bold text-[var(--kulv-text,#2A2E24)]"
            >
              {language === 'en' ? 'Source & Evidence Label' : 'Allikas ja märgis'}
            </h2>
            <dl className="m-0 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-xs">
              <div className="flex flex-col gap-0.5 border-b border-[var(--kulv-border,#C9BFA9)]/50 pb-2">
                <dt className="font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                  {language === 'en' ? 'Primary source' : 'Põhiallikas'}
                </dt>
                <dd
                  data-testid="blog_source_primary_name"
                  className="m-0 font-semibold text-[var(--kulv-text,#2A2E24)]"
                >
                  {evidence.primarySource}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5 border-b border-[var(--kulv-border,#C9BFA9)]/50 pb-2">
                <dt className="font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                  {language === 'en' ? 'Evidence label' : 'Märgis'}
                </dt>
                <dd
                  data-testid="blog_source_evidence_label"
                  className={`m-0 inline-flex items-center gap-1.5 ${getEvidenceToneClasses(evidence.tone)}`}
                >
                  {renderEvidenceIcon(evidence.tone, 13)}
                  <span>{evidence.label}</span>
                </dd>
              </div>
              <div className="flex flex-col gap-0.5 sm:col-span-2 border-b border-[var(--kulv-border,#C9BFA9)]/50 pb-2">
                <dt className="font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                  {language === 'en' ? 'Reference' : 'Viide'}
                </dt>
                <dd className="m-0 text-[var(--kulv-text,#2A2E24)] leading-relaxed flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span>{evidence.citation}</span>
                  {evidence.domain &&
                    (evidence.sourceUrl ? (
                      <a
                        href={evidence.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="blog_source_domain_link"
                        className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[var(--kulv-primary-strong,#243D2B)] underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] rounded"
                      >
                        <span>{evidence.domain}</span>
                        <ExternalLink size={11} aria-hidden="true" />
                      </a>
                    ) : (
                      <span
                        data-testid="blog_source_domain_text"
                        className="font-mono text-[11px] text-[var(--kulv-text-muted,#5F675A)]"
                      >
                        {evidence.domain}
                      </span>
                    ))}
                </dd>
              </div>
              {evidence.note && (
                <div className="flex flex-col gap-0.5 sm:col-span-2">
                  <dt className="font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                    {language === 'en' ? 'How to read this in your garden' : 'Kuidas seda aias lugeda'}
                  </dt>
                  <dd
                    data-testid="blog_source_context_note"
                    className="m-0 text-[var(--kulv-text-muted,#5F675A)] leading-relaxed"
                  >
                    {evidence.note}
                  </dd>
                </div>
              )}
            </dl>
          </section>

          {/* Footer Topics */}
          <footer className="pt-4 border-t border-[var(--kulv-border,#C9BFA9)] flex items-center gap-2 flex-wrap text-xs text-[var(--kulv-text-muted,#5F675A)]">
            <span className="font-semibold">{language === 'en' ? 'Topics:' : 'Märksõnad:'}</span>
            {activeArticle.tags.map((tag, idx) => (
              <span key={idx}>#{tag}</span>
            ))}
          </footer>
        </article>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 sm:gap-4 p-3 sm:p-5 max-w-7xl mx-auto w-full">
      {/* Modern Botanical Herbarium Editorial Masthead */}
      <header className="p-3 sm:p-4 rounded-2xl kulv-herbarium-surface border border-[var(--kulv-border,#C9BFA9)] flex flex-col gap-2.5 sm:gap-3 kulv-organic-enter">
        <div
          className={`grid grid-cols-1 gap-3 sm:gap-4 ${
            comfortPrefs.calmFocusMode ? '' : 'lg:grid-cols-12 lg:items-center'
          }`}
        >
          <div
            className={`min-w-0 flex flex-col gap-1.5 sm:gap-2 ${
              comfortPrefs.calmFocusMode ? 'w-full' : 'lg:col-span-9'
            }`}
          >
            <div className="flex items-center gap-2 text-xs text-[var(--kulv-text-muted,#5F675A)] flex-wrap">
              <span className="font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                {language === 'en' ? 'Zones 4–6 · Estonia & Nordics' : 'Tsoonid 4–6 · Eesti ja Põhjamaad'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                {scienceCount} {language === 'en' ? 'Agro-Science' : 'Teaduspõhist'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums font-bold text-[var(--kulv-warning-text,#7A4B00)] dark:text-[var(--kulv-accent,#E4965C)]">
                {folkCount} {language === 'en' ? 'Folk Wisdom' : 'Rahvatarkust'}
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <BookOpen size={22} className="text-[var(--kulv-primary,#4F6B45)] shrink-0" aria-hidden="true" />
              <h1
                data-testid="blog_screen_title"
                className="font-serif-display m-0 text-xl sm:text-2xl font-bold text-[var(--kulv-text,#2A2E24)] text-balance"
              >
                {language === 'en'
                  ? 'Nordic Agro-Science Blog & Folk Wisdom'
                  : 'Põhjamaine aiandusblogi ja teadus'}
              </h1>
            </div>

            <p className="m-0 text-xs sm:text-[13px] text-[var(--kulv-text-muted,#5F675A)] max-w-prose leading-relaxed">
              {language === 'en'
                ? 'Illustrated Nordic gardening guides, soil biology, companion planting, and practical bed tricks for Zones 4–6 — alongside clearly labeled Estonian Folk Wisdom.'
                : 'Teaduspõhised aiandusartiklid, mullabioloogia uuringud, seltsilistaimed ja praktilised nipid Põhjamaade ning Eesti kliimasse (tsoonid 4–6) — koos selgelt märgistatud Eesti rahvatarkusega.'}
            </p>
          </div>

          {!comfortPrefs.calmFocusMode && (
            <div className="hidden lg:flex lg:col-span-3 w-full justify-end">
              <HerbariumPlateFrame
                plateId="blogAlmanac"
                language={language}
                priority="high"
                testId="blog_herbarium_banner_plate"
                className="w-full max-w-[230px]"
              />
            </div>
          )}
        </div>
      </header>

      {/* Category Filter Bar & Search */}
      <div className="flex flex-col md:flex-row gap-2.5 md:items-center md:justify-between">
        <div
          role="group"
          aria-label={language === 'en' ? 'Filter articles by topic' : 'Filtreeri artikleid teema järgi'}
          className="flex gap-1.5 items-center overflow-x-auto pb-1 md:pb-0 -mx-1 px-1 pr-6 min-w-0 flex-1 [mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]"
        >
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            const isFolk = cat.id === 'folk_wisdom';
            return (
              <button
                key={cat.id}
                type="button"
                data-testid={cat.testId}
                aria-pressed={isSelected}
                onClick={() => setSelectedCategory(cat.id)}
                className={`kulv-spring-press inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl text-xs cursor-pointer border whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                  isSelected
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                    : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-medium hover:border-[var(--kulv-primary,#4F6B45)]'
                }`}
              >
                {isFolk && <Feather size={13} aria-hidden="true" />}
                <span>{language === 'en' ? cat.labelEn : cat.labelEt}</span>
                <span aria-hidden="true" className="font-mono tabular-nums text-[11px]">
                  {categoryCounts[cat.id]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Secondary Filters Toggle */}
        <div className="flex items-center gap-2 w-full md:w-auto shrink-0">
          <div className="inline-flex items-center gap-1.5 bg-[var(--kulv-surface,#FFFDF8)] border border-[var(--kulv-border-control,#8C826E)] rounded-xl pl-3 pr-1 min-h-[44px] flex-1 md:w-[260px] focus-within:border-[var(--kulv-focus,#4F6B45)] focus-within:ring-2 focus-within:ring-[var(--kulv-focus,#4F6B45)]">
            <Search size={16} className="text-[var(--kulv-text-muted,#5F675A)] shrink-0" aria-hidden="true" />
            <input
              type="text"
              data-testid="blog_search_input"
              aria-label={language === 'en' ? 'Search articles' : 'Otsi artikleid'}
              placeholder={language === 'en' ? 'Search articles, tips, folk lore...' : 'Otsi artiklit, nippi, rahvatarkust...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="border-none bg-transparent min-h-[44px] text-base sm:text-sm text-[var(--kulv-text,#2A2E24)] outline-none w-full min-w-0"
            />
            {searchQuery && (
              <button
                type="button"
                data-testid="blog_search_clear_btn"
                onClick={() => setSearchQuery('')}
                aria-label={language === 'en' ? 'Clear search' : 'Tühjenda otsing'}
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] bg-transparent border-none cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            data-testid="blog_secondary_filters_toggle"
            aria-expanded={showSecondaryFilters}
            onClick={() => setShowSecondaryFilters((prev) => !prev)}
            className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              showSecondaryFilters || secondaryFilterCount > 0
                ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-text,#EAE6DC)]'
                : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] hover:border-[var(--kulv-primary,#4F6B45)]'
            }`}
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            <span>
              {language === 'en' ? 'Seasons' : 'Hooaeg'}
              {secondaryFilterCount > 0 ? ` (${secondaryFilterCount})` : ''}
            </span>
            {showSecondaryFilters ? (
              <ChevronUp size={14} aria-hidden="true" />
            ) : (
              <ChevronDown size={14} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Season & My-Beds Quick-Filter Strip */}
      {showSecondaryFilters && (
        <div
          data-testid="blog_secondary_filters_panel"
          className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)]/80 p-2.5"
        >
          <div
            role="group"
            aria-label={language === 'en' ? 'Filter articles by Estonian season' : 'Filtreeri juhendeid aastaaja järgi'}
            className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap"
          >
            {seasons.map((season) => {
              const isSelected = selectedSeason === season.id;
              return (
                <button
                  key={season.id}
                  type="button"
                  data-testid={season.testId}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedSeason(season.id)}
                  className={`kulv-spring-press inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-xl text-xs cursor-pointer border whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                    isSelected
                      ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary-soft,#E2ECE3)] text-[var(--kulv-primary-strong,#243D2B)] font-bold'
                      : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] font-medium hover:border-[var(--kulv-primary,#4F6B45)] hover:text-[var(--kulv-text,#2A2E24)]'
                  }`}
                >
                  <span>{language === 'en' ? season.labelEn : season.labelEt}</span>
                  <span aria-hidden="true" className="font-mono tabular-nums text-[11px]">
                    {seasonCounts[season.id]}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            data-testid="blog_filter_my_beds"
            aria-pressed={onlyMyBedCrops}
            onClick={() => setOnlyMyBedCrops((prev) => !prev)}
            className={`kulv-spring-press inline-flex items-center gap-1.5 min-h-[44px] px-3 py-1.5 rounded-xl text-xs cursor-pointer border whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
              onlyMyBedCrops
                ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] font-bold'
                : 'border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] font-medium hover:border-[var(--kulv-primary,#4F6B45)]'
            }`}
          >
            <Sprout size={14} aria-hidden="true" />
            <span>{language === 'en' ? 'Matching my beds' : 'Sobib minu peenardesse'}</span>
            <span aria-hidden="true" className="font-mono tabular-nums text-[11px]">
              {matchingBedsGuideCount}
            </span>
          </button>
        </div>
      )}

      {/* Empty Search Result */}
      {filteredArticles.length === 0 ? (
        <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] p-8 text-center flex flex-col items-center gap-3">
          <p className="m-0 text-sm text-[var(--kulv-text-muted,#5F675A)]">
            {language === 'en'
              ? 'No articles matched your search. Try another keyword or clear filters.'
              : 'Otsingule ei vastanud ükski artikkel. Proovi teist märksõna või lähtesta filter.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setSelectedSeason('all');
              setOnlyMyBedCrops(false);
              setSearchQuery('');
            }}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)] border-none text-xs font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
          >
            {language === 'en' ? 'Show all articles' : 'Näita kõiki artikleid'}
          </button>
        </div>
      ) : (
        /* Illustrated Editorial Article Grid */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
          {filteredArticles.map((article) => {
            const isFolk = article.sourceKind === 'folk_wisdom';
            const evidence = getArticleEvidenceMeta(article, language);
            const cropMatch = cropMatchMap.get(article.id);
            const taskProgress = taskProgressMap.get(article.id);
            return (
              <button
                key={article.id}
                ref={(el) => {
                  cardButtonRefs.current[article.id] = el;
                }}
                type="button"
                data-testid={`blog_card_${article.id}`}
                onClick={() => handleOpenArticle(article)}
                className="kulv-spring-card group rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] overflow-hidden flex flex-col justify-between text-left w-full cursor-pointer shadow-sm hover:border-[var(--kulv-primary,#4F6B45)] p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
              >
                <div className="w-full flex flex-col">
                  {/* Framed 4:3 Botanical Cover */}
                  <div className="w-full border-b border-[var(--kulv-border,#C9BFA9)]/60 [&>figure>div]:rounded-none [&>figure>div]:border-0">
                    <IllustrationFrame
                      src={article.illustrationUrl}
                      svgPlateId={article.svgPlateId}
                      alt={language === 'en' ? article.illustrationAltEn : article.illustrationAltEt}
                      aspectClass="aspect-[4/3]"
                    />
                  </div>

                  {/* Card Body */}
                  <div className="p-3.5 sm:p-5 flex flex-col gap-2 sm:gap-2.5">
                    {/* Unboxed Metadata Line (Zero Pills) */}
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--kulv-text-muted,#5F675A)] flex-wrap">
                      <span
                        data-testid={
                          isFolk
                            ? `blog_folk_badge_${article.id}`
                            : `blog_evidence_badge_${article.id}`
                        }
                        className={`inline-flex items-center gap-1 ${getEvidenceToneClasses(evidence.tone)}`}
                      >
                        {renderEvidenceIcon(evidence.tone, 12)}
                        <span>{evidence.label}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Clock size={12} aria-hidden="true" />
                        <span>{article.readTimeMinutes} min</span>
                      </span>
                    </div>

                    <h2 className="font-serif-display m-0 text-lg font-bold text-[var(--kulv-text,#2A2E24)] leading-snug text-balance">
                      {language === 'en' ? article.titleEn : article.titleEt}
                    </h2>

                    <p className="m-0 text-xs sm:text-[13px] leading-relaxed text-[var(--kulv-text-muted,#5F675A)]">
                      {language === 'en' ? article.summaryEn : article.summaryEt}
                    </p>

                    {(cropMatch?.hasMatches || (taskProgress && taskProgress.addedCount > 0)) && (
                      <div
                        data-testid={`blog_card_live_status_${article.id}`}
                        className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] pt-0.5"
                      >
                        {cropMatch?.hasMatches && (
                          <span className="inline-flex items-center gap-1 font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)]">
                            <Sprout size={12} aria-hidden="true" />
                            <span>
                              {language === 'en' ? 'In your beds:' : 'Peenras:'}{' '}
                              {cropMatch.matchedNames.slice(0, 2).join(', ')}
                            </span>
                          </span>
                        )}
                        {taskProgress && taskProgress.addedCount > 0 && (
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums font-semibold text-[var(--kulv-text-muted,#5F675A)]">
                            <CheckCircle2 size={12} className="text-[var(--kulv-primary,#4F6B45)]" aria-hidden="true" />
                            <span>
                              {taskProgress.addedCount}/{taskProgress.totalCount}{' '}
                              {language === 'en' ? 'tasks' : 'tööd'}
                            </span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Footer */}
                <div className="w-full px-3.5 sm:px-5 pb-3.5 sm:pb-4 pt-2.5 sm:pt-3 border-t border-[var(--kulv-border,#C9BFA9)]/50 flex flex-col gap-1.5 sm:gap-2">
                  <div className="text-[11px] text-[var(--kulv-text-muted,#5F675A)] truncate">
                    <strong className="text-[var(--kulv-text,#2A2E24)]">
                      {evidence.primarySource}
                    </strong>{' '}
                    · {evidence.domain || article.institutionalAffiliation}
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono tabular-nums text-[11px] text-[var(--kulv-text-muted,#5F675A)]">
                      {article.publishedDate}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--kulv-primary-strong,#243D2B)]">
                      <span>{language === 'en' ? 'Read article' : 'Loe edasi'}</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

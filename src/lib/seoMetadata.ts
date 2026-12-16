/**
 * Route-aware SEO & OpenGraph metadata synchronization for client-side SPA views.
 * Resolves canonical URLs dynamically from window.location.origin + pathname.
 */

export type SeoViewKey =
  | 'landing'
  | 'pricing'
  | 'legal'
  | 'home'
  | 'garden'
  | 'plants'
  | 'calendar'
  | 'journal'
  | 'blog';

interface SeoDescriptor {
  titleEt: string;
  titleEn: string;
  descriptionEt: string;
  descriptionEn: string;
}

const SEO_DESCRIPTORS: Record<SeoViewKey, SeoDescriptor> = {
  landing: {
    titleEt: 'KÜLV – Eesti külvikalender ja aia planeerija',
    titleEn: 'KÜLV – Estonian Garden & Sowing Calendar Planner',
    descriptionEt:
      'Planeeri Eesti kliimasse sobiv aed: peenraplaan, külvikalender, öökülmahoiatused, seemnevaru ja AI Taimekliinik ühes tasuta veebirakenduses.',
    descriptionEn:
      'Plan your Nordic garden for Estonian climate zones: bed designer, sowing calendar, frost alerts, seed vault, and AI Plant Clinic in one free web app.'
  },
  pricing: {
    titleEt: 'KÜLV Pro hinnakiri – Eesti pangalingid ja aastapass',
    titleEn: 'KÜLV Pro Pricing – Estonian Bank Links & Annual Pass',
    descriptionEt:
      'Alusta tasuta või vali KÜLV Pro kuumakse (€5.90) või aastapass (€29). Mugav tasumine Eesti pangalinkidega (Swedbank, SEB, LHV, Coop, Luminor).',
    descriptionEn:
      'Start free or upgrade to KÜLV Pro (€5.90/mo or €29/yr) with Estonian bank links, 24% VAT receipts, unlimited beds, rotation, and AI Clinic.'
  },
  legal: {
    titleEt: 'Privaatsuspoliitika ja kasutustingimused – KÜLV',
    titleEn: 'Privacy Policy, Terms & Legal Info – KÜLV',
    descriptionEt:
      'KÜLV isikuandmete kaitse (GDPR / AKI), 14-päevase taganemisõiguse, kohaliku salvestuse ja teenusepakkuja kontaktandmete keskus.',
    descriptionEn:
      'EU GDPR privacy notice, Estonian consumer withdrawal terms, local storage disclosures, and operator contact details for KÜLV.'
  },
  home: {
    titleEt: 'Avaleht ja öökülmakokkuvõte – KÜLV aiaplaneerija',
    titleEn: 'Dashboard & Frost Digest – KÜLV Garden Planner',
    descriptionEt:
      'Sinu tänased aiatööd, 14 päeva Eesti külviaknad, öökülmahoiatused brauseris, kastmisplaan ja kiirteed peenardesse ning Taimekliinikusse.',
    descriptionEn:
      'Daily garden tasks, 14-day Estonian sowing windows, calibrated frost alerts, rainfall-tuned watering schedule, and Plant Clinic shortcuts.'
  },
  garden: {
    titleEt: 'Peenrad ja viljavaheldus – KÜLV aiaplaneerija',
    titleEn: 'Garden Beds & Crop Rotation – KÜLV Planner',
    descriptionEt:
      'Kujunda kõrgpeenrad ja kasvuhoone, kontrolli seltsilistaimi, planeeri viljavaheldus ning koosta Eesti aiapoodide ostunimekiri.',
    descriptionEn:
      'Design raised beds and greenhouses with companion planting overlays, multi-year crop rotation checks, and Estonian store seed baskets.'
  },
  plants: {
    titleEt: 'Taimekataloog ja Eesti seemnepoed – KÜLV',
    titleEn: 'Nordic Plant Catalog & Seed Stores – KÜLV',
    descriptionEt:
      'Põhjamaised köögivilja-, ürdi- ja marjasordid koos Eesti seemnepoodide otsingulinkide ja seemnevaruga.',
    descriptionEn:
      'Nordic vegetables, herbs, and berry varieties with seed vault tracking and direct Estonian seed store links.'
  },
  calendar: {
    titleEt: 'Eesti külvikalender ja ostunimekiri – KÜLV',
    titleEn: 'Estonian Sowing Calendar & Seed List – KÜLV',
    descriptionEt:
      'Eesti külvikalender, ettekasvatuse ajakava, kastmisplaan ning seemnete ostunimekiri Seemnemaailma, Hansaplanti, Gardesti ja Bauhofi linkidega.',
    descriptionEn:
      'Estonian sowing schedule, indoor seed-starting timeline, watering calendar, and store-grouped Estonian seed shopping list.'
  },
  journal: {
    titleEt: 'Aiapäevik ja AI Taimekliinik – KÜLV',
    titleEn: 'Garden Journal & AI Plant Clinic – KÜLV',
    descriptionEt:
      'Salvesta saagiandmed, pildista kahjureid või lehelaike AI Taimekliinikus ning koosta hooaja terviseraport.',
    descriptionEn:
      'Record harvests, diagnose pests and leaf diseases from photos in Plant Clinic, and export seasonal PDF garden reports.'
  },
  blog: {
    titleEt: 'Põhjamaised kasvatusjuhendid – KÜLV',
    titleEn: 'Nordic Growing Guides – KÜLV',
    descriptionEt:
      'Praktilised artiklid Eesti kliimas aiapidamisest, mullaviljakusest, öökülmakaitsest ja mahedast taimekaitsest.',
    descriptionEn:
      'Practical Nordic gardening guides covering soil health, frost protection, companion guilds, and organic pest care.'
  }
};

export function getSeoPreviewDescriptor(
  view: SeoViewKey,
  language: 'et' | 'en'
): {
  title: string;
  description: string;
  ogImagePath: string;
  ogImageAlt: string;
} {
  const descriptor = SEO_DESCRIPTORS[view] || SEO_DESCRIPTORS.landing;
  return {
    title: language === 'en' ? descriptor.titleEn : descriptor.titleEt,
    description: language === 'en' ? descriptor.descriptionEn : descriptor.descriptionEt,
    ogImagePath: '/og-share-card.jpg',
    ogImageAlt:
      language === 'en'
        ? 'KÜLV – Estonian heirloom seed packets, fresh herbs, and garden journal in morning light'
        : 'KÜLV – Eesti seemnepakid, värsked ürdid ja aiapäevik hommikuvalguses'
  };
}

function upsertMeta(selector: string, attribute: 'name' | 'property', key: string, content: string): void {
  if (typeof document === 'undefined') return;
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attribute, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function syncSeoMetadata(view: SeoViewKey, language: 'et' | 'en'): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const preview = getSeoPreviewDescriptor(view, language);
  const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
  const ogImageUrl = `${window.location.origin}${preview.ogImagePath}`;

  document.title = preview.title;
  document.documentElement.lang = language === 'en' ? 'en' : 'et';

  upsertMeta('meta[name="description"]', 'name', 'description', preview.description);
  upsertMeta('meta[property="og:title"]', 'property', 'og:title', preview.title);
  upsertMeta('meta[property="og:description"]', 'property', 'og:description', preview.description);
  upsertMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  upsertMeta('meta[property="og:image"]', 'property', 'og:image', ogImageUrl);
  upsertMeta('meta[property="og:image:alt"]', 'property', 'og:image:alt', preview.ogImageAlt);
  upsertMeta('meta[property="og:locale"]', 'property', 'og:locale', language === 'en' ? 'en_US' : 'et_EE');
  upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', preview.title);
  upsertMeta('meta[name="twitter:description"]', 'name', 'twitter:description', preview.description);
  upsertMeta('meta[name="twitter:image"]', 'name', 'twitter:image', ogImageUrl);
  upsertMeta('meta[name="twitter:image:alt"]', 'name', 'twitter:image:alt', preview.ogImageAlt);

  let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonicalLink) {
    canonicalLink = document.createElement('link');
    canonicalLink.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalLink);
  }
  canonicalLink.setAttribute('href', canonicalUrl);
}

const ARTICLE_JSONLD_ID = 'kulv-article-jsonld';

export interface ArticleSeoInput {
  id: string;
  title: string;
  description: string;
  publishedDate: string;
  author: string;
  imagePath?: string;
  keywords?: string[];
  language: 'et' | 'en';
}

export function syncArticleSeoMetadata(article: ArticleSeoInput): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const fullTitle = `${article.title} – KÜLV`;
  const origin = window.location.origin;
  const canonicalUrl = `${origin}${window.location.pathname}`;
  const resolvedImage = article.imagePath
    ? article.imagePath.startsWith('http')
      ? article.imagePath
      : `${origin}${article.imagePath.startsWith('/') ? '' : '/'}${article.imagePath}`
    : `${origin}/og-share-card.jpg`;

  document.title = fullTitle;
  upsertMeta('meta[name="description"]', 'name', 'description', article.description);
  upsertMeta('meta[property="og:title"]', 'property', 'og:title', fullTitle);
  upsertMeta('meta[property="og:description"]', 'property', 'og:description', article.description);
  upsertMeta('meta[property="og:type"]', 'property', 'og:type', 'article');
  upsertMeta('meta[property="og:image"]', 'property', 'og:image', resolvedImage);
  upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', fullTitle);
  upsertMeta('meta[name="twitter:description"]', 'name', 'twitter:description', article.description);

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.description,
    datePublished: article.publishedDate,
    inLanguage: article.language === 'en' ? 'en' : 'et',
    image: resolvedImage,
    mainEntityOfPage: canonicalUrl,
    author: {
      '@type': 'Organization',
      name: article.author || 'KÜLV'
    },
    publisher: {
      '@type': 'Organization',
      name: 'KÜLV',
      url: `${origin}/`
    },
    ...(article.keywords && article.keywords.length > 0
      ? { keywords: article.keywords.join(', ') }
      : {})
  };

  let scriptEl = document.getElementById(ARTICLE_JSONLD_ID) as HTMLScriptElement | null;
  if (!scriptEl) {
    scriptEl = document.createElement('script');
    scriptEl.id = ARTICLE_JSONLD_ID;
    scriptEl.type = 'application/ld+json';
    document.head.appendChild(scriptEl);
  }
  scriptEl.textContent = JSON.stringify(schema);
}

export function clearArticleSeoMetadata(language: 'et' | 'en'): void {
  if (typeof document === 'undefined') return;
  const scriptEl = document.getElementById(ARTICLE_JSONLD_ID);
  if (scriptEl) {
    scriptEl.remove();
  }
  upsertMeta('meta[property="og:type"]', 'property', 'og:type', 'website');
  syncSeoMetadata('blog', language);
}


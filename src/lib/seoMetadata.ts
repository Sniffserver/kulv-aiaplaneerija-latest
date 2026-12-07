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
    titleEt: 'KÜLV – Eesti aia- ja külvikalender ning peenarde planeerija',
    titleEn: 'KÜLV – Nordic Garden Planner, Sowing Calendar & Plant Clinic',
    descriptionEt:
      'Planeeri Eesti kliimasse sobiv aed: interaktiivne peenraplaan, külvikalender, öökülmahoiatused, viljavaheldus ja AI Taimekliinik ühes veebirakenduses.',
    descriptionEn:
      'Plan your Nordic kitchen garden with raised-bed layouts, Estonian frost alerts, crop rotation, seed inventory, and AI Plant Clinic.'
  },
  pricing: {
    titleEt: 'Hinnakiri ja KÜLV Pro – Eesti pangalingid ja aastapass',
    titleEn: 'Pricing & KÜLV Pro – Monthly and Annual Plans',
    descriptionEt:
      'Alusta tasuta või vali KÜLV Pro kuumakse (€4.90) või aastapass (€29). Mugav tasumine Eesti pangalinkidega (Swedbank, SEB, LHV, Coop, Luminor).',
    descriptionEn:
      'Start free or upgrade to KÜLV Pro (€4.90/mo or €29/yr) with Estonian bank links and card checkout for unlimited beds, rotation, and AI Clinic.'
  },
  legal: {
    titleEt: 'Privaatsuspoliitika, kasutustingimused ja kontakt – KÜLV',
    titleEn: 'Privacy Policy, Terms of Service & Legal Info – KÜLV',
    descriptionEt:
      'KÜLV isikuandmete kaitse (GDPR / AKI), 14-päevase taganemisõiguse, kohaliku salvestuse ja teenusepakkuja kontaktandmete keskus.',
    descriptionEn:
      'EU GDPR privacy notice, Estonian consumer withdrawal terms, local storage disclosures, and operator contact details for KÜLV.'
  },
  home: {
    titleEt: 'Aia ülevaade – KÜLV aiaplaneerija',
    titleEn: 'Garden Overview – KÜLV Garden Planner',
    descriptionEt:
      'Sinu tänased aiatööd, Eesti öökülmariski prognoos, kastmisplaan ja kiirteed peenardesse ning Taimekliinikusse.',
    descriptionEn:
      'Daily garden tasks, local frost forecast, rainfall-tuned watering schedule, and quick shortcuts to beds and Plant Clinic.'
  },
  garden: {
    titleEt: 'Peenrad ja viljavaheldus – KÜLV',
    titleEn: 'Garden Beds & Crop Rotation – KÜLV',
    descriptionEt:
      'Kujunda kõrgpeenrad ja kasvuhoone, kontrolli seltsilistaimi ning planeeri mitmeaastane viljavaheldus.',
    descriptionEn:
      'Design raised beds and greenhouses with companion planting overlays and multi-year crop rotation checks.'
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
    titleEt: 'Külvikalender ja seemnete ostunimekiri – KÜLV',
    titleEn: 'Sowing Calendar & Seed Shopping List – KÜLV',
    descriptionEt:
      'Eesti külvikalender, ettekasvatuse ajakava, kastmisplaan ning seemnete ostunimekiri kohalike poodide linkidega.',
    descriptionEn:
      'Estonian sowing schedule, indoor seed-starting timeline, watering calendar, and seed shopping list.'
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

  const descriptor = SEO_DESCRIPTORS[view] || SEO_DESCRIPTORS.landing;
  const title = language === 'en' ? descriptor.titleEn : descriptor.titleEt;
  const description = language === 'en' ? descriptor.descriptionEn : descriptor.descriptionEt;
  const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
  const ogImageUrl = `${window.location.origin}/og-share-card.jpg`;

  document.title = title;
  document.documentElement.lang = language === 'en' ? 'en' : 'et';

  upsertMeta('meta[name="description"]', 'name', 'description', description);
  upsertMeta('meta[property="og:title"]', 'property', 'og:title', title);
  upsertMeta('meta[property="og:description"]', 'property', 'og:description', description);
  upsertMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
  upsertMeta('meta[property="og:image"]', 'property', 'og:image', ogImageUrl);
  upsertMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  upsertMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);
  upsertMeta('meta[name="twitter:image"]', 'name', 'twitter:image', ogImageUrl);

  let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonicalLink) {
    canonicalLink = document.createElement('link');
    canonicalLink.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalLink);
  }
  canonicalLink.setAttribute('href', canonicalUrl);
}

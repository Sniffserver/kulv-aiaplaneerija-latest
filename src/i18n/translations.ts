export type Language = 'et' | 'en';

export interface TranslationDict {
  [key: string]: {
    et: string;
    en: string;
  };
}

export const TRANSLATIONS: TranslationDict = {
  // Brand & Top Bar
  app_title: { et: 'KÜLV', en: 'KÜLV' },
  app_subtitle: { et: 'Põhjamaine aiaplaneerija', en: 'Nordic Garden Planner' },
  status_saved: { et: 'Salvestatud', en: 'Saved' },
  status_saving: { et: 'Salvestan...', en: 'Saving...' },
  status_error: { et: 'Salvestamine ebaõnnestus', en: 'Save failed' },

  // Navigation
  nav_home: { et: 'Täna', en: 'Today' },
  nav_garden: { et: 'Aed ja peenrad', en: 'Garden & Beds' },
  nav_plants: { et: 'Taimed', en: 'Plants' },
  nav_calendar: { et: 'Kalender', en: 'Calendar' },
  nav_journal: { et: 'Päevik', en: 'Journal' },
  nav_blog: { et: 'Juhendid ja lood', en: 'Guides & Articles' },

  // Top Actions
  action_soil_recipes: { et: 'Mullaretseptid ja leotised', en: 'Soil Recipes & Teas' },
  action_settings: { et: 'Seaded', en: 'Settings' },
  settings_title: { et: 'Seaded', en: 'Settings' },

  // Garden Views & Toolbar
  view_2d: { et: '2D aiaplaan', en: '2D Plan' },
  planner_timeline: { et: 'Külvikord ja ajajoon', en: 'Crop Rotation & Timeline' },
  planner_bed_drawer: { et: 'Peenra detailid', en: 'Bed Details' },
  action_print_report: { et: 'Prindi kokkuvõte', en: 'Print Report' },
  action_templates: { et: 'Aia näidismallid', en: 'Garden Presets' },
  action_add_bed: { et: 'Lisa peenar', en: 'Add Bed' },
  action_add_entity: { et: 'Lisa aiaobjekt', en: 'Add Yard Object' },
  action_undo: { et: 'Võta tagasi', en: 'Undo' },
  action_redo: { et: 'Tee uuesti', en: 'Redo' },
  action_zoom_in: { et: 'Suurenda', en: 'Zoom in' },
  action_zoom_out: { et: 'Vähenda', en: 'Zoom out' },
  action_fit_view: { et: 'Mahuta ekraanile', en: 'Fit' },
  action_snap: { et: 'Ruudustik (0,5 m)', en: 'Snap (0.5 m)' },
  action_shortcuts: { et: 'Kiirklahvid', en: 'Shortcuts' },
  action_find_parcel: { et: 'Leia krunt', en: 'Find Parcel' },
  action_binder: { et: 'Aiamapp', en: 'Binder' },
  action_select_tool: { et: 'Vali (V)', en: 'Select (V)' },
  action_polygon_tool: { et: 'Vabakuju (P)', en: 'Custom Shape (P)' },
  action_polyline_tool: { et: 'Rada või hekk', en: 'Path / Hedge' },
  action_sun_simulation: { et: 'Päike ja varjud', en: 'Sun & Shadows' },
  action_sun_heatmap: { et: 'Päikesekaart', en: 'Sun Heatmap' },
  action_companions_overlay: { et: 'Head naabrid', en: 'Companions' },
  solar_hour: { et: 'Päikese kellaaeg', en: 'Solar Hour' },
  solar_shadows: { et: 'Varjude vaade', en: 'Shadow View' },
  sun_full: { et: 'Täispäike (6,5+ tundi)', en: 'Full Sun (6.5+ h)' },
  sun_partial: { et: 'Poolpäike (4,5–6,5 tundi)', en: 'Partial Sun (4.5–6.5 h)' },
  sun_partial_shade: { et: 'Poolvari (2,5–4,5 tundi)', en: 'Partial Shade (2.5–4.5 h)' },
  sun_deep_shade: { et: 'Täisvari (alla 2,5 tunni)', en: 'Deep Shade (< 2.5 h)' },

  // Companion Planting & Agronomy
  companion_harmony: { et: 'Peenra kooskõla', en: 'Bed Harmony' },
  companion_good: { et: 'Hea naaber (toetab kasvu)', en: 'Good companion (supports growth)' },
  companion_bad: { et: 'Ebasobiv naaber (pidurdab kasvu)', en: 'Incompatible (inhibits growth)' },
  companion_neutral: { et: 'Neutraalne naaber', en: 'Neutral companion' },
  companion_conflicts_title: { et: 'Seltsilistaimede hoiatused', en: 'Companion Plant Conflicts' },
  companion_synergy_summary: { et: 'Head naabrid ja looduslik kaitse', en: 'Synergies & Pest Deterrence' },
  crop_rotation_title: { et: 'Külvikorra kontroll', en: 'Crop Rotation Check' },
  crop_rotation_ok: {
    et: 'Külvikord on korras: see taimerühm pole siin peenras viimase 3 aasta jooksul kasvanud.',
    en: 'Crop rotation looks good: this plant family has not grown here in the last 3 years.'
  },

  // Frost & Climate
  frost_risk_title: { et: 'Põhjamaine öökülmaoht', en: 'Nordic Frost Risk' },
  frost_free_period: { et: 'Öökülmavaba aeg', en: 'Frost-Free Period' },
  spring_frost_label: { et: 'Viimane kevadine öökülm', en: 'Last Spring Frost' },
  autumn_frost_label: { et: 'Esimene sügisene öökülm', en: 'First Autumn Frost' },
  gdd_title: { et: 'Soojussumma (GDD)', en: 'Growing Degree Days (GDD)' },
  nordic_region_label: { et: 'Eesti kliimapiirkond', en: 'Estonian Climate Region' },
  region_north_coast: { et: 'Põhja-Eesti rannik (Tallinn, Lahemaa)', en: 'Northern Coast (Tallinn, Lahemaa)' },
  region_central: { et: 'Kesk-Eesti (Paide, Jõgeva)', en: 'Central Estonia (Paide, Jõgeva)' },
  region_southeast: { et: 'Lõuna- ja Kagu-Eesti (Tartu, Võru)', en: 'South-East Estonia (Tartu, Võru)' },
  region_islands: { et: 'Lääne-Eesti saared (Saaremaa, Hiiumaa)', en: 'Western Islands (Saaremaa, Hiiumaa)' },

  // Starter Garden Templates
  template_modal_title: { et: 'Vali valmis aiaplaan', en: 'Choose a Starter Yard Plan' },
  template_modal_desc: {
    et: 'Alusta kiiresti ühe klõpsuga — saad hiljem kõiki peenraid oma aia järgi muuta.',
    en: 'Start with a ready-made Nordic yard layout in one click, then adjust every bed to fit your space.'
  },
  template_orchard_title: { et: 'Klassikaline kodu- ja viljaaed', en: 'Nordic Family Orchard & Garden' },
  template_orchard_desc: {
    et: 'Elumaja põhjaküljel, 3 päikeselist kõrgpeenart, kasvuhoone, viljapuud, marjapõõsad ja kompost.',
    en: 'House on the northern edge, 3 sunny raised beds, greenhouse, fruit trees, berry bushes, and compost.'
  },
  template_urban_title: { et: 'Kompaktne linna-kõrgpeenarde aed', en: 'Compact Urban Raised-Bed Garden' },
  template_urban_desc: {
    et: '4 puitkõrgpeenart, terrassipotid ürtidele, sammasviljapuud ja vihmaveetünn.',
    en: '4 wooden raised beds, patio herb planters, columnar fruit trees, and a rain barrel.'
  },
  template_permaculture_title: {
    et: 'Maakodu permakultuur ja suur kasvuhoone',
    en: 'Rural Permaculture & Large Greenhouse'
  },
  template_permaculture_desc: {
    et: '6 m kasvuhoone, soojapeenrad, looduslik tiik mikrokliimaks, tuulekaitsehekk ja viljapuuaed.',
    en: '6 m polycarbonate greenhouse, hugelkultur beds, natural microclimate pond, windbreak hedge, and orchard.'
  },
  template_apply_btn: { et: 'Kasuta seda aiaplaani', en: 'Use This Yard Plan' },
  template_confirm: {
    et: 'Kas soovid asendada praeguse aiaplaani valitud näidismalliga?',
    en: 'Replace your current layout with this starter yard plan?'
  },
  template_success: { et: 'Näidismall laaditud!', en: 'Starter yard plan loaded.' },

  // Soil Recipes & Calculator
  soil_modal_title: { et: 'Mullaretseptid ja leotised', en: 'Soil Recipes & Organic Teas' },
  soil_modal_subtitle: {
    et: 'Elav muld, külvisegud ja looduslikud väetisteed',
    en: 'Living soil, seed mixes, and natural fertilizer teas'
  },
  soil_cat_all: { et: 'Kõik retseptid', en: 'All Recipes' },
  soil_cat_soil: { et: 'Mullad ja substraadid', en: 'Soils & Mixes' },
  soil_cat_tea: { et: 'Väetisteed ja leotised', en: 'Fertilizer Teas' },
  soil_calc_batch_title: { et: 'Mahukalkulaator', en: 'Volume Calculator' },
  soil_calc_liters: { et: 'Vajalik kogus liitrites (l)', en: 'Target volume in liters (L)' },
  soil_calc_bed_dims: { et: 'Või arvuta peenra mõõtude järgi', en: 'Or calculate from bed dimensions' },
  soil_calc_width: { et: 'Laius (m)', en: 'Width (m)' },
  soil_calc_length: { et: 'Pikkus (m)', en: 'Length (m)' },
  soil_calc_height: { et: 'Kõrgus (m)', en: 'Height (m)' },
  soil_calc_apply_dims: { et: 'Kasuta peenra mahtu', en: 'Use Bed Volume' },
  soil_base_ingredients: { et: 'Põhikoostisosad (vahekord)', en: 'Base Ingredients (ratio)' },
  soil_amendments: { et: 'Looduslikud lisandid ja mineraalid', en: 'Organic Amendments & Minerals' },
  soil_instructions: { et: 'Valmistamise ja kasutamise juhend', en: 'Preparation & Application Guide' },
  soil_tea_ferment_title: { et: 'Käärimise ja valmimise aeg', en: 'Brewing & Fermentation Guide' },

  // Crop Rotation & Succession Planner
  crop_rotation_planner_title: {
    et: 'Mitmeaastane külvikord ja järelkülv',
    en: 'Multi-Year Crop Rotation & Succession'
  },
  crop_rotation_planner_desc: {
    et: 'Vaheta taimerühmi aastate lõikes, hoia muld terve ja arvesta öökülmadega',
    en: 'Rotate plant families across seasons, prevent soil disease, and follow frost dates'
  },
  succession_add_slot: { et: 'Lisa järelkülv', en: 'Add Succession Slot' },
  succession_season_early: { et: 'Varajane kevad', en: 'Early Spring' },
  succession_season_main: { et: 'Põhikultuur', en: 'Main Season' },
  succession_season_autumn: { et: 'Sügis ja vahekultuur', en: 'Autumn & Cover Crop' },
  frost_warning_spring: { et: 'Kevadine öökülmaoht', en: 'Spring Frost Hazard' },
  frost_warning_autumn: { et: 'Sügisene öökülmaoht', en: 'Autumn Frost Hazard' },
  frost_safe_window: { et: 'Ohutu avamaahooaeg', en: 'Safe Outdoor Season' },
  history_4yr_title: { et: 'Peenra 4 aasta ajalugu', en: '4-Year Bed History' },

  // Common Actions
  btn_close: { et: 'Sulge', en: 'Close' },
  btn_save: { et: 'Salvesta', en: 'Save' },
  btn_cancel: { et: 'Loobu', en: 'Cancel' },
  btn_delete: { et: 'Kustuta', en: 'Delete' },
  btn_edit: { et: 'Muuda', en: 'Edit' }
};

export function getTranslation(key: string, lang: Language): string {
  const item = TRANSLATIONS[key];
  if (!item) return key;
  return item[lang] || item.et || key;
}

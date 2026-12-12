import React, { useEffect, useRef } from 'react';
import { Building2, Cookie, FileText, ShieldCheck, X } from 'lucide-react';

export type LegalTabId = 'privacy' | 'terms' | 'cookies' | 'contact';

export interface EstonianLegalCenterModalProps {
  isOpen: boolean;
  activeTab: LegalTabId;
  language: 'et' | 'en';
  onSelectTab: (tab: LegalTabId) => void;
  onClose: () => void;
}

export const EstonianLegalCenterModal: React.FC<EstonianLegalCenterModalProps> = ({
  isOpen,
  activeTab,
  language,
  onSelectTab,
  onClose
}) => {
  const isEn = language === 'en';
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const tabRefs = useRef<Partial<Record<LegalTabId, HTMLButtonElement | null>>>({});

  useEffect(() => {
    if (!isOpen) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const frame = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', handleKey);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        previousFocusRef.current.focus();
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const tabs: Array<{ id: LegalTabId; labelEt: string; labelEn: string; icon: React.ReactNode }> = [
    { id: 'privacy', labelEt: 'Privaatsus (GDPR)', labelEn: 'Privacy (GDPR)', icon: <ShieldCheck size={14} aria-hidden="true" /> },
    { id: 'terms', labelEt: 'Tingimused ja 14 p', labelEn: 'Terms & 14-Day', icon: <FileText size={14} aria-hidden="true" /> },
    { id: 'cookies', labelEt: 'Küpsised ja salvestus', labelEn: 'Cookies & Storage', icon: <Cookie size={14} aria-hidden="true" /> },
    { id: 'contact', labelEt: 'Kontakt ja ettevõte', labelEn: 'Company & Contact', icon: <Building2 size={14} aria-hidden="true" /> }
  ];

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const currentIndex = tabs.findIndex((t) => t.id === activeTab);
    if (currentIndex === -1) return;
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = tabs.length - 1;
    }
    if (nextIndex !== null) {
      e.preventDefault();
      const target = tabs[nextIndex];
      onSelectTab(target.id);
      tabRefs.current[target.id]?.focus();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="estonian-legal-center-title"
      data-testid="estonian_legal_modal"
      className="kulv-backdrop-enter fixed inset-0 z-[1220] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[3px] p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        data-testid="estonian_legal_panel"
        onClick={(e) => e.stopPropagation()}
        className="kulv-modal-enter w-full sm:max-w-[740px] max-h-[90vh] rounded-t-3xl sm:rounded-2xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text,#2A2E24)] shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Archival Vellum Header */}
        <div className="kulv-herbarium-surface px-5 sm:px-6 pt-3 sm:pt-5 pb-4 border-b border-[var(--kulv-border,#C9BFA9)] shrink-0">
          <div className="sm:hidden flex justify-center w-full mb-2.5" aria-hidden="true">
            <div className="w-10 h-1 rounded-full bg-[var(--kulv-border,#C9BFA9)]" />
          </div>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2
                id="estonian-legal-center-title"
                className="font-serif-display m-0 text-xl sm:text-2xl font-bold text-[var(--kulv-text,#2A2E24)]"
              >
                {isEn ? 'Legal, GDPR Privacy & Consumer Rights' : 'Õigusteave, GDPR privaatsus ja tarbijaõigused'}
              </h2>
              <p className="m-0 mt-1 text-xs text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? 'Estonia & European Union compliance · Updated 2026'
                  : 'Eesti ja Euroopa Liidu andmekaitse- ning tarbijakaitsetingimused · Uuendatud 2026'}
              </p>
            </div>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              data-testid="legal_modal_close_btn"
              aria-label={isEn ? 'Close legal center' : 'Sulge õigusteave'}
              className="kulv-spring-press min-w-[44px] min-h-[44px] rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface,#FFFDF8)] text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)] inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)]"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label={isEn ? 'Legal sections' : 'Õigusjaotised'}
          onKeyDown={handleTabKeyDown}
          className="flex items-center gap-1.5 overflow-x-auto px-4 sm:px-6 py-2.5 border-b border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/60 shrink-0"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                id={`legal-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`legal-panel-${tab.id}`}
                tabIndex={active ? 0 : -1}
                data-testid={`legal_tab_${tab.id}`}
                onClick={() => onSelectTab(tab.id)}
                className={`kulv-spring-press min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--kulv-focus,#4F6B45)] ${
                  active
                    ? 'border-[var(--kulv-primary,#4F6B45)] bg-[var(--kulv-primary,#4F6B45)] text-[var(--kulv-button-text,#FFFFFF)]'
                    : 'border-transparent bg-transparent text-[var(--kulv-text-muted,#5F675A)] hover:text-[var(--kulv-text,#2A2E24)]'
                }`}
              >
                {tab.icon}
                <span>{isEn ? tab.labelEn : tab.labelEt}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto text-sm leading-relaxed space-y-4">
          <div key={activeTab} className="kulv-organic-enter">
          {activeTab === 'privacy' && (
            <div
              role="tabpanel"
              id="legal-panel-privacy"
              aria-labelledby="legal-tab-privacy"
              data-testid="legal_panel_privacy"
              className="space-y-4"
            >
              <h3 className="font-serif-display m-0 text-lg font-bold">
                {isEn ? 'Privacy Policy (EU GDPR & Estonian AKI)' : 'Privaatsuspoliitika (EL GDPR ja AKI)'}
              </h3>
              <p className="m-0 text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? 'KÜLV follows a privacy-first local storage architecture. By default, your garden beds, sowing tasks, seed inventory, and journal entries stay exclusively on your own device (IndexedDB and localStorage).'
                  : 'KÜLV lähtub privaatsust hoidvast arhitektuurist. Vaikimisi salvestatakse sinu peenrad, külvitööd, seemnevaru ja aiapäevik ainult sinu enda seadmesse (IndexedDB ja localStorage).'}
              </p>

              <div className="space-y-2">
                <h4 className="m-0 text-sm font-bold">
                  {isEn ? '1. Data processed when optional features are used' : '1. Andmed, mida töötleme valikuliste teenuste kasutamisel'}
                </h4>
                <ul className="m-0 pl-5 space-y-1.5 text-[var(--kulv-text-muted,#5F675A)]">
                  <li>
                    {isEn
                      ? 'Optional Cloud Sync (Firebase Auth & Firestore): email address, user ID, and synced garden records/compressed photos strictly isolated to your account.'
                      : 'Vabatahtlik pilvesünkroonimine (Firebase): e-posti aadress, kasutajatunnus ja sinu kontole eraldatud aiaandmed ning tihendatud päevikufotod.'}
                  </li>
                  <li>
                    {isEn
                      ? 'AI Plant Clinic: submitted plant photos are sent over encrypted HTTPS to our server and analyzed via Gemini API solely to return your diagnosis. Photos are not sold or used for advertising.'
                      : 'AI Taimekliinik: üleslaaditud taimefoto edastatakse krüpteeritult serverisse ainult diagnoosi koostamiseks. Fotosid ei müüda ega kasutata reklaamiks.'}
                  </li>
                  <li>
                    {isEn
                      ? 'KÜLV Pro payments: KÜLV is the personal data controller and transfers strictly required payment execution data to our authorized Estonian payment processor (Montonio Finance UAB or Maksekeskus AS).'
                      : 'KÜLV Pro maksed: KÜLV on isikuandmete vastutav töötleja ning edastab maksete teostamiseks vajalikud isikuandmed volitatud töötlejale (Montonio Finance UAB või Maksekeskus AS).'}
                  </li>
                </ul>
              </div>

              <div className="space-y-1.5">
                <h4 className="m-0 text-sm font-bold">
                  {isEn ? '2. Your GDPR rights & supervisory authority' : '2. Sinu õigused ja järelevalveasutus'}
                </h4>
                <p className="m-0 text-[var(--kulv-text-muted,#5F675A)]">
                  {isEn
                    ? 'You can export your garden JSON/CSV backup or clear local and cloud records at any time from Settings. You have the right to access, rectify, erase, or restrict your data, and to file a complaint with the Estonian Data Protection Inspectorate (Andmekaitse Inspektsioon, Tatari 39, Tallinn, info@aki.ee).'
                    : 'Saad oma aiaandmed igal ajal Seadetest JSON/CSV kujul eksportida või kustutada. Sul on õigus taotleda juurdepääsu, parandamist või kustutamist ning pöörduda Andmekaitse Inspektsiooni poole (Tatari 39, Tallinn, info@aki.ee).'}
                </p>
              </div>
            </div>
          )}

          {activeTab === 'terms' && (
            <div
              role="tabpanel"
              id="legal-panel-terms"
              aria-labelledby="legal-tab-terms"
              data-testid="legal_panel_terms"
              className="space-y-4"
            >
              <h3 className="font-serif-display m-0 text-lg font-bold">
                {isEn
                  ? 'Terms of Service & 14-Day Digital Withdrawal Notice'
                  : 'Kasutustingimused ja 14-päevane taganemisõigus'}
              </h3>
              <ul className="m-0 pl-5 space-y-2 text-[var(--kulv-text-muted,#5F675A)]">
                <li>
                  <strong>{isEn ? 'Pricing & Estonian VAT:' : 'Hinnad ja käibemaks:'}</strong>{' '}
                  {isEn
                    ? 'All prices are stated in Euros (EUR) and include 24% Estonian VAT. KÜLV Free is €0; KÜLV Pro is €4.90/month or €29.00/year.'
                    : 'Kõik hinnad on esitatud eurodes (EUR) ja sisaldavad 24% Eesti käibemaksu. KÜLV Tasuta on 0 €, KÜLV Pro kuumakse 4,90 € või aastapass 29,00 €.'}
                </li>
                <li>
                  <strong>{isEn ? 'Payment Methods:' : 'Makseviisid:'}</strong>{' '}
                  {isEn
                    ? 'Estonian bank links (Swedbank, SEB, LHV, Coop Pank, Luminor) and card/wallet payments via Montonio or MakeCommerce.'
                    : 'Eesti pangalingid (Swedbank, SEB, LHV, Coop Pank, Luminor) ning kaardi- ja mobiilimaksed Montonio või MakeCommerce vahendusel.'}
                </li>
                <li>
                  <strong>
                    {isEn ? '14-Day Withdrawal Right (Estonian VÕS § 53):' : '14-päevane taganemisõigus (VÕS § 53):'}
                  </strong>{' '}
                  {isEn
                    ? 'EU consumers normally have a 14-day withdrawal right for distance contracts. By requesting immediate access to KÜLV Pro digital tools during checkout, you acknowledge that immediate digital performance starts upon payment confirmation; however, if you encounter a technical issue or unused pass within 14 days, contact our support email for a fair refund review.'
                    : 'Tarbijal on sidevahendi abil sõlmitud lepingust üldjuhul 14-päevane taganemisõigus. Kinnitades kassas soovi KÜLV Pro digitaalteenuse koheseks aktiveerimiseks (VÕS § 53 lg 4 p 7¹), mõistad, et teenuse osutamine algab koheselt. Tehnilise tõrke või kasutamata passi korral 14 päeva jooksul tagastame makse klienditoe kaudu.'}
                </li>
                <li>
                  <strong>{isEn ? 'Dispute Resolution:' : 'Vaidluste lahendamine:'}</strong>{' '}
                  {isEn
                    ? 'Estonian consumers may submit unresolved disputes to the Consumer Disputes Committee (Tarbijavaidluste komisjon, https://ttja.ee) or the EU ODR platform.'
                    : 'Tarbijal on õigus pöörduda vaidluste lahendamiseks Tarbijavaidluste komisjoni poole (https://ttja.ee) või EL veebipõhise vaidluste lahendamise platvormile.'}
                </li>
              </ul>
            </div>
          )}

          {activeTab === 'cookies' && (
            <div
              role="tabpanel"
              id="legal-panel-cookies"
              aria-labelledby="legal-tab-cookies"
              data-testid="legal_panel_cookies"
              className="space-y-4"
            >
              <h3 className="font-serif-display m-0 text-lg font-bold">
                {isEn ? 'Cookies & Local Device Storage' : 'Küpsised ja seadmepõhine salvestus'}
              </h3>
              <p className="m-0 text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? 'KÜLV does not load third-party advertising pixels, behavioral ad trackers, or social tracking cookies.'
                  : 'KÜLV ei kasuta kolmandate osapoolte reklaamipiksleid, käitumuslikku jälgimist ega sotsiaalmeedia jälgimisküpsiseid.'}
              </p>
              <div className="overflow-x-auto rounded-xl border border-[var(--kulv-border,#C9BFA9)]">
                <table className="w-full text-xs border-collapse text-left">
                  <thead>
                    <tr className="border-b border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/70">
                      <th className="p-2.5 font-bold">{isEn ? 'Storage Key / Tech' : 'Salvestuskoht'}</th>
                      <th className="p-2.5 font-bold">{isEn ? 'Purpose' : 'Eesmärk'}</th>
                      <th className="p-2.5 font-bold">{isEn ? 'Category' : 'Kategooria'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--kulv-border,#C9BFA9)]/60">
                    <tr>
                      <td className="p-2.5 font-mono">IndexedDB (kulv)</td>
                      <td className="p-2.5 text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? 'Offline garden beds, tasks, harvests & photos' : 'Võrguühenduseta peenrad, tööd, saak ja fotod'}
                      </td>
                      <td className="p-2.5 font-semibold">{isEn ? 'Strictly necessary' : 'Hädavajalik'}</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 font-mono">localStorage</td>
                      <td className="p-2.5 text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? 'Theme (light/dark), ET/EN language, seed vault & notice dismissal' : 'Teema (hele/tume), keel (ET/EN), seemnevaru ja teavituse olek'}
                      </td>
                      <td className="p-2.5 font-semibold">{isEn ? 'Strictly necessary' : 'Hädavajalik'}</td>
                    </tr>
                    <tr>
                      <td className="p-2.5 font-mono">Firebase Auth</td>
                      <td className="p-2.5 text-[var(--kulv-text-muted,#5F675A)]">
                        {isEn ? 'Only when you opt in to Google sign-in & cloud sync' : 'Ainult siis, kui lülitad sisse Google konto pilvesünkroonimise'}
                      </td>
                      <td className="p-2.5 font-semibold">{isEn ? 'User-requested' : 'Kasutaja valikul'}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'contact' && (
            <div
              role="tabpanel"
              id="legal-panel-contact"
              aria-labelledby="legal-tab-contact"
              data-testid="legal_panel_contact"
              className="space-y-4"
            >
              <h3 className="font-serif-display m-0 text-lg font-bold">
                {isEn ? 'Operator & Merchant Information (Estonia)' : 'Teenusepakkuja ja kaupmehe andmed (Eesti)'}
              </h3>
              <p className="m-0 text-[var(--kulv-text-muted,#5F675A)]">
                {isEn
                  ? 'Before activating live Montonio or MakeCommerce payments, replace the placeholder fields below with your registered Estonian OÜ or FIE details.'
                  : 'Enne Montonio või MakeCommerce reaalsete maksete aktiveerimist asenda allolevad väljad oma Eesti OÜ või FIE registriandmetega.'}
              </p>
              <div className="rounded-xl border border-[var(--kulv-border,#C9BFA9)] bg-[var(--kulv-surface-muted,#EFE6D4)]/55 p-4 text-xs space-y-2">
                <div className="flex justify-between gap-4 border-b border-[var(--kulv-border,#C9BFA9)]/50 pb-1.5">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Brand' : 'Kaubamärk'}</span>
                  <span className="font-bold">KÜLV</span>
                </div>
                <div className="flex justify-between gap-4 border-b border-[var(--kulv-border,#C9BFA9)]/50 pb-1.5">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Legal Entity' : 'Ärinimi'}</span>
                  <span className="font-semibold">
                    {isEn
                      ? 'KÜLV Aiandus OÜ (registration details placeholder)'
                      : 'KÜLV Aiandus OÜ (registriandmete kohatäide)'}
                  </span>
                </div>
                <div className="flex justify-between gap-4 border-b border-[var(--kulv-border,#C9BFA9)]/50 pb-1.5">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Estonian Registry Code' : 'Registrikood'}</span>
                  <span className="font-mono">EE-REG-KOOD</span>
                </div>
                <div className="flex justify-between gap-4 border-b border-[var(--kulv-border,#C9BFA9)]/50 pb-1.5">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Location' : 'Asukoht'}</span>
                  <span className="font-semibold">
                    {isEn ? 'Tallinn / Tartu, Estonia' : 'Tallinn / Tartu, Eesti'}
                  </span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-[var(--kulv-text-muted,#5F675A)]">{isEn ? 'Customer Support & GDPR' : 'Klienditugi ja GDPR'}</span>
                  <a
                    href="mailto:tugi@kulv.ee"
                    className="font-semibold text-[var(--kulv-primary-strong,#243D2B)] dark:text-[var(--kulv-primary,#A7C080)] underline"
                  >
                    tugi@kulv.ee
                  </a>
                </div>
              </div>
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
};

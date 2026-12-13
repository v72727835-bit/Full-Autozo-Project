'use client';

import Link from 'next/link';
import React from 'react';
import { useCatalog } from '../context/CatalogContext';
import { useLanguage } from '../context/LanguageContext';
import { useSettings } from '../context/SettingsContext';
import { appDownloads } from '../lib/apps';
import { DESKTOP_PAGES, FORMS } from '../lib/pages';

const JOIN_LINKS = [
  { href: '/contact/delivery-partner', label: 'Become a rider' },
  { href: '/warehouse-register', label: 'Register your warehouse' },
  { href: '/provider-register', label: 'Become a service provider' },
  { href: '/profile#share', label: 'Share autozo & invite friends' },
];
import { Icon } from './Icon';
import { LanguageMenu } from './LanguageMenu';
import s from './Footer.module.css';

/**
 * A grocery-app footer in the Blinkit / Zepto mould: the brand and its domain
 * on top, the aisles, the company pages and the contact forms in columns, and
 * the app links at the end. The company pages are desktop-only, as asked.
 */
const SOCIALS = [
  { key: 'facebook', label: 'Facebook', short: 'f' },
  { key: 'instagram', label: 'Instagram', short: 'ig' },
  { key: 'youtube', label: 'YouTube', short: '▶' },
  { key: 'whatsapp', label: 'WhatsApp', short: 'wa' },
  { key: 'x', label: 'X (Twitter)', short: 'X' },
  { key: 'telegram', label: 'Telegram', short: 'tg' },
  { key: 'linkedin', label: 'LinkedIn', short: 'in' },
] as const;

export function Footer() {
  const settings = useSettings();
  const { home } = useCatalog();
  const { name, t } = useLanguage();
  const apps = appDownloads(settings);
  // Social pages are set in the admin panel; only the ones that were filled in show up.
  const socials = [
    ...SOCIALS.filter((x) => settings?.socialLinks?.[x.key]).map((x) => ({ ...x, url: settings!.socialLinks![x.key]! })),
    ...(settings?.socialOther ?? []).map((x) => ({ key: `o-${x.label}`, label: x.label, short: x.label.slice(0, 2), url: x.url })),
  ];
  const aisles = (home?.topTabs ?? []).slice(0, 14);

  return (
    <footer className={s.ft}>
      <div className="page">
        <div className={s.top}>
          <div className={s.brand}>
            <div className={s.logo}>
              <img src="/logo-mark.png" alt="" width={44} height={44} className={s.mark} />
              <span className={s.word}>autozo</span>
            </div>
            <p className={s.tag}>Everyday essentials from shops in your neighbourhood, delivered to your door in minutes.</p>
            {settings?.supportPhone ? (
              <a href={`tel:${settings.supportPhone}`} className={s.call}>
                <Icon name="phone" size={15} />
                {t('needHelp')} <b>{settings.supportPhone}</b>
              </a>
            ) : null}
            {socials.length ? (
              <div className={s.social} aria-label="Follow us">
                {socials.map((x) => (
                  <a key={x.key} href={x.url} className={s.socBtn} target="_blank" rel="noopener noreferrer" aria-label={x.label} title={x.label}>
                    {x.short}
                  </a>
                ))}
              </div>
            ) : null}
          </div>

          <div className={s.apps}>
            <div className={s.colTitle}>Get the app</div>
            <div className={s.appRow}>
              <a href={apps.customer} className={s.store}>
                <Icon name="android" size={20} />
                <span>
                  <small>Get it on</small>
                  Android
                </span>
              </a>
              <a href={apps.rider} className={s.store}>
                <Icon name="android" size={20} />
                <span>
                  <small>Delivery partners</small>
                  Rider app
                </span>
              </a>
              <a href={apps.warehouse} className={s.store}>
                <Icon name="android" size={20} />
                <span>
                  <small>For sellers</small>
                  Warehouse app
                </span>
              </a>
              <a href={apps.provider} className={s.store}>
                <Icon name="android" size={20} />
                <span>
                  <small>For service providers</small>
                  Provider app
                </span>
              </a>
              {apps.ios ? (
                <a href={apps.ios} className={s.store} target="_blank" rel="noopener noreferrer">
                  <Icon name="apple" size={20} />
                  <span>
                    <small>Download on</small>
                    iPhone
                  </span>
                </a>
              ) : null}
            </div>
          </div>
        </div>

        <hr className="divider" />

        <div className={s.cols}>
          <nav className={s.col} aria-label="Useful links">
            <div className={s.colTitle}>Useful links</div>
            {/* The three partner sign-ups, one after another. */}
            {JOIN_LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={`${s.colLink} ${s.joinLink}`}>
                {l.label}
              </Link>
            ))}
            {DESKTOP_PAGES.map((l) => (
              <Link key={l.href} href={l.href} className={s.colLink}>
                {l.label}
              </Link>
            ))}
          </nav>

          <nav className={`${s.col} ${s.wide}`} aria-label="Categories">
            <div className={s.colTitle}>{t('categories')}</div>
            <div className={s.catGrid}>
              {aisles.map((c) => (
                <Link key={c.id} href={`/categories/${c.slug}`} className={s.colLink}>
                  {name(c)}
                </Link>
              ))}
              <Link href="/categories" className={`${s.colLink} ${s.more}`}>
                {t('seeAll')}
              </Link>
            </div>
          </nav>

          <nav className={s.col} aria-label="Get in touch">
            <div className={s.colTitle}>Get in touch</div>
            <Link href="/request-service" className={s.colLink}>Request a service</Link>
            {/* The rider form is listed under Useful links with the other sign-ups. */}
            {FORMS.filter((f) => f.kind !== 'delivery_partner').map((f) => (
              <Link key={f.slug} href={`/contact/${f.slug}`} className={s.colLink}>
                {f.title}
              </Link>
            ))}
          </nav>

          <nav className={s.col} aria-label="Account">
            <div className={s.colTitle}>{t('account')}</div>
            <Link href="/orders" className={s.colLink}>{t('myOrders')}</Link>
            <Link href="/addresses" className={s.colLink}>Addresses</Link>
            <Link href="/wishlist" className={s.colLink}>{t('wishlist')}</Link>
            <Link href="/support" className={s.colLink}>{t('support')}</Link>
            <Link href="/gallery" className={s.colLink}>Gallery</Link>
            <Link href="/videos" className={s.colLink}>Videos</Link>
          </nav>
        </div>

        <div className={s.base}>
          <span className={s.baseBrand}>
            <img src="/logo-mark.png" alt="" width={20} height={20} className={s.baseMark} />
            <span className={s.baseWord}>autozo</span>
            <span>© {new Date().getFullYear()}{settings?.company?.address ? ` · ${settings.company.address}` : ''}</span>
          </span>
          <span className={s.baseTools}>
            <LanguageMenu upward />
          </span>
        </div>
      </div>
    </footer>
  );
}

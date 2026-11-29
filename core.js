/**
 * core.js - Modular Headless Website Engine
 * Single Source of Truth: file.json
 */

(function () {
  'use strict';

  const CONFIG_PATH = 'file.json';
  const PREVIEW_STORAGE_KEY = 'site_admin_preview_config';

  class SiteCoreEngine {
    constructor() {
      this.config = null;
      this.currentPageId = this.detectPageId();
      this.listeners = [];
    }

    detectPageId() {
      const bodyAttr = document.body?.getAttribute('data-page');
      if (bodyAttr) return bodyAttr.trim().toLowerCase();

      const path = window.location.pathname.split('/').pop() || 'index.html';
      const cleanName = path.replace('.html', '').toLowerCase();
      return cleanName === '' || cleanName === 'index' ? 'home' : cleanName;
    }

    async init() {
      try {
        const previewData = sessionStorage.getItem(PREVIEW_STORAGE_KEY);
        if (previewData) {
          this.config = JSON.parse(previewData);
        } else {
          const response = await fetch(`${CONFIG_PATH}?v=${Date.now()}`, {
            cache: 'no-store'
          });
          if (!response.ok) {
            throw new Error(`Failed to load ${CONFIG_PATH} (HTTP ${response.status})`);
          }
          this.config = await response.json();
        }

        this.injectGlobalLayoutStyles();
        this.applyThemeVariables();
        this.applySEO();
        this.renderNavigation();
        this.renderBottomQuickBar();
        this.renderFooter();
        this.bindDeclarativeElements();
        this.renderPersistentContactWidget();
        this.notifyReady();
      } catch (error) {
        console.error('[SiteCore] Initialisation error:', error);
      }
    }

    get(path, fallback = '') {
      if (!this.config || !path) return fallback;
      const value = path.split('.').reduce((acc, key) => {
        return acc && acc[key] !== undefined ? acc[key] : undefined;
      }, this.config);
      return value !== undefined ? value : fallback;
    }

    injectGlobalLayoutStyles() {
      if (document.getElementById('sitecore-layout-css')) return;
      const style = document.createElement('style');
      style.id = 'sitecore-layout-css';
      style.textContent = `
        :root {
          --top-header-height: 64px;
          --bottom-bar-height: 54px;
        }
        body {
          padding-top: var(--top-header-height);
          padding-bottom: var(--bottom-bar-height);
          /* "hidden" on body makes iOS Safari lock vertical scrolling when any content is wider than the screen. */
          overflow-x: clip;
          overflow-wrap: anywhere;
        }
        img, video, table {
          max-width: 100%;
        }
        .site-header {
          position: fixed !important;
          top: 0 !important;
          left: 0 !important;
          right: 0 !important;
          bottom: auto !important;
          height: var(--top-header-height);
          z-index: 1000;
          background-color: var(--color-primary, #0F172A);
          color: #FFFFFF;
          border-bottom: 1px solid rgba(255, 255, 255, 0.14);
          display: flex;
          align-items: center;
        }
        .site-header nav {
          width: 100%;
        }
        .site-nav-inner {
          max-width: var(--container-max, 1280px);
          margin: 0 auto;
          padding: 0 20px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }
        .site-brand {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          text-decoration: none;
          font-family: var(--font-heading, sans-serif);
          font-weight: 700;
          font-size: 1.08rem;
          color: #FFFFFF;
          white-space: nowrap;
        }
        .site-logo {
          height: 34px;
          width: auto;
          object-fit: contain;
        }
        .menu-trigger-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 14px;
          border-radius: var(--radius-base, 6px);
          border: 1px solid rgba(255, 255, 255, 0.35);
          background: rgba(255, 255, 255, 0.08);
          color: #FFFFFF;
          font-family: var(--font-heading, sans-serif);
          font-size: 0.9rem;
          font-weight: 600;
          cursor: pointer;
        }
        .menu-trigger-btn:hover {
          background: rgba(255, 255, 255, 0.16);
        }
        .all-pages-drawer {
          display: none;
          position: fixed;
          top: var(--top-header-height);
          right: 16px;
          width: min(300px, calc(100vw - 32px));
          max-height: calc(100dvh - var(--top-header-height) - var(--bottom-bar-height) - 16px);
          overflow-y: auto;
          background-color: var(--color-primary, #0F172A);
          border: 1px solid rgba(255, 255, 255, 0.18);
          border-radius: var(--radius-base, 6px);
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.45);
          padding: 10px;
          z-index: 1001;
          list-style: none;
          margin: 0;
        }
        .all-pages-drawer.is-open {
          display: block;
        }
        .all-pages-drawer li a {
          display: block;
          padding: 11px 14px;
          border-radius: 4px;
          text-decoration: none;
          color: rgba(255, 255, 255, 0.9);
          font-size: 0.95rem;
          font-weight: 500;
        }
        .all-pages-drawer li a:hover,
        .all-pages-drawer li a.active {
          background-color: var(--color-secondary, #D97706);
          color: #FFFFFF;
          font-weight: 700;
        }
        .bottom-quick-bar {
          position: fixed;
          bottom: 0;
          left: 0;
          right: 0;
          height: var(--bottom-bar-height);
          z-index: 999;
          background-color: var(--color-primary, #0F172A);
          border-top: 1px solid rgba(255, 255, 255, 0.16);
          display: flex;
          align-items: center;
          justify-content: space-around;
          padding: 0 8px;
          gap: 4px;
        }
        .bottom-quick-link {
          flex: 1;
          text-align: center;
          text-decoration: none;
          color: rgba(255, 255, 255, 0.88);
          font-family: var(--font-heading, sans-serif);
          font-size: clamp(0.74rem, 2.5vw, 0.9rem);
          font-weight: 600;
          padding: 8px 4px;
          border-radius: 4px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          transition: background-color 0.15s ease, color 0.15s ease;
        }
        .bottom-quick-link:hover,
        .bottom-quick-link.active {
          background-color: var(--color-secondary, #D97706);
          color: #FFFFFF;
        }
      `;
      document.head.appendChild(style);
    }

    applyThemeVariables() {
      const root = document.documentElement;
      const theme = this.config.theme || {};
      const typo = this.config.typography || {};

      const cssMap = {
        '--color-primary': theme.primaryColor,
        '--color-secondary': theme.secondaryColor,
        '--color-accent': theme.accentColor,
        '--color-bg': theme.backgroundColor,
        '--color-surface': theme.surfaceColor,
        '--color-text': theme.textColor,
        '--color-text-muted': theme.mutedTextColor,
        '--color-border': theme.borderColor,
        '--radius-base': theme.borderRadius,
        '--container-max': theme.containerMaxWidth,
        '--font-heading': typo.headingFont,
        '--font-body': typo.bodyFont,
        '--font-size-base': typo.baseFontSize,
        '--font-weight-heading': typo.headingWeight
      };

      Object.entries(cssMap).forEach(([prop, val]) => {
        if (val) root.style.setProperty(prop, val);
      });
    }

    applySEO() {
      const brandName = this.get('brand.name', 'Website');
      const pageTitle = this.get(`pages.${this.currentPageId}.seo.title`);
      const pageDesc = this.get(`pages.${this.currentPageId}.seo.description`);
      const faviconUrl = this.get('brand.faviconUrl');

      document.title = pageTitle ? `${pageTitle} | ${brandName}` : brandName;

      if (pageDesc) {
        let metaDesc = document.querySelector('meta[name="description"]');
        if (!metaDesc) {
          metaDesc = document.createElement('meta');
          metaDesc.name = 'description';
          document.head.appendChild(metaDesc);
        }
        metaDesc.content = pageDesc;
      }

      if (faviconUrl) {
        let link = document.querySelector("link[rel~='icon']");
        if (!link) {
          link = document.createElement('link');
          link.rel = 'icon';
          document.head.appendChild(link);
        }
        link.href = faviconUrl;
      }
    }

    /**
     * Top Header: Business Logo + Name on left, "Menu" button on right
     * revealing all 8 pages from file.json.
     */
    renderNavigation() {
      const navContainers = document.querySelectorAll('[data-component="navbar"]');
      if (!navContainers.length) return;

      const allPages = (this.config.navigation || []).filter(item => item.visible !== false);
      const brandName = this.get('brand.name');
      const logoUrl = this.get('brand.logoUrl');

      navContainers.forEach(container => {
        const linksHtml = allPages.map(item => {
          const isActive = item.id === this.currentPageId;
          return `
            <li>
              <a href="${this.escapeHtml(item.href)}"
                 class="${isActive ? 'active' : ''}"
                 ${isActive ? 'aria-current="page"' : ''}>
                ${this.escapeHtml(item.label)}
              </a>
            </li>
          `;
        }).join('');

        container.innerHTML = `
          <div class="site-nav-inner">
            <a href="index.html" class="site-brand" aria-label="${this.escapeHtml(brandName)} Home">
              ${logoUrl ? `<img src="${this.escapeHtml(logoUrl)}" alt="${this.escapeHtml(brandName)} Logo" class="site-logo" onerror="this.style.display='none'">` : ''}
              <span class="site-brand-text">${this.escapeHtml(brandName)}</span>
            </a>

            <button type="button" class="menu-trigger-btn" aria-label="Open All Pages Menu" aria-expanded="false">
              <span>Menu</span>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
                <line x1="3" y1="6" x2="21" y2="6"></line>
                <line x1="3" y1="12" x2="21" y2="12"></line>
                <line x1="3" y1="18" x2="21" y2="18"></line>
              </svg>
            </button>

            <ul class="all-pages-drawer" role="menu">
              ${linksHtml}
            </ul>
          </div>
        `;

        const triggerBtn = container.querySelector('.menu-trigger-btn');
        const drawer = container.querySelector('.all-pages-drawer');

        if (triggerBtn && drawer) {
          triggerBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = drawer.classList.toggle('is-open');
            triggerBtn.setAttribute('aria-expanded', String(isOpen));
          });

          document.addEventListener('click', (e) => {
            if (!container.contains(e.target)) {
              drawer.classList.remove('is-open');
              triggerBtn.setAttribute('aria-expanded', 'false');
            }
          });
        }
      });
    }

    /**
     * Bottom Quick-Access Navigation Bar:
     * Flexible bar across the bottom of the screen with direct links
     * to the 4 primary pages (Services, Projects, Accreditations, Past Clients).
     */
    renderBottomQuickBar() {
      if (this.currentPageId === 'admin') return;
      if (this.currentPageId !== 'home') return;

      const existing = document.getElementById('bottom-quick-nav-bar');
      if (existing) existing.remove();

      const fallbackQuickIds = ['services', 'projects', 'accreditations', 'clients'];
      const configuredBottom = this.config.bottomNav;
      const items = Array.isArray(configuredBottom) && configuredBottom.length
        ? configuredBottom.filter(i => i.visible !== false)
        : (this.config.navigation || []).filter(i => fallbackQuickIds.includes(i.id));

      if (!items.length) return;

      const bar = document.createElement('nav');
      bar.id = 'bottom-quick-nav-bar';
      bar.className = 'bottom-quick-bar';
      bar.setAttribute('aria-label', 'Quick Page Navigation');

      bar.innerHTML = items.map(item => {
        const isActive = item.id === this.currentPageId;
        return `
          <a href="${this.escapeHtml(item.href)}"
             class="bottom-quick-link ${isActive ? 'active' : ''}"
             ${isActive ? 'aria-current="page"' : ''}>
            ${this.escapeHtml(item.label)}
          </a>
        `;
      }).join('');

      document.body.appendChild(bar);
    }

    renderFooter() {
      const footers = document.querySelectorAll('[data-component="footer"]');
      if (!footers.length) return;

      const brand = this.config.brand || {};
      const contact = this.config.contact || {};
      const navItems = (this.config.navigation || []).filter(item => item.visible !== false);
      const year = new Date().getFullYear();

      footers.forEach(footer => {
        footer.innerHTML = `
          <div class="site-footer-inner">
            <div class="footer-col">
              <h4 class="footer-brand">${this.escapeHtml(brand.name || '')}</h4>
              <p class="footer-tagline">${this.escapeHtml(brand.tagline || '')}</p>
              ${brand.companyNumber ? `<p class="footer-reg">Company No: ${this.escapeHtml(brand.companyNumber)}</p>` : ''}
            </div>
            <div class="footer-col">
              <h5>Pages</h5>
              <ul class="footer-links">
                ${navItems.map(i => `<li><a href="${this.escapeHtml(i.href)}">${this.escapeHtml(i.label)}</a></li>`).join('')}
              </ul>
            </div>
            <div class="footer-col">
              <h5>Contact</h5>
              <p><a href="${this.escapeHtml(contact.phoneHref || '#')}">${this.escapeHtml(contact.phone || '')}</a></p>
              <p><a href="mailto:${this.escapeHtml(contact.email || '')}">${this.escapeHtml(contact.email || '')}</a></p>
              <p>${this.escapeHtml(contact.address || '')}</p>
              <p class="footer-hours">${this.escapeHtml(contact.workingHours || '')}</p>
            </div>
          </div>
          <div class="site-footer-bottom">
            <p>© ${year} ${this.escapeHtml(brand.copyrightHolder || brand.name || '')}. All rights reserved.</p>
          </div>
        `;
      });
    }

    bindDeclarativeElements(rootEl = document) {
      rootEl.querySelectorAll('[data-bind]').forEach(el => {
        const val = this.get(el.getAttribute('data-bind'));
        if (val !== undefined && val !== null) el.textContent = val;
      });

      rootEl.querySelectorAll('[data-bind-html]').forEach(el => {
        const val = this.get(el.getAttribute('data-bind-html'));
        if (val !== undefined && val !== null) el.innerHTML = val;
      });

      rootEl.querySelectorAll('[data-bind-src]').forEach(el => {
        const val = this.get(el.getAttribute('data-bind-src'));
        if (val) {
          el.setAttribute('src', val);
          if (el.tagName === 'SOURCE' && el.parentElement?.tagName === 'VIDEO') {
            el.parentElement.load();
          }
        }
      });

      rootEl.querySelectorAll('[data-bind-href]').forEach(el => {
        const val = this.get(el.getAttribute('data-bind-href'));
        if (val) el.setAttribute('href', val);
      });

      rootEl.querySelectorAll('[data-bind-color]').forEach(el => {
        const val = this.get(el.getAttribute('data-bind-color'));
        if (val) el.style.color = val;
      });

      rootEl.querySelectorAll('[data-bind-bg-color]').forEach(el => {
        const val = this.get(el.getAttribute('data-bind-bg-color'));
        if (val) el.style.backgroundColor = val;
      });

      rootEl.querySelectorAll('[data-bind-text-align]').forEach(el => {
        const val = this.get(el.getAttribute('data-bind-text-align'));
        if (val) el.style.textAlign = val;
      });
    }

    renderPersistentContactWidget() {
      const widget = this.config.persistentWidget;
      if (!widget || !widget.enabled) return;

      const hiddenPages = (widget.hideOnPages || []).map(p => p.toLowerCase());
      if (hiddenPages.includes(this.currentPageId)) return;

      const existing = document.getElementById('persistent-contact-widget');
      if (existing) existing.remove();

      const btn = document.createElement('a');
      btn.id = 'persistent-contact-widget';
      btn.href = widget.targetHref || 'contact.html';
      btn.setAttribute('aria-label', widget.label || 'Contact Us');

      const isLeft = widget.position === 'bottom-left';
      Object.assign(btn.style, {
        position: 'fixed',
        bottom: '68px',
        [isLeft ? 'left' : 'right']: '16px',
        zIndex: '998',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        padding: '11px 18px',
        backgroundColor: widget.backgroundColor || 'var(--color-secondary, #D97706)',
        color: widget.textColor || '#FFFFFF',
        borderRadius: '50px',
        textDecoration: 'none',
        fontFamily: 'var(--font-heading, sans-serif)',
        fontWeight: '600',
        fontSize: '14px',
        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.3)',
        transition: 'transform 0.2s ease'
      });

      btn.innerHTML = `
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
        </svg>
        <span>${this.escapeHtml(widget.label || 'Contact Us')}</span>
      `;

      document.body.appendChild(btn);
    }

    onReady(callback) {
      if (typeof callback !== 'function') return;
      if (this.config) {
        callback(this.config, this);
      } else {
        this.listeners.push(callback);
      }
    }

    notifyReady() {
      this.listeners.forEach(fn => fn(this.config, this));
      window.dispatchEvent(new CustomEvent('sitecore:ready', { detail: { config: this.config } }));
    }

    setPreviewConfig(newConfig) {
      sessionStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(newConfig));
      this.config = newConfig;
      this.applyThemeVariables();
      this.applySEO();
      this.renderNavigation();
      this.renderBottomQuickBar();
      this.renderFooter();
      this.bindDeclarativeElements();
      this.renderPersistentContactWidget();
      this.notifyReady();
    }

    clearPreviewConfig() {
      sessionStorage.removeItem(PREVIEW_STORAGE_KEY);
    }

    escapeHtml(str) {
      if (typeof str !== 'string') return str;
      return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }
  }

  window.SiteCore = new SiteCoreEngine();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => window.SiteCore.init());
  } else {
    window.SiteCore.init();
  }
})();

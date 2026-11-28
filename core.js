/**
 * core.js - Modular Headless Website Engine
 * Single Source of Truth: file.json
 * Responsibilities:
 *  1. Fetch & cache-bust file.json (with optional local preview override for admin.js)
 *  2. Inject dynamic CSS variables (:root) for branding, colours & typography
 *  3. Detect active page route across the 8+ page architecture
 *  4. Render shared Navigation, Footer & Persistent Contact CTA Widget
 *  5. Auto-bind text, attributes, images, videos, and lists via data-* attributes
 *  6. Expose window.SiteCore API so page modules & admin.js interact cleanly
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

    /**
     * Detects which page is currently active based on <body data-page="...">
     * or falls back to parsing window.location.pathname.
     */
    detectPageId() {
      const bodyAttr = document.body?.getAttribute('data-page');
      if (bodyAttr) return bodyAttr.trim().toLowerCase();

      const path = window.location.pathname.split('/').pop() || 'index.html';
      const cleanName = path.replace('.html', '').toLowerCase();
      return cleanName === '' || cleanName === 'index' ? 'home' : cleanName;
    }

    /**
     * Loads configuration from sessionStorage (if admin live-preview is active)
     * or fetches file.json with a timestamp query to bypass browser caching.
     */
    async init() {
      try {
        const previewData = sessionStorage.getItem(PREVIEW_STORAGE_KEY);
        if (previewData) {
          this.config = JSON.parse(previewData);
          console.info('[SiteCore] Loaded live preview configuration from session.');
        } else {
          const response = await fetch(`${CONFIG_PATH}?v=${Date.now()}`, {
            cache: 'no-store'
          });
          if (!response.ok) {
            throw new Error(`Failed to load ${CONFIG_PATH} (HTTP ${response.status})`);
          }
          this.config = await response.json();
        }

        this.applyThemeVariables();
        this.applySEO();
        this.renderNavigation();
        this.renderFooter();
        this.bindDeclarativeElements();
        this.renderPersistentContactWidget();
        this.notifyReady();
      } catch (error) {
        console.error('[SiteCore] Initialisation error:', error);
        this.renderFatalFallback(error.message);
      }
    }

    /**
     * Resolves dot-notation paths like "pages.home.hero.headline" from file.json
     */
    get(path, fallback = '') {
      if (!this.config || !path) return fallback;
      const value = path.split('.').reduce((acc, key) => {
        return acc && acc[key] !== undefined ? acc[key] : undefined;
      }, this.config);
      return value !== undefined ? value : fallback;
    }

    /**
     * Injects theme & typography tokens into :root CSS custom properties
     */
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

    /**
     * Updates document <title>, meta description, and favicon dynamically
     */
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
     * Renders primary navigation inside any container marked with [data-component="navbar"]
     */
    renderNavigation() {
      const navContainers = document.querySelectorAll('[data-component="navbar"]');
      if (!navContainers.length) return;

      const navItems = (this.config.navigation || []).filter(item => item.visible !== false);
      const brandName = this.get('brand.name');
      const logoUrl = this.get('brand.logoUrl');

      navContainers.forEach(container => {
        const linksHtml = navItems.map(item => {
          const isActive = item.id === this.currentPageId;
          return `
            <li>
              <a href="${this.escapeHtml(item.href)}" 
                 class="nav-link ${isActive ? 'active' : ''}" 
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
            <button type="button" class="nav-toggle" aria-label="Toggle Menu" aria-expanded="false">
              <span></span><span></span><span></span>
            </button>
            <ul class="nav-menu">
              ${linksHtml}
            </ul>
          </div>
        `;

        // Mobile menu toggle handler
        const toggleBtn = container.querySelector('.nav-toggle');
        const menu = container.querySelector('.nav-menu');
        if (toggleBtn && menu) {
          toggleBtn.addEventListener('click', () => {
            const expanded = toggleBtn.getAttribute('aria-expanded') === 'true';
            toggleBtn.setAttribute('aria-expanded', String(!expanded));
            menu.classList.toggle('is-open');
          });
        }
      });
    }

    /**
     * Renders global footer inside any container marked with [data-component="footer"]
     */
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
              <h5>Navigation</h5>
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

    /**
     * Automatically populates any HTML elements using:
     *  - data-bind="dot.path" (sets textContent)
     *  - data-bind-html="dot.path" (sets innerHTML for trusted rich text)
     *  - data-bind-src="dot.path" (sets src for img/video/source)
     *  - data-bind-href="dot.path" (sets href for anchor links)
     */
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
    }

    /**
     * Injects the persistent floating Contact button widget across all pages
     * unless explicitly hidden for the current route in file.json.
     */
    renderPersistentContactWidget() {
      const widget = this.config.persistentWidget;
      if (!widget || !widget.enabled) return;

      const hiddenPages = (widget.hideOnPages || []).map(p => p.toLowerCase());
      if (hiddenPages.includes(this.currentPageId)) return;

      // Remove existing widget if re-rendering
      const existing = document.getElementById('persistent-contact-widget');
      if (existing) existing.remove();

      const btn = document.createElement('a');
      btn.id = 'persistent-contact-widget';
      btn.href = widget.targetHref || 'contact.html';
      btn.setAttribute('aria-label', widget.label || 'Contact Us');

      const isLeft = widget.position === 'bottom-left';
      Object.assign(btn.style, {
        position: 'fixed',
        bottom: '24px',
        [isLeft ? 'left' : 'right']: '24px',
        zIndex: '9999',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '10px',
        padding: '14px 22px',
        backgroundColor: widget.backgroundColor || 'var(--color-secondary, #D97706)',
        color: widget.textColor || '#FFFFFF',
        borderRadius: '50px',
        textDecoration: 'none',
        fontFamily: 'var(--font-heading, sans-serif)',
        fontWeight: '600',
        fontSize: '15px',
        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.25)',
        transition: 'transform 0.2s ease, box-shadow 0.2s ease'
      });

      btn.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
        </svg>
        <span>${this.escapeHtml(widget.label || 'Contact Us')}</span>
      `;

      btn.addEventListener('mouseenter', () => {
        btn.style.transform = 'translateY(-3px)';
        btn.style.boxShadow = '0 14px 30px -5px rgba(0, 0, 0, 0.35)';
      });
      btn.addEventListener('mouseleave', () => {
        btn.style.transform = 'translateY(0)';
        btn.style.boxShadow = '0 10px 25px -5px rgba(0, 0, 0, 0.25)';
      });

      document.body.appendChild(btn);
    }

    /**
     * Allows page-specific scripts to register callbacks once file.json is loaded
     */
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

    /**
     * Used by admin.js to test unsaved changes live across pages before committing to GitHub
     */
    setPreviewConfig(newConfig) {
      sessionStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(newConfig));
      this.config = newConfig;
      this.applyThemeVariables();
      this.applySEO();
      this.renderNavigation();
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

    renderFatalFallback(message) {
      console.warn('[SiteCore] Fallback triggered:', message);
    }
  }

  // Expose globally as window.SiteCore
  window.SiteCore = new SiteCoreEngine();

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => window.SiteCore.init());
  } else {
    window.SiteCore.init();
  }
})();

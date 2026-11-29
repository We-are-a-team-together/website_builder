/**
 * admin.js - Token-Gated Headless Admin Controller
 * Unlocks via GitHub Personal Access Token alone.
 * Zero hardcoded business names.
 */

(function () {
  'use strict';

  const SESSION_AUTH_KEY = 'site_gh_auth';
  const JSON_FILE_PATH = 'file.json';
  const UPLOADS_DIR = 'assets/uploads';

  class AdminController {
    constructor() {
      this.auth = null; // { owner, repo, branch, token }
      this.draftConfig = null;
      this.fileSha = null;
      this.activeTab = 'brand';

      this.lockScreen = document.getElementById('token-lock-screen');
      this.workspace = document.getElementById('admin-workspace');
      this.unlockForm = document.getElementById('token-unlock-form');
      this.lockStatus = document.getElementById('lock-status');
      this.adminStatus = document.getElementById('admin-status');
      this.tabListEl = document.getElementById('admin-tab-list');
      this.editorMount = document.getElementById('admin-editor-mount');

      this.bindEvents();
      this.restoreSessionIfPresent();
    }

    bindEvents() {
      this.unlockForm?.addEventListener('submit', (e) => this.handleUnlock(e));
      document.getElementById('lock-admin-btn')?.addEventListener('click', () => this.lockPanel());
      document.getElementById('publish-json-btn')?.addEventListener('click', () => this.publishConfigToGitHub());
      document.getElementById('preview-site-btn')?.addEventListener('click', () => this.applyLivePreview());
    }

    /**
     * Resolves owner, repo, and branch from:
     * 1. Local file.json repo block (if defined)
     * 2. GitHub Pages URL (<owner>.github.io/<repo>/...)
     * 3. Authenticated GitHub /user fallback for owner
     */
    async resolveRepoTarget(token) {
      let owner = '';
      let repo = '';
      let branch = 'main';

      try {
        const localRes = await fetch(`${JSON_FILE_PATH}?v=${Date.now()}`, { cache: 'no-store' });
        if (localRes.ok) {
          const localJson = await localRes.json();
          if (localJson?.repo?.owner) owner = String(localJson.repo.owner).trim();
          if (localJson?.repo?.name) repo = String(localJson.repo.name).trim();
          if (localJson?.repo?.branch) branch = String(localJson.repo.branch).trim();
        }
      } catch (_) {
        // Ignore and fall back to URL detection
      }

      const host = window.location.hostname || '';
      const segments = window.location.pathname.split('/').filter(Boolean);

      if (!owner && host.endsWith('.github.io')) {
        owner = host.replace('.github.io', '');
      }

      if (!repo && host.endsWith('.github.io') && segments.length > 0) {
        // On GitHub Pages project sites, first path segment is the repository name
        repo = segments[0];
      }

      if (!owner) {
        const userRes = await this.ghRequest('https://api.github.com/user', token);
        if (userRes.ok) {
          const userData = await userRes.json();
          owner = userData?.login || '';
        }
      }

      return { owner, repo, branch };
    }

    restoreSessionIfPresent() {
      const saved = sessionStorage.getItem(SESSION_AUTH_KEY);
      if (!saved) return;
      try {
        const parsed = JSON.parse(saved);
        if (parsed?.token) {
          this.verifyAndUnlock(parsed.token, true);
        }
      } catch (_) {
        sessionStorage.removeItem(SESSION_AUTH_KEY);
      }
    }

    async handleUnlock(event) {
      event.preventDefault();
      const token = document.getElementById('gh-token').value.trim();
      const sessionOnly = document.getElementById('gh-session-only').checked;

      if (!token) {
        this.showBanner(this.lockStatus, 'Please enter your GitHub Personal Access Token.', 'error');
        return;
      }

      if (sessionOnly) {
        sessionStorage.setItem(SESSION_AUTH_KEY, JSON.stringify({ token }));
      }

      await this.verifyAndUnlock(token, false);
    }

    async verifyAndUnlock(token, silent) {
      const btn = document.getElementById('unlock-btn');
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Verifying Token...';
      }

      try {
        // Verify token validity with GitHub API
        const userRes = await this.ghRequest('https://api.github.com/user', token);
        if (!userRes.ok) {
          throw new Error('Invalid or expired GitHub token.');
        }

        const target = await this.resolveRepoTarget(token);
        if (!target.owner || !target.repo) {
          throw new Error('Could not detect repository owner/name from URL or file.json.');
        }

        // Verify access to repository & read file.json
        const repoRes = await this.ghRequest(
          `https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}`,
          token
        );
        if (!repoRes.ok) {
          throw new Error(`Token does not have access to ${target.owner}/${target.repo}.`);
        }

        const fileRes = await this.ghRequest(
          `https://api.github.com/repos/${encodeURIComponent(target.owner)}/${encodeURIComponent(target.repo)}/contents/${JSON_FILE_PATH}?ref=${encodeURIComponent(target.branch)}`,
          token
        );
        if (!fileRes.ok) {
          throw new Error(`Could not read ${JSON_FILE_PATH} on branch "${target.branch}".`);
        }

        const fileData = await fileRes.json();
        this.fileSha = fileData.sha;
        this.draftConfig = JSON.parse(this.decodeBase64Utf8(fileData.content));
        this.auth = {
          owner: target.owner,
          repo: target.repo,
          branch: target.branch,
          token
        };

        this.lockScreen.style.display = 'none';
        this.workspace.classList.add('is-unlocked');
        this.updateTopbarTitle();
        this.renderTabs();
        this.renderActiveTab();

        if (!silent) {
          this.showBanner(this.adminStatus, 'Token verified. Admin panel unlocked.', 'success');
        }
      } catch (err) {
        sessionStorage.removeItem(SESSION_AUTH_KEY);
        this.lockScreen.style.display = 'flex';
        this.workspace.classList.remove('is-unlocked');
        this.showBanner(this.lockStatus, err.message, 'error');
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Unlock Admin';
        }
      }
    }

    lockPanel() {
      this.auth = null;
      this.draftConfig = null;
      this.fileSha = null;
      sessionStorage.removeItem(SESSION_AUTH_KEY);
      window.SiteCore?.clearPreviewConfig?.();
      document.getElementById('gh-token').value = '';
      this.editorMount.innerHTML = '';
      this.workspace.classList.remove('is-unlocked');
      this.lockScreen.style.display = 'flex';
      this.showBanner(this.lockStatus, 'Admin session locked.', 'info');
    }

    updateTopbarTitle() {
      const titleEl = document.getElementById('admin-topbar-title');
      const brandName = this.draftConfig?.brand?.name || 'Site Admin';
      if (titleEl && this.auth) {
        titleEl.textContent = `${brandName} — Admin Manager (${this.auth.owner}/${this.auth.repo})`;
      }
    }

    renderTabs() {
      const tabs = [
        { id: 'brand', label: 'Brand & Logo' },
        { id: 'theme', label: 'Colours & Fonts' },
        { id: 'contact', label: 'Contact & Widget' },
        { id: 'home', label: 'Home & Hero' },
        { id: 'services', label: 'Services' },
        { id: 'projects', label: 'Projects' },
        { id: 'gallery', label: 'Gallery' },
        { id: 'about', label: 'About' },
        { id: 'accreditations', label: 'Accreditations & Clients' },
        { id: 'legals', label: 'Legal Notice' },
        { id: 'raw', label: 'JSON Source' }
      ];

      this.tabListEl.innerHTML = tabs.map(t => `
        <button type="button" class="tab-btn ${this.activeTab === t.id ? 'active' : ''}" data-tab="${t.id}">
          ${t.label}
        </button>
      `).join('');

      this.tabListEl.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          this.activeTab = btn.getAttribute('data-tab');
          this.renderTabs();
          this.renderActiveTab();
        });
      });
    }

    renderActiveTab() {
      if (!this.draftConfig) return;
      this.editorMount.innerHTML = '';

      switch (this.activeTab) {
        case 'brand': this.renderBrandTab(); break;
        case 'theme': this.renderThemeTab(); break;
        case 'contact': this.renderContactTab(); break;
        case 'home': this.renderHomeTab(); break;
        case 'services': this.renderServicesTab(); break;
        case 'projects': this.renderProjectsTab(); break;
        case 'gallery': this.renderGalleryTab(); break;
        case 'about': this.renderAboutTab(); break;
        case 'accreditations': this.renderAccreditationsAndClientsTab(); break;
        case 'legals': this.renderLegalsTab(); break;
        case 'raw': this.renderRawJsonTab(); break;
      }
    }

    renderBrandTab() {
      const b = this.draftConfig.brand || (this.draftConfig.brand = {});
      this.editorMount.innerHTML = `
        <h2>Brand Identity & Logo</h2>
        <div class="form-row">
          <div class="form-group">
            <label for="b-name">Business Name</label>
            <input type="text" id="b-name" value="${this.esc(b.name || '')}" />
          </div>
          <div class="form-group">
            <label for="b-short">Short Name</label>
            <input type="text" id="b-short" value="${this.esc(b.shortName || '')}" />
          </div>
        </div>
        <div class="form-group">
          <label for="b-tagline">Tagline</label>
          <input type="text" id="b-tagline" value="${this.esc(b.tagline || '')}" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="b-co">Company Number</label>
            <input type="text" id="b-co" value="${this.esc(b.companyNumber || '')}" />
          </div>
          <div class="form-group">
            <label for="b-vat">VAT Number</label>
            <input type="text" id="b-vat" value="${this.esc(b.vatNumber || '')}" />
          </div>
          <div class="form-group">
            <label for="b-copy">Copyright Holder</label>
            <input type="text" id="b-copy" value="${this.esc(b.copyrightHolder || '')}" />
          </div>
        </div>
        <div id="logo-uploader-mount"></div>
      `;

      document.getElementById('b-name').addEventListener('input', (e) => {
        b.name = e.target.value;
        this.updateTopbarTitle();
      });
      document.getElementById('b-short').addEventListener('input', (e) => { b.shortName = e.target.value; });
      document.getElementById('b-tagline').addEventListener('input', (e) => { b.tagline = e.target.value; });
      document.getElementById('b-co').addEventListener('input', (e) => { b.companyNumber = e.target.value; });
      document.getElementById('b-vat').addEventListener('input', (e) => { b.vatNumber = e.target.value; });
      document.getElementById('b-copy').addEventListener('input', (e) => { b.copyrightHolder = e.target.value; });

      this.mountImageUploader(
        document.getElementById('logo-uploader-mount'),
        'Upload Logo from Device',
        b.logoUrl || '',
        (newPath) => { b.logoUrl = newPath; }
      );
    }

    renderThemeTab() {
      const t = this.draftConfig.theme || (this.draftConfig.theme = {});
      const ty = this.draftConfig.typography || (this.draftConfig.typography = {});

      this.editorMount.innerHTML = `
        <h2>Colours & Typography</h2>
        <div class="form-row">
          <div class="form-group">
            <label for="t-primary">Primary Colour</label>
            <input type="color" id="t-primary" value="${this.esc(t.primaryColor || '#0F172A')}" />
          </div>
          <div class="form-group">
            <label for="t-secondary">Secondary / CTA Colour</label>
            <input type="color" id="t-secondary" value="${this.esc(t.secondaryColor || '#D97706')}" />
          </div>
          <div class="form-group">
            <label for="t-accent">Accent Colour</label>
            <input type="color" id="t-accent" value="${this.esc(t.accentColor || '#38BDF8')}" />
          </div>
          <div class="form-group">
            <label for="t-bg">Background Colour</label>
            <input type="color" id="t-bg" value="${this.esc(t.backgroundColor || '#FFFFFF')}" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label for="ty-heading">Heading Font Stack</label>
            <input type="text" id="ty-heading" value="${this.esc(ty.headingFont || '')}" />
          </div>
          <div class="form-group">
            <label for="ty-body">Body Font Stack</label>
            <input type="text" id="ty-body" value="${this.esc(ty.bodyFont || '')}" />
          </div>
          <div class="form-group">
            <label for="t-radius">Border Radius</label>
            <input type="text" id="t-radius" value="${this.esc(t.borderRadius || '6px')}" />
          </div>
        </div>
        <hr />
        <h3>Per-Page Typography Settings</h3>
        <p style="color: var(--muted); font-size: 0.9rem;">Customize text size, color, and alignment for each page individually in the page editor tabs.</p>
      `;

      document.getElementById('t-primary').addEventListener('input', (e) => { t.primaryColor = e.target.value; });
      document.getElementById('t-secondary').addEventListener('input', (e) => { t.secondaryColor = e.target.value; });
      document.getElementById('t-accent').addEventListener('input', (e) => { t.accentColor = e.target.value; });
      document.getElementById('t-bg').addEventListener('input', (e) => { t.backgroundColor = e.target.value; });
      document.getElementById('ty-heading').addEventListener('input', (e) => { ty.headingFont = e.target.value; });
      document.getElementById('ty-body').addEventListener('input', (e) => { ty.bodyFont = e.target.value; });
      document.getElementById('t-radius').addEventListener('input', (e) => { t.borderRadius = e.target.value; });
    }

    renderContactTab() {
      const contactPage = this.draftConfig.pages?.contact || {};
      if (!contactPage.enquiryForm) contactPage.enquiryForm = { formEndpoint: '', subjectOptions: [] };
      if (!contactPage.careersSection) contactPage.careersSection = { enabled: true, title: '', subtitle: '', roles: [] };
      
      const c = this.draftConfig.contact || (this.draftConfig.contact = {});
      const w = this.draftConfig.persistentWidget || (this.draftConfig.persistentWidget = {});

      this.editorMount.innerHTML = `
        <h2>Contact Page & Contact Details</h2>
        
        <h3>Contact Page Styling</h3>
        ${this.renderPageTypographySection(contactPage)}
        <hr />
        
        <h3>Page Header</h3>
        <div class="form-group">
          <label>Eyebrow Text</label>
          <input type="text" class="contact-eyebrow" value="${this.esc(contactPage.header?.eyebrow || '')}" />
        </div>
        <div class="form-group">
          <label>Page Title</label>
          <input type="text" class="contact-title" value="${this.esc(contactPage.header?.title || '')}" />
        </div>
        <div class="form-group">
          <label>Page Subtitle</label>
          <input type="text" class="contact-subtitle" value="${this.esc(contactPage.header?.subtitle || '')}" />
        </div>
        <hr />
        
        <h3>Contact Details & Information</h3>
        <div class="form-row">
          <div class="form-group">
            <label>Enquiries Email</label>
            <input type="email" id="c-email" value="${this.esc(c.email || '')}" />
          </div>
          <div class="form-group">
            <label>Telephone</label>
            <input type="text" id="c-phone" value="${this.esc(c.phone || '')}" />
          </div>
        </div>
        <div class="form-group">
          <label>Address</label>
          <input type="text" id="c-address" value="${this.esc(c.address || '')}" />
        </div>
        <div class="form-group">
          <label>Working Hours</label>
          <input type="text" id="c-hours" value="${this.esc(c.workingHours || '')}" />
        </div>
        <hr />
        
        <h3>Enquiry Form Settings</h3>
        <div class="form-group">
          <label>Form Submission Endpoint</label>
          <input type="text" class="contact-form-endpoint" value="${this.esc(contactPage.enquiryForm.formEndpoint || '')}" placeholder="https://formsubmit.co/email@domain.com" />
        </div>
        <div class="form-group">
          <label>Subject Options (one per line)</label>
          <textarea class="contact-subject-options" style="height: 100px;">${this.esc((contactPage.enquiryForm.subjectOptions || []).join('\n'))}</textarea>
        </div>
        <hr />
        
        <h3>Careers Section</h3>
        <label class="checkbox-inline form-group">
          <input type="checkbox" class="contact-careers-enabled" ${contactPage.careersSection.enabled !== false ? 'checked' : ''} />
          <span>Show Careers Section</span>
        </label>
        <div class="form-group">
          <label>Careers Section Title</label>
          <input type="text" class="contact-careers-title" value="${this.esc(contactPage.careersSection.title || '')}" />
        </div>
        <div class="form-group">
          <label>Careers Section Subtitle</label>
          <input type="text" class="contact-careers-subtitle" value="${this.esc(contactPage.careersSection.subtitle || '')}" />
        </div>
        <div class="form-group">
          <label>Available Roles (one per line)</label>
          <textarea class="contact-careers-roles" style="height: 100px;">${this.esc((contactPage.careersSection.roles || []).join('\n'))}</textarea>
        </div>
        <hr />
        
        <h3>Persistent Floating Contact Widget</h3>
        <label class="checkbox-inline form-group">
          <input type="checkbox" id="w-enabled" ${w.enabled !== false ? 'checked' : ''} />
          <span>Show persistent contact button across site</span>
        </label>
        <div class="form-row">
          <div class="form-group">
            <label>Button Label</label>
            <input type="text" id="w-label" value="${this.esc(w.label || 'Get a Quote')}" />
          </div>
          <div class="form-group">
            <label>Button Sublabel</label>
            <input type="text" id="w-sublabel" value="${this.esc(w.sublabel || 'Speak to our team')}" />
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Target Link</label>
            <input type="text" id="w-href" value="${this.esc(w.targetHref || 'contact.html')}" />
          </div>
          <div class="form-group">
            <label>Screen Position</label>
            <select id="w-pos">
              <option value="bottom-right" ${w.position !== 'bottom-left' ? 'selected' : ''}>Bottom Right</option>
              <option value="bottom-left" ${w.position === 'bottom-left' ? 'selected' : ''}>Bottom Left</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label>Button Background Color</label>
            <input type="color" id="w-bg-color" value="${this.esc(w.backgroundColor || '#D97706')}" />
          </div>
          <div class="form-group">
            <label>Button Text Color</label>
            <input type="color" id="w-text-color" value="${this.esc(w.textColor || '#FFFFFF')}" />
          </div>
        </div>
      `;

      this.bindTypographyHandlers(contactPage);
      
      if (!contactPage.header) contactPage.header = {};
      
      document.querySelector('.contact-eyebrow').addEventListener('input', (e) => { contactPage.header.eyebrow = e.target.value; });
      document.querySelector('.contact-title').addEventListener('input', (e) => { contactPage.header.title = e.target.value; });
      document.querySelector('.contact-subtitle').addEventListener('input', (e) => { contactPage.header.subtitle = e.target.value; });
      
      document.getElementById('c-email').addEventListener('input', (e) => { c.email = e.target.value; });
      document.getElementById('c-phone').addEventListener('input', (e) => { c.phone = e.target.value; });
      document.getElementById('c-address').addEventListener('input', (e) => { c.address = e.target.value; });
      document.getElementById('c-hours').addEventListener('input', (e) => { c.workingHours = e.target.value; });
      
      document.querySelector('.contact-form-endpoint').addEventListener('input', (e) => { contactPage.enquiryForm.formEndpoint = e.target.value; });
      document.querySelector('.contact-subject-options').addEventListener('input', (e) => {
        contactPage.enquiryForm.subjectOptions = e.target.value.split('\n').filter(s => s.trim());
      });
      
      document.querySelector('.contact-careers-enabled').addEventListener('change', (e) => { contactPage.careersSection.enabled = e.target.checked; });
      document.querySelector('.contact-careers-title').addEventListener('input', (e) => { contactPage.careersSection.title = e.target.value; });
      document.querySelector('.contact-careers-subtitle').addEventListener('input', (e) => { contactPage.careersSection.subtitle = e.target.value; });
      document.querySelector('.contact-careers-roles').addEventListener('input', (e) => {
        contactPage.careersSection.roles = e.target.value.split('\n').filter(s => s.trim());
      });
      
      document.getElementById('w-enabled').addEventListener('change', (e) => { w.enabled = e.target.checked; });
      document.getElementById('w-label').addEventListener('input', (e) => { w.label = e.target.value; });
      document.getElementById('w-sublabel').addEventListener('input', (e) => { w.sublabel = e.target.value; });
      document.getElementById('w-href').addEventListener('input', (e) => { w.targetHref = e.target.value; });
      document.getElementById('w-pos').addEventListener('change', (e) => { w.position = e.target.value; });
      document.getElementById('w-bg-color').addEventListener('input', (e) => { w.backgroundColor = e.target.value; });
      document.getElementById('w-text-color').addEventListener('input', (e) => { w.textColor = e.target.value; });
    }

    renderHomeTab() {
      const homePage = this.draftConfig.pages?.home || {};
      const hero = homePage.hero || {};

      this.editorMount.innerHTML = `
        <h2>Home Page & Drone Hero</h2>
        ${this.renderPageTypographySection(homePage)}
        <hr />
        <div class="form-group">
          <label for="h-eyebrow">Eyebrow Text</label>
          <input type="text" id="h-eyebrow" value="${this.esc(hero.eyebrow || '')}" />
        </div>
        <div class="form-group">
          <label for="h-headline">Main Headline</label>
          <input type="text" id="h-headline" value="${this.esc(hero.headline || '')}" />
        </div>
        <div class="form-group">
          <label for="h-sub">Subheadline</label>
          <textarea id="h-sub">${this.esc(hero.subheadline || '')}</textarea>
        </div>
        <div class="form-group">
          <label for="h-video">Hero Drone Video Path</label>
          <input type="text" id="h-video" value="${this.esc(hero.videoUrl || '')}" />
        </div>
        <div id="hero-poster-mount"></div>
      `;

      this.bindTypographyHandlers(homePage);
      document.getElementById('h-eyebrow').addEventListener('input', (e) => { hero.eyebrow = e.target.value; });
      document.getElementById('h-headline').addEventListener('input', (e) => { hero.headline = e.target.value; });
      document.getElementById('h-sub').addEventListener('input', (e) => { hero.subheadline = e.target.value; });
      document.getElementById('h-video').addEventListener('input', (e) => { hero.videoUrl = e.target.value; });

      this.mountImageUploader(
        document.getElementById('hero-poster-mount'),
        'Upload Hero Poster Image from Device',
        hero.posterUrl || '',
        (newPath) => { hero.posterUrl = newPath; }
      );
    }

    renderServicesTab() {
      const servicesPage = this.draftConfig.pages?.services || {};
      const items = servicesPage.items || [];

      this.editorMount.innerHTML = `
        <h2>Services Page</h2>
        ${this.renderPageTypographySection(servicesPage)}
        <hr />
        <h3>Service Items (${items.length})</h3>
        <button type="button" class="btn btn-secondary" id="add-service-btn">+ Add Service</button>
        <div id="services-list" style="margin-top: 16px;"></div>
      `;

      this.bindTypographyHandlers(servicesPage);
      const listEl = document.getElementById('services-list');

      items.forEach((srv, idx) => {
        const card = document.createElement('div');
        card.className = 'item-card';
        card.innerHTML = `
          <div class="form-group">
            <label>Service Title</label>
            <input type="text" class="srv-title" value="${this.esc(srv.title || '')}" />
          </div>
          <div class="form-group">
            <label>Summary</label>
            <textarea class="srv-summary">${this.esc(srv.summary || '')}</textarea>
          </div>
          <div class="srv-img-mount"></div>
          <button type="button" class="btn btn-danger" style="width: 100%; margin-top: 10px;">Remove</button>
        `;
        listEl.appendChild(card);

        card.querySelector('.srv-title').addEventListener('input', (e) => { items[idx].title = e.target.value; });
        card.querySelector('.srv-summary').addEventListener('input', (e) => { items[idx].summary = e.target.value; });
        card.querySelector('.btn-danger').addEventListener('click', () => {
          items.splice(idx, 1);
          this.renderServicesTab();
        });

        this.mountImageUploader(
          card.querySelector('.srv-img-mount'),
          'Upload Service Image from Device',
          srv.imageUrl || '',
          (newPath) => { items[idx].imageUrl = newPath; }
        );
      });

      document.getElementById('add-service-btn').addEventListener('click', () => {
        items.push({
          id: `service-${Date.now()}`,
          title: 'New Service',
          summary: 'Service description',
          features: [],
          imageUrl: ''
        });
        this.renderServicesTab();
      });
    }

    renderProjectsTab() {
      const projectsPage = this.draftConfig.pages?.projects || {};
      const items = projectsPage.items || [];

      this.editorMount.innerHTML = `
        <h2>Projects Page</h2>
        ${this.renderPageTypographySection(projectsPage)}
        <hr />
        <h3>Project Items (${items.length})</h3>
        <button type="button" class="btn btn-secondary" id="add-project-btn">+ Add Project</button>
        <div id="projects-list" style="margin-top: 16px;"></div>
      `;

      this.bindTypographyHandlers(projectsPage);
      const listEl = document.getElementById('projects-list');

      items.forEach((proj, idx) => {
        const card = document.createElement('div');
        card.className = 'item-card';
        card.innerHTML = `
          <div class="form-row">
            <div class="form-group">
              <label>Project Title</label>
              <input type="text" class="proj-title" value="${this.esc(proj.title || '')}" />
            </div>
            <div class="form-group">
              <label>Location</label>
              <input type="text" class="proj-loc" value="${this.esc(proj.location || '')}" />
            </div>
          </div>
          <div class="form-group">
            <label>Summary</label>
            <textarea class="proj-summary">${this.esc(proj.summary || '')}</textarea>
          </div>
          <div class="form-row">
            <div class="proj-before-mount"></div>
            <div class="proj-after-mount"></div>
          </div>
          <div class="form-group">
            <label>Video Type</label>
            <select class="proj-video-type">
              <option value="none" ${(proj.videoType || 'none') === 'none' ? 'selected' : ''}>No Video</option>
              <option value="youtube" ${proj.videoType === 'youtube' ? 'selected' : ''}>YouTube Video</option>
              <option value="repository" ${proj.videoType === 'repository' ? 'selected' : ''}>Repository Video</option>
            </select>
          </div>
          <div class="proj-video-mount"></div>
          <button type="button" class="btn btn-danger" style="width: 100%; margin-top: 10px;">Remove</button>
        `;
        listEl.appendChild(card);

        card.querySelector('.proj-title').addEventListener('input', (e) => { items[idx].title = e.target.value; });
        card.querySelector('.proj-loc').addEventListener('input', (e) => { items[idx].location = e.target.value; });
        card.querySelector('.proj-summary').addEventListener('input', (e) => { items[idx].summary = e.target.value; });
        
        const videoTypeSelect = card.querySelector('.proj-video-type');
        const videoMount = card.querySelector('.proj-video-mount');

        videoTypeSelect.addEventListener('change', (e) => {
          items[idx].videoType = e.target.value;
          this.renderProjectVideoInput(videoMount, items[idx], idx, items);
        });

        this.renderProjectVideoInput(videoMount, proj, idx, items);

        card.querySelector('.btn-danger').addEventListener('click', () => {
          items.splice(idx, 1);
          this.renderProjectsTab();
        });

        this.mountImageUploader(
          card.querySelector('.proj-before-mount'),
          'Upload Before Photo from Device',
          proj.beforeImage || '',
          (newPath) => { items[idx].beforeImage = newPath; }
        );

        this.mountImageUploader(
          card.querySelector('.proj-after-mount'),
          'Upload After Photo from Device',
          proj.afterImage || '',
          (newPath) => { items[idx].afterImage = newPath; }
        );
      });

      document.getElementById('add-project-btn').addEventListener('click', () => {
        items.push({
          id: `proj-${Date.now()}`,
          title: 'New Project',
          location: 'Location',
          category: 'Category',
          status: 'Completed',
          summary: 'Project description',
          scope: [],
          beforeImage: '',
          afterImage: '',
          videoType: 'none',
          videoUrl: ''
        });
        this.renderProjectsTab();
      });
    }

    renderProjectVideoInput(mount, project, idx, items) {
      mount.innerHTML = '';
      
      if (project.videoType === 'youtube') {
        const div = document.createElement('div');
        div.className = 'form-group';
        div.innerHTML = `
          <label>YouTube URL or Video ID</label>
          <input type="text" class="proj-yt-url" value="${this.esc(project.videoUrl || '')}" placeholder="e.g., https://youtube.com/watch?v=... or video-id" />
        `;
        mount.appendChild(div);
        
        div.querySelector('.proj-yt-url').addEventListener('input', (e) => {
          items[idx].videoUrl = e.target.value;
        });
      } else if (project.videoType === 'repository') {
        const div = document.createElement('div');
        div.className = 'form-group';
        div.innerHTML = `
          <label>Video Path (from repository)</label>
          <input type="text" class="proj-repo-url" value="${this.esc(project.videoUrl || '')}" placeholder="e.g., assets/videos/project-video.mp4" />
        `;
        mount.appendChild(div);
        
        div.querySelector('.proj-repo-url').addEventListener('input', (e) => {
          items[idx].videoUrl = e.target.value;
        });
      }
    }

    renderAccreditationsAndClientsTab() {
      const accPage = this.draftConfig.pages?.accreditations || {};
      if (!accPage.items) accPage.items = [];
      const clientsPage = this.draftConfig.pages?.clients || {};
      if (!clientsPage.logos) clientsPage.logos = [];

      this.editorMount.innerHTML = `
        <h2>Accreditations & Clients Management</h2>
        
        <h3>Accreditations Page</h3>
        ${this.renderPageTypographySection(accPage)}
        <hr />
        
        <h3>Accreditation Items (${accPage.items.length})</h3>
        <button type="button" class="btn btn-secondary" id="add-acc-btn">+ Add Accreditation</button>
        <div id="acc-list" style="margin-top: 16px;"></div>
        
        <hr />
        
        <h3>Clients Page</h3>
        ${this.renderPageTypographySection(clientsPage)}
        <hr />
        
        <h3>Client Logos (${clientsPage.logos.length})</h3>
        <button type="button" class="btn btn-secondary" id="add-client-btn">+ Add Client Logo</button>
        <div id="client-logos-list" style="margin-top: 16px;"></div>
      `;

      this.bindTypographyHandlers(accPage);
      this.bindTypographyHandlers(clientsPage);

      const accList = document.getElementById('acc-list');
      accPage.items.forEach((acc, idx) => {
        const card = document.createElement('div');
        card.className = 'item-card';
        card.innerHTML = `
          <div class="form-group">
            <label>Accreditation Name</label>
            <input type="text" class="acc-name" value="${this.esc(acc.name || '')}" />
          </div>
          <div class="form-group">
            <label>Code/Badge Text</label>
            <input type="text" class="acc-code" value="${this.esc(acc.code || '')}" />
          </div>
          <div class="form-group">
            <label>Description</label>
            <textarea class="acc-desc">${this.esc(acc.description || '')}</textarea>
          </div>
          <div class="acc-badge-mount"></div>
          <button type="button" class="btn btn-danger" style="width: 100%; margin-top: 10px;">Remove Accreditation</button>
        `;
        accList.appendChild(card);
        
        card.querySelector('.acc-name').addEventListener('input', (e) => { accPage.items[idx].name = e.target.value; });
        card.querySelector('.acc-code').addEventListener('input', (e) => { accPage.items[idx].code = e.target.value; });
        card.querySelector('.acc-desc').addEventListener('input', (e) => { accPage.items[idx].description = e.target.value; });
        
        card.querySelector('.btn-danger').addEventListener('click', () => {
          accPage.items.splice(idx, 1);
          this.renderAccreditationsAndClientsTab();
        });
        
        this.mountImageUploader(
          card.querySelector('.acc-badge-mount'),
          'Upload Badge Image from Device',
          acc.badgeUrl || '',
          (newPath) => { accPage.items[idx].badgeUrl = newPath; }
        );
      });

      document.getElementById('add-acc-btn').addEventListener('click', () => {
        accPage.items.push({
          name: 'New Accreditation',
          code: 'Code',
          description: 'Description of this accreditation',
          badgeUrl: ''
        });
        this.renderAccreditationsAndClientsTab();
      });

      const logosList = document.getElementById('client-logos-list');
      clientsPage.logos.forEach((logo, idx) => {
        const card = document.createElement('div');
        card.className = 'item-card';
        card.innerHTML = `
          <div class="form-group">
            <label>Client Name</label>
            <input type="text" class="cl-name" value="${this.esc(logo.name || '')}" />
          </div>
          <div class="cl-img-mount"></div>
          <button type="button" class="btn btn-danger" style="width: 100%; margin-top: 10px;">Remove Client</button>
        `;
        logosList.appendChild(card);
        
        card.querySelector('.cl-name').addEventListener('input', (e) => { clientsPage.logos[idx].name = e.target.value; });
        
        card.querySelector('.btn-danger').addEventListener('click', () => {
          clientsPage.logos.splice(idx, 1);
          this.renderAccreditationsAndClientsTab();
        });
        
        this.mountImageUploader(
          card.querySelector('.cl-img-mount'),
          'Upload Client Logo from Device',
          logo.logoUrl || '',
          (newPath) => { clientsPage.logos[idx].logoUrl = newPath; }
        );
      });

      document.getElementById('add-client-btn').addEventListener('click', () => {
        clientsPage.logos.push({
          name: 'New Client',
          logoUrl: ''
        });
        this.renderAccreditationsAndClientsTab();
      });
    }

    renderPageTypographySection(page) {
      if (!page.typography) {
        page.typography = {
          headingSize: '2.1rem',
          headingColor: '#0F172A',
          headingAlign: 'left',
          bodySize: '1rem',
          bodyColor: '#1E293B',
          bodyAlign: 'left',
          backgroundColor: '#FFFFFF',
          accentColor: '#D97706'
        };
      }

      return `
        <div class="typography-section">
          <h3>Typography & Color Settings</h3>
          <div class="form-row">
            <div class="form-group">
              <label for="typo-heading-size">Heading Text Size</label>
              <input type="text" class="typo-heading-size" value="${this.esc(page.typography.headingSize || '2.1rem')}" placeholder="e.g., 2.1rem" />
            </div>
            <div class="form-group">
              <label for="typo-heading-color">Heading Text Color</label>
              <input type="color" class="typo-heading-color" value="${this.esc(page.typography.headingColor || '#0F172A')}" />
            </div>
            <div class="form-group">
              <label for="typo-heading-align">Heading Alignment</label>
              <select class="typo-heading-align">
                <option value="left" ${page.typography.headingAlign === 'left' ? 'selected' : ''}>Left</option>
                <option value="center" ${page.typography.headingAlign === 'center' ? 'selected' : ''}>Center</option>
                <option value="right" ${page.typography.headingAlign === 'right' ? 'selected' : ''}>Right</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="typo-body-size">Body Text Size</label>
              <input type="text" class="typo-body-size" value="${this.esc(page.typography.bodySize || '1rem')}" placeholder="e.g., 1rem" />
            </div>
            <div class="form-group">
              <label for="typo-body-color">Body Text Color</label>
              <input type="color" class="typo-body-color" value="${this.esc(page.typography.bodyColor || '#1E293B')}" />
            </div>
            <div class="form-group">
              <label for="typo-body-align">Body Alignment</label>
              <select class="typo-body-align">
                <option value="left" ${page.typography.bodyAlign === 'left' ? 'selected' : ''}>Left</option>
                <option value="center" ${page.typography.bodyAlign === 'center' ? 'selected' : ''}>Center</option>
                <option value="right" ${page.typography.bodyAlign === 'right' ? 'selected' : ''}>Right</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="typo-bg-color">Page Background Color</label>
              <input type="color" class="typo-bg-color" value="${this.esc(page.typography.backgroundColor || '#FFFFFF')}" />
            </div>
            <div class="form-group">
              <label for="typo-accent-color">Accent/Highlight Color</label>
              <input type="color" class="typo-accent-color" value="${this.esc(page.typography.accentColor || '#D97706')}" />
            </div>
          </div>
        </div>
      `;
    }

    bindTypographyHandlers(page) {
      const typoHeadingSize = this.editorMount.querySelector('.typo-heading-size');
      const typoHeadingColor = this.editorMount.querySelector('.typo-heading-color');
      const typoHeadingAlign = this.editorMount.querySelector('.typo-heading-align');
      const typoBodySize = this.editorMount.querySelector('.typo-body-size');
      const typoBodyColor = this.editorMount.querySelector('.typo-body-color');
      const typoBodyAlign = this.editorMount.querySelector('.typo-body-align');
      const typoBgColor = this.editorMount.querySelector('.typo-bg-color');
      const typoAccentColor = this.editorMount.querySelector('.typo-accent-color');

      if (typoHeadingSize) typoHeadingSize.addEventListener('input', (e) => {
        if (!page.typography) page.typography = {};
        page.typography.headingSize = e.target.value;
      });
      if (typoHeadingColor) typoHeadingColor.addEventListener('input', (e) => {
        if (!page.typography) page.typography = {};
        page.typography.headingColor = e.target.value;
      });
      if (typoHeadingAlign) typoHeadingAlign.addEventListener('change', (e) => {
        if (!page.typography) page.typography = {};
        page.typography.headingAlign = e.target.value;
      });
      if (typoBodySize) typoBodySize.addEventListener('input', (e) => {
        if (!page.typography) page.typography = {};
        page.typography.bodySize = e.target.value;
      });
      if (typoBodyColor) typoBodyColor.addEventListener('input', (e) => {
        if (!page.typography) page.typography = {};
        page.typography.bodyColor = e.target.value;
      });
      if (typoBodyAlign) typoBodyAlign.addEventListener('change', (e) => {
        if (!page.typography) page.typography = {};
        page.typography.bodyAlign = e.target.value;
      });
      if (typoBgColor) typoBgColor.addEventListener('input', (e) => {
        if (!page.typography) page.typography = {};
        page.typography.backgroundColor = e.target.value;
      });
      if (typoAccentColor) typoAccentColor.addEventListener('input', (e) => {
        if (!page.typography) page.typography = {};
        page.typography.accentColor = e.target.value;
      });
    }

    renderGalleryTab() {
      const galleryPage = this.draftConfig.pages?.gallery || {};
      if (!galleryPage.media) galleryPage.media = [];
      if (!galleryPage.categories) galleryPage.categories = ['All'];

      this.editorMount.innerHTML = `
        <h2>Gallery & Media Management</h2>
        ${this.renderPageTypographySection(galleryPage)}
        <hr />
        
        <h3>Filter Categories (Pill Buttons)</h3>
        <p style="color: #666; font-size: 0.9rem; margin: 10px 0;">
          These appear as filter buttons in the gallery. First item is always "All".
        </p>
        <div id="categories-list" style="margin-bottom: 20px;"></div>
        <button type="button" class="btn btn-secondary" id="add-category-btn">+ Add Category</button>
        
        <hr />
        
        <h3>Media Items (${galleryPage.media.length})</h3>
        <button type="button" class="btn btn-secondary" id="add-media-btn">+ Add Media Item</button>
        <div id="media-list" style="margin-top: 16px;"></div>
      `;

      this.bindTypographyHandlers(galleryPage);

      // Render categories
      const categoriesList = document.getElementById('categories-list');
      galleryPage.categories.forEach((cat, idx) => {
        const isFirst = idx === 0;
        const card = document.createElement('div');
        card.className = 'item-card';
        card.style.padding = '12px';
        card.innerHTML = `
          <div class="form-row">
            <div class="form-group" style="flex: 1;">
              <label>Category Name</label>
              <input type="text" class="cat-name" value="${this.esc(cat || '')}" ${isFirst ? 'disabled' : ''} />
              ${isFirst ? '<small style="color: #999;">(Always "All" - cannot be changed)</small>' : ''}
            </div>
            ${!isFirst ? `<button type="button" class="btn btn-danger" style="height: 40px; align-self: flex-end; margin-top: 24px;">Remove</button>` : ''}
          </div>
        `;
        categoriesList.appendChild(card);
        
        if (!isFirst) {
          card.querySelector('.cat-name').addEventListener('input', (e) => {
            galleryPage.categories[idx] = e.target.value;
          });
          
          card.querySelector('.btn-danger').addEventListener('click', () => {
            galleryPage.categories.splice(idx, 1);
            this.renderGalleryTab();
          });
        }
      });

      document.getElementById('add-category-btn').addEventListener('click', () => {
        galleryPage.categories.push('New Category');
        this.renderGalleryTab();
      });

      // Render media items
      const mediaList = document.getElementById('media-list');
      galleryPage.media.forEach((media, idx) => {
        const card = document.createElement('div');
        card.className = 'item-card';
        card.innerHTML = `
          <div class="form-row">
            <div class="form-group">
              <label>Media Type</label>
              <select class="media-type">
                <option value="image" ${media.type === 'image' ? 'selected' : ''}>Image</option>
                <option value="video" ${media.type === 'video' ? 'selected' : ''}>Video</option>
                <option value="youtube" ${media.type === 'youtube' ? 'selected' : ''}>YouTube Video</option>
              </select>
            </div>
            <div class="form-group">
              <label>Category</label>
              <select class="media-category">
                ${galleryPage.categories.map(c => `<option value="${this.esc(c)}" ${media.category === c ? 'selected' : ''}>${this.esc(c)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="form-group">
            <label>Title</label>
            <input type="text" class="media-title" value="${this.esc(media.title || '')}" />
          </div>
          <div class="media-file-mount"></div>
          <div class="form-group" style="display: ${media.type === 'youtube' ? 'block' : 'none'};" class="yt-url-group">
            <label>YouTube URL or Video ID</label>
            <input type="text" class="media-yt-url" value="${this.esc(media.src || '')}" placeholder="e.g., https://youtube.com/watch?v=... or video-id" />
          </div>
          <button type="button" class="btn btn-danger" style="width: 100%; margin-top: 10px;">Remove</button>
        `;
        mediaList.appendChild(card);

        const typeSelect = card.querySelector('.media-type');
        const categorySelect = card.querySelector('.media-category');
        const ytUrlGroup = card.querySelector('.yt-url-group');
        const ytUrlInput = card.querySelector('.media-yt-url');

        typeSelect.addEventListener('change', (e) => {
          galleryPage.media[idx].type = e.target.value;
          ytUrlGroup.style.display = e.target.value === 'youtube' ? 'block' : 'none';
        });

        categorySelect.addEventListener('change', (e) => { galleryPage.media[idx].category = e.target.value; });
        card.querySelector('.media-title').addEventListener('input', (e) => { galleryPage.media[idx].title = e.target.value; });
        
        if (ytUrlInput) {
          ytUrlInput.addEventListener('input', (e) => { galleryPage.media[idx].src = e.target.value; });
        }
        card.querySelector('.btn-danger').addEventListener('click', () => {
          galleryPage.media.splice(idx, 1);
          this.renderGalleryTab();
        });

        this.mountImageUploader(
          card.querySelector('.media-file-mount'),
          'Upload Media File from Device',
          media.src || '',
          (newPath) => { galleryPage.media[idx].src = newPath; }
        );
      });

      document.getElementById('add-media-btn').addEventListener('click', () => {
        galleryPage.media.push({
          id: `media-${Date.now()}`,
          type: 'image',
          category: galleryPage.categories[1] || 'Photography',
          title: 'New Media Item',
          src: ''
        });
        this.renderGalleryTab();
      });
    }

    renderAboutTab() {
      const aboutPage = this.draftConfig.pages?.about || {};
      if (!aboutPage.values) aboutPage.values = [];

      this.editorMount.innerHTML = `
        <h2>About Page</h2>
        ${this.renderPageTypographySection(aboutPage)}
        <hr />
        <div class="form-group">
          <label>Mission Statement</label>
          <textarea class="about-mission">${this.esc(aboutPage.mission || '')}</textarea>
        </div>
        <div class="form-group">
          <label>Story</label>
          <textarea class="about-story">${this.esc(aboutPage.story || '')}</textarea>
        </div>
        <hr />
        <h3>Values (${aboutPage.values.length})</h3>
        <button type="button" class="btn btn-secondary" id="add-value-btn">+ Add Value</button>
        <div id="values-list" style="margin-top: 16px;"></div>
      `;

      this.bindTypographyHandlers(aboutPage);

      document.querySelector('.about-mission').addEventListener('input', (e) => { aboutPage.mission = e.target.value; });
      document.querySelector('.about-story').addEventListener('input', (e) => { aboutPage.story = e.target.value; });

      const valuesList = document.getElementById('values-list');
      aboutPage.values.forEach((val, idx) => {
        const card = document.createElement('div');
        card.className = 'item-card';
        card.innerHTML = `
          <div class="form-group">
            <label>Value Title</label>
            <input type="text" class="value-title" value="${this.esc(val.title || '')}" />
          </div>
          <div class="form-group">
            <label>Value Description</label>
            <textarea class="value-desc">${this.esc(val.description || '')}</textarea>
          </div>
          <button type="button" class="btn btn-danger" style="width: 100%; margin-top: 10px;">Remove</button>
        `;
        valuesList.appendChild(card);

        card.querySelector('.value-title').addEventListener('input', (e) => { aboutPage.values[idx].title = e.target.value; });
        card.querySelector('.value-desc').addEventListener('input', (e) => { aboutPage.values[idx].description = e.target.value; });
        card.querySelector('.btn-danger').addEventListener('click', () => {
          aboutPage.values.splice(idx, 1);
          this.renderAboutTab();
        });
      });

      document.getElementById('add-value-btn').addEventListener('click', () => {
        aboutPage.values.push({
          title: 'New Value',
          description: 'Value description'
        });
        this.renderAboutTab();
      });
    }

    renderLegalsTab() {
      const legalsPage = this.draftConfig.pages?.legals || {};
      if (!legalsPage.termsSections) legalsPage.termsSections = [];
      if (!legalsPage.privacySections) legalsPage.privacySections = [];

      this.editorMount.innerHTML = `
        <h2>Legal Notice Page</h2>
        ${this.renderPageTypographySection(legalsPage)}
        <hr />
        <h3>Terms of Service (${legalsPage.termsSections.length} sections)</h3>
        <button type="button" class="btn btn-secondary" id="add-terms-btn">+ Add Terms Section</button>
        <div id="terms-list" style="margin-top: 16px;"></div>
        <hr />
        <h3>Privacy Policy (${legalsPage.privacySections.length} sections)</h3>
        <button type="button" class="btn btn-secondary" id="add-privacy-btn">+ Add Privacy Section</button>
        <div id="privacy-list" style="margin-top: 16px;"></div>
      `;

      this.bindTypographyHandlers(legalsPage);

      const termsList = document.getElementById('terms-list');
      legalsPage.termsSections.forEach((sec, idx) => {
        const card = document.createElement('div');
        card.className = 'item-card';
        card.innerHTML = `
          <div class="form-group">
            <label>Section Heading</label>
            <input type="text" class="terms-heading" value="${this.esc(sec.heading || '')}" />
          </div>
          <div class="form-group">
            <label>Section Body</label>
            <textarea class="terms-body">${this.esc(sec.body || '')}</textarea>
          </div>
          <button type="button" class="btn btn-danger" style="width: 100%; margin-top: 10px;">Remove</button>
        `;
        termsList.appendChild(card);

        card.querySelector('.terms-heading').addEventListener('input', (e) => { legalsPage.termsSections[idx].heading = e.target.value; });
        card.querySelector('.terms-body').addEventListener('input', (e) => { legalsPage.termsSections[idx].body = e.target.value; });
        card.querySelector('.btn-danger').addEventListener('click', () => {
          legalsPage.termsSections.splice(idx, 1);
          this.renderLegalsTab();
        });
      });

      document.getElementById('add-terms-btn').addEventListener('click', () => {
        legalsPage.termsSections.push({
          heading: 'New Section',
          body: 'Section content'
        });
        this.renderLegalsTab();
      });

      const privacyList = document.getElementById('privacy-list');
      legalsPage.privacySections.forEach((sec, idx) => {
        const card = document.createElement('div');
        card.className = 'item-card';
        card.innerHTML = `
          <div class="form-group">
            <label>Section Heading</label>
            <input type="text" class="privacy-heading" value="${this.esc(sec.heading || '')}" />
          </div>
          <div class="form-group">
            <label>Section Body</label>
            <textarea class="privacy-body">${this.esc(sec.body || '')}</textarea>
          </div>
          <button type="button" class="btn btn-danger" style="width: 100%; margin-top: 10px;">Remove</button>
        `;
        privacyList.appendChild(card);

        card.querySelector('.privacy-heading').addEventListener('input', (e) => { legalsPage.privacySections[idx].heading = e.target.value; });
        card.querySelector('.privacy-body').addEventListener('input', (e) => { legalsPage.privacySections[idx].body = e.target.value; });
        card.querySelector('.btn-danger').addEventListener('click', () => {
          legalsPage.privacySections.splice(idx, 1);
          this.renderLegalsTab();
        });
      });

      document.getElementById('add-privacy-btn').addEventListener('click', () => {
        legalsPage.privacySections.push({
          heading: 'New Privacy Section',
          body: 'Privacy policy content'
        });
        this.renderLegalsTab();
      });
    }

    renderRawJsonTab() {
      this.editorMount.innerHTML = `
        <h2>Direct JSON Configuration</h2>
        <div class="form-group">
          <label for="raw-json-editor">Edit file.json directly</label>
          <textarea id="raw-json-editor" style="min-height: 360px; font-family: monospace;">${this.esc(JSON.stringify(this.draftConfig, null, 2))}</textarea>
        </div>
        <button type="button" id="apply-raw-json-btn" class="btn btn-secondary">Apply JSON Changes</button>
      `;

      document.getElementById('apply-raw-json-btn').addEventListener('click', () => {
        try {
          const parsed = JSON.parse(document.getElementById('raw-json-editor').value);
          this.draftConfig = parsed;
          this.updateTopbarTitle();
          this.showBanner(this.adminStatus, 'JSON parsed and applied to draft.', 'success');
        } catch (err) {
          this.showBanner(this.adminStatus, `Invalid JSON: ${err.message}`, 'error');
        }
      });
    }

    mountImageUploader(container, labelText, currentPath, onPathUpdated) {
      if (!container) return;

      container.innerHTML = `
        <div class="form-group">
          <label>${this.esc(labelText)}</label>
          <div class="upload-box">
            <input type="file" accept="image/*" class="device-file-input" />
            <div style="margin-top: 8px;">
              <label style="font-size: 0.8rem; color: var(--muted);">Repository Path</label>
              <input type="text" class="repo-path-input" value="${this.esc(currentPath)}" />
            </div>
            <img src="${this.esc(currentPath)}" alt="Preview" class="upload-preview" style="${currentPath ? '' : 'display:none;'}" onerror="this.style.display='none'" />
          </div>
        </div>
      `;

      const fileInput = container.querySelector('.device-file-input');
      const pathInput = container.querySelector('.repo-path-input');
      const previewImg = container.querySelector('.upload-preview');

      pathInput.addEventListener('input', (e) => {
        const val = e.target.value.trim();
        onPathUpdated(val);
        if (val) {
          previewImg.src = val;
          previewImg.style.display = 'block';
        }
      });

      fileInput.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file || !this.auth) return;

        try {
          this.showBanner(this.adminStatus, `Uploading "${file.name}" to repository...`, 'info');
          const base64Content = await this.fileToBase64(file);
          const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]/g, '-');
          const repoPath = `${UPLOADS_DIR}/${Date.now()}-${safeName}`;

          await this.putFileToGitHub(
            repoPath,
            base64Content,
            `Upload asset ${repoPath} via Admin Panel`
          );

          pathInput.value = repoPath;
          onPathUpdated(repoPath);

          previewImg.src = `data:${file.type || 'image/png'};base64,${base64Content}`;
          previewImg.style.display = 'block';

          this.showBanner(
            this.adminStatus,
            `Uploaded image to "${repoPath}". Click "Save & Push file.json" to save the link.`,
            'success'
          );
        } catch (err) {
          this.showBanner(this.adminStatus, `Image upload failed: ${err.message}`, 'error');
        }
      });
    }

    async publishConfigToGitHub() {
      if (!this.auth || !this.draftConfig) return;

      const btn = document.getElementById('publish-json-btn');
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Pushing...';
      }

      try {
        this.draftConfig.meta = this.draftConfig.meta || {};
        this.draftConfig.meta.lastUpdated = new Date().toISOString();

        const jsonString = JSON.stringify(this.draftConfig, null, 2);
        const base64Json = this.encodeUtf8ToBase64(jsonString);

        // Always fetch the latest SHA from GitHub to handle concurrent edits
        const latestRes = await this.ghRequest(
          `https://api.github.com/repos/${encodeURIComponent(this.auth.owner)}/${encodeURIComponent(this.auth.repo)}/contents/${JSON_FILE_PATH}?ref=${encodeURIComponent(this.auth.branch)}`,
          this.auth.token
        );
        
        if (!latestRes.ok) {
          throw new Error('Failed to fetch current file version from GitHub. Please refresh and try again.');
        }
        
        const latestData = await latestRes.json();
        this.fileSha = latestData.sha;

        const result = await this.putFileToGitHub(
          JSON_FILE_PATH,
          base64Json,
          `Update ${JSON_FILE_PATH} via Admin Panel`,
          this.fileSha,
          3
        );

        this.fileSha = result.content?.sha || this.fileSha;
        window.SiteCore?.clearPreviewConfig?.();
        this.showBanner(this.adminStatus, 'file.json committed to repository successfully.', 'success');
      } catch (err) {
        const errMsg = err.message || 'Unknown error occurred';
        if (errMsg.includes('does not match')) {
          this.showBanner(this.adminStatus, 'File conflict: Multiple edits detected. Retrying...', 'error');
          // Auto-retry after short delay
          setTimeout(() => this.publishConfigToGitHub(), 2000);
        } else {
          this.showBanner(this.adminStatus, `Save failed: ${errMsg}`, 'error');
        }
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = 'Save & Push file.json';
        }
      }
    }

    async putFileToGitHub(path, base64Content, message, existingSha = null, retries = 3) {
      const body = {
        message,
        content: base64Content,
        branch: this.auth.branch
      };
      if (existingSha) {
        body.sha = existingSha;
      }

      const res = await this.ghRequest(
        `https://api.github.com/repos/${encodeURIComponent(this.auth.owner)}/${encodeURIComponent(this.auth.repo)}/contents/${path}`,
        this.auth.token,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        }
      );

      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        const errMsg = errBody.message || `GitHub API error (${res.status})`;
        
        // If SHA mismatch and we have retries left, fetch latest and retry
        if (errMsg.includes('does not match') && retries > 0 && existingSha) {
          try {
            // Wait slightly to let GitHub catch up
            await new Promise(r => setTimeout(r, 500));
            
            const latestRes = await this.ghRequest(
              `https://api.github.com/repos/${encodeURIComponent(this.auth.owner)}/${encodeURIComponent(this.auth.repo)}/contents/${path}?ref=${encodeURIComponent(this.auth.branch)}`,
              this.auth.token
            );
            if (latestRes.ok) {
              const latestData = await latestRes.json();
              const newSha = latestData.sha;
              
              // Only retry if SHA actually changed
              if (newSha !== existingSha) {
                this.fileSha = newSha;
                return this.putFileToGitHub(path, base64Content, message, newSha, retries - 1);
              }
            }
          } catch (_) {
            // Fall through to throw original error
          }
        }
        
        throw new Error(errMsg);
      }

      return res.json();
    }

    ghRequest(url, token, options = {}) {
      return fetch(url, {
        ...options,
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          ...(options.headers || {})
        }
      });
    }

    applyLivePreview() {
      if (!this.draftConfig || !window.SiteCore) return;
      window.SiteCore.setPreviewConfig(this.draftConfig);
      this.showBanner(this.adminStatus, 'Live preview applied to current session.', 'info');
    }

    fileToBase64(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const result = String(reader.result || '');
          const commaIndex = result.indexOf(',');
          resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
        };
        reader.onerror = () => reject(new Error('Could not read selected file.'));
        reader.readAsDataURL(file);
      });
    }

    encodeUtf8ToBase64(str) {
      const bytes = new TextEncoder().encode(str);
      let binary = '';
      for (let i = 0; i < bytes.length; i += 1) {
        binary += String.fromCharCode(bytes[i]);
      }
      return btoa(binary);
    }

    decodeBase64Utf8(base64Str) {
      const clean = String(base64Str || '').replace(/\n/g, '');
      const binary = atob(clean);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new TextDecoder().decode(bytes);
    }

    showBanner(el, msg, type = 'info') {
      if (!el) return;
      el.textContent = msg;
      el.className = `status-banner is-visible ${type}`;
    }

    esc(value) {
      return String(value ?? '')
        .replace(/&/g, '&')
        .replace(/"/g, '"')
        .replace(/</g, '<')
        .replace(/>/g, '>');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    window.AdminPanel = new AdminController();
  });
})();

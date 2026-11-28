# Admin Interface Enhancement Guide

## Overview
The website now supports enhanced styling controls and content management through new data-binding attributes. This guide explains how to leverage these features in the admin panel.

## New Data-Binding Attributes

### 1. Text Color Binding
**Attribute**: `data-bind-color`

Controls the text color of an element dynamically.

```html
<h1 data-bind="pages.home.hero.headline" data-bind-color="colors.headingColor"></h1>
<p data-bind="pages.contact.description" data-bind-color="colors.textPrimary"></p>
```

**Configuration in file.json**:
```json
{
  "colors": {
    "headingColor": "#0F172A",
    "textPrimary": "#1E293B",
    "textMuted": "#64748B"
  }
}
```

**Admin Panel Enhancement**:
- Add color picker input for `colors.headingColor`
- Add color picker input for `colors.textPrimary`
- Add color picker input for `colors.textMuted`
- Preview changes in real-time

### 2. Background Color Binding
**Attribute**: `data-bind-bg-color`

Controls the background color of an element dynamically.

```html
<section data-bind-bg-color="colors.sectionBackground">
  <div class="content">...</div>
</section>
```

**Configuration in file.json**:
```json
{
  "colors": {
    "sectionBackground": "#FFFFFF",
    "altBackground": "#F8FAFC"
  }
}
```

**Admin Panel Enhancement**:
- Add color picker input for `colors.sectionBackground`
- Add color picker input for `colors.altBackground`
- Preview changes with background colors

### 3. Text Alignment Binding
**Attribute**: `data-bind-text-align`

Controls text alignment (left, center, right, justify).

```html
<h2 data-bind="pages.services.title" data-bind-text-align="alignment.sectionTitle"></h2>
<p data-bind="pages.about.bio" data-bind-text-align="alignment.bodyText"></p>
```

**Configuration in file.json**:
```json
{
  "alignment": {
    "sectionTitle": "center",
    "bodyText": "left",
    "footerText": "center"
  }
}
```

**Admin Panel Enhancement**:
- Add dropdown selector for `alignment.sectionTitle`
  - Options: left, center, right, justify
- Add dropdown selector for `alignment.bodyText`
  - Options: left, center, right, justify
- Real-time preview of alignment changes

## Implementation Steps

### Step 1: Add Configuration to file.json

```json
{
  "colors": {
    "primary": "#0F172A",
    "secondary": "#D97706",
    "accentColor": "#38BDF8",
    "headingColor": "#1E293B",
    "textPrimary": "#1E293B",
    "textMuted": "#64748B",
    "backgroundColor": "#FFFFFF",
    "surfaceBackground": "#F8FAFC"
  },
  "alignment": {
    "headings": "center",
    "bodyText": "left",
    "sectionTitles": "center",
    "footerText": "center"
  }
}
```

### Step 2: Add HTML Attributes to Pages

Example - Services Page (services.html):

```html
<section>
  <div class="container">
    <h2 
      data-bind="pages.services.header.title"
      data-bind-color="colors.headingColor"
      data-bind-text-align="alignment.sectionTitles"
    ></h2>
    <p 
      data-bind="pages.services.header.subtitle"
      data-bind-color="colors.textMuted"
      data-bind-text-align="alignment.bodyText"
    ></p>
  </div>
</section>
```

### Step 3: Create Admin Controls

**HTML Form Template**:

```html
<div class="admin-section">
  <h3>Text & Colors</h3>
  
  <div class="form-group">
    <label for="heading-color">Heading Color</label>
    <input 
      type="color" 
      id="heading-color" 
      data-config="colors.headingColor"
    >
  </div>

  <div class="form-group">
    <label for="text-color">Body Text Color</label>
    <input 
      type="color" 
      id="text-color" 
      data-config="colors.textPrimary"
    >
  </div>

  <div class="form-group">
    <label for="alignment-titles">Section Title Alignment</label>
    <select data-config="alignment.sectionTitles">
      <option value="left">Left</option>
      <option value="center">Center</option>
      <option value="right">Right</option>
      <option value="justify">Justify</option>
    </select>
  </div>
</div>
```

### Step 4: JavaScript Handler

```javascript
// Listen for changes on color/alignment inputs
document.querySelectorAll('[data-config]').forEach(input => {
  input.addEventListener('change', (e) => {
    const path = e.target.dataset.config;
    const value = e.target.value;
    
    // Update config in memory
    updateConfig(path, value);
    
    // Apply changes immediately (preview)
    applyBindings();
    
    // Save to sessionStorage for preview
    sessionStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(config));
  });
});

function updateConfig(path, value) {
  const keys = path.split('.');
  let obj = config;
  for (let i = 0; i < keys.length - 1; i++) {
    obj = obj[keys[i]];
  }
  obj[keys[keys.length - 1]] = value;
}

function applyBindings() {
  window.SiteCore.bindDeclarativeElements();
}
```

## Legals Page Management

The Legals page can be fully managed through the admin panel with the following structure:

```json
{
  "pages": {
    "legals": {
      "header": {
        "eyebrow": "Legal Information",
        "title": "Terms & Conditions",
        "subtitle": "Please read our legal notices..."
      },
      "termsTitle": "Terms of Service",
      "privacyTitle": "Privacy Policy",
      "termsSections": [
        {
          "heading": "Acceptance of Terms",
          "body": "By accessing and using this website..."
        }
      ],
      "privacySections": [
        {
          "heading": "Information We Collect",
          "body": "We collect information you provide..."
        }
      ]
    }
  }
}
```

**Admin Form for Legals**:

```html
<div class="admin-tab" id="legals-tab">
  <h3>Legals Page</h3>
  
  <div class="form-group">
    <label>Page Title</label>
    <input 
      type="text" 
      data-config="pages.legals.header.title"
      placeholder="Terms & Conditions"
    >
  </div>

  <div class="form-group">
    <label>Page Subtitle</label>
    <textarea data-config="pages.legals.header.subtitle"></textarea>
  </div>

  <h4>Terms of Service Sections</h4>
  <div id="terms-sections-list">
    <!-- Dynamically render term sections with edit controls -->
  </div>
  <button onclick="addTermsSection()">+ Add Term Section</button>

  <h4>Privacy Policy Sections</h4>
  <div id="privacy-sections-list">
    <!-- Dynamically render privacy sections with edit controls -->
  </div>
  <button onclick="addPrivacySection()">+ Add Privacy Section</button>
</div>
```

## Navigation Management

Control which pages appear in navigation menus:

```json
{
  "navigation": [
    { "id": "home", "label": "Home", "href": "index.html", "visible": true },
    { "id": "services", "label": "Services", "href": "services.html", "visible": true },
    { "id": "projects", "label": "Projects", "href": "projects.html", "visible": true },
    { "id": "gallery", "label": "Gallery", "href": "gallery.html", "visible": true },
    { "id": "about", "label": "About", "href": "about.html", "visible": true },
    { "id": "accreditations", "label": "Accreditations", "href": "accreditations.html", "visible": true },
    { "id": "clients", "label": "Past Clients", "href": "clients.html", "visible": true },
    { "id": "contact", "label": "Contact", "href": "contact.html", "visible": true },
    { "id": "legals", "label": "Legal Notice", "href": "legals.html", "visible": true }
  ],
  "bottomNav": [
    { "id": "services", "label": "Services", "href": "services.html", "visible": true },
    { "id": "projects", "label": "Projects", "href": "projects.html", "visible": true },
    { "id": "about", "label": "About", "href": "about.html", "visible": true },
    { "id": "contact", "label": "Contact", "href": "contact.html", "visible": true }
  ]
}
```

## Recommended Next Steps

1. **Phase 1 - Admin Controls**
   - Add color picker inputs for all defined colors
   - Add text alignment dropdowns
   - Implement real-time preview

2. **Phase 2 - Legals Management**
   - Create CRUD interface for legal sections
   - Add rich text editor for section bodies
   - Preview rendered legals page

3. **Phase 3 - Navigation Control**
   - Manage navigation item visibility
   - Reorder navigation items
   - Manage bottomNav items

4. **Phase 4 - Advanced Styling**
   - Add font family selector
   - Add font size controls
   - Add line height controls
   - Add spacing/margin controls

## Testing Checklist

- [ ] Color pickers save values to file.json
- [ ] Text alignment dropdowns apply to page
- [ ] Real-time preview works without page refresh
- [ ] Changes persist after page reload
- [ ] Legals page content displays correctly
- [ ] Navigation menu shows all visible items
- [ ] Bottom nav only appears on home page
- [ ] Admin panel works on mobile
- [ ] Admin panel works on desktop

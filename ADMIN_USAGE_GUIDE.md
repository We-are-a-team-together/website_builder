# Admin Interface Usage Guide - Latest Updates

## Quick Start for All New Features

### 1. Landing Page - Clearer Video Display
**What Changed**: The landing page video now appears brighter and clearer. YouTube player controls are hidden.

**You'll Notice**:
- Darker overlay is gone (video background much lighter)
- No play/pause button on the hero video
- Video content is fully visible and prominent

**Configuration**: Changes made in `index.html` - no admin configuration needed.

---

### 2. Accreditations Page - Full Management

**Where to Find It**: Admin Panel → Accreditations & Clients tab

**New Capabilities**:

#### Add New Accreditations
```
Click: "+ Add Accreditation" button
Fill in:
  - Accreditation Name
  - Code/Badge Text
  - Description (what this certification means)
  - Upload badge image
Click: Save/Publish
```

#### Edit Accreditations
```
Direct editing in form fields
Changes save automatically to draft
```

#### Delete Accreditations
```
Click: "Remove Accreditation" button on any card
Instantly removed from list
```

#### Manage Clients
```
Similar workflow for client logos:
Click: "+ Add Client Logo"
Fill in: Client name, upload logo
Edit: Client name anytime
Delete: "Remove Client" button
```

#### Page Styling for Accreditations & Clients
```
Typography Settings section appears at top:
- Heading size, color, alignment
- Body size, color, alignment
- Background color (page bg)
- Accent color (button/highlight color)
```

---

### 3. Gallery - YouTube Video Support

**Where to Find It**: Admin Panel → Gallery tab

**How to Add YouTube Videos**:

```
Step 1: Click "+ Add Media Item"

Step 2: Select Media Type
  - Choose "YouTube Video" (new option)
  
Step 3: Enter YouTube URL
  - Full URL: https://youtube.com/watch?v=VIDEO_ID
  - Short URL: https://youtube.com/shorts/VIDEO_ID
  - Shorts: https://youtube.com/watch?v=VIDEO_ID&short=1
  - Just ID: VIDEO_ID
  
Step 4: Add Title & Category
  - Title: "Project Tour 2024"
  - Category: "Office Walk-through"
  
Step 5: Save & Publish
```

**Media Type Options**:
1. **Image** - Upload photos
2. **Video** - Upload from repository (assets/videos/...)
3. **YouTube Video** - Embed YouTube video directly (NEW!)

**Example**: 
```
Type: YouTube Video
Title: "Office Virtual Tour"
Category: "Behind the Scenes"
URL: https://youtube.com/watch?v=abc123xyz
```

---

### 4. Projects Page - Video Support

**Where to Find It**: Admin Panel → Projects tab

**New Video Options Per Project**:

Each project now has three video settings:

#### Video Type: None (Default)
```
Just before/after photos
No video component
```

#### Video Type: YouTube
```
Before & After photos + YouTube video
Perfect for project showcases with video testimony
```

#### Video Type: Repository
```
Before & After photos + Local video file
For videos stored in your repository
```

**How to Add Project Video**:

```
Step 1: Edit a project or create new one
        Fill in: Title, Location, Summary, Before/After photos

Step 2: Select Video Type
        Choose: "YouTube Video"
        
Step 3: Enter YouTube URL
        https://youtube.com/watch?v=VIDEO_ID
        
Step 4: Save & Publish
        Video now displays with project
```

**Example Workflow**:
```
Project: "Commercial Building Renovation"
Location: "Downtown District"
Summary: "Complete façade upgrade with modern glazing"
Before Image: [upload photo]
After Image: [upload photo]
Video Type: YouTube Video
Video URL: https://youtube.com/watch?v=xyz123
```

---

### 5. Contact Page - Complete Management

**Where to Find It**: Admin Panel → Contact & Widget tab

**This Tab Now Controls**:

#### A. Contact Page Styling
```
Typography Settings:
- Heading size & color (blue, red, custom)
- Heading alignment (left, center, right)
- Body text size & color
- Body text alignment
- Page background color (white, cream, etc.)
- Page accent color (orange, blue, etc.)
```

#### B. Page Header
```
Customize what visitors see at top:
- Eyebrow: "Let's Connect" (small text above)
- Title: "Contact Our Team"
- Subtitle: "We'd love to hear from you"
```

#### C. Contact Information
```
Email: enquiries@yourcompany.com
Phone: +44 (0) 123 456 7890
Address: 123 Business Park, London, UK
Hours: Monday-Friday, 9AM-5PM
```

#### D. Enquiry Form Configuration
```
Form Endpoint: https://formsubmit.co/email@domain.com
(where form submissions are sent)

Subject Options: (enter one per line)
  General Enquiry
  Project Discussion
  Service Inquiry
  Partnership Proposal
  Career Interest
```

#### E. Careers Section
```
Enable/Disable: Toggle careers section on/off
Title: "Career Opportunities"
Subtitle: "Join our growing team"

Available Roles: (one per line)
  Project Manager
  Design Specialist
  Operations Coordinator
  Business Development Manager
```

#### F. Floating Contact Widget
```
Show Button: Yes/No toggle

Button Text:
  Label: "Get a Quote"
  Sublabel: "Speak to our team"

Button Behavior:
  Target Link: contact.html
  Position: Bottom Right / Bottom Left
  
Button Colors:
  Background: [Color Picker] - choose button color
  Text: [Color Picker] - choose text color
```

**Complete Example**:
```
Contact Information:
  Email: hello@business.com
  Phone: +1-800-DESIGN
  Address: 456 Innovation Drive, Tech City
  Hours: 9AM - 6PM, Mon-Sat

Enquiry Form:
  Endpoint: https://formsubmit.co/hello@business.com
  Subjects: General, Technical, Sales, HR

Careers:
  Enabled: YES
  Title: "Build Your Career With Us"
  Subtitle: "We're expanding and hiring great people"
  Roles: 
    - UX Designer
    - Frontend Developer
    - Project Manager

Widget:
  Enabled: YES
  Label: "Let's Talk"
  Sublabel: "Get in touch today"
  Position: Bottom Right
  Background Color: #D97706 (orange)
  Text Color: #FFFFFF (white)
```

---

## Color Controls - All Pages

Every page now has these color options in the Typography Settings:

### Background Color
- Controls: Page background color
- Use for: Creating page-specific themes
- Example: 
  - Services page: Light blue background
  - Projects page: Cream background
  - Contact page: White background

### Accent Color
- Controls: Primary highlight color (buttons, borders, accents)
- Use for: Brand consistency
- Example:
  - All pages: Orange (#D97706)
  - Or customize per page

### How to Use
```
Admin Panel → [Any Page Tab]
↓
Typography Settings section at top
↓
Background Color: [Color Picker]
↓
Accent Color: [Color Picker]
↓
Save & Publish
```

---

## Managing Content - Step by Step

### Adding Content
```
1. Navigate to Admin Panel
2. Find the page (Services, Projects, Gallery, etc.)
3. Look for "+ Add [Item]" button (e.g., "+ Add Project")
4. Click button
5. Fill in form fields
6. Upload images if needed
7. Save → Publish to GitHub
8. Content now live on website
```

### Editing Content
```
1. Navigate to Admin Panel
2. Find the page and item to edit
3. Directly edit form fields (changes are live in draft)
4. Upload new images if needed
5. Click Save/Publish
6. Changes live on website
```

### Deleting Content
```
1. Navigate to Admin Panel
2. Find item to delete
3. Click "Remove [Item]" button (red button at bottom of card)
4. Item instantly removed
5. Click Save/Publish
6. Item removed from website
```

### Pages with Full CRUD (Add/Edit/Delete)
- ✅ Services (create new services)
- ✅ Projects (create new projects with videos)
- ✅ Gallery (create media items with YouTube support)
- ✅ Accreditations (create new certifications)
- ✅ Client Logos (add new client references)
- ✅ Careers Roles (manage job listings)

---

## Important Notes

### Publishing Changes
```
Every change must be saved with:
"Publish to GitHub" button at top of admin panel

Changes save to your GitHub repository
They appear on website within seconds
```

### Supported Video Sources

#### YouTube Videos
- Format: `https://youtube.com/watch?v=VIDEO_ID`
- Short videos: `https://youtube.com/shorts/VIDEO_ID`
- Just ID works: `VIDEO_ID` (auto-converts)

#### Repository Videos
- Format: `assets/videos/filename.mp4`
- Must be uploaded to your repository in `/assets/videos/`
- Use this for proprietary/private videos

### Typography Changes
- Heading Size: `2.1rem`, `1.8rem`, `2.5rem`, etc.
- Body Size: `1rem`, `0.95rem`, `1.1rem`, etc.
- Colors: Use color picker or hex codes (`#FFFFFF`, `#000000`)
- Alignment: Left, Center, Right

### Form Configuration
- Form Endpoint: Use FormSubmit.co or your email service
- Subject Options: Help customers categorize their inquiry
- Example endpoint: `https://formsubmit.co/email@company.com`

---

## Troubleshooting

### "My changes didn't appear"
```
Make sure you clicked "Publish to GitHub" button
Wait 5-10 seconds for GitHub to process
Refresh website to see changes
```

### "My video isn't playing"
```
If YouTube:
  - Check URL is correct format
  - Try just using video ID
  - Check video isn't private/restricted

If Repository:
  - Verify file path is correct (case-sensitive)
  - Ensure video file exists in assets/videos/
  - Try different video format if needed
```

### "I deleted something by mistake"
```
Check GitHub repository:
  - View file.json history
  - Restore previous version if needed
  - Or manually re-add the content
```

---

## Support & Help

**All changes are non-destructive** - you can always edit or restore content

**Video Formats Supported**:
- YouTube: All public videos
- Repository: MP4, WebM, Ogg

**Browser Compatibility**:
- Chrome, Firefox, Safari, Edge all supported
- Mobile browsers fully supported

---

## Summary of All Changes

| Feature | Before | After |
|---------|--------|-------|
| Landing Video | Dark overlay | Light overlay, clearer video |
| YouTube Controls | Visible | Hidden |
| Accreditations | View only | Full CRUD (add/edit/delete) |
| Accreditations Colors | None | Full typography control |
| Gallery Videos | Local only | Local + YouTube |
| Projects Videos | None | YouTube or Local |
| Contact Management | 4 fields | 20+ fields (full control) |
| Contact Widget | Basic | Full color customization |
| All Pages | 6 color settings | 8 color settings (+ bg/accent) |

---

**You now have complete control over your website without any coding required!**


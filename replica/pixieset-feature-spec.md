# Pixieset-Style Platform - Feature Specification

## Legal Notice
This document describes features observed from publicly available information about Pixieset (https://www.pixieset.com). This is for educational and planning purposes only. We are describing functionality concepts, not copying code, content, or proprietary assets.

---

## 🎯 Platform Overview

A photographer-focused platform for building online portfolios, galleries, and client proofing systems.

---

## 🔍 Publicly Analyzed Features

### Core Photography Business Features

| Category | Feature | Description | Priority |
|----------|---------|-------------|----------|
| **Portfolio** | Gallery Management | Organize photos into albums/collections | Must |
| | Client Galleries | Password-protected galleries for clients | Must |
| | Watermarks | Apply watermarks to protect images | Must |
| | Image Optimization | Automatic resizing, WebP conversion | Should |
| **Client Proofing** | Photo Selection | Clients can like/favorite images | Must |
| | Comments | Client comments on specific photos | Should |
| | Download Choices | Clients can download selected images | Should |
| | Print Ordering | Integration with print services | Could |
| **Business Tools** | Client Invoices | Generate invoices for sessions | Must |
| | Booking System | Calendar integration for appointments | Must |
| | Contracts | Digital contract signing | Should |
| | Pricing Tiers | Different gallery access levels | Should |
| **Marketing** | SEO Tools | Customizable meta tags, alt text | Must |
| | Social Sharing | Easy sharing to social platforms | Should |
| | Email Marketing | Collect emails, send newsletters | Could |
| | Blog/Content | Built-in blogging for SEO | Should |
| **Branding** | Custom Domain | Use your own domain name | Must |
| | Custom Email | Yourbrand@yourdomain.com | Could |
| | Logo Upload | Custom logo for branding | Must |
| | Color Schemes | Customize color accents | Must |
| **Commerce** | Storefront | Sell products online | Could |
| | Print Lab Integration | Order prints through partners | Could |
| | Digital Downloads | Sell digital files | Should |

---

## 📊 User Personas

### 1. Professional Photographer
- **Needs**: Client proofing, booking, invoicing, portfolio showcase
- **Key Features**: Galleries, proofing tools, calendar integration, contracts

### 2. Boutique Studio
- **Needs**: Brand management, client management, team collaboration
- **Key Features**: Custom domains, multiple users, branded galleries

### 3. Hobbyist / Enthusiast
- **Needs**: Simple portfolio showcase, social sharing
- **Key Features**: Easy setup, beautiful templates, free tier

---

## 🗂 Feature Matrix

### Must-Have Features (Phase 1)

```
Feature ID | Name | Description | Data Model | Priority
---------|------|-------------|------------|----------
F001 | Gallery Creation | Create photo albums | Gallery table, photos join | Must
F002 | Public Portfolio | Share work publicly | Gallery, Photo models | Must
F003 | Private Client Galleries | Password-protected sharing | Gallery, ClientJoin | Must
F004 | Image Upload | Upload multiple photos | Photo, File storage | Must
F005 | Image Processing | Resize, optimize WebP | File processing queue | Must
F006 | Basic Gallery View | Grid/tile display | Frontend component | Must
F007 | Theme Customization | Colors, fonts, logo | Settings model | Must
F008 | Custom Domain | Use own domain | DomainVerification model | Must
F009 | SEO Settings | Meta tags, alt text | GallerySEO model | Must
F010 | Client Invitation | Email invite to view gallery | Invitation model | Must
```

### Should-Have Features (Phase 2)

```
F011 | Client Proofing | Like/favorite selections | UserSelection join | Should
F012 | Comments System | Client comments on photos | Comment model | Should
F013 | Download Selection | ZIP of selected photos | DownloadQueue | Should
F014 | Booking Calendar | Schedule appointments | Event, Calendar model | Should
F015 | Invoice Generation | Create/send invoices | Invoice, LineItem models | Should
F016 | Contract Signing | Digital signatures | Document, Signature model | Should
F017 | Email Collection | Newsletter signup | Subscriber model | Should
F018 | Blog/CMS | Content management | Post model | Should
F019 | Print Lab Integration | Partner integrations | Integration model | Should
```

### Could-Have Features (Phase 3)

```
F020 | Storefront | Sell products | Product, Order models | Could
F021 | Digital Downloads | Sell digital files | DigitalProduct model | Could
F022 | Team Collaboration | Multiple users | Team, Member models | Could
F023 | Email Marketing | Campaigns | Campaign, Email model | Could
F024 | Analytics Dashboard | Usage insights | Analytics model | Could
```

---

## 🗃 Database Schema Design

### Core Tables

```sql
-- Users and Authentication
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT,
  role TEXT NOT NULL DEFAULT 'photographer', -- photographer, client, admin
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Photographer Profiles
CREATE TABLE photographer_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  bio TEXT,
  avatar_url TEXT,
  website TEXT,
  theme_config JSONB, -- colors, fonts, settings
  custom_domain TEXT UNIQUE,
  domain_verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Galleries
CREATE TABLE galleries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  photographer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  is_public BOOLEAN DEFAULT TRUE,
  password_hash TEXT, -- for private galleries
  cover_image_url TEXT,
  theme_override JSONB, -- override global theme
  seo_meta JSONB, -- title, description, keywords
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Photos (references actual files in storage)
CREATE TABLE photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gallery_id UUID NOT NULL REFERENCES galleries(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  file_path TEXT NOT NULL,
  thumbnail_path TEXT,
  width INTEGER,
  height INTEGER,
  size_bytes INTEGER,
  alt_text TEXT,
  caption TEXT,
  metadata JSONB, -- EXIF data
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Gallery Clients (for private galleries)
CREATE TABLE gallery_clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gallery_id UUID NOT NULL REFERENCES galleries(id) ON DELETE CASCADE,
  client_email TEXT NOT NULL,
  invited_by UUID REFERENCES users(id),
  invited_at TIMESTAMPTZ DEFAULT NOW(),
  accepted_at TIMESTAMPTZ,
  UNIQUE(gallery_id, client_email)
);

-- Client Selections (proofing)
CREATE TABLE client_selections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gallery_id UUID NOT NULL REFERENCES galleries(id) ON DELETE CASCADE,
  client_email TEXT NOT NULL,
  photo_id UUID REFERENCES photos(id),
  selected_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(gallery_id, client_email, photo_id)
);

-- Comments
CREATE TABLE comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id UUID NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id),
  client_email TEXT, -- for anonymous clients
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Invoices
CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  photographer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  invoice_number TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'draft', -- draft, sent, paid, overdue
  total_cents INTEGER NOT NULL,
  client_email TEXT,
  items JSONB, -- line items
  due_date DATE,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 🛠 Technologies (Using Existing Stack)

### Frontend
- **Next.js App Router** (already in use)
- **TypeScript** (already in use)
- **Tailwind CSS v4** (already in use)
- **shadcn/ui components** (already in use)
- **Drizzle ORM** (already in use)
- **Better Auth** (already in use)

### Backend/Storage
- **PostgreSQL via Neon** (already in use)
- **Vercel Blob Storage** (for images)
- **Vercel Routes** (API routes)
- **Resend** (email - already considered)
- **Stripe** (payments - already considered)

---

## 🔄 Workflow: From Recon to Rebuild

### Using Replica Skills Pipeline

1. **`/replica-recon https://www.pixieset.com`**
   - Analyze public pages, features, flows
   - Output: `replica/recon.md`, `replica/features.csv`

2. **`/replica-architect`**
   - Plan stack (Next.js, Postgres, Tailwind)
   - Design schema
   - Output: `replica/architecture.md`

3. **`/replica-design`**
   - Extract design tokens
   - Create component specs
   - Output: `replica/design/tokens.json`

4. **`/replica-build`**
   - Build gallery component
   - Build upload flow
   - Build client invitation
   - etc.

5. **`/replica-test`**
   - Write e2e tests
   - Test all flows

6. **`/replica-deploy`**
   - Pre-flight checks
   - Deploy to production
   - Configure custom domains

---

## 📋 Implementation Plan

### Sprint 1: Core Portfolio
- [ ] Gallery CRUD (Create/Read/Update/Delete)
- [ ] Photo upload with processing
- [ ] Public gallery view
- [ ] Theme customization
- [ ] SEO meta fields

### Sprint 2: Client Features
- [ ] Private gallery with password
- [ ] Client invitation system
- [ ] Image selection (proofing)
- [ ] Comment system

### Sprint 3: Business Tools
- [ ] Booking calendar
- [ ] Invoice generation
- [ ] Custom domain setup
- [ ] Contract template system

### Sprint 4: Commerce & Marketing
- [ ] Storefront setup
- [ ] Print lab integrations
- [ ] Email marketing collection
- [ ] Analytics dashboard

---

## 🎨 Design System Integration

### Color Tokens (from globals.css)
- Primary: `#ea580c` (brand color)
- Background: `--background` (white/light mode, dark in dark mode)
- Text: `--foreground` (dark in light, light in dark)
- Muted: `--muted` (background accents)
- Border: `--border`

### Typography
- Font family: `var(--font-sans)`
- Scale from `--font-size-2xs` to `--font-size-6xl`
- Line heights optimized for readability

### Spacing
- 8px baseline spacing system
- Tokens: `--space-1` (0.25rem) through `--space-8` (2rem)

### Components
- Buttons: primary, secondary, ghost, destructive
- Cards: standard, interactive
- Forms: labels, inputs, selects, textareas
- Tables: for admin views

---

## ⚠️ Key Legal/Ethical Considerations

1. **Clean Room Implementation**: Build from specifications, not copied code
2. **No Proprietary Assets**: Don't use logos, trademarks, or copyrighted content
3. **Different Features**: Add unique value, don't just replicate
4. **User Research**: Understand what users actually need vs. what's observed

---

## 📝 Next Steps

1. Set up the `replica/` folder in project root
2. Run `/replica-recon` on publicly available Pixieset pages
3. Create `features.csv` and `recon-map.md`
4. Begin building features one by one using the existing shadcn/ui system
5. Test thoroughly with `/replica-test`
6. Brand as something unique with `/replica-brand`

---

*This document serves as the starting point for implementing a photographer portfolio platform using the skills pipeline.*
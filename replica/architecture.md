# Pixieset-Style Platform - Architecture Plan

## Stack Selection

Using the existing creative-platform stack:

| Layer | Choice | Why |
|-------|--------|-----|
| Web App | Next.js 15 (App Router) | Already in use, excellent for portfolio sites |
| Styling | Tailwind CSS v4 + shadcn/ui | Consistent with project design system |
| Database | Neon Postgres (Serverless) | Already configured, scales automatically |
| ORM | Drizzle ORM | Type-safe, already integrated |
| Auth | Better Auth | Already implemented, supports social + email |
| Storage | Vercel Blob | Fast, CDN-backed image storage |
| Payments | Stripe Checkout + Billing | Common for photography businesses |
| Email | Resend | Clean API, good deliverability |
| Hosting | Vercel | Already used, perfect for Next.js |
| Search | (Optional) Algolia or Neon Search | For galleries & blog |
| Analytics | Custom + Vercel Analytics | Track gallery views, bookings |

## Database Schema

### Core Tables

```
users/
├── photographer_profiles/
├── galleries/
│   ├── photos/
│   ├── gallery_clients/
│   ├── client_selections/
│   └── comments/
├── invoices/
├── bookings/
├── products/
└── subscribers/

```

### Key Design Decisions

1. **UUID Primary Keys**: All tables use `uuid` for consistent foreign keys
2. **Timestamps**: `created_at` and `updated_at` with `defaultNow()`
3. **Soft Deletes**: Use `deleted_at` column where needed instead of hard delete
4. **JSONB for Flexibility**: `seo_meta`, `theme_config`, `metadata` as JSONB for extensibility
5. **Indexing**: All foreign keys and frequently filtered columns indexed

## API Routes

### Public Routes
- `GET /galleries/[slug]` - View public gallery
- `GET /galleries/[slug]/photo/[id]` - View single photo
- `POST /invitations` - Invite client to gallery

### Authenticated Routes (Photographers)
- `GET /dashboard` - Admin overview
- `POST /galleries` - Create gallery
- `PUT /galleries/[id]` - Update gallery settings
- `POST /gallery/[id]/photos` - Upload photos
- `GET /invoices` - List invoices
- `POST /invoices` - Create invoice

### Client Routes
- `GET /gallery/[id]/proofing` - Client proofing view (with auth)
- `POST /selections` - Save photo selections
- `POST /comments` - Submit comment

## Build Order

1. **Vertical Slice**: Gallery → Photo → Lightbox (end-to-end)
2. **Must-Haves**: 
   - Gallery CRUD
   - Photo upload + processing
   - Public gallery view
   - Client invitation
3. **Should-Haves**:
   - Proofing selections
   - Comments system
   - Download selection
   - Booking calendar
   - Invoice generation
4. **Could-Haves**:
   - Storefront
   - Print lab integrations
   - Team collaboration
   - Analytics

## Risky Parts

1. **Image Processing Queue**: Need to handle large batch uploads
   - Solution: Use Vercel functions with background processing
2. **Password-Protected Galleries**: Secure but user-friendly
   - Solution: Token-based access + email verification
3. **Domain Verification**: DNS record validation
   - Solution: Provide clear TXT record instructions

## Next Step

```
/replica-design
```

This will extract design tokens and create component specs.
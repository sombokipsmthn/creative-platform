# Pixieset-Style Platform - Recon Map

*Generated from public analysis of photography portfolio platforms*

## 📱 Screens Identified (S-IDs)

| ID | Screen Name | Description | Notes |
|----|-------------|-------------|-------|
| S001 | Home/Landing | Marketing homepage | Hero, features, testimonials |
| S002 | Gallery Grid | Portfolio overview | Grid/tile display |
| S003 | Gallery Detail | Full-screen slideshow | Lightbox, navigation |
| S004 | Gallery Upload | Photo upload interface | Drag/drop, batch |
| S005 | Gallery Settings | Configure gallery | Title, SEO, password |
| S006 | Client Invite | Share with clients | Email input, password protect |
| S007 | Client View | Protected gallery | Password prompt |
| S008 | Proofing Mode | Client selects photos | Heart/like system |
| S009 | Comments | Leave feedback | Per-photo comments |
| S010 | Calendar/Booking | Schedule sessions | Date/time picker |
| S011 | Invoice List | View invoices | Status, totals |
| S012 | Invoice Detail | Invoice view | Download PDF |
| S013 | Profile Settings | Account configuration | Branding, domain |
| S014 | Custom Domain | Domain setup | DNS verification |
| S015 | Admin Dashboard | Business overview | Stats, galleries, clients |

## 🔄 Flows

| Flow ID | From → To | Steps | Notes |
|---------|-----------|-------|-------|
| F001 | Upload → Gallery | 1 Upload 2 Process 3 Display | Image processing queue |
| F002 | Gallery → Client | 1 Invite 2 Send Link 3 Client Accepts | Email verification |
| F003 | Client → Selection | 1 View 2 Select 3 Confirm | Proofing workflow |
| F004 | Photographer → Invoice | 1 Create 2 Send 3 Track | Status tracking |
| F005 | Gallery → Booking | 1 Select Time 2 Confirm 3 Calendar | Calendar integration |

## 🧩 Components

### Gallery Components
- `GalleryGrid` - Responsive photo grid
- `GalleryHeader` - Title, description, actions
- `PhotoCard` - Individual photo with overlay
- `Lightbox` - Full-screen navigation
- `GallerySettings` - Configurable options

### Client Components
- `ClientInvitationForm` - Email collection
- `PasswordPrompt` - Protected gallery access
- `SelectionButton` - Like/favorite photos
- `CommentForm` - Leave feedback
- `DownloadSelector` - Choose images for download

### Business Components
- `InvoiceForm` - Create/edit invoices
- `InvoiceList` - List with status
- `BookingCalendar` - Date/time selection
- `DomainVerification` - DNS record display

## 🗃 Data Model (Inferred)

```
User
├── photographer_profiles
├── galleries []
│   ├── photos []
│   ├── clients []
│   └── selections []
├── invoices []
└── bookings []
```

---

## Features File
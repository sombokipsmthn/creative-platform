import {
  pgTable,
  text,
  timestamp,
  uuid,
  integer,
  boolean,
  bigint,
  unique,
  jsonb,
  index,
} from "drizzle-orm/pg-core";

export const r2UsageCounters = pgTable("r2_usage_counters", {
  key: text("key").primaryKey(),
  used: bigint("used", { mode: "number" }).notNull(),
});

export const r2StoredObjects = pgTable("r2_stored_objects", {
  key: text("key").primaryKey(),
  bytes: bigint("bytes", { mode: "number" }).notNull(),
});

export const users = pgTable("users", {
  id: text("id").primaryKey().$defaultFn(() => crypto.randomUUID()),
  authUserId: text("auth_user_id").unique(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  emailVerified: boolean("email_verified").default(false).notNull(),
  image: text("image"),
  handle: text("handle").unique(),
  onboardingStatus: text("onboarding_status").default("incomplete").notNull(),
  onboardingStep: integer("onboarding_step").default(1).notNull(),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
}, (table) => ({
  emailIdx: index("user_email_idx").on(table.email),
  authUserIdIdx: index("user_auth_user_id_idx").on(table.authUserId),
  emailVerifiedIdx: index("user_email_verified_idx").on(table.emailVerified),
  createdAtIdx: index("user_created_at_idx").on(table.createdAt),
}));

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  userIdx: index("sessions_user_id_idx").on(table.userId),
  tokenIdx: index("sessions_token_idx").on(table.token),
}));

export const accounts = pgTable("accounts", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  userIdx: index("accounts_user_id_idx").on(table.userId),
  providerIdx: index("accounts_provider_id_idx").on(table.providerId),
  providerAccountIdx: unique("accounts_provider_account_unique").on(table.providerId, table.accountId),
}));

export const verifications = pgTable("verifications", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  identifierIdx: index("verifications_identifier_idx").on(table.identifier),
}));

export const passkeys = pgTable("passkeys", {
  id: text("id").primaryKey(),
  name: text("name"),
  publicKey: text("public_key").notNull(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  credentialID: text("credential_id").notNull().unique(),
  counter: integer("counter").notNull(),
  deviceType: text("device_type").notNull(),
  backedUp: boolean("backed_up").notNull(),
  transports: text("transports"),
  aaguid: text("aaguid"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  userIdx: index("passkeys_user_id_idx").on(table.userId),
  credentialIdx: index("passkeys_credential_id_idx").on(table.credentialID),
}));
export const creatorProfiles = pgTable("creator_profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  bio: text("bio"),
  avatarUrl: text("avatar_url"),
  website: text("website"),
  location: text("location"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const creatorServices = pgTable("creator_services", {
  id: uuid("id").defaultRandom().primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category"),
  defaultRate: integer("default_rate").default(0).notNull(),
  currency: text("currency").default("KES").notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()});

export const creatorBusinessProfiles = pgTable("creator_business_profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  businessName: text("business_name"),
  phone: text("phone"),
  kraPin: text("kra_pin"),
  vatRegistered: boolean("vat_registered").default(false).notNull(),
  vatNumber: text("vat_number"),
  currency: text("currency").default("KES").notNull(),
  depositPercentage: integer("deposit_percentage").default(50).notNull(),
  whtRate: integer("wht_rate").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()});

export const clients = pgTable("clients", {
  id: text("id").primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  company: text("company"),
  email: text("email"),
  phone: text("phone"),
  website: text("website"),
  location: text("location"),
  notes: text("notes"),
  status: text("status").default("active").notNull(),
  feedbackStatus: text("feedback_status").default("AWAITING_FEEDBACK").notNull(),
  contractStatus: text("contract_status").default("NOT_SENT").notNull(),
  etimsInvoiceStatus: text("etims_invoice_status").default("NOT_SENT").notNull(),
  taxCertificateStatus: text("tax_certificate_status").default("NOT_RECEIVED").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()});

export const projects = pgTable("projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  clientId: text("client_id").references(() => clients.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  shortDescription: text("short_description"),
  slug: text("slug").unique(),
  category: text("category"),
  year: text("year"),
  location: text("location"),
  services: jsonb("services").default([]).notNull(),
  disciplines: jsonb("disciplines").default([]).notNull(),
  collaborators: jsonb("collaborators").default([]).notNull(),
  role: text("role"),
  scopeOfWork: text("scope_of_work"),
  deliverables: text("deliverables"),
  totalAmount: integer("total_amount"),
  currency: text("currency").default("KES"),
  paymentTerms: text("payment_terms"),
  revisionsPolicy: text("revisions_policy"),
  licensingTerms: text("licensing_terms"),
  noticePeriod: text("notice_period"),
  storyOverview: text("story_overview"),
  storyChallenge: text("story_challenge"),
  storyApproach: text("story_approach"),
  storyOutcome: text("story_outcome"),
  storyCredits: text("story_credits"),
  status: text("status").default("draft").notNull(),
  visibility: text("visibility").default("private").notNull(),
  featured: boolean("featured").default(false).notNull(),
  coverMediaId: uuid("cover_media_id"),
  startDate: timestamp("start_date"),
  endDate: timestamp("end_date"),
  publishedAt: timestamp("published_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()},
  (table) => ({
    creatorIdx: index("projects_creator_id_idx").on(table.creatorId),
    clientIdx: index("projects_client_id_idx").on(table.clientId),
    slugIdx: index("projects_slug_idx").on(table.slug),
    featuredIdx: index("projects_featured_idx").on(table.featured),
    publishedIdx: index("projects_published_at_idx").on(table.publishedAt),
    visibilityIdx: index("projects_visibility_idx").on(table.visibility),
  }));

export const projectMedia = pgTable("project_media", {
  id: uuid("id").defaultRandom().primaryKey(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  originalUrl: text("original_url").notNull(),
  displayUrl: text("display_url").notNull(),
  thumbnailUrl: text("thumbnail_url").notNull(),
  storagePath: text("storage_path"),
  originalPath: text("original_path"),
  displayPath: text("display_path"),
  thumbnailPath: text("thumbnail_path"),
  watermarkPath: text("watermark_path"),
  processingStatus: text("processing_status").default("ready").notNull(),
  processingError: text("processing_error"),
  mimeType: text("mime_type"),
  fileSize: bigint("file_size", { mode: "number" }),
  width: integer("width"),
  height: integer("height"),
  altText: text("alt_text"),
  caption: text("caption"),
  sortOrder: integer("sort_order").default(0).notNull(),
  isHidden: boolean("is_hidden").default(false).notNull(),
  isCover: boolean("is_cover").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()},
  (table) => ({
    projectIdx: index("project_media_project_id_idx").on(table.projectId),
    creatorIdx: index("project_media_creator_id_idx").on(table.creatorId),
    projectSortIdx: index("project_media_project_sort_idx").on(table.projectId, table.sortOrder),
  }));

export const quotes = pgTable("quotes", {
  id: uuid("id").defaultRandom().primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  clientId: text("client_id").references(() => clients.id, { onDelete: "cascade" }),
  projectName: text("project_name"),
  title: text("title").notNull(),
  status: text("status").default("draft").notNull(),
  subtotal: integer("subtotal").default(0).notNull(),
  discountType: text("discount_type").default("none").notNull(),
  discountValue: integer("discount_value").default(0).notNull(),
  discountAmount: integer("discount_amount").default(0).notNull(),
  tax: integer("tax").default(0).notNull(),
  total: integer("total").default(0).notNull(),
  currency: text("currency").default("KES").notNull(),
  paymentTerms: text("payment_terms"),
  validUntil: timestamp("valid_until"),
  quoteNumber: text("quote_number"),
  productionDays: integer("production_days").default(1),
  location: text("location"),
  clientContact: text("client_contact"),
  depositPercentage: integer("deposit_percentage").default(50),
  notes: text("notes"),
  invoiceId: uuid("invoice_id"),
  version: integer("version").default(1).notNull(),
  archivedAt: timestamp("archived_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()});

export const invoices = pgTable("invoices", {
  id: uuid("id").defaultRandom().primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  clientId: text("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  quoteId: uuid("quote_id").references(() => quotes.id, { onDelete: "set null" }),
  invoiceNumber: text("invoice_number").notNull().unique(),
  title: text("title").default("Invoice").notNull(),
  status: text("status").default("draft").notNull(),
  issueDate: timestamp("issue_date").defaultNow().notNull(),
  dueDate: timestamp("due_date"),
  notes: text("notes"),
  subtotal: integer("subtotal").default(0).notNull(),
  tax: integer("tax").default(0).notNull(),
  total: integer("total").default(0).notNull(),
  currency: text("currency").default("USD").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()});

export const invoiceItems = pgTable("invoice_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  invoiceId: uuid("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  quantity: integer("quantity").default(1).notNull(),
  unitPrice: integer("unit_price").default(0).notNull(),
  amount: integer("amount").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()});

export const studioEvents = pgTable("studio_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  clientId: text("client_id").references(() => clients.id, { onDelete: "set null" }),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  description: text("description"),
  eventType: text("event_type").default("client_event").notNull(),
  status: text("status").default("planned").notNull(),
  startsAt: timestamp("starts_at").notNull(),
  endsAt: timestamp("ends_at"),
  allDay: boolean("all_day").default(false).notNull(),
  location: text("location"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  creatorIdx: index("studio_events_creator_id_idx").on(table.creatorId),
  clientIdx: index("studio_events_client_id_idx").on(table.clientId),
  projectIdx: index("studio_events_project_id_idx").on(table.projectId),
  startsAtIdx: index("studio_events_starts_at_idx").on(table.startsAt),
}));

export const payments = pgTable("payments", {
  id: uuid("id").defaultRandom().primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  clientId: text("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  invoiceId: uuid("invoice_id").references(() => invoices.id, { onDelete: "set null" }),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
  reference: text("reference").notNull().unique(),
  amount: integer("amount").notNull(),
  currency: text("currency").notNull(),
  method: text("method").notNull(),
  origin: text("origin").default("manual").notNull(),
  status: text("status").default("pending_verification").notNull(),
  paidAt: timestamp("paid_at").notNull(),
  confirmedAt: timestamp("confirmed_at"),
  confirmedBy: text("confirmed_by").references(() => users.id, { onDelete: "set null" }),
  transactionReference: text("transaction_reference"),
  evidenceReference: text("evidence_reference"),
  notes: text("notes"),
  reversalReason: text("reversal_reason"),
  relatedPaymentId: uuid("related_payment_id"),
  providerName: text("provider_name"),
  externalTransactionId: text("external_transaction_id"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  creatorIdx: index("payments_creator_id_idx").on(table.creatorId),
  invoiceIdx: index("payments_invoice_id_idx").on(table.invoiceId),
  clientIdx: index("payments_client_id_idx").on(table.clientId),
  projectIdx: index("payments_project_id_idx").on(table.projectId),
  statusIdx: index("payments_status_idx").on(table.status),
  paidAtIdx: index("payments_paid_at_idx").on(table.paidAt),
}));

export const paymentSchedules = pgTable("payment_schedules", {
  id: uuid("id").defaultRandom().primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  clientId: text("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  invoiceId: uuid("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
  label: text("label").notNull(),
  amount: integer("amount").notNull(),
  currency: text("currency").notNull(),
  dueDate: timestamp("due_date").notNull(),
  milestone: text("milestone"),
  status: text("status").default("scheduled").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  creatorIdx: index("payment_schedules_creator_id_idx").on(table.creatorId),
  invoiceIdx: index("payment_schedules_invoice_id_idx").on(table.invoiceId),
  dueDateIdx: index("payment_schedules_due_date_idx").on(table.dueDate),
}));

export const paymentTermAmendments = pgTable("payment_term_amendments", {
  id: uuid("id").defaultRandom().primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  invoiceId: uuid("invoice_id").notNull().references(() => invoices.id, { onDelete: "cascade" }),
  previousTerms: text("previous_terms"),
  newTerms: text("new_terms").notNull(),
  agreementDate: timestamp("agreement_date").notNull(),
  evidenceReference: text("evidence_reference"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  creatorIdx: index("payment_term_amendments_creator_id_idx").on(table.creatorId),
  invoiceIdx: index("payment_term_amendments_invoice_id_idx").on(table.invoiceId),
}));

export const paymentAuditEvents = pgTable("payment_audit_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  paymentId: uuid("payment_id").notNull().references(() => payments.id, { onDelete: "cascade" }),
  eventType: text("event_type").notNull(),
  actorId: text("actor_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  metadata: jsonb("metadata").default({}).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  paymentIdx: index("payment_audit_events_payment_id_idx").on(table.paymentId),
  creatorIdx: index("payment_audit_events_creator_id_idx").on(table.creatorId),
}));

export const equipment = pgTable("equipment", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  dailyRate: integer("daily_rate").notNull(),
  category: text("category").notNull(),
  subcategory: text("subcategory"),
  brand: text("brand"),
  specs: text("specs"),
  imageUrl: text("image_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()});

export const expenses = pgTable("expenses", {
  id: uuid("id").defaultRandom().primaryKey(), creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }), projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }), description: text("description").notNull(), supplier: text("supplier"), category: text("category").notNull(), amount: integer("amount").notNull(), currency: text("currency").default("KES").notNull(), expenseDate: timestamp("expense_date").notNull(), paymentMethod: text("payment_method"), taxAmount: integer("tax_amount").default(0).notNull(), notes: text("notes"), createdAt: timestamp("created_at").defaultNow().notNull(), updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({ creatorIdx: index("expenses_creator_id_idx").on(table.creatorId), projectIdx: index("expenses_project_id_idx").on(table.projectId), dateIdx: index("expenses_expense_date_idx").on(table.expenseDate) }));


export const calendarEvents = pgTable("calendar_events", {
  id: uuid("id").defaultRandom().primaryKey(), creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }), clientId: text("client_id").references(() => clients.id, { onDelete: "set null" }), projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }), title: text("title").notNull(), description: text("description"), startDate: timestamp("start_date").notNull(), endDate: timestamp("end_date").notNull(), location: text("location"), eventType: text("event_type").default("appointment").notNull(), createdAt: timestamp("created_at").defaultNow().notNull(), updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({ creatorIdx: index("calendar_events_creator_id_idx").on(table.creatorId), startIdx: index("calendar_events_start_date_idx").on(table.startDate) }));

export const quoteItems = pgTable("quote_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  quoteId: uuid("quote_id").notNull().references(() => quotes.id, { onDelete: "cascade" }),
  category: text("category").notNull(),
  description: text("description").notNull(),
  quantity: integer("quantity").default(1).notNull(),
  unit: text("unit").default("unit").notNull(),
  rate: integer("rate").default(0).notNull(),
  amount: integer("amount").default(0).notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow().notNull()});

export const galleries = pgTable("galleries", {
  id: uuid("id").defaultRandom().primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  clientId: text("client_id").references(() => clients.id, { onDelete: "set null" }),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  description: text("description"),
  category: text("category"),
  slug: text("slug").notNull().unique(),
  accessPin: text("access_pin"),
  status: text("status").default("draft").notNull(),
  coverPhotoId: uuid("cover_photo_id"), // FK to gallery_photos.id enforced at DB level (circular ref)
  allowDownloads: boolean("allow_downloads").default(true).notNull(),
  allowFavorites: boolean("allow_favorites").default(true).notNull(),
  allowSelections: boolean("allow_selections").default(true).notNull(),
  focal_point: jsonb("focal_point").default("{}"),
  expiresAt: timestamp("expires_at"),
  expiryBehavior: text("expiry_behavior").default("hide").notNull(),
  publishedAt: timestamp("published_at"),
  portfolioPublishMode: text("portfolio_publish_mode").default("none").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()},
  (table) => ({
    creatorIdx: index("galleries_creator_id_idx").on(table.creatorId),
    clientIdx: index("galleries_client_id_idx").on(table.clientId),
    projectIdx: index("galleries_project_id_idx").on(table.projectId),
    slugIdx: index("galleries_slug_idx").on(table.slug),
  }));

export const galleryCollections = pgTable("gallery_collections", {
  id: uuid("id").defaultRandom().primaryKey(),
  galleryId: uuid("gallery_id").notNull().references(() => galleries.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  portfolioSelection: text("portfolio_selection").default("inherit").notNull(),
  clientVisibility: text("client_visibility").default("all").notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()},
  (table) => ({
    galleryIdx: index("gallery_collections_gallery_id_idx").on(table.galleryId),
  }));

export const galleryPhotos = pgTable("gallery_photos", {
  id: uuid("id").defaultRandom().primaryKey(),
  galleryId: uuid("gallery_id").notNull().references(() => galleries.id, { onDelete: "cascade" }),
  collectionId: uuid("collection_id").references(() => galleryCollections.id, { onDelete: "set null" }),
  filename: text("filename").notNull(),
  originalUrl: text("original_url").notNull(),
  displayUrl: text("display_url").notNull(),
  thumbnailUrl: text("thumbnail_url").notNull(),
  storagePath: text("storage_path"),
  originalPath: text("original_path"),
  displayPath: text("display_path"),
  thumbnailPath: text("thumbnail_path"),
  watermarkPath: text("watermark_path"),
  processingStatus: text("processing_status").default("ready").notNull(),
  processingError: text("processing_error"),
  mimeType: text("mime_type"),
  fileSize: bigint("file_size", { mode: "number" }),
  width: integer("width"),
  height: integer("height"),
  captureDate: timestamp("capture_date"),
  sortOrder: integer("sort_order").default(0).notNull(),
  isHidden: boolean("is_hidden").default(false).notNull(),
  portfolioSelection: text("portfolio_selection").default("inherit").notNull(),
  isFavorite: boolean("is_favorite").default(false).notNull(),
  isSelected: boolean("is_selected").default(false).notNull(),
  isCover: boolean("is_cover").default(false).notNull(),
  altText: text("alt_text").default(""),
  caption: text("caption").default(""),
  downloadCount: integer("download_count").default(0).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()},
  (table) => ({
    galleryIdx: index("gallery_photos_gallery_id_idx").on(table.galleryId),
    collectionIdx: index("gallery_photos_collection_id_idx").on(table.collectionId),
    galleryCollectionSortIdx: index("gallery_photos_gallery_collection_sort_idx").on(table.galleryId, table.collectionId, table.sortOrder),
  }));

export const galleryThemes = pgTable("gallery_themes", {
  id: uuid("id").defaultRandom().primaryKey(),
  galleryId: uuid("gallery_id").notNull().unique().references(() => galleries.id, { onDelete: "cascade" }),
  name: text("name").default("Default").notNull(),
  type: text("type").default("preset").notNull(),
  layout: text("layout").default("small_columns").notNull(),
  accentColor: text("accent_color").default("#000000").notNull(),
  backgroundColor: text("background_color").default("#ffffff").notNull(),
  textColor: text("text_color").default("#000000").notNull(),
  borderRadius: integer("border_radius").default(0).notNull(),
  showTitle: boolean("show_title").default(true).notNull(),
  showDescription: boolean("show_description").default(true).notNull(),
  showCollections: boolean("show_collections").default(true).notNull(),
  showLogo: boolean("show_logo").default(true).notNull(),
  masonryColumns: integer("masonry_columns").default(4).notNull(),
  aspectRatio: text("aspect_ratio").default("auto").notNull(),
  fontFamily: text("font_family").default("sans").notNull(),
  coverStyle: text("cover_style").default("full_image").notNull(),
  coverFocalX: integer("cover_focal_x").default(50).notNull(),
  coverFocalY: integer("cover_focal_y").default(50).notNull(),
  coverOverlayOpacity: integer("cover_overlay_opacity").default(25).notNull(),
  gridStyle: text("grid_style").default("masonry").notNull(),
  thumbnailSize: text("thumbnail_size").default("regular").notNull(),
  gridSpacing: text("grid_spacing").default("regular").notNull(),
  navigationStyle: text("navigation_style").default("icons-and-text").notNull(),
  // New layout & design configuration
  imageLayout: text("image_layout").default("small_columns").notNull(), // small_columns, small_rows, large_rows
  imageOrientation: text("image_orientation").default("balanced").notNull(), // portrait, landscape, balanced
  imageSizing: text("image_sizing").default("medium").notNull(), // small, medium, large
  galleryWidth: text("gallery_width").default("focused").notNull(), // focused, wide, full
  coverComposition: text("cover_composition").default("full_image").notNull(), // full_image, framed, split, offset, centered, minimal, label, editorial
  coverImageId: uuid("cover_image_id"), // FK to gallery_photos.id
  companionCoverImageId: uuid("companion_cover_image_id"), // Optional second image for Diptych
  customCSS: text("custom_css"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()});

export const galleryAccessSessions = pgTable("gallery_access_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  galleryId: uuid("gallery_id").notNull().references(() => galleries.id, { onDelete: "cascade" }),
  clientId: text("client_id").references(() => clients.id, { onDelete: "set null" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  lastSeenAt: timestamp("last_seen_at").defaultNow().notNull()},
  (table) => ({
    galleryIdx: index("gallery_access_sessions_gallery_idx").on(table.galleryId),
  }));

export const galleryAccessAttempts = pgTable("gallery_access_attempts", {
  id: uuid("id").defaultRandom().primaryKey(),
  galleryId: uuid("gallery_id").notNull().references(() => galleries.id, { onDelete: "cascade" }),
  ipAddress: text("ip_address").notNull(),
  attemptCount: integer("attempt_count").default(0).notNull(),
  lastAttemptAt: timestamp("last_attempt_at").defaultNow().notNull(),
  lockoutUntil: timestamp("lockout_until")}, (table) => ({
  galleryIpIdx: unique().on(table.galleryId, table.ipAddress)}));

export const galleryPhotoActions = pgTable("gallery_photo_actions", {
  id: uuid("id").defaultRandom().primaryKey(),
  sessionId: uuid("session_id").notNull().references(() => galleryAccessSessions.id, { onDelete: "cascade" }),
  galleryId: uuid("gallery_id").notNull().references(() => galleries.id, { onDelete: "cascade" }),
  photoId: uuid("photo_id").notNull().references(() => galleryPhotos.id, { onDelete: "cascade" }),
  isFavorite: boolean("is_favorite").default(false).notNull(),
  isSelected: boolean("is_selected").default(false).notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()},
  (table) => ({
    sessionPhotoUnique: unique("gallery_photo_actions_session_photo_unique").on(table.sessionId, table.photoId),
    galleryIdx: index("gallery_photo_actions_gallery_idx").on(table.galleryId),
    photoIdx: index("gallery_photo_actions_photo_idx").on(table.photoId),
  }));

export const galleryComments = pgTable("gallery_comments", {
  id: uuid("id").defaultRandom().primaryKey(),
  galleryId: uuid("gallery_id").notNull().references(() => galleries.id, { onDelete: "cascade" }),
  photoId: uuid("photo_id").notNull().references(() => galleryPhotos.id, { onDelete: "cascade" }),
  sessionId: uuid("session_id").references(() => galleryAccessSessions.id, { onDelete: "set null" }),
  authorType: text("author_type").default("client").notNull(),
  authorName: text("author_name").default("Client").notNull(),
  body: text("body").notNull(),
  resolvedAt: timestamp("resolved_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()},
  (table) => ({
    photoCreatedIdx: index("gallery_comments_photo_created_idx").on(table.photoId, table.createdAt),
  }));

export const galleryActivity = pgTable("gallery_activity", {
  id: uuid("id").defaultRandom().primaryKey(),
  galleryId: uuid("gallery_id").notNull().references(() => galleries.id, { onDelete: "cascade" }),
  sessionId: uuid("session_id").references(() => galleryAccessSessions.id, { onDelete: "set null" }),
  photoId: uuid("photo_id").references(() => galleryPhotos.id, { onDelete: "set null" }),
  collectionId: uuid("collection_id").references(() => galleryCollections.id, { onDelete: "set null" }),
  eventType: text("event_type").notNull(),
  clientName: text("client_name"),
  metadata: jsonb("metadata").default({}),
  createdAt: timestamp("created_at").defaultNow().notNull()});

export const galleryApprovals = pgTable("gallery_approvals", {
  id: uuid("id").defaultRandom().primaryKey(),
  galleryId: uuid("gallery_id").notNull().unique().references(() => galleries.id, { onDelete: "cascade" }),
  clientId: text("client_id").references(() => clients.id, { onDelete: "set null" }),
  status: text("status").default("pending").notNull(),
  requestedAt: timestamp("requested_at"),
  respondedAt: timestamp("responded_at"),
  responseNote: text("response_note"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()});

export const galleryWatermarks = pgTable("gallery_watermarks", {
  id: uuid("id").defaultRandom().primaryKey(),
  galleryId: uuid("gallery_id").notNull().unique().references(() => galleries.id, { onDelete: "cascade" }),
  enabled: boolean("enabled").default(true).notNull(),
  type: text("type").default("text").notNull(),
  text: text("text").default("KIPSMTHN").notNull(),
  position: text("position").default("bottom-right").notNull(),
  opacity: integer("opacity").default(55).notNull(),
  fontSize: integer("font_size").default(42).notNull(),
  imageUrl: text("image_url"),
  imagePath: text("image_path"),
  imageFilename: text("image_filename"),
  imageMimeType: text("image_mime_type"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()});

export const galleryWatermarkPresets = pgTable("gallery_watermark_presets", {
  id: uuid("id").defaultRandom().primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  enabled: boolean("enabled").default(true).notNull(),
  type: text("type").default("text").notNull(),
  text: text("text").default("KIPSMTHN").notNull(),
  position: text("position").default("bottom-right").notNull(),
  opacity: integer("opacity").default(55).notNull(),
  fontSize: integer("font_size").default(42).notNull(),
  imageUrl: text("image_url"),
  imagePath: text("image_path"),
  imageFilename: text("image_filename"),
  imageMimeType: text("image_mime_type"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  creatorNameUnique: unique("gallery_watermark_presets_creator_name_key").on(table.creatorId, table.name),
  creatorIdx: index("gallery_watermark_presets_creator_idx").on(table.creatorId),
}));

export const galleryDownloadPresets = pgTable("gallery_download_presets", {
  id: uuid("id").defaultRandom().primaryKey(),
  galleryId: uuid("gallery_id").notNull().references(() => galleries.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  variant: text("variant").default("display").notNull(),
  maxWidth: integer("max_width"),
  quality: integer("quality").default(90).notNull(),
  format: text("format").default("jpg").notNull(),
  includeWatermark: boolean("include_watermark").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()},
  (table) => ({
    galleryIdx: index("gallery_download_presets_gallery_idx").on(table.galleryId),
  }));

export const galleryDownloads = pgTable("gallery_downloads", {
  id: uuid("id").defaultRandom().primaryKey(),
  galleryId: uuid("gallery_id").notNull().references(() => galleries.id, { onDelete: "cascade" }),
  photoId: uuid("photo_id").references(() => galleryPhotos.id, { onDelete: "set null" }),
  presetId: uuid("preset_id").references(() => galleryDownloadPresets.id, { onDelete: "set null" }),
  sessionId: uuid("session_id").references(() => galleryAccessSessions.id, { onDelete: "set null" }),
  downloadType: text("download_type").default("single").notNull(),
  filename: text("filename"),
  bytes: bigint("bytes", { mode: "number" }),
  ipHash: text("ip_hash"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow().notNull()},
  (table) => ({
    galleryCreatedIdx: index("gallery_downloads_gallery_created_idx").on(table.galleryId, table.createdAt),
    photoCreatedIdx: index("gallery_downloads_photo_created_idx").on(table.photoId, table.createdAt),
  }));

export const creatorPortfolios = pgTable("creator_portfolios", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  headline: text("headline"),
  contactEmail: text("contact_email"),
  socialLinks: jsonb("social_links").default({}).notNull(),
  selectedProjectIds: jsonb("selected_project_ids").default([]).notNull(),
  layout: text("layout").default("editorial").notNull(),
  isPublished: boolean("is_published").default(false).notNull(),
  publishedAt: timestamp("published_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const contractTemplates = pgTable("contract_templates", {
  id: uuid("id").defaultRandom().primaryKey(),
  creatorId: text("creator_id").references(() => users.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(),
  documentType: text("document_type").notNull(),
  content: text("content").notNull(),
  variables: jsonb("variables").default([]).notNull(),
  isSystemTemplate: boolean("is_system_template").default(false).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()},
  (table) => ({
    creatorIdx: index("contract_templates_creator_id_idx").on(table.creatorId),
    systemIdx: index("contract_templates_is_system_idx").on(table.isSystemTemplate),
  }));

export const contracts = pgTable("contracts", {
  id: uuid("id").defaultRandom().primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  clientId: text("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  projectId: uuid("project_id").references(() => projects.id, { onDelete: "set null" }),
  quoteId: uuid("quote_id").references(() => quotes.id, { onDelete: "set null" }),
  templateId: uuid("template_id").references(() => contractTemplates.id, { onDelete: "set null" }),
  title: text("title").notNull(),
  contractNumber: text("contract_number").notNull().unique(),
  status: text("status").default("draft").notNull(),
  content: text("content").notNull(),
  currency: text("currency").default("KES"),
  totalAmount: integer("total_amount"),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at"),
  sentAt: timestamp("sent_at"),
  viewedAt: timestamp("viewed_at"),
  signedAt: timestamp("signed_at"),
  signerName: text("signer_name"),
  signerEmail: text("signer_email"),
  signedIp: text("signed_ip"),
  signedUserAgent: text("signed_user_agent"),
  declinedAt: timestamp("declined_at"),
  cancelledAt: timestamp("cancelled_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()},
  (table) => ({
    creatorIdx: index("contracts_creator_id_idx").on(table.creatorId),
    clientIdx: index("contracts_client_id_idx").on(table.clientId),
    projectIdx: index("contracts_project_id_idx").on(table.projectId),
    quoteIdx: index("contracts_quote_id_idx").on(table.quoteId),
    templateIdx: index("contracts_template_id_idx").on(table.templateId),
    statusIdx: index("contracts_status_idx").on(table.status),
    tokenIdx: index("contracts_token_idx").on(table.token),
  }));

export const contractEvents = pgTable("contract_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  contractId: uuid("contract_id").notNull().references(() => contracts.id, { onDelete: "cascade" }),
  eventType: text("event_type").notNull(),
  metadata: jsonb("metadata").default({}).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()},
  (table) => ({
    contractIdx: index("contract_events_contract_id_idx").on(table.contractId),
  }));

export const uploadAudit = pgTable("upload_audit", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull(),
  galleryId: uuid("gallery_id").notNull().references(() => galleries.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  fileSize: bigint("file_size", { mode: "number" }).notNull(),
  blobPath: text("blob_path").notNull(),
  success: boolean("success").notNull(),
  failureReason: text("failure_reason"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});

// Better Auth core tables are represented by the users, sessions, accounts,
// and verifications tables above.

export const creatorWorkspaceBranding = pgTable("creator_workspace_branding", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  customDomain: text("custom_domain"),
  hidePlatformBranding: boolean("hide_platform_branding").default(true).notNull(),
  headerLogoUrl: text("header_logo_url"),
  faviconUrl: text("favicon_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const creatorEmailTemplates = pgTable("creator_email_templates", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  invitationSubject: text("invitation_subject").default('Your Private Client Gallery is Ready — KIPSMTHN').notNull(),
  invitationBody: text("invitation_body").default('Hello {ClientName},\n\nYour private gallery "{GalleryTitle}" is now live on KIPSMTHN.\n\nUse your access PIN: {PIN} to view, favorite, and download your deliverables.\n\nBest regards,\n{CreatorName}').notNull(),
  reminderSubject: text("reminder_subject").default('Reminder: Your gallery "{GalleryTitle}" expires in {DaysRemaining} days').notNull(),
  reminderBody: text("reminder_body").default('Hello {ClientName},\n\nThis is a friendly reminder that your access to "{GalleryTitle}" will expire on {ExpiryDate}.\n\nVisit the gallery to make your final selections and downloads.\n\nBest regards,\n{CreatorName}').notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const creatorNotificationPreferences = pgTable("creator_notification_preferences", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  gallerySelections: boolean("gallery_selections").default(true).notNull(),
  galleryComments: boolean("gallery_comments").default(true).notNull(),
  galleryShares: boolean("gallery_shares").default(true).notNull(),
  galleryApprovals: boolean("gallery_approvals").default(true).notNull(),
  contractSigned: boolean("contract_signed").default(true).notNull(),
  contractViewed: boolean("contract_viewed").default(true).notNull(),
  contractDeclined: boolean("contract_declined").default(true).notNull(),
  invoicePaid: boolean("invoice_paid").default(true).notNull(),
  invoiceOverdue: boolean("invoice_overdue").default(true).notNull(),
  paymentReceived: boolean("payment_received").default(true).notNull(),
  emailEnabled: boolean("email_enabled").default(true).notNull(),
  inAppEnabled: boolean("in_app_enabled").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const creatorIntegrations = pgTable("creator_integrations", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  integrationKey: text("integration_key").notNull(),
  name: text("name").notNull(),
  description: text("description"),
  status: text("status").default('inactive').notNull(),
  config: jsonb("config").default({}).notNull(),
  connectedAt: timestamp("connected_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  userKeyUnique: unique("creator_integrations_user_key_unique").on(table.userId, table.integrationKey),
}));

export const creatorGalleryDefaults = pgTable("creator_gallery_defaults", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  defaultPhotoSelectionLimit: integer("default_photo_selection_limit").default(25).notNull(),
  defaultExpirationDays: integer("default_expiration_days").default(60).notNull(),
  defaultMasterPin: text("default_master_pin").default('4821').notNull(),
  defaultAllowDownloads: boolean("default_allow_downloads").default(true).notNull(),
  defaultAllowFavorites: boolean("default_allow_favorites").default(true).notNull(),
  defaultAllowSelections: boolean("default_allow_selections").default(true).notNull(),
  defaultRequirePin: boolean("default_require_pin").default(false).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// Creator branding assets
// ---------------------------------------------------------------------------
export const creatorBranding = pgTable("creator_branding", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().unique().references(() => users.id, { onDelete: "cascade" }),
  studioName: text("studio_name"),
  logoUrl: text("logo_url"),
  logoPath: text("logo_path"),
  logoLightUrl: text("logo_light_url"),
  logoLightPath: text("logo_light_path"),
  logoDarkUrl: text("logo_dark_url"),
  logoDarkPath: text("logo_dark_path"),
  logoTransparentUrl: text("logo_transparent_url"),
  logoTransparentPath: text("logo_transparent_path"),
  logoSvgUrl: text("logo_svg_url"),
  logoSvgPath: text("logo_svg_path"),
  logoSize: text("logo_size").default("medium").notNull(), // small, medium, large
  brandColor: text("brand_color").default("#000000").notNull(),
  brandColorLight: text("brand_color_light").default("#FFFFFF").notNull(),
  coverBrandingVisible: boolean("cover_branding_visible").default(true).notNull(),
  navBrandingVisible: boolean("nav_branding_visible").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// Subscription & entitlement infrastructure
// ---------------------------------------------------------------------------
export const subscriptionPlans = pgTable("subscription_plans", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  priceAmount: integer("price_amount").default(0).notNull(),
  currency: text("currency").default("KES").notNull(),
  billingInterval: text("billing_interval").default("monthly").notNull(), // monthly, yearly
  features: jsonb("features").default([]).notNull(),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const subscriptions = pgTable("subscriptions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  planId: uuid("plan_id").notNull().references(() => subscriptionPlans.id, { onDelete: "cascade" }),
  status: text("status").default("active").notNull(), // active, trialing, past_due, canceled, expired
  trialEndsAt: timestamp("trial_ends_at"),
  currentPeriodStart: timestamp("current_period_start"),
  currentPeriodEnd: timestamp("current_period_end"),
  canceledAt: timestamp("canceled_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  userStatusIdx: index("subscriptions_user_status_idx").on(table.userId, table.status),
}));

export const entitlements = pgTable("entitlements", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  featureKey: text("feature_key").notNull(), // e.g. 'custom_branding'
  enabled: boolean("enabled").default(true).notNull(),
  source: text("source").default("subscription").notNull(), // subscription, manual, trial
  expiresAt: timestamp("expires_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  userFeatureUnique: unique("entitlements_user_feature_unique").on(table.userId, table.featureKey),
  userFeatureIdx: index("entitlements_user_feature_idx").on(table.userId, table.featureKey),
}));

export const activityEvents = pgTable("activity_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  creatorId: text("creator_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  actorId: text("actor_id").references(() => users.id, { onDelete: "set null" }),
  actorType: text("actor_type").default("user").notNull(),
  module: text("module").notNull(),
  eventType: text("event_type").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  href: text("href").notNull(),
  metadata: jsonb("metadata").default({}).notNull(),
  attention: boolean("attention").default(false).notNull(),
  groupingKey: text("grouping_key"),
  idempotencyKey: text("idempotency_key").notNull().unique(),
  schemaVersion: integer("schema_version").default(1).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  creatorCreatedIdx: index("activity_events_creator_created_idx").on(table.creatorId, table.createdAt),
  creatorModuleIdx: index("activity_events_creator_module_idx").on(table.creatorId, table.module, table.createdAt),
  entityIdx: index("activity_events_entity_idx").on(table.entityType, table.entityId),
}));

export const activityUserState = pgTable("activity_user_state", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  eventId: uuid("event_id").notNull().references(() => activityEvents.id, { onDelete: "cascade" }),
  readAt: timestamp("read_at"),
  pinnedAt: timestamp("pinned_at"),
  dismissedAt: timestamp("dismissed_at"),
  snoozedUntil: timestamp("snoozed_until"),
  reminderAt: timestamp("reminder_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => ({
  userEventUnique: unique("activity_user_state_user_event_unique").on(table.userId, table.eventId),
  userIdx: index("activity_user_state_user_idx").on(table.userId, table.updatedAt),
}));

export const activityReminders = pgTable("activity_reminders", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  eventId: uuid("event_id").references(() => activityEvents.id, { onDelete: "set null" }),
  entityType: text("entity_type"),
  entityId: text("entity_id"),
  scheduledAt: timestamp("scheduled_at").notNull(),
  timeZone: text("time_zone").notNull(),
  status: text("status").default("scheduled").notNull(),
  cancelledAt: timestamp("cancelled_at"),
  deliveredAt: timestamp("delivered_at"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
}, (table) => ({
  userDueIdx: index("activity_reminders_user_due_idx").on(table.userId, table.status, table.scheduledAt),
}));

export const recentAccess = pgTable("recent_access", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  lastAccessedAt: timestamp("last_accessed_at").defaultNow().notNull(),
}, (table) => ({
  userEntityUnique: unique("recent_access_user_entity_unique").on(table.userId, table.entityType, table.entityId),
  userAccessedIdx: index("recent_access_user_accessed_idx").on(table.userId, table.lastAccessedAt),
}));

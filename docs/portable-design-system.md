# Portable Design System

Use this file as the visual and interaction brief for any project in the family. Keep the palette, typeface, spacing rhythm, shape, and interaction patterns consistent. Let each product supply its own content, navigation, workflows, and imagery.

The visual baseline is **shadcn/ui Maia, Stone neutrals, a restrained teal primary, Outfit typography, and lightly outlined surfaces**. Use whitespace and type to establish hierarchy. Give each view one focal point and each action group one primary action. Use color for emphasis, state, or meaning. Let imagery carry its own color.

## 1. Set up the foundation

- For React projects, use shadcn/ui with Tailwind CSS v4, CSS variables, and accessible primitives such as Radix for menus, tabs, dialogs, and selects. Use Maia, Stone, CSS variables enabled, and a subtle, translucent menu treatment when configuring the registry. Apply the palette below after installing the preset. In other stacks, use the same tokens and interaction behavior with equivalent primitives. [shadcn/ui components](https://ui.shadcn.com/docs/components), [shadcn/ui theming](https://ui.shadcn.com/docs/theming)
- Use one global token stylesheet and one shared primitive directory, typically `src/components/ui/`. Name primitives in lowercase and compose them into reusable patterns such as `PageHeader`, `FilterToolbar`, and `EmptyState`. Use CVA for supported variants and sizes, and merge caller classes with `cn`. For custom primitives, preserve refs, native props, keyboard semantics, and disabled behavior.
- Use semantic classes such as `bg-background text-foreground`, `bg-card text-card-foreground`, `border-border`, and `text-muted-foreground`. Put recurring styling in component variants or theme tokens. Keep literal colors, custom radii, and inline styles out of component call sites.
- Ship both themes with identical hierarchy, spacing, and behavior. Start from dark mode, persist the user’s preference, and set the root theme before first paint. Provide a labeled theme control where users expect it.

```ts
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

## 2. Color and elevation

| Role | Use |
| --- | --- |
| Background / foreground | Default canvas and primary text. White in light mode, near-black stone in dark mode. |
| Card / card foreground | Group related content in a quiet surface. Use a subtle edge when white-on-white requires definition. |
| Popover / popover foreground | Menus, popovers, dialogs, and sheets. Give overlays a clear edge against adjacent surfaces. |
| Primary / primary foreground | Teal for the highest-priority action, selected indicator, or intentional link emphasis. Pair the fill with its foreground token. |
| Secondary / secondary foreground | Quiet neutral fill for secondary controls. |
| Muted / muted foreground | Subdued surfaces and readable supporting text, descriptions, and metadata. |
| Accent / accent foreground | Neutral hover and selection surfaces. Use a teal underline or outline when selection needs a stronger cue. |
| Border / input / ring | Dividers and surface edges, input boundaries, and keyboard focus. Use `border-muted-foreground` when the outline is the only cue that identifies a field. |
| Success / warning / danger / info | Green, amber, red, and blue. Use small marks, explicit text, and lightly tinted badges or alerts. Use the core destructive token for destructive emphasis and the darker danger text token on light alert surfaces. |

Use thin borders, low-opacity outlines such as `ring-1 ring-foreground/10`, and small shifts in surface color for most depth. Use a soft `shadow-sm` where a small lift is useful and reserve deeper shadows for floating surfaces. Avoid stacking a heavy shadow, border, and tinted fill on the same resting component. Keep charts neutral by default and use teal for the focal series. Make multi-series charts distinguishable with labels, symbols, line styles, or tested colors.

### Copy-ready Tailwind v4 theme

Merge this into the project’s global stylesheet after the shadcn imports. Collapse duplicate token declarations and keep the mapping in one `@theme inline` block. Load Outfit in the project’s font setup, exposing it as `--font-outfit` on the root. The palette carries over the checkout’s effective primary colors. The light focus ring and muted text are slightly darker to meet contrast targets on the base surfaces.

```css
@custom-variant dark (&:where(.dark, .dark *));

:root {
  color-scheme: light;
  --background: oklch(1 0 0);
  --foreground: oklch(0.147 0.004 49.25);
  --card: var(--background);
  --card-foreground: var(--foreground);
  --popover: var(--card);
  --popover-foreground: var(--card-foreground);
  --primary: oklch(0.44 0.09 186.391);
  --primary-foreground: oklch(0.984 0.014 180.72);
  --secondary: oklch(0.967 0.001 286.375);
  --secondary-foreground: oklch(0.21 0.006 285.885);
  --muted: oklch(0.97 0.001 106.424);
  --muted-foreground: oklch(0.54 0.013 58.071);
  --accent: var(--muted);
  --accent-foreground: oklch(0.216 0.006 56.043);
  --destructive: oklch(0.577 0.245 27.325);
  --border: oklch(0.923 0.003 48.717);
  --input: var(--border);
  --ring: oklch(0.553 0.013 58.071);
  --sidebar: oklch(0.985 0.001 106.423);
  --sidebar-foreground: var(--foreground);
  --success: #047857;
  --warning: #92400e;
  --danger: #b91c1c;
  --info: #1d4ed8;
  --radius: 0.625rem;
}

:root.dark {
  color-scheme: dark;
  --background: oklch(0.147 0.004 49.25);
  --foreground: oklch(0.985 0.001 106.423);
  --card: oklch(0.216 0.006 56.043);
  --primary: oklch(0.72 0.11 185);
  --primary-foreground: oklch(0.16 0.01 185);
  --secondary: oklch(0.274 0.006 286.033);
  --secondary-foreground: oklch(0.985 0 0);
  --muted: oklch(0.268 0.007 34.298);
  --muted-foreground: oklch(0.709 0.01 56.259);
  --accent-foreground: var(--foreground);
  --destructive: oklch(0.704 0.191 22.216);
  --border: oklch(1 0 0 / 10%);
  --input: oklch(1 0 0 / 15%);
  --ring: oklch(0.553 0.013 58.071);
  --sidebar: var(--card);
  --success: #34d399;
  --warning: #fbbf24;
  --danger: #f87171;
  --info: #60a5fa;
}

@theme inline {
  --font-sans: var(--font-outfit, Outfit), ui-sans-serif, system-ui, sans-serif;
  --font-heading: var(--font-sans);
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-primary: var(--primary);
  --color-sidebar-primary-foreground: var(--primary-foreground);
  --color-sidebar-accent: var(--accent);
  --color-sidebar-accent-foreground: var(--accent-foreground);
  --color-sidebar-border: var(--border);
  --color-sidebar-ring: var(--ring);
  --color-success: var(--success);
  --color-warning: var(--warning);
  --color-danger: var(--danger);
  --color-info: var(--info);
  --radius-sm: calc(var(--radius) * 0.6);
  --radius-md: calc(var(--radius) * 0.8);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) * 1.4);
  --radius-2xl: calc(var(--radius) * 1.8);
  --radius-3xl: calc(var(--radius) * 2.2);
  --radius-4xl: calc(var(--radius) * 2.6);
}

@layer base {
  body {
    @apply bg-background font-sans text-foreground antialiased;
  }

  :focus-visible {
    outline: 2px solid var(--ring);
    outline-offset: 2px;
  }
}
```

## 3. Typography

Use **Outfit** for headings, body text, controls, and data. Use four working weights: 400 for body and metadata, 500 for controls and card labels, 600 for page and section headings, and 700 for occasional display emphasis. Use sentence case. Reserve tracked uppercase for short group labels where it improves scanning. Use `tabular-nums` for changing values and aligned numeric columns. Keep prose to roughly 60–70 characters per line when space allows.

| Role | Size / line height | Treatment |
| --- | --- | --- |
| Display | 36/40px to 60/60px | 600–700, tight tracking. For editorial or single-purpose views. |
| Page header | 24/32px on phones, 30/36px from `sm` | 600, `tracking-tight`. One clear page title. |
| Section heading | 18/28px or 20/28px | 600. Use 16/22px at weight 500 for compact card titles. |
| Body and controls | 14/20px for dense UI, 16/24px for prose | Body 400, controls 500. Page descriptions can use 14/24px. |
| Metadata and labels | 12/16px | 400–500. Keep essential information comfortably readable. |
| Compact eyebrow | 10–12px | Medium weight with modest tracking. Keep this for short, supplementary labels. |

## 4. Spacing, shape, and responsive layout

Use a **4px base grid**. Start with 16px page gutters on phones, 24px at `sm`, and 32px for spacious wide layouts. Align page headers, toolbars, and content to the same gutters. Typical screen layouts progress from page heading and action to controls, primary content, and supporting detail.

| Space | Tailwind scale | Use |
| --- | --- | --- |
| 4px | `1` | Caption pairs, tight badge contents, adjacent metadata. |
| 8px | `2` | Icon and label, related actions, label and field. |
| 12px | `3` | Compact cards, action clusters, dense rows. |
| 16px | `4` | Standard card and dialog padding, field groups, phone gutters. |
| 20–24px | `5–6` | Panel padding, wider gutters, related sections. |
| 32–48px | `8–12` | Major section breaks and spacious layouts. |
| 64px | `16` | Large empty states or editorial spacing when the content warrants it. |

Use 6–8px corners for small details and compact controls, 10px for default controls, and 14px for cards and dialogs. Larger 18–22px corners suit substantial containers; reserve fully rounded shapes for avatars, chips, and status pills. Round inset children less than their container.

Build mobile first. Use `sm` 640px, `md` 768px, `lg` 1024px, and `xl` 1280px when the content benefits from the change. Let labels and actions wrap before increasing the column count. Give flexible text containers `min-w-0` and reserve safe-area space for fixed controls. Keep the page itself free of horizontal overflow. Use an intentional, keyboard-reachable scrolling region for wide comparisons or dense tab sets. Keep mobile form text at 16px and preserve pinch zoom.

## 5. Headers, navigation, and icons

- **Page header.** Put an optional breadcrumb above the title, a short description below it, and the primary action in the same header. Stack actions under the title on narrow screens and align them to the right from `md` when space allows. Use an 8px gap between actions, 16px bottom padding, and a quiet bottom divider where it helps separate the header from content. Put view tabs below the heading/action row.
- **Section header.** Use a heading and an optional description. Place a compact secondary action opposite the title when it applies to that section. Align it to the same content edge as the section body.
- **App navigation.** Match the navigation to the product’s information architecture. A sidebar suits wider tool layouts; a labeled menu, sheet, or compact bottom bar suits smaller screens. Keep the active destination identifiable with text and an underline or outline. Use links and `aria-current="page"` for route navigation; use the tabs primitive for switching in-page panels. Consider a sticky application header only where persistent navigation or actions help.
- **Icons.** Use Lucide regular outline icons for new product UI, sized at 16px in controls, 20px for prominent navigation or standalone actions, and 24px for larger callouts or empty states. Use 12px inside compact badges. The reference registry uses Phosphor, so existing shadcn primitives may retain their built-in glyphs. Keep icon weight and silhouette consistent within each surface. Let icons inherit text color through `currentColor`; use teal for intentional emphasis and status color for meaning. Use verbs in visible labels and give icon-only controls an accessible name. Hide decorative icons from assistive technology and size touch targets independently of the glyph.

## 6. Component recipes

| Component | Default pattern |
| --- | --- |
| Buttons and links | Use a solid teal primary, neutral secondary or outline, ghost for tertiary actions, and a link style for navigation or inline actions. Use 40px height with 16px horizontal padding, 36px for compact desktop controls, and 44px on touch. Use the same height for neighboring controls. Give destructive actions direct labels and distinct treatment at confirmation; preserve a quiet trigger where appropriate. |
| Forms | Compose labeled inputs, selects, checkboxes, and textareas with shared primitives. Start with a 40px field, roughly 12–14px side padding, a semantic input edge, and a visible focus ring. Keep placeholders supplementary. Associate hints and errors with the field and preserve entered values when retrying. |
| Cards and panels | Use `bg-card text-card-foreground`, a subtle edge, 14px rounding, and 16px padding, or 12px when compact. Follow title, optional description, content, and optional footer. A footer may use a muted wash with a top divider. Use a card for actual grouping; use a plain list or divider for simple rows. |
| Tabs and filters | Prefer a neutral tab rail and a thin teal active underline. Use a shared search box, filters, and view controls in a wrapping toolbar. Keep applied filters visible through labeled chips and offer an explicit reset. Make filters usable through a sheet on narrow screens when they need more room. |
| Menus and tooltips | Use a popover surface, keyboard focus, subtle highlighted rows, and consistent icon/label alignment. Use dropdowns for actions and selects for values. Tooltips supplement accessible labels. |
| Dialogs and sheets | Use a centered, outlined popover with 16px padding and a title, optional description, and footer. A small dialog can cap at 384px. Allow larger widths when the content needs them and bound height to the available dynamic viewport. Scroll long dialog bodies so actions remain reachable. Use a sheet for navigation, filters, or side detail. Restore focus on close and provide a labeled close control. |
| Tables and lists | Use semantic headers, 14px row text, restrained dividers, and tabular figures. Align comparable numeric values consistently. Provide mobile summary rows when the information still scans. Keep comparison-heavy tables in bounded horizontal scroll. |
| Badges and alerts | Use 12px text and an understated pill for a status or category. Show the state in words as well as color. Use alerts for information that needs attention and place validation feedback next to the relevant control. |
| Media | Use shared image frames with an intentional aspect ratio and rounded corners where they belong to a card. Crop with `object-cover` only when the crop is part of the layout. Use descriptive alt text when the image conveys information, video posters before playback, and reachable controls on touch and keyboard. |

## 7. States, motion, and accessibility

- Cover default, hover, focus-visible, active, selected, disabled, and pending states where applicable. Use a visible 2px focus indicator with offset as needed. Reveal hover affordances on keyboard focus and make them available on touch. Aim for 44×44 CSS px touch targets for interactive controls.
- Match skeletons to the structure they replace and keep layout stable while loading. For an empty state, use a concise title, a short explanation if useful, and a relevant next action. Distinguish first-use emptiness, filtered results, and load failures through the message and the action offered. Use nearby status feedback for submissions and offer retry when appropriate.
- Use about **100ms** for quick feedback, **150ms** for ordinary visual transitions, and **200ms** for sheets. Animate opacity and transform for entrances and exits. Keep motion subtle and reduce movement and smooth scrolling when the user prefers reduced motion.
- Check both themes and actual token pairings against WCAG 2.2 AA. Use at least 4.5:1 contrast for normal text and 3:1 for large text. Use at least 3:1 against adjacent surfaces for the visual cues required to identify controls and their states. Measure composited hover, tinted, and translucent states as well as solid fills. Use the full-strength ring where it is the sole focus cue. [WCAG text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html), [WCAG non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- Before adopting the system, build one representative screen with a header, toolbar, cards or table, form, dialog, and empty/error states. Review in both themes at 320px, around 390px, around 768px, and at desktop width. Test tab order, visible focus, Escape and focus return, long labels, zoom, reduced motion, and touch.

## Reference and adoption decisions

Extracted from the reference platform’s `components.json`, `src/app/globals.css`, root layout, lowercase UI primitives, and shared page patterns at checkout `2fbf4823`. The verified `dev` branch at `8ec0f4d9` differs in primary colors and some interaction styling. This guide follows the reference checkout so projects can reproduce that look. The single token block, spacing recommendations, Lucide default for new screens, and responsive rules are portable authoring decisions. The sidebar uses the core action and hover pairs so it shares the same states as the rest of the UI.

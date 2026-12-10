# Venora — design contract

Binding for every screen. Source: the 15 screens supplied by the operator
(HTML) plus the written design brief. Where the two disagree, the written
brief wins; where both are silent, keep it quiet.

## 1. Personality

Premium, calm, confident: private banking meets modern travel. Not a
listings site. Premium comes from hierarchy, spacing and restraint — never
effects. Max paragraph width 68ch.

## 2. Tokens (implemented as CSS custom properties in `app/globals.css`)

| Role | Light | Dark |
|---|---|---|
| ink (text / dark surfaces) | `#0A0F1C` | `#F2F4FA` |
| ink-2 (secondary) | `#4B5368` | `#A5AEC4` |
| ink-3 (placeholder) | `#7A8196` | `#7B85A1` |
| canvas (page) | `#F7F5F0` | `#070B14` |
| surface (cards) | `#FFFFFF` | `#0F1626` |
| surface-2 | `#EFECE4` | `#151D31` |
| line (1px) | `#E3DFD3` | `#232C45` |
| primary (cobalt) | `#2F5BFF` | `#5C80FF` |
| primary-deep (hover) | `#1E3FD1` | `#3B62F0` |
| primary-tint | `#E8EDFF` | `#162142` |
| champagne (verified / best fit only) | `#C8A96A` | `#C8A96A` |
| champagne-tint | `#F6EFE0` | `#2A2317` |
| success / warning / danger | `#12805C` / `#AC6600` / `#C73A3A` | `#34A87F` / `#E09A2B` / `#F27474` |

Proportion: 80% neutral, 15% cobalt, 5% champagne. One subtle
cobalt→deep-ink gradient, hero and dark panels only.

Type: **Instrument Serif** for display (56/44/36, leading 1.05–1.15, used
for big moments only). **Inter** for UI/body (16/14, captions 12, weights
400/500/600). **JetBrains Mono** with `tabular-nums` for money, totals,
references — figures must align in tables. Money is labelled
"Calculated by Venora" wherever it is a total.

Shape: 8px inputs/buttons, 16px cards, 24px hero panels, 999px pills.
8-point spacing scale (4 8 12 16 24 32 48 64 96). Container 1200px.
Cards = 1px line + `0 1px 2px rgba(10,15,28,.06)`; modals
`0 12px 32px rgba(10,15,28,.14)`.

## 3. Non-negotiables

- One primary button per view. 44px touch targets. 2px cobalt focus ring, 2px offset.
- Status is never colour-only: pill = colour + icon + text.
- Verify seal (champagne shield) only for verified venues, with last-checked date.
- Champagne is reserved for the verified seal and "Best fit"/"Best value" tags.
- Tables collapse to stacked cards under `md`; never a scrolling table on mobile.
- No invented reviews, ratings, logos or statistics. Launch numbers are labelled "targets".
- Every list has empty, loading (skeleton, no spinners) and error states.
- `prefers-reduced-motion` disables all motion. Motion 150–250ms ease-out.

## 4. AI rules

AI proposes, humans dispose. Every extracted field is an editable chip;
inferred fields carry a dotted underline plus "Inferred, please confirm".
Prices and availability always come from structured data, never from model
text. AI drafts (brief parsing, venue replies, summaries) are labelled and
require an explicit human click to send.

## 5. Screens

1 `/` landing · 2 `/onboarding` 3-step signup · 3 `/briefs/new` chat + live
structured brief · 4 `/briefs/[id]/venues` results + filters + selection tray ·
5 `/venues/[id]` detail + sticky quote rail · 6 `/briefs/[id]/compare`
side-by-side, differences-only, AI summary · 7 `/book/[proposalId]` 3-step
booking + confirmation · 8 `/dashboard` pipeline, attention card, rebook ·
9 `/console` venue inbox (3 panes) · 10 `/console/enquiries/[id]/quote`
quote builder + live buyer preview · 11 `/console/spaces` spaces +
availability · 12 `/console/analytics` · 13 `/admin` concierge console ·
14 `/for-venues` pricing · 15 `/states` state sheet.

## 6. Mock data (fictional; never presented as real)

The Granby Rooms (boutique hotel, Granby St; boardroom 18 / classroom 40 /
theatre 70; from £650/day) · Cultural Quarter Studio (classroom 60 /
banquet 48; from £540/day; catering £22/head) · Waterside Conference Centre
(theatre 180 / classroom 100, 3 breakouts; from £1,150/day; 120 parking) ·
Abbey Park Pavilion (banquet 90 / theatre 120; min spend £2,200) ·
Stoneygate Kitchen & Cellar (banquet 36 / standing 60; min spend £1,400) ·
Highcross Works (boardroom 14 / workshop 30; from £45/hour).

Sample brief: full-day strategy workshop, 60 people, classroom, lunch and
refreshments, projector, two breakout rooms, £3,000, Thu 14 Jan 2027.

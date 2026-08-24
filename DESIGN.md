---
name: The Social Lounge
colors:
  surface: '#fff8f4'
  surface-dim: '#e4d8ce'
  surface-bright: '#fff8f4'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#fef1e7'
  surface-container: '#f8ece1'
  surface-container-high: '#f3e6dc'
  surface-container-highest: '#ede0d6'
  on-surface: '#201b15'
  on-surface-variant: '#4f453f'
  inverse-surface: '#362f29'
  inverse-on-surface: '#fbeee4'
  outline: '#81756e'
  outline-variant: '#d2c4bc'
  surface-tint: '#705a4c'
  primary: '#26170c'
  on-primary: '#ffffff'
  primary-container: '#3d2b1f'
  on-primary-container: '#ac9181'
  inverse-primary: '#dec1af'
  secondary: '#5f5e59'
  on-secondary: '#ffffff'
  secondary-container: '#e5e2db'
  on-secondary-container: '#65645f'
  tertiary: '#0e1e12'
  on-tertiary: '#ffffff'
  tertiary-container: '#223325'
  on-tertiary-container: '#899c8a'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#fbddca'
  primary-fixed-dim: '#dec1af'
  on-primary-fixed: '#28180d'
  on-primary-fixed-variant: '#574335'
  secondary-fixed: '#e5e2db'
  secondary-fixed-dim: '#c9c6c0'
  on-secondary-fixed: '#1c1c18'
  on-secondary-fixed-variant: '#474742'
  tertiary-fixed: '#d4e8d4'
  tertiary-fixed-dim: '#b8ccb8'
  on-tertiary-fixed: '#0f1f13'
  on-tertiary-fixed-variant: '#3a4b3c'
  background: '#fff8f4'
  on-background: '#201b15'
  surface-variant: '#ede0d6'
typography:
  headline-xl:
    fontFamily: Playfair Display
    fontSize: 48px
    fontWeight: '700'
    lineHeight: '1.1'
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Playfair Display
    fontSize: 32px
    fontWeight: '700'
    lineHeight: '1.2'
  headline-lg-mobile:
    fontFamily: Playfair Display
    fontSize: 28px
    fontWeight: '700'
    lineHeight: '1.2'
  headline-md:
    fontFamily: Playfair Display
    fontSize: 24px
    fontWeight: '600'
    lineHeight: '1.3'
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: '1.6'
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.5'
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: '1.4'
    letterSpacing: 0.05em
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: '1.4'
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 8px
  xs: 4px
  sm: 12px
  md: 24px
  lg: 48px
  xl: 80px
  gutter: 24px
  margin: 32px
---

## Brand & Style
The design system draws inspiration from mid-century modern social clubs and high-end printed ephemera. It evokes a sense of hospitality, warmth, and intellectual playfulness. The aesthetic prioritizes tactile qualities over digital slickness, aiming to feel like a physically printed house manual or a premium board game.

The style is a blend of **Tactile Minimalism** and **Contemporary Classicism**. It utilizes subtle grain textures, generous white space, and purposeful typographic hierarchy to create a sophisticated yet approachable environment. Interactions should feel deliberate and rhythmic, avoiding the frantic pace of typical social platforms in favor of a "slow-web" experience.

## Colors
The palette is rooted in natural, organic tones that suggest physical materials:
- **Primary (Mahogany):** Used for primary text, deep borders, and structural elements. It provides the "ink" on the page.
- **Secondary (Cream Paper):** The foundational surface color. All backgrounds should use this to reduce eye strain and provide a warm, vintage feel.
- **Tertiary (Sage Green):** Reserved for success states, confirmations, and "join" actions. It is muted to maintain the sophisticated atmosphere.
- **Accent (Burnt Orange):** Used sparingly for highlights, notifications, or critical call-to-actions to provide a spark of energy.
- **Neutral:** A desaturated warm grey used for secondary text and subtle dividers.

## Typography
The typographic system relies on the tension between the expressive, high-contrast **Playfair Display** and the functional, neutral **Inter**. 

Headlines should be treated with editorial care—often centered and given significant breathing room. Body text utilizes Inter for maximum legibility on digital screens, while labels and small caps UI elements leverage wide letter-spacing to mimic traditional typesetting found in mid-century club menus.

## Layout & Spacing
The layout follows a **Fixed-Fluid Hybrid** model. On desktop, content is centered within a 1200px max-width container to maintain the feel of a printed page. 

- **Grid:** A 12-column grid is used for desktop, 8-column for tablet, and 4-column for mobile.
- **Rhythm:** Spacing should be generous (the "Lounge" philosophy). Use `lg` (48px) and `xl` (80px) vertical padding between major sections to ensure the UI never feels crowded.
- **Borders:** Instead of heavy shadows, use thin (1px) borders in Mahogany at 20% opacity to define zones.

## Elevation & Depth
In this design system, depth is achieved through **Tonal Layering** and **Subtle Paper Textures** rather than dramatic shadows.

- **Level 0 (Base):** The Cream Paper background with a subtle noise texture (opacity 3-5%).
- **Level 1 (Cards):** A slightly lighter cream or pure white surface with a very soft, diffused mahogany-tinted shadow (Blur: 12px, Y: 4px, Opacity: 8%).
- **Level 2 (Modals/Popovers):** Elevated surfaces featuring a thin 1px border and a slightly more pronounced shadow (Blur: 24px, Y: 8px, Opacity: 12%).
- **Interactive Depth:** When a button is pressed, it should "sink" into the page by removing the shadow and applying a slightly darker inner tint, mimicking the physical press of a stamp or letterpress.

## Shapes
Shapes are defined by "ROUND_TWELVE" logic, translating to a consistent 12px (0.75rem) corner radius for most components.

- **Standard Elements:** Cards, input fields, and large buttons use a 12px radius.
- **Sub-elements:** Small chips or status indicators use a 6px radius to maintain visual harmony.
- **Interactive Circles:** Icon buttons and profile avatars are always fully circular (pill-shaped) to provide a soft, human contrast to the structured grid.

## Components
- **Buttons:** Primary buttons are solid Mahogany with Cream text. Secondary buttons are Cream with a Mahogany border. "Positive" buttons use Sage Green. All buttons have a high-quality "ink-on-paper" feel—no gradients.
- **Cards:** Cards should feel like heavy cardstock. Use 1px borders and the "Level 1" shadow definition. Headers within cards should use the Serif headline font at a small scale.
- **Input Fields:** Styled with a 1px Mahogany border (30% opacity). On focus, the border becomes 100% Mahogany with a very subtle Burnt Orange outer glow.
- **Chips/Tags:** Used for "Social Interests" or "Club Roles." These should have a slight Sage or Burnt Orange tint with a thin border of the same color, appearing like small stamped labels.
- **Lists:** Use elegant dividers that don't span the full width of the container, leaving 16px of breathing room on either side to maintain the "page" aesthetic.
- **The "House Rules" Section:** A specific component for long-form reading that uses drop-caps (Playfair Display) to start paragraphs, emphasizing the sophisticated social club narrative.
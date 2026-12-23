# Panel look (shared)

One stylesheet for the four änshpäth web panels. Each panel's `src/styles.css` imports `base.css`, sets
its own ground colour (`--ink`, taken from that panel's logo) and adds only what is special to it.

- **Ground**: the logo background. Super Admin indigo, Supplier navy, Rider black. Used for the side bar and login.
- **Path**: `path.svg` is the arrow from the logo. Its green to red run colours one thing only: how far an order has got (`.stepper`).
- **Go**: `--go` (the arrowhead) marks the one button that moves work forward.
- **Type**: Anek Latin and Anek Devanagari (Ek Type, OFL), one family for English and Hindi. Headings and figures use the wide cut.
- **Header**: every page keeps its header on top while it scrolls. `PageHeader` puts the page name into the `.topbar`; small tables go in `TableWrap`, which turns rows into blocks on a phone.
- **Status**: a small arrowhead in the status colour plus plain text (`.badge`).

White label stores set `--brand` and `--on-brand`; nothing änshpäth shows on them.

New pages: use the components in `components/ui.tsx` and these classes, with no inline colours or font sizes.

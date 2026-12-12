# GibLab and cutting-map update

The browser version now shares the desktop production fixes: version-1 GibLab `.project` XML, material filtering, grain-aware dimensions, sheet/saw/edgebanding operations, and `.project` inside production ZIPs. This is a structured XML export, not renamed CSV. L-shaped pieces export as rectangular cutting blanks; contour processing stays in DXF. GibLab calculates its own cutting solution from the imported operations. Actual import into GibLab has not been tested.

Cutting maps use an orange, dimensioned selected sheet with a sheet-thumbnail rail. A Guillotine shortcut updates legacy projects when selected; new projects default to Guillotine. Packing compares five deterministic ordering heuristics (two for very large jobs), while retaining margins, kerf, material/thickness isolation and grain direction. This does not guarantee a globally optimal solution.

The existing browser download, cloud account storage isolation and save/conflict logic are retained. No database schema, live projects, stock, accounts, provider configuration or payment data are changed by this release.

Validation from the repository root:

```
npm ci --ignore-scripts
npm run build
node tests/prepare.cjs
node tests/production.mjs
node tests/browser.cjs
```

The browser suite requires Playwright Core, provided through `ORBIT_PLAYWRIGHT_PATH` or the configured local test installation, and Microsoft Edge. It serves only local build assets and synthetic projects; external requests are blocked. It checks the actual app's `.project` download/XML, Guillotine selection, thumbnail navigation, dimensions, production ZIP contents, cloud/file dialog and `.m3d` downloads at 1400px and 900px. The numeric suite checks 80 packing jobs, non-overlap, kerf, margins, grain, exact fits, oversized parts and offcut preservation. Real Supabase cloud sync and real GibLab imports are outside these isolated tests.

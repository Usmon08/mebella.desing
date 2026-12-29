# Stanok raskroyi (GibLab uslubida)

This is an independent deterministic guillotine optimizer, not GibLab's proprietary optimization algorithm.

Public reference: https://giblab.com/help/operations/cs_ru.html and https://giblab.com/help/format_ru.html .
Each positive physical trim consumes its requested trim plus saw kerf. A 1200×1000 mm stock with 20 mm on all four sides and a 10 mm saw has a usable area of 1140×940 mm. A zero trim consumes neither trim nor saw. Parts are blank sizes, not finished edge-banded sizes.

The engine tries multiple deterministic orders / scoring strategies and prioritizes placing all parts, minimizing new full sheets, then material/scrap and cut length. Each cut divides a real remaining rectangle, records coordinates and the actual blade strip, and guarantees no overlap. Grain, stock/material/thickness, directional restrictions, cut length and turn count are respected. Complex L shapes receive rectangular blanks: machine-specific contour operations remain separate.

New projects use Stanok mode; previous saved algorithms and confirmed inventory signatures remain unchanged. A prior approved cut cannot be silently recorded again under a different Stanok layout. Warehouse remnants are only actual separated rectangles, conservatively rounded down in millimeters.

In reports, usable remnants and true scrap are distinguished. Suggested identical-layout sheet stacks are advisory; operator must confirm the maximum stack height and machine restrictions. Cutting cost can optionally use the actual cut length, perimeter, net material area or part area; default full-sheet service prices remain unchanged. This is not a machine postprocessor.

To compare: export GibLab .project, calculate it in GibLab, save the calculated XML and load it into the local comparison panel. Both systems must receive identical material, blank dimensions/counts/grain, stock, remnants, kerf and trim. The input checker and metrics compare public XML fields. Matching metrics do not establish identical geometry or proprietary algorithm equivalence. No uploaded XML leaves the browser.

Run npm test for physical-cut replay, stock accounting and fixture comparisons. The 100 randomized fixtures and three neutral representative projects were tested independently, not in GibLab.

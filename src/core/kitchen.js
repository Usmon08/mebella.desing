// Catalog generator integrated from gemini-code-1796064305434.html.
export function generate42KitchenTemplates() {
  const templates = [];
  let num = 1;

  const pushTpl = (cat, catLabel, name, w, h, d, extra = {}) => {
    const code = `MBL-${String(num).padStart(2, '0')}`;
    num++;
    templates.push({
      id: code.toLowerCase(),
      code,
      category: cat,
      categoryLabel: catLabel,
      name,
      w,
      h,
      d,
      t: 16,
      sokl: cat === 'upper' ? 0 : 100,
      row: cat === 'upper' ? 'upper' : 'lower',
      doors: extra.doors ?? 1,
      drawers: extra.drawers ?? 0,
      runnerLen: extra.runnerLen ?? 0,
      hasOven: extra.hasOven ?? false,
      hasMicrowave: extra.hasMicrowave ?? false,
      cornerStyle: extra.cornerStyle ?? null,
      liftType: extra.liftType ?? null
    });
  };

  // 1) Pastki eshikli shkaflar (8 ta)
  [300, 400, 450, 500, 600, 700, 800, 900].forEach((w) => {
    const doors = w >= 700 ? 2 : 1;
    pushTpl('base', 'Pastki shkaf', `Pastki shkaf ${w}`, w, 860, 560, { doors });
  });

  // 2) Tortmali shkaflar (8 ta)
  const drawerSpecs = [
    { w: 300, drawers: 3, runnerLen: 450 },
    { w: 400, drawers: 3, runnerLen: 450 },
    { w: 450, drawers: 3, runnerLen: 450 },
    { w: 500, drawers: 3, runnerLen: 500 },
    { w: 600, drawers: 3, runnerLen: 500 },
    { w: 700, drawers: 3, runnerLen: 500 },
    { w: 800, drawers: 4, runnerLen: 500 },
    { w: 900, drawers: 4, runnerLen: 500 }
  ];
  drawerSpecs.forEach((s) => {
    pushTpl('drawer', 'Tortmali', `${s.drawers} tortmali ${s.w}`, s.w, 860, 560, {
      doors: 0,
      drawers: s.drawers,
      runnerLen: s.runnerLen
    });
  });

  // 3) Moyka osti shkaflari (5 ta)
  [500, 600, 700, 800, 900].forEach((w) => {
    pushTpl('sink', 'Moyka osti', `Moyka shkafi ${w}`, w, 860, 560, { doors: w >= 700 ? 2 : 1 });
  });

  // 4) Burchak shkaflari (5 ta)
  pushTpl('corner', 'Burchak', 'L-burchak shkaf 800×800', 800, 860, 800, { doors: 2, cornerStyle: 'l_bifold' });
  pushTpl('corner', 'Burchak', 'L-burchak shkaf 900×900', 900, 860, 900, { doors: 2, cornerStyle: 'l_bifold' });
  pushTpl('corner', 'Burchak', 'L-burchak shkaf 1000×1000', 1000, 860, 1000, { doors: 2, cornerStyle: 'l_bifold' });
  pushTpl('corner', 'Burchak', 'Burchak falsh-panelli 900', 900, 860, 560, { doors: 1, cornerStyle: 'blind_panel' });
  pushTpl('corner', 'Burchak', 'Burchak falsh-panelli 1000', 1000, 860, 560, { doors: 1, cornerStyle: 'blind_panel' });

  // 5) Penal / Ustun shkaflar (6 ta)
  pushTpl('penal', 'Penal', 'Penal polkali 600×2150', 600, 2150, 560, { doors: 2 });
  pushTpl('penal', 'Penal', 'Penal duxovkali 600×2150', 600, 2150, 560, { doors: 2, hasOven: true });
  pushTpl('penal', 'Penal', 'Penal duxovka + mikroto‘lqin 600×2300', 600, 2300, 560, {
    doors: 2,
    hasOven: true,
    hasMicrowave: true
  });
  pushTpl('penal', 'Penal', 'Penal ingichka 400×2150', 400, 2150, 560, { doors: 2 });
  pushTpl('penal', 'Penal', 'Penal o‘rta 500×2150', 500, 2150, 560, { doors: 2 });
  pushTpl('penal', 'Penal', 'Penal tortmali-duxovkali 600×2150', 600, 2150, 560, {
    doors: 1,
    drawers: 2,
    runnerLen: 500,
    hasOven: true
  });

  // 6) Yuqori shkaflar (10 ta)
  [300, 400, 450, 500, 600, 800].forEach((w) => {
    const doors = w >= 700 ? 2 : 1;
    pushTpl('upper', 'Yuqori shkaf', `Yuqori shkaf ${w}×720`, w, 720, 300, { doors });
  });
  pushTpl('upper', 'Yuqori shkaf', 'Yuqori gazlift 600×360', 600, 360, 300, { doors: 1, liftType: 'gas_lift' });
  pushTpl('upper', 'Yuqori shkaf', 'Yuqori gazlift 800×360', 800, 360, 300, { doors: 1, liftType: 'gas_lift' });
  pushTpl('upper', 'Yuqori shkaf', 'Yuqori burchak 600×720', 600, 720, 600, { doors: 1, cornerStyle: 'upper_corner' });
  pushTpl('upper', 'Yuqori shkaf', 'Yuqori burchak 720×720', 720, 720, 720, { doors: 1, cornerStyle: 'upper_corner' });

  return templates;
}

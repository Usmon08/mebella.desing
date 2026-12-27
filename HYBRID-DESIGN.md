# MEBELLA3D · Architectural / Hybrid Split

## Komponentlar

- `App.tsx` umumiy loyiha holati, tablar, tanlangan modul, qisqa tugmalar va panellarni boshqaradi.
- `Catalog.tsx` chap kutubxona: modullar, loyihalar, furnitura, qidiruv, kategoriyalar va yangi modul.
- `FurnitureScene` markazda mavjud interaktiv 3D sahnani saqlaydi.
- `TopPlan.tsx` shu loyiha modullaridan 2D yuqori reja chizadi. Oddiy rejimda minireja, CAD rejimida katta chizma. Modulni bosish `App`dagi tanlovni yangilaydi.
- `Inspector.tsx` o‘ng xususiyatlarni boshqaradi. `Palette` pastki material/rang/faktura lentasi.
- `hybrid.css` mavjud CSSdan keyin yuklanadi. Shu sabab hisob-kitob va boshqa oynalarning amallari o‘zgarmaydi.

## Tokenlar

| Token | Qiymat | Vazifa |
| --- | --- | --- |
| `--hybrid-canvas` | `#ded9d0` | 3D maydonining issiq kulrangi |
| `--hybrid-paper` | `#ebe6dd` | Asboblar va materiallar lentasi |
| `--hybrid-panel` | `#171a1b` | Yon panellar va yuqori/pastki bar |
| `--hybrid-accent` | `#c79b5b` | Faol element va asosiy amal |
| `--cad-bg` | `#0b1820` | CAD chizma foni |
| `--cad-grid` | `#29404b` | CAD to‘ri |
| `--cad-wire` | `#59d8e8` | CAD konturlari |

`data-theme="hybrid-split"` va `data-viewport="architectural|cad-wireframe"` holatlari ishlatiladi. CAD rejimi loyihani nusxalamaydi. 2D reja SVG, PNG va DXF formatida; 3D sahna PNG formatida yuklanadi. DXFda koordinatalar millimetrda yoziladi.

Chap va o‘ng panellar alohida yig‘iladi. Mobil ekranda mavjud pastki navigatsiya qoladi, undagi CAD tugmasi rejimni almashtiradi. `Ctrl+S` va boshqa mavjud qisqa tugmalar `App`ning bir xil boshqaruvchisidan ishlaydi.

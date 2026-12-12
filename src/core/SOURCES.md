# Mebel3D hisoblash yadrosi

| Dastlabki fayl | Birlashtirilgan qism |
| --- | --- |
| `gemini-code-1796064305434.html` | `kitchen.js` asl 42 ta oshxona andozasi generatorini saqlaydi. `catalog.js` uning andozalarini sakkizta bo‘limga bog‘laydi. |
| Mebel3D PRO 1.2, `samples/Oshxona loyihasi.m3d` | `stock.js` avvalgi 69 ta modul, 37 ta material va 24 ta furnitura yozuvini saqlaydi. Narxlar namuna katalogidan olingan va so‘mda berilgan. |
| `gemini-code-1796063769929.html`, `gemini-code-1796063632149.html` | `parametricEngine.js` korpusning ichki eni, sokl, tortma qutisi, rels tirqishi va pech joyini hisoblaydi. `edgebandEngine.js` qirralar bo‘yicha metrajni chiqaradi. |
| `gemini-code-1796063451491.html`, `gemini-code-1796063632149.html` | `drillingEngine.js` kosacha, javob plankasi, konfirmat, shkant, tokcha tutqichi va 32 mm tizimidagi rels qatorlarini har bir tegishli panelga bog‘laydi. |
| `gemini-code-1796064344629.html`, `2026.0000.html` | `nestingEngine.js` MaxRects joylashtirishning qisqa bo‘sh qirra mezoni, bo‘sh to‘rtburchaklarni bo‘lish va ichma-ich qoldiqlarni olib tashlash usullaridan foydalanadi. Guillotine usuli har qirqishda ikkita alohida qoldiq hosil qiladi. |
| `gemini-code-1796064024770.html`, `gemini-code-1796064064530.html`, `gemini-code-1796064448384.html` | `worktops.js` qator bo‘ylab stoleshnitsa va soklni birlashtiradi. Moyka va plita kesimlari hamda L shaklli ikki qanotning o‘lcham va choklari shu yerda hisoblanadi. |
| `gemini-code-1796063769929.html`, `gemini-code-1796064960490.html` | `hardwareEngine.js` modeldan furniturani sanaydi. `pricingEngine.js` sarflangan to‘liq listlar, kromka, furnitura, ish haqi, yetkazish, qo‘shimcha xarajat va ustamani jamlaydi. |

Geometriya, kesimlar va teshik koordinatalari millimetrda saqlanadi. Kromka uzunligi metrda, list va detal yuzasi kvadrat metrda beriladi. List maydoni hisobida shaklli detal uchun uni kesishga kerak bo‘ladigan to‘rtburchak zagotovka olinadi. `types.d.ts` va `index.d.ts` modul shartnomalarini belgilaydi.

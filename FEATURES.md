# Tanlangan imkoniyatlar

Tanlov: 1, 2, 3, 4, 5, 6, 10, 13, 14, 19, 23, 27, 28, 30, 31, 33, 34, 38, 40, 41, 42, 45, 48, 49, 51, 55, 57, 58, 61, 62, 63, 64, 76, 79, 80, 82, 83, 84, 97, 98, 99, 100.

Kirish: yuqori paneldagi **Ustaxona PRO**.

| Raqamlar | Qayerda va qanday ishlaydi |
|---|---|
| 1 | Mavjud magnitli siljitish. Joylashtirish bo‘limida tortish masofasi sozlanadi. |
| 2, 3 | Tanlangan modullarni to‘rt devordan biri bo‘ylab yoki burchak boshiga joylashtirish. Sig‘masa qo‘llanmaydi. |
| 4 | Joylashtirishdagi to‘qnashuvlar va xona chegarasidan chiqish qizil ramka bilan belgilanadi. |
| 5, 6 | Tayyorlik bo‘limida eshik ochilishi va tortma oldidagi bo‘shliq bo‘yicha ogohlantirish. Tekshiruv taxminiy geometriya asosida. |
| 10 | Suv, elektr va gaz nuqtalari koordinatalari, rangli 3D qatlam va yashirish. |
| 13 | Oddiy modullarning simmetrik nusxasi. Burchak modullari uchun katalogdagi chap/o‘ng variant kerak. |
| 14 | Modullar guruhini shu hisobning brauzer kutubxonasiga saqlash va boshqa loyihaga qo‘shish. |
| 19 | Shaffof korpus ko‘rinishi. |
| 23 | Tanlangan modullar korpus qalinligini o‘zgartirishda parametrik detallar qayta hisoblanadi. Qo‘lda o‘lchangan overrides saqlanadi. |
| 27, 28 | To‘rtburchak detalga paz yoki o‘yiq, chuqurlik va freza diametri. 3D geometriya, presadka chizmasi, JSON ishlov rejasi. G-code/postprotsessor yo‘q. |
| 30, 55 | Detal tola yo‘nalishi 3D va raskroyga beriladi. Tolasiz detallarni aylantirish alohida sozlanadi. |
| 31 | Bir yo‘nalishda yonma-yon fasadlarning 3D naqshini davom ettirish. Raskroyda uzluksiz naqsh guruhlarini avtomatik joylash hali yo‘q. |
| 33, 34 | Detal vazifasi asosida ko‘rinadigan qirralarga kromka taklif qilish va qolganlarini ogohlantirish. Maxsus konstruksiyada qo‘lda tekshiriladi. |
| 38 | Burchak karuseli va chiqariladigan savatning sxematik animatsiyasi, katalog furniturasini bog‘lash. Aniq model, yuk va presadka tasdiqlanishi kerak. |
| 40 | Ikki eshikli oddiy korpusning buklanadigan eshik animatsiyasi. Standart petlya teshiklari o‘rniga maxsus presadka andozasi kerak. |
| 41, 42 | Mavjud Blum/Hettich petlya andozasini tanlash, detal teshiklarini nomli andoza sifatida saqlash va qo‘llash. Artikulni ishlab chiqaruvchi chizmasi bilan tekshirish kerak. |
| 45 | Teshik chuqurligi, detal chegarasi, qo‘lda kiritilgan noto‘g‘ri teshiklar tekshiruvi. |
| 48, 49 | Ag‘darish o‘qi bo‘yicha presadka sxemasi PDF, sverlo/freza va chuqurliklar ro‘yxati. |
| 51 | Mavjud qoldiqlar ombori va qoldiqdan raskroy shu oynada ochiladi. |
| 57 | Qoldiq bo‘laklar uchun bitta QR va o‘lcham/materialli PDF etiketkalar. |
| 58 | Guillotine raskroyda qadamlar slayderi va kesiladigan chiziq. List chetini tozalash operator tomonidan bajariladi. |
| 61–64 | List, kromka va furnitura qoldig‘i, minimum, buyurtma bandi va yetishmayotgan miqdor. Hisobga bog‘langan Supabase ombori, qurilmalararo yangilash va eskirgan versiyada yozishni rad etish. |
| 76 | Amaldagi xarajatlar, kiritilmaganlari uchun smeta, jami tannarx va foyda. |
| 79 | Har paket uchun korpus/fasad materiali va ustama tanlanadi, qayta hisoblangan uchta narx PDFga chiqadi. |
| 80 | Sana va summali to‘lovlar tarixi, bo‘lib-to‘lash rejasi, bekor qilish va qolgan to‘lov. |
| 82–84 | Mijoz, manzil, xarita havolasi, kirish ko‘rsatmasi, muddat, shartlar. Shartnoma va o‘lchov varaqasi PDF. |
| 97 | Matnli buyruqda tanlangan/chapdagi/o‘ngdagi modul eni, bo‘yi, chuqurligini o‘zgartirish. Natija ko‘rsatilgach qo‘llanadi. Bu qoidalarga asoslangan parser. |
| 98, 99 | Mavjud AI yordamchiga loyiha konteksti bilan tannarx va fasad/ruchka tavsiyasi uchun tayyor so‘rovlar. AI xizmati sozlangan bo‘lishi kerak. |
| 100 | Joylashuv, foydalanish, kromka, presadka, ishlov, raskroy va narx ogohlantirishlari bir joyda. |

## Saqlanish

Detal, konstruksiya, kommunikatsiya va moliyaviy ma’lumotlar loyiha tarkibida `.m3d` va mavjud bulut saqlashiga kiradi. Materiallar, qoldiq plitalar va furnitura ombori Supabase’da hisob bo‘yicha saqlanadi. Eski mahalliy ombor birinchi ochilishda ko‘chadi va original localStorage zaxirasi saqlanadi. Mavjud bulut omboriga eski qoldiq avtomatik qo‘shilmaydi. Guruh kutubxonasi va presadka andozalari mahalliy qoladi. Internet uzilganda yozish muvaffaqiyatli deb ko‘rsatilmaydi; qayta ulanish va Yangilash orqali tiklanadi.

## Tekshiruv

- `npm test`: to‘rt devorga joylashtirish, chegaralar, nusxada IDlar, presadka, qalinlik, ishlov, import, ombor bandi, tannarx, buyruq, raskroy va 10 ta TV modul regressiyasi.
- `npm run build`.
- Windows Edge, mahalliy sinov auth/RPC orqali haqiqiy `web/main.ts` kirish nuqtasi. Tugmalar, loyiha tiklash, ombor, 390 px mobil ko‘rinish. 3D buklanish, paz geometriyasi, shaffoflik alohida tekshirilgan.
- Shartnoma, o‘lchov varaqasi, narx taklifi va ag‘darish sxemasi PDF.js orqali o‘qildi, har biri 1 sahifa va matnli. Qoldiq etiketkasi alohida PDFga chiqariladi.
- Haqiqiy telefon, stanok, freza va furnitura bilan fizik sinov, pullik AI javobi tekshirilmagan.

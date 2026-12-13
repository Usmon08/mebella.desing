# MEBELLA3D obunasi

- Har bir tasdiqlangan hisobga muharrirni ilk bor ochganida, billing ishga tushganidan keyin, **168 soat bepul**. Eski hisoblar ham shu tartibda to‘liq sinov oladi. Sinov uchun karta talab qilinmaydi. Chiqib-kirish yoki boshqa qurilma muddatni yangilamaydi.
- Muddati tugasa, foydalanuvchi **50 000 UZS** (5 000 000 tiyin) to‘lab, to‘lov tasdiqlangan vaqtdan boshlab Toshkent vaqti bilan bir kalendar oyga muharrirni ochadi. Keyingi oy uchun qo‘lda yana to‘laydi. Avtomatik yechish yo‘q.
- Kirish nazorati: browserdagi muharrir birinchi ochilishda va ochiq turganda davriy tekshiriladi; bulut loyihalariga ruxsat har bir bazaviy so‘rovda tekshiriladi. Mavjud loyihalar va ilgari yuklab olingan mustaqil 3D eksportlar o‘zgarmaydi. Statik muharrir kodi yuborilgan nusxalarini masofadan qaytarib olish mumkin emas.
- Mijozga beriladigan havola yoki checkout qaytish manzili to‘lovning isboti emas. Faqat Payme tasdiqlagan `PerformTransaction` orqali muddat boshlanadi. Bekor qilingan to‘lov ruxsat bermaydi. MEBELLA3D karta ma’lumotlarini saqlamaydi; karta ma’lumotlari Payme sahifasida qoladi.

## Jonli saytga yoqishdan oldin

1. Alohida Supabase sinov bazasida migratsiyalarni qo‘llang. Jonli bazani bu sinovga ishlatmang. Payme Business sinov kassasida billing hisob kaliti `order_id` va Merchant API manzili `https://<sinov-host>/api/payme`. Payme ushbu HTTPS manzilga kirishi kerak; Vercel himoyasi webhookni bloklamasligini tekshiring. Editorga ommaviy kirish berish shart emas.
2. Faqat sinov deploymentiga `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, serverga `SUPABASE_SECRET_KEY`, `PAYME_MODE=test`, sinov `PAYME_MERCHANT_ID`, serverga `PAYME_KEY`, `MEBELLA_SITE_URL=https://<sinov-host>/`, buildga `MEBELLA_BILLING_ENABLED=true` ni bering. Payme Merchant API HTTP Basic logini `Paycom`; kassa uchun tegishli parolni server siriga kiriting, gitga yoki chatga emas.
3. **Sinov bazasida** `update public.mebella_billing_config set enabled=true where singleton;` orqali yoqing. Birinchi login, 7 kunlik muddat, tugagan sinov, rad etilgan va muvaffaqiyatli to‘lov, takroriy callback, bekor qilish, bir akkauntdan boshqa akkauntga o‘tish hamda telefonda checkoutdan qaytishni tekshiring. Payme Business’ning [rasmiy sinov rejimi](https://developer.help.paycom.uz/pesochnitsa/) orqali tekshiring; lokal simulyatsiya bu bosqich o‘rnini bosmaydi.
4. Real kassada xizmat va fiskal chek sozlamalarini Payme Business’da tasdiqlang; bu o‘zgarishning o‘zi fiskal sozlamalarni ro‘yxatdan o‘tkazmaydi. To‘lov sozlamalari va ishga tushirish tasdiqlangandan keyin jonli bazaga migratsiyani **o‘chiq holatda** qo‘llang. Jonli varsni faqat Production’ga kiriting (`PAYME_MODE=live`, haqiqiy kalitlar va checkout qaytish domeni) va yangi deployni `enabled=false` bilan tekshiring. Shundan keyingina jonli bazada obunani yoqing. Avvalgi obunalar bo‘lmasa mavjud foydalanuvchilar dastlab 7 kunlik sinov oladilar.
5. Favqulodda qaytish: `update public.mebella_billing_config set enabled=false where singleton;`. Bu yangi checkoutlarni yopadi va muharrirga odatiy kirishni tiklaydi. Oldin boshlangan to‘lov callbacklari izchilligini saqlang; kassani o‘chirish yoki o‘chirilgan checkoutlarni qaytarishni Payme bilan muvofiqlashtiring. Obuna yoki loyiha jadvallarini o‘chirmang.

## Mahalliy tekshiruv

- `npm run build`
- `npm install --prefix /tmp/mebella-billing-qa @electric-sql/pglite@0.3.15` so‘ng `PGLITE_ENTRY=/tmp/mebella-billing-qa/node_modules/@electric-sql/pglite/dist/index.js node tests/billing.mjs`.
- Brauzer sinovi: `MEBELLA_BILLING_ENABLED=true SUPABASE_URL=https://example.supabase.co SUPABASE_PUBLISHABLE_KEY=sb_publishable_test npm run build` so‘ng `node tests/billing-browser.cjs` (Playwright Core va Edge; muqobil Chromium uchun `ORBIT_PLAYWRIGHT_PATH` va `MEBELLA_CHROMIUM`).

# MEBELLA3D × Paynet UWS

- Obuna yoqilgach, hisob bilan muharrirga birinchi kirishda 168 soat bepul. Eski hisoblar ham to‘liq sinov oladi. Sinov uchun karta talab qilinmaydi.
- Muddati tugasa, foydalanuvchi saytdan 12 xonali to‘lov kodini olib, Paynet ilovasidagi «MEBELLA3D» xizmatida kiritadi. 50 000 so‘m to‘langanini Paynet tasdiqlasa, shu akkaunt Toshkent vaqti bilan bir kalendar oyga ochiladi. Oylik to‘lovni foydalanuvchi o‘zi qayta qiladi. Kartadan avtomatik yechish yo‘q.
- Oddiy Xolis QR yoki mijoz yuborgan chek obunani ochmaydi. Server faqat haqiqiy Paynet UWS so‘rovi orqali muddat beradi. Mavjud loyihalar o‘chmaydi; ilgari yuklab olingan mustaqil 3D fayllar o‘zgarmaydi.
- Bu branch Payme’ni ishlatmaydi. Eski Payme sinov branchini merge/deploy qilmang. Ushbu SQL migratsiya oldingi Payme draft migratsiyasi qo‘llanmagan baza uchun; qo‘llangan bo‘lsa avval alohida moslashtirish kerak. Jonli bazaga ushbu ish doirasida hech narsa yozilmagan.

## Paynet bilan kelishish

[Rasmiy UWS yo‘riqnomasi](https://paynet.uz/developer-guide/uz.html) va [hamkorlikka ariza](https://paynet.uz/uz/for-partners). Paynet bilan quyidagilarni tasdiqlang:

1. «MEBELLA3D» xizmatining taklif qilinadigan sinov va jonli `serviceId` raqamlarini, ular farq qilishi kerakmi-yo‘qligini, Xolis biznes hamyoniga hisob-kitob qilish mumkinligi va xizmatning Paynet ilovasidagi ro‘yxatdan topiladigan nomi. Xolis QR borligi UWS shartnomasi yoki ayni hamyonga tushumni anglatmaydi.
2. Anketada `client_id`: 12 xonali, boshida 0 bo‘lmagan, MEBELLA3D tomonidan bir oylik hisob uchun beriladigan yagona kod; so‘rov/javobdagi `fields.client_id` matn ko‘rinishida. Narx: 5 000 000 tiyin. Kassa/chek/fiskal sozlamalari, qaytarish siyosati, hamyon, hisobot manzili va sinov talablari alohida tasdiqlanadi.
3. UWS endpoint: `https://<tasdiqlangan-host>/api/uws`. Paynet bilan HTTPS/TLS 1.3, TAS-IX marshruti, ulanish va ish vaqti bo‘yicha talablarga mosligini sinab ko‘ring. Vercel yoki uning joriy regioni TAS-IX/500 ms mezoniga javob beradi deb taxmin qilmang; kerak bo‘lsa Paynet tasdiqlagan tarmoqda gateway joylashtirib, manba IP bo‘yicha nazoratni qayta sertifikatsiya qiling. Ilova to‘lov endpointini faqat Vercel tasdiqlagan IP headeri va Paynet e’lon qilgan manzillardan qabul qiladi, Basic Auth ham talab qilinadi. Parolni Paynet bilan xavfsiz kanal orqali almashing, chat yoki git orqali emas.

## Xavfsiz ishga tushirish

1. Alohida test Supabase bazasiga migratsiyalarni qo‘llang. Jonli loyihalar/test bir bazada bo‘lmasin. Test deploy: Supabase URL/publishable/server secret, `PAYNET_UWS_MODE=test`, test serviceId/login/parol, `MEBELLA_BILLING_ENABLED=true`. Test xizmati ilovada ko‘rinmaguncha `PAYNET_LISTING_READY=false`. Admin deployment himoyasi Paynet’ning test so‘rovlariga xalaqit bermasligini tekshiring.
2. Test bazasida `update public.mebella_billing_config set enabled=true where singleton;` va test listing tasdiqlangach `PAYNET_LISTING_READY=true`. Eski va yangi hisob, 7 kunlik muddat, to‘lov kodini ikki qurilmadan qayta olish, noto‘g‘ri summa/kod, to‘lov, takroriy tranzaksiya, uzilgan javobdan keyin status, bekor qilish, solishtirish, va telefonda muharrirga avtomatik qaytishni Paynet bilan sinang. Paynet ilovasidan qaytish va brauzerning orqaga/oldinga keshi orqali o‘sha sahifaga qaytishni alohida tekshiring: bitta tasdiqlangan to‘lov, boshqa to‘lovga ehtiyoj yo‘q. Maxsus konnektor, QR yoki o‘zicha checkout URL ishlatmang.
3. Paynet rasmiy sinovlari, listing/hamyon va ishga tushirish tasdiqlangach, jonli bazaga migratsiyani **o‘chiq holda** qo‘llang. Production’ga alohida sirlar va `PAYNET_UWS_MODE=live` kiriting. Nom, server endpoint/IPS, loyiha ruxsati va rollback sinovidan keyingina DB flagini va listingni yoqing. `PAYNET_LISTING_READY=false` yangi kod berishni yopadi, oldingi kodni avtomatik bekor qilmaydi. Favqulodda DB flagini `false` qiling, yangi to‘lovlar qabul qilinmaydi, odatiy muharrirga kirish qaytadi; tranzaksiya jurnali va foydalanuvchi fayllarini saqlang.
4. Checkout bosilganda karta saytda yig‘ilmaydi. Obuna muddati davomida qaytarishni Paynet tasdiqlasa, server shu to‘lov bergan ruxsatni olib tashlaydi. To‘lovlar holati paywall ochiq turganda vaqti-vaqti bilan qayta tekshiriladi; bulutdagi loyihalar ruxsati bazada tekshiriladi.

## Mahalliy tekshiruv

- `npm run build`
- `npm install --prefix /tmp/mebella-billing-qa @electric-sql/pglite@0.3.15`; `PGLITE_ENTRY=/tmp/mebella-billing-qa/node_modules/@electric-sql/pglite/dist/index.js node tests/billing.mjs`.
- Brauzer: `MEBELLA_BILLING_ENABLED=true SUPABASE_URL=https://example.supabase.co SUPABASE_PUBLISHABLE_KEY=sb_publishable_test npm run build`, so‘ng PGLITE_ENTRY bilan `node tests/billing-browser.cjs` (Playwright Core va Edge; muqobil Chromium uchun `ORBIT_PLAYWRIGHT_PATH` va `MEBELLA_CHROMIUM`).

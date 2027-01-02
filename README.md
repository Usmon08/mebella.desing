# MEBELLA3D Web

Mebel loyihalarini brauzerda chizish, detallash va ishlab chiqarishga tayyorlash. Windows dasturidan chiqarilgan `.m3d` faylini **Bulut / fayl** menyusidan ochish mumkin.

## Mahalliy ishga tushirish

```sh
npm ci
npm run build
npm run preview
```

Brauzerda `http://127.0.0.1:4173` manzilini oching. Bulut sozlanmagan muhitda **Saqlash** loyihani `.m3d` fayli sifatida yuklaydi.

## Supabase va Vercel

1. `supabase/migrations` papkasidagi migratsiyani MEBELLA3D uchun ajratilgan Supabase loyihasiga qo‘llang.
2. Supabase Auth’da email orqali ro‘yxatdan o‘tish va kirishni yoqing. **URL Configuration** bo‘limida **Site URL**ni sayt manziliga (masalan, `https://mebella.vercel.app`) sozlang. Tashqi foydalanuvchilarga tasdiqlash xatlarini yuborish uchun SMTP xizmatini ulang. Saytda **Bulut / fayl → Ro‘yxatdan o‘tish** orqali hisob ochiladi.
3. GitHub repozitoriysini Vercel’ga import qiling. Kod alohida papkaga joylangan bo‘lsa, Vercel’da o‘sha papkani **Root Directory** qilib belgilang.
4. Vercel muhit o‘zgaruvchilariga `SUPABASE_URL` va `SUPABASE_PUBLISHABLE_KEY` qiymatlarini kiriting va qayta deploy qiling. Mahalliy yig‘ish uchun ularni `.env.local` fayliga qo‘yish mumkin. `SUPABASE_PUBLISHABLE_KEY` uchun `sb_publishable_` bilan boshlanadigan kalit ishlatiladi.

Hisobga kirgandan keyin **Saqlash** faol loyihani Supabase’ga yozadi. **Bulut / fayl** oynasida shu hisobdagi loyihalar ko‘rinadi. Bir loyiha ikki qurilmada o‘zgargan bo‘lsa, tizim eski nusxa bulutdagi yangi nusxaning ustiga yozilishiga yo‘l qo‘ymaydi. **Bulutga nusxa saqlash** joriy holatni alohida loyiha sifatida saqlaydi.

## Brauzerda eksport

- Yig‘ish kartasi, etiketka yoki hisobotda brauzer chop etish oynasidan **Save as PDF**ni tanlang. Ishlab chiqarish versiyasi ZIP faylida yig‘ish kartalari chop etiladigan HTML ko‘rinishida saqlanadi.
- Mijozga yuborish uchun HTML, GLB va USDZ fayllari mavjud. Mahalliy Wi-Fi havolalari va Windows’dagi taklifni tasdiqlash servisi ushbu brauzer versiyasiga ko‘chirilmagan.
- Qoldiq ombori, furnitura qoldig‘i, andozalar va ishlab chiqarish versiyasi ZIP arxivlari shu brauzerda saqlanadi. Supabase hisobdagi loyiha hujjatlarini saqlaydi.

## Suratdan qoralama (OpenAI)

Aqlli vositalar oynasidagi **Suratdan loyiha** funksiyasi kichraytirilgan oshxona suratini serverdagi `/api/photo-to-project` funksiyasiga yuboradi. Server Supabase sessiyasi va sinov/obuna muddatini tekshiradi, keyin rasmni OpenAI’ning `gpt-6.2-sol` vision modeliga jo‘natadi. Model faqat ko‘rinib turgan jihozlarni belgilaydi; yaratilgan joylashuv taxminiy qoralama bo‘lib, o‘lcham, montaj yoki raskroy uchun kafolat bermaydi.

Vercel project sozlamalarida `OPENAI_API_KEY` ni **Secret** sifatida kiriting (Production’da mavjud bo‘lsa, qayta kiritish shart emas). Preview sinovlari uchun Preview muhitiga ham kalit qo‘shing. Kalit hech qachon `VITE_*` prefiksi bilan berilmaydi va brauzerga yuborilmaydi. OpenAI API alohida billing asosida ishlaydi; ChatGPT obunasi API kreditini bermaydi. Surat OpenAI’ga yuborilishidan oldin brauzerda JPEG ko‘rinishiga kichraytiriladi.

## Suratdan loyiha limiti va AI tokenlari

- Yangi hisoblarda bepul sinov Supabase Auth `created_at` vaqtiga qarab **3 kun** davom etadi. Sinov paytida rasm tahlili faqat **1 marta** ishlaydi.
- Faol obunada har bir hisobga harakatlanuvchi 30 kunlik davr uchun **5 ta** tahlil beriladi. Limit tugagach, AI token ishlatiladi; **1 token = 1 tahlil**.
- Token paketlari: **1 ta — 4 990 so‘m**, **5 ta — 20 990 so‘m**, **10 ta — 34 990 so‘m**. Buyurtma va balans Supabase RPC orqali himoyalangan.
- Vercel server secrets: `OPENAI_API_KEY`, `HAMYON_SHOP_ID`, `HAMYON_SHOP_KEY`, `MEBELLA_PAYMENT_RPC_SECRET`. Ularni frontend `VITE_*` o‘zgaruvchisi qilib bermang.
- HamyonAPI’da faqat bitta `complete_url` sozlang: `https://mebella.vercel.app/api/hamyon-complete`. Shu endpoint obuna va AI-token buyurtmalarini buyurtma ID orqali ajratadi; callback imzosi serverda tekshiriladi. Ixtiyoriy `prepare_url` bo‘sh qoldirilishi mumkin. Tokenlar faqat `paid` tasdiqidan keyin qo‘shiladi. HamyonAPI callback manzilini do‘kon sozlamalarida qabul qiladi: https://hamyon-api.uz/.

Rasm tahlili faqat ko‘rinadigan jihozlarni aniqlab, taxminiy qoralama yaratadi; ishlab chiqarish o‘lchamlari va raskroyni foydalanuvchi tekshirishi kerak. OpenAI API chaqiruvi haqiqiy so‘rov yuborilganda alohida hisoblanadi.

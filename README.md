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

Aqlli vositalar oynasidagi **Suratdan loyiha** funksiyasi kichraytirilgan oshxona suratini serverdagi `/api/photo-analyze` funksiyasiga yuboradi. Server Supabase sessiyasi va sinov/obuna muddatini tekshiradi, keyin rasmni OpenAI’ning `gpt-6-luna` vision modeliga jo‘natadi. Model faqat ko‘rinib turgan jihozlarni belgilaydi; yaratilgan joylashuv taxminiy qoralama bo‘lib, o‘lcham, montaj yoki raskroy uchun kafolat bermaydi.

Vercel project sozlamalarida `OPENAI_API_KEY` ni **Secret** sifatida kiriting (Production’da mavjud bo‘lsa, qayta kiritish shart emas). Preview sinovlari uchun Preview muhitiga ham kalit qo‘shing. Kalit hech qachon `VITE_*` prefiksi bilan berilmaydi va brauzerga yuborilmaydi. OpenAI API alohida billing asosida ishlaydi; ChatGPT obunasi API kreditini bermaydi. Surat OpenAI’ga yuborilishidan oldin brauzerda JPEG ko‘rinishiga kichraytiriladi.

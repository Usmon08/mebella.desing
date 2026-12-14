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

## HamyonAPI orqali obuna

- MEBELLA3D Supabase loyihasiga `supabase/migrations/20261214180000_mebella_hamyon.sql` migratsiyasi qo‘llanadi. 30 kun 100 000 so‘m, 365 kun 990 000 so‘m.
- Vercel’da faqat server uchun `HAMYON_SHOP_ID`, `HAMYON_SHOP_KEY`, `MEBELLA_PAYMENT_RPC_SECRET` maxfiy o‘zgaruvchilari kerak. Hech birini `VITE_*` yoki frontend kodiga qo‘ymang.
- HamyonAPI do‘kon sozlamalarida `prepare_url` = `https://mebella.vercel.app/api/hamyon-prepare`, `complete_url` = `https://mebella.vercel.app/api/hamyon-complete`. Rasmiy base URL `https://hamyon-api.uz`.
- Mijoz buyurtma yaratganda aniq summa 0–99 so‘mga farq qilishi mumkin; bu HamyonAPI bir vaqtda bir xil summali to‘lovlarni qabul qilmasligi uchun. To‘lov oynasi haqiqiy summani ko‘rsatadi.
- `complete_url` xabaridagi imzo, shop ID, payment ID, summa va buyurtma ID serverda tekshiriladi. Baza RPC si bir payment ID bo‘yicha obunani faqat bir marta uzaytiradi. Brauzerdagi xabar obunani o‘zgartirmaydi.
- Jonli pul bilan sinovdan oldin HamyonAPI test holati va bitta haqiqiy to‘lov callbackini tekshiring. Callback yetib kelmasa, buyurtma va karta o‘tkazmasini administrator qo‘lda solishtirishi kerak.

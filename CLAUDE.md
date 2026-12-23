# Loyiha: iphone-market
Telegram Mini App. index.html (UI), api/index.js (server + bot webhook), schema.sql (Supabase).

## Deploy
1. Supabase SQL Editor'da schema.sql ni bir marta ishga tushirish.
2. Vercel env (Production): TELEGRAM_BOT_TOKEN, PAYMENT_PROVIDER_TOKEN, ADMIN_IDS, SUPABASE_URL, SUPABASE_SECRET_KEY
3. npx vercel link --yes --project iphone-market --token "$VERCEL_TOKEN"
4. npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"
5. Bir marta ochish: https://<domen>/api?setup=1
Kalitlarni fayllarga yozmang.

Hozirgi usul (CLI ishlamasa): fayllarni private GitHub repo `iphone-market` ga yuklash, Vercel'da Import qilish (loyiha nomi: iphone-market). GitHub'dagi har bir o'zgarish avtomatik production'ga chiqadi.

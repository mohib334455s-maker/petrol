# Turkman ERP (Petrol)

سیستم عملیاتی بازرگانی — آزیا آریا لمتید / ترکمن پترولیم  
رابط کاربری به **دری افغانستانی**، تقویم **شمسی خورشیدی** (حمل، ثور، جوزا، سرطان…)

## پیش‌نیاز

- Node.js 20+
- PostgreSQL (برای محیط واقعی)

## نصب و اجرا

```bash
npm install
cp .env.example .env
# DATABASE_URL را در .env تنظیم کنید
npm run db:migrate
npm run db:seed
npm run dev
```

باز کنید: http://localhost:3000

## ورود اولیه (پس از seed)

| نام کاربری | رمز |
|------------|-----|
| `turkman` | `aria1234` |

حالت **دمو** به‌صورت پیش‌فرض فعال است (`DEMO_AUTH=true`). روی Vercel هم این متغیرها را بگذارید:

```
DEMO_AUTH=true
NEXT_PUBLIC_DEMO_AUTH=true
ALLOW_LOCAL_DEMO_FALLBACK=true
NEXT_PUBLIC_ALLOW_LOCAL_DEMO_FALLBACK=true
```

با این تنظیمات اگر دیتابیس خطا بدهد، عملیات از مسیر محلی ادامه می‌یابد تا بتوانید همه بخش‌ها را تست کنید.

## ویژگی‌ها

- دو شرکت: آزیا آریا لمتید و ترکمن پترولیم
- قرارداد، خرید، فروش، مشتری، تأمین‌کننده، گدام، دفتر روزنامه
- خروجی PDF/Excel
- پشتیبان‌گیری در تنظیمات

## استقرار

Framework: **Next.js** — Vercel یا هر هاست Node.js با PostgreSQL

# STOMA TEST — Telegram Mini App

## Tayyorlangan
- PDFdan 800 ta savol va variantlar ajratildi; savol matni va variantlar o‘zgartirilmagan.
- Har bir urinishda barcha 800 savol aralash tartibda beriladi.
- Javob yuborilgach, qayta tanlab bo‘lmaydi.
- Bir nechta javob talab qiladigan savollar uchun ko‘p tanlov interfeysi mavjud.
- Natijalar SQLite bazasida saqlanadi.

## Javob kaliti haqida muhim eslatma
PDFda javoblar belgilanmagan. Shuning uchun tekshirilmagan 798 ta savolga soxta javob qo‘shilmadi. Hozircha `data/answers.json` ichida 1–2-savollarning javobi bor. `data/answer_key_template.csv` ichida 800 savolning barchasi uchun kalit kiritish jadvali mavjud. Ko‘p javobli savolda `A;C;E` shaklida kiriting. `answers.json` formati: `{"1":["E"],"2":["E"],"3":["A","C"]}`.

## Windows’da ishga tushirish
1. ZIPni oching va papkada PowerShell oching.
2. `py -m venv .venv`
3. `.\.venv\Scripts\Activate.ps1`
4. `pip install -r requirements.txt`
5. `.env.example` faylidan nusxa olib `.env` deb nomlang.
6. `.env` ichiga BotFather tokeni va HTTPS hosting URL manzilini yozing.
7. `python main.py`

## Hosting va bot
Mini App uchun ommaviy HTTPS URL zarur. Loyihani HTTPS beradigan hostingga joylang (masalan Render/Railway), so‘ng `.env` dagi `WEBAPP_URL` ni hosting URL ga o‘rnating. Bot tokenini faqat `.env` da saqlang va hech kimga yubormang. Botning `/start` buyrug‘i Mini App tugmasini chiqaradi.

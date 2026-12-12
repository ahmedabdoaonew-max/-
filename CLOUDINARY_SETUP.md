# ربط Cloudinary (مرة واحدة — وتقدر تغيّره في أي وقت)

1. اعمل حساب على cloudinary.com وانسخ **Cloud Name** من الـ Dashboard.
2. Settings → Upload → **Upload presets** → Add upload preset
   - Signing Mode: **Unsigned**
   - (اختياري) Folder: academy
   - احفظ وانسخ اسم الـ preset.
3. افتح لوحة الأدمن → **الإعدادات** → كارت "ربط Cloudinary":
   اكتب Cloud Name + Upload Preset → **حفظ** → **اختبار الربط**.
4. بعدها هتلاقي زر "📤 رفع من الجهاز" تحت أي خانة صورة أو فيديو في لوحة الأدمن
   (الكتب، الأطباء، المحاضرات، الشهادات، اللوجو، الأقسام...). بعد الرفع الرابط بيتحط تلقائياً، اضغط حفظ.

للتغيير لاحقاً: عدّل القيم من نفس الكارت. (أو القيم الافتراضية في `js/cloudinary-config.js`.)
⚠️ ماتكتبش API Secret في الموقع نهائياً.

---
name: iot-improvements
description: Use when the user asks for improvement suggestions, a review, refactoring ideas, "what can be better", next steps or a quality check for this IoT temperature/humidity project (ESP32 + DHT22 sensor, Node.js/Express/Mongoose backend on Render, React/Vite/Recharts dashboard on Vercel). Hebrew triggers - "הצעות לשיפור", "מה אפשר לשפר", "תשפר את הפרויקט", "תן רעיונות", "סקירת קוד", "מה הצעד הבא בפרויקט".
---

# הצעות לשיפור - פרויקט IoT Temperature Sensor

## מטרה
לתת הצעות שיפור **קונקרטיות, מבוססות על הקוד בפועל**, מדורגות לפי ערך, עבור כל שכבות המערכת.
כל הצעה חייבת להצביע על קובץ ושורה אמיתיים - לא עצות כלליות שמתאימות לכל פרויקט.

## מפת המערכת (בדוק שהיא עדיין נכונה לפני שאתה נשען עליה)

| שכבה | קבצים | תפקיד |
|------|-------|-------|
| חומרה | `ESP32_code/main/main.ino`, `config.h` (כתובת שרת + Root CA), `secrets.h` (לא ב-git) | קורא DHT22 בפין 16, שולח POST מאומת-תעודה עם `X-API-KEY` כל 10 דקות, עם ניסיונות חוזרים |
| Backend | `backend/server.js` (הפעלה), `backend/src/app.js` (נתיבים), `src/store.js` (Mongo), `src/validation.js`, `src/alerts.js`, `src/auth.js`, `src/push.js`; בדיקות ב-`backend/test/` | Express 5 + Mongoose. `/update-sensor`, `/api/status`, `/api/history`, `/api/alerts`, `/api/settings`, `/api/login`, `/api/push/*` |
| Frontend | `frontend/src/App.jsx`, `hooks.js`, `api.js`, `push.js`, `components/*.jsx`, `public/sw.js`, `public/manifest.webmanifest` | PWA בעברית: מצב נוכחי, גרף, נקודות קיצון, התראות, הגדרות ספים, Web Push |
| DevOps | `deploy.ps1`, `.github/workflows/ci.yml`, Render (backend), Vercel (frontend) | בדיקות + lint + build ← אישור ← commit + push. push ל-main = פריסה |
| תיעוד | `README.md`, `backend/.env.example` | יכולות, אבטחה, משתני סביבה, API |

זרימת הנתונים: חיישן ← ESP32 ← HTTPS ← Express ← MongoDB Atlas ← Express ← React.
כשאתה מציע שינוי בשכבה אחת, בדוק את ההשפעה על השכבה שמולה (למשל שינוי פורמט JSON בשרת שובר את ה-ESP32 או את ה-frontend).

## תהליך עבודה

1. **קרא את הקוד העדכני** - את כל הקבצים במפה למעלה (וכל קובץ קוד חדש שנוסף). אל תסתמך על המפה בלבד.
2. **עבור על הצ'קליסט** למטה לפי שכבות. לכל ממצא רשום קובץ:שורה.
3. **השווה תיעוד מול קוד** - כל טענה ב-README (למשל ספריות אבטחה, rate limiting) חייבת להתקיים בקוד וב-`package.json`. פער הוא ממצא.
4. **דרג** כל הצעה: השפעה (גבוהה/בינונית/נמוכה) × מאמץ (קטן/בינוני/גדול).
5. **הצג** בפורמט שבסוף הקובץ. אל תשנה קבצים - רק הצע. ממש רק אם המשתמש מבקש במפורש.

## צ'קליסט לפי שכבה

### ESP32 (`main.ino`)
- טיפול בקריאות לא תקינות מה-DHT22 (`isnan`) לפני שליחה - `String(NAN)` יוצר JSON לא תקין.
- סדר הפעולות ב-`loop()`: האם יש המתנה ארוכה לפני המדידה הראשונה אחרי הדלקה?
- HTTPS: האם יש אימות תעודה (root CA) או שהחיבור לא מאומת?
- התאוששות: חיבור WiFi מחדש, timeout ל-HTTP, retry/buffer כשהשרת (Render free tier) מתעורר משינה.
- `delay()` חוסם מול `millis()`; צריכת חשמל (deep sleep) אם רלוונטי.
- כתובת שרת מקודדת בקוד - להעביר ל-`secrets.h`/config.

### Backend (`server.js`)
- אימות קלט ל-query params (`start`, `end`, `range`): תאריך לא תקין, מערך במקום מחרוזת, start > end. האם מחזיר 400 או 500?
- השוואת API key - `timingSafeEqual` מול `!==`.
- Rate limiting ו-validation בפועל מול מה שה-README מבטיח.
- אינדקס על `timestamp` במודל (כל השאילתות ממיינות/מסננות לפיו).
- `limit(5000)` - כמה נקודות בפועל ב-30 יום כל 10 דקות? האם צריך downsampling/aggregation בשרת?
- סגירה מסודרת (graceful shutdown), endpoint של health check ל-Render.
- מבנה: הפרדה ל-routes/models/middleware כשהקובץ גדל; בדיקות (אין כרגע `test` אמיתי).

### Frontend (`App.jsx` + components)
- בדיקת `res.ok` לפני `res.json()` - תגובת שגיאה (`{error: ...}`) שמגיעה ל-`rawData.map` תקרוס.
- Race condition בין בקשות כשמחליפים פילטר מהר (AbortController).
- מצב `custom` בלי תאריכים - מה נשלף ומה מוצג בכותרת?
- אזורי זמן: התאריכים בטווח המותאם נשלחים כ-UTC (`Z`) בזמן שהמשתמש בישראל.
- כתובת השרת מקודדת - להעביר ל-`import.meta.env.VITE_API_URL`.
- מצבי UI: שגיאה, אין נתונים, "נתון אחרון לפני X דקות" (זיהוי חיישן שהפסיק לשדר).
- `Math.max(...arr)` על מערכים גדולים; `useMemo` לחישובים; inline styles חוזרים → CSS classes.
- נגישות ו-RTL: `lang`/`dir` ב-`index.html`, ניגודיות, תוויות לשדות תאריך.

### DevOps ותיעוד
- `deploy.ps1` עושה `git add .` - סיכון להעלאת קבצים לא רצויים; אין בדיקת lint/build לפני push.
- `.gitignore` - האם מכסה `.env`, `secrets.h`, `node_modules` בכל התיקיות?
- `backend/package.json` - שם החבילה (`node_js`), `engines`, script לבדיקות.
- README - התאמה לקוד, הוראות הרצה מקומית, משתני סביבה נדרשים (`MONGO_URI`, `SECRET_API_KEY`, `ALLOWED_ORIGINS`, `PORT`).
- CI (GitHub Actions) ל-lint ו-build.

## טעויות נפוצות שיש להימנע מהן
- עצות גנריות ("להוסיף tests", "לשפר אבטחה") בלי קובץ:שורה ובלי הצעה קונקרטית מה לכתוב.
- הצעה שמשנה את חוזה ה-API בלי לציין שגם ה-ESP32 וגם ה-frontend צריכים להתעדכן.
- להציע ספרייה כבדה כשתיקון של 3 שורות מספיק.
- לחזור על ממצא שכבר תוקן - תמיד לבדוק את הקוד העדכני.
- לכלול פרטים אישיים של המשתמש בהצעות, בקוד לדוגמה או בתיעוד.

## פורמט הפלט (בעברית)

```
## סיכום
<2-3 משפטים: מצב הפרויקט ו-3 השיפורים החשובים ביותר>

## הצעות לפי עדיפות
| # | שכבה | הצעה | קובץ:שורה | השפעה | מאמץ |
|---|------|------|-----------|-------|------|

## פירוט
### 1. <כותרת>
- **הבעיה:** מה קורה היום ולמה זה מפריע
- **ההצעה:** מה לשנות, עם קטע קוד קצר כשזה עוזר
- **השפעה על שכבות אחרות:** אם יש

## Quick wins
<הצעות שלוקחות פחות מ-10 דקות>
```

בסוף, שאל את המשתמש אילו הצעות לממש.

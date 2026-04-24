# 🏛️ نظام ذكي لتسيير فرق مراقبة الممارسات التجارية
## Système Intelligent de Gestion des Brigades — Wilaya de Guelma

---

## 🗂️ هيكل المشروع الكامل

```
projet-controle/
├── backend/                          ✅ Node.js + Express + Prisma
│   ├── prisma/
│   │   ├── schema.prisma             ✅ 15 جدول كامل
│   │   └── seed.js                   ✅ بيانات أولية قالمة
│   ├── src/
│   │   ├── server.js                 ✅ نقطة الدخول
│   │   ├── config/prisma.js          ✅ اتصال DB
│   │   ├── middleware/
│   │   │   └── auth.middleware.js    ✅ JWT + RBAC + دور مزدوج
│   │   ├── controllers/
│   │   │   ├── auth.controller.js    ✅ تسجيل الدخول
│   │   │   ├── bureau.controller.js  ✅ CRUD مكاتب
│   │   │   └── brigade.controller.js ✅ CRUD فرق
│   │   └── routes/                   ✅ 14 مسار API
│   └── .env
│
├── frontend/                         ✅ React + Vite + Ant Design RTL
│   └── src/
│       ├── App.jsx                   ✅ التوجيه الكامل + حماية المسارات
│       ├── main.jsx                  ✅ ConfigProvider RTL
│       ├── index.css                 ✅ تصميم موحد
│       ├── store/authStore.js        ✅ Zustand للمصادقة
│       ├── services/api.js           ✅ كل طلبات API
│       ├── utils/constants.js        ✅ ثوابت الترجمة
│       ├── components/
│       │   └── MainLayout.jsx        ✅ Sidebar + Header ديناميكي
│       └── pages/
│           ├── LoginPage.jsx         ✅ صفحة الدخول + حسابات تجريبية
│           ├── DashboardPage.jsx     ✅ لوحة التحكم + رسوم بيانية
│           ├── BureauxPage.jsx       ✅ إدارة المكاتب
│           ├── BrigadesPage.jsx      ✅ إدارة الفرق
│           ├── AgentsPage.jsx        ✅ إدارة الأعوان
│           ├── ZonesPage.jsx         ✅ مناطق + خريطة Leaflet
│           ├── CommercantsPage.jsx   ✅ التجار + خريطة + بحث
│           └── OtherPages.jsx        ✅ مهام + مخالفات + إحصاء + توصيات
│
└── docker-compose.yml               ✅ نشر سريع
```

---

## 🚀 تشغيل المشروع

### الطريقة 1: تشغيل محلي

```bash
# 1. إنشاء قاعدة البيانات PostgreSQL
psql -U postgres -c "CREATE DATABASE controle_commercial_guelma;"

# 2. Backend
cd backend
npm install
cp .env.example .env
# عدّل DATABASE_URL في .env

npx prisma migrate dev --name init
npx prisma generate
node prisma/seed.js
npm run dev   # → http://localhost:5000

# 3. Frontend (terminal جديد)
cd frontend
npm install
npm run dev   # → http://localhost:5173
```

### الطريقة 2: Docker (أسهل)

```bash
docker-compose up --build
# → Frontend: http://localhost:5173
# → Backend:  http://localhost:5000
```

---

## 🔐 حسابات تجريبية

| الدور | البريد | كلمة المرور | الصلاحيات |
|-------|--------|-------------|-----------|
| رئيس المصلحة | chef.service@commerce-guelma.dz | Admin@2026 | كل شيء |
| رئيس المكتب | chef.bureau1@commerce-guelma.dz | Bureau@2026 | فرقه + مهامه |
| رئيس الفرقة | chef.brigade1@commerce-guelma.dz | Brigade@2026 | أعوانه + ميدان |
| عون | agent1@commerce-guelma.dz | Agent@2026 | ميدان فقط |

---

## 📡 API — 40+ Endpoint

| الفئة | عدد الـ Routes |
|-------|---------------|
| Auth | 3 |
| Bureaux | 6 |
| Brigades | 5 |
| Agents | 4 |
| Utilisateurs | 3 |
| Zones | 5 |
| Commerçants | 5 |
| Ordres de Mission | 3 |
| Fiches d'Activité | 2 |
| Violations + PV | 3 |
| Plans de Contrôle | 2 |
| Recommandations | 3 |
| Statistiques | 1 |

---

## 🎯 الميزات الرئيسية

✅ نظام مصادقة JWT مع RBAC 4 مستويات
✅ دور مزدوج لرئيس الفرقة (مكتب + ميدان)
✅ إدارة ديناميكية كاملة لكل الكيانات
✅ خريطة تفاعلية لقالمة (Leaflet + OpenStreetMap)
✅ إضافة التجار من الميدان أو الإدارة
✅ توليد أوامر المهام برقم مرجعي تلقائي
✅ نظام توصيات ذكي موسمي + تحليلي
✅ توليد خطط مراقبة أسبوعية تلقائية
✅ لوحة إحصائيات مع رسوم بيانية Recharts
✅ واجهة عربية RTL كاملة مع Ant Design
✅ Responsive يعمل على موبايل وحاسوب

---

## 🗄️ قاعدة البيانات (15 جدول)

utilisateurs → bureaux → brigades → agents → equipes
zones → affectations_zones → commercants
ordres_mission → mission_agents → fiches_activite
violations → pv_constatation
plans_controle → recommandations

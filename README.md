# 🏛️ Système Intelligent de Gestion des Brigades de Contrôle Commercial
## Wilaya de Guelma

---

## 🗂️ Structure Complète du Projet

```
projet-controle/
├── backend/                          ✅ Node.js + Express + Prisma
│   ├── prisma/
│   │   ├── schema.prisma             ✅ 15 Tables complètes
│   │   └── seed.js                   ✅ Données initiales (Guelma)
│   ├── src/
│   │   ├── server.js                 ✅ Point d'entrée
│   │   ├── config/prisma.js          ✅ Connexion DB
│   │   ├── middleware/
│   │   │   └── auth.middleware.js    ✅ JWT + RBAC + Rôle Double
│   │   ├── controllers/
│   │   │   ├── auth.controller.js    ✅ Authentification
│   │   │   ├── bureau.controller.js  ✅ CRUD Bureaux
│   │   │   └── brigade.controller.js ✅ CRUD Brigades
│   │   └── routes/                   ✅ 14 Routes API
│   └── .env
│
├── frontend/                         ✅ React + Vite + Ant Design
│   └── src/
│       ├── App.jsx                   ✅ Routage complet + Protection des routes
│       ├── main.jsx                  ✅ Configuration globale
│       ├── index.css                 ✅ Design unifié
│       ├── store/authStore.js        ✅ Zustand pour l'authentification
│       ├── services/api.js           ✅ Tous les appels API
│       ├── utils/constants.js        ✅ Constantes de traduction
│       ├── components/
│       │   └── MainLayout.jsx        ✅ Sidebar + Header dynamique
│       └── pages/
│           ├── LoginPage.jsx         ✅ Page de connexion + Comptes démo
│           ├── DashboardPage.jsx     ✅ Tableau de bord + Graphiques
│           ├── BureauxPage.jsx       ✅ Gestion des Bureaux
│           ├── BrigadesPage.jsx      ✅ Gestion des Brigades
│           ├── AgentsPage.jsx        ✅ Gestion des Agents
│           ├── ZonesPage.jsx         ✅ Zones + Carte Leaflet
│           ├── CommercantsPage.jsx   ✅ Commerçants + Carte + Recherche
│           └── OtherPages.jsx        ✅ Missions + Violations + Stats + Recommandations
│
└── docker-compose.yml               ✅ Déploiement rapide
```

---

## 🚀 Lancement du Projet

### Méthode 1 : Lancement Local

```bash
# 1. Créer la base de données PostgreSQL
psql -U postgres -c "CREATE DATABASE controle_commercial_guelma;"

# 2. Backend
cd backend
npm install
cp .env.example .env
# Modifiez DATABASE_URL dans le fichier .env

npx prisma migrate dev --name init
npx prisma generate
node prisma/seed.js
npm run dev   # → http://localhost:5000

# 3. Frontend (Nouveau terminal)
cd frontend
npm install
npm run dev   # → http://localhost:5173
```

### Méthode 2 : Docker (Le plus simple)

```bash
docker-compose up --build
# → Frontend: http://localhost:5173
# → Backend:  http://localhost:5000
```

---

## 🔐 Comptes de Démonstration

| Rôle | Email | Mot de passe | Permissions |
|-------|--------|-------------|-----------|
| Chef de Service | chef.service@commerce-guelma.dz | Admin@2026 | Tout accès |
| Chef de Bureau | chef.bureau1@commerce-guelma.dz | Bureau@2026 | Ses brigades + Ses missions |
| Chef de Brigade | chef.brigade1@commerce-guelma.dz | Brigade@2026 | Ses agents + Terrain |
| Agent | agent1@commerce-guelma.dz | Agent@2026 | Terrain uniquement |

---

## 📡 API — 40+ Endpoints

| Catégorie | Nombre de Routes |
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

## 🎯 Fonctionnalités Principales

✅ Système d'authentification JWT avec RBAC (4 niveaux)
✅ Rôle double pour le chef de brigade (Bureau + Terrain)
✅ Gestion dynamique complète de toutes les entités
✅ Carte interactive de Guelma (Leaflet + OpenStreetMap)
✅ Ajout des commerçants depuis le terrain ou l'administration
✅ Génération des ordres de mission avec référence automatique
✅ Système de recommandations intelligent (Saisonnier + Analytique)
✅ Génération automatique de plans de contrôle hebdomadaires
✅ Tableau de bord analytique avec graphiques Recharts
✅ Interface moderne avec Ant Design
✅ Design Responsive (Mobile & Desktop)

---

## 🗄️ Base de Données (15 Tables)

utilisateurs → bureaux → brigades → agents → equipes
zones → affectations_zones → commercants
ordres_mission → mission_agents → fiches_activite
violations → pv_constatation
plans_controle → recommandations

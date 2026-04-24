-- CreateEnum
CREATE TYPE "Role" AS ENUM ('CHEF_SERVICE', 'CHEF_BUREAU', 'CHEF_BRIGADE', 'AGENT');

-- CreateEnum
CREATE TYPE "TypeMission" AS ENUM ('PLAINTE', 'ORDRE_MINISTERE', 'ROUTINE');

-- CreateEnum
CREATE TYPE "StatutMission" AS ENUM ('EN_ATTENTE', 'EN_COURS', 'TERMINEE', 'ANNULEE');

-- CreateEnum
CREATE TYPE "TypeActivite" AS ENUM ('BOUCHERIE', 'PATISSERIE', 'FRUITS_LEGUMES', 'EPICERIE', 'PHARMACIE', 'VETEMENTS', 'PAPETERIE', 'RESTAURANT', 'CAFE', 'MATERIAUX_CONSTRUCTION', 'ELECTRONIQUE', 'AUTRE');

-- CreateEnum
CREATE TYPE "NatureControle" AS ENUM ('PRIX', 'QUALITE', 'AFFICHAGE', 'REGISTRE_COMMERCE', 'FACTURE', 'HYGIENE', 'CONCURRENCE', 'AUTRE');

-- CreateEnum
CREATE TYPE "ResultatControle" AS ENUM ('CONFORME', 'NON_CONFORME', 'AVERTISSEMENT');

-- CreateEnum
CREATE TYPE "TypeViolation" AS ENUM ('PRIX_EXCESSIF', 'PRIX_NON_AFFICHE', 'QUALITE_INSUFFISANTE', 'FACTURE_ABSENTE', 'RC_ABSENT', 'PRATIQUE_TROMPEUSE', 'CONCURRENCE_DELOYALE', 'HYGIENE', 'AUTRE');

-- CreateEnum
CREATE TYPE "GraviteViolation" AS ENUM ('LEGERE', 'MOYENNE', 'GRAVE');

-- CreateEnum
CREATE TYPE "StatutViolation" AS ENUM ('EN_COURS', 'PV_ETABLI', 'TRANSMIS', 'CLOTURE');

-- CreateEnum
CREATE TYPE "StatutJuridique" AS ENUM ('ETABLI', 'TRANSMIS_PARQUET', 'EN_JUGEMENT', 'CLOTURE');

-- CreateEnum
CREATE TYPE "PeriodeSensible" AS ENUM ('RAMADAN', 'RENTREE_SCOLAIRE', 'FETES_NATIONALES', 'ETE', 'NORMALE');

-- CreateTable
CREATE TABLE "utilisateurs" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "prenom" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "motDePasse" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "telephone" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "utilisateurs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bureaux" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "chefId" TEXT,

    CONSTRAINT "bureaux_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "brigades" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "bureauId" TEXT NOT NULL,
    "chefId" TEXT,

    CONSTRAINT "brigades_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agents" (
    "id" TEXT NOT NULL,
    "matricule" TEXT NOT NULL,
    "grade" TEXT NOT NULL,
    "disponible" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "utilisateurId" TEXT NOT NULL,
    "brigadeId" TEXT NOT NULL,

    CONSTRAINT "agents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "equipes" (
    "id" TEXT NOT NULL,
    "designation" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "brigadeId" TEXT NOT NULL,
    "chefEquipeId" TEXT,

    CONSTRAINT "equipes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "equipe_agents" (
    "equipeId" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,

    CONSTRAINT "equipe_agents_pkey" PRIMARY KEY ("equipeId","agentId")
);

-- CreateTable
CREATE TABLE "zones" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "description" TEXT,
    "quartier" TEXT NOT NULL,
    "densiteCommerciale" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "zones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "affectations_zones" (
    "id" TEXT NOT NULL,
    "dateDebut" TIMESTAMP(3) NOT NULL,
    "dateFin" TIMESTAMP(3),
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "brigadeId" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,

    CONSTRAINT "affectations_zones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "commercants" (
    "id" TEXT NOT NULL,
    "nomCommercial" TEXT NOT NULL,
    "nomGerant" TEXT NOT NULL,
    "numRegistreCommerce" TEXT,
    "typeActivite" "TypeActivite" NOT NULL,
    "adresse" TEXT NOT NULL,
    "telephone" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "actif" BOOLEAN NOT NULL DEFAULT true,
    "ajouteDepuisTerrain" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "zoneId" TEXT NOT NULL,

    CONSTRAINT "commercants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ordres_mission" (
    "id" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "dateMission" TIMESTAMP(3) NOT NULL,
    "typeMission" "TypeMission" NOT NULL,
    "objectif" TEXT NOT NULL,
    "moyenTransport" TEXT NOT NULL DEFAULT 'Véhicule de service',
    "notes" TEXT,
    "statut" "StatutMission" NOT NULL DEFAULT 'EN_ATTENTE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "createurId" TEXT NOT NULL,
    "brigadeId" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,

    CONSTRAINT "ordres_mission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mission_agents" (
    "ordreMissionId" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,

    CONSTRAINT "mission_agents_pkey" PRIMARY KEY ("ordreMissionId","agentId")
);

-- CreateTable
CREATE TABLE "fiches_activite" (
    "id" TEXT NOT NULL,
    "dateVisite" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "natureControle" "NatureControle" NOT NULL,
    "observations" TEXT,
    "resultat" "ResultatControle" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ordreMissionId" TEXT NOT NULL,
    "agentId" TEXT NOT NULL,
    "commercantId" TEXT NOT NULL,

    CONSTRAINT "fiches_activite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "violations" (
    "id" TEXT NOT NULL,
    "typeViolation" "TypeViolation" NOT NULL,
    "description" TEXT NOT NULL,
    "gravite" "GraviteViolation" NOT NULL,
    "montantAmende" DECIMAL(10,2),
    "statut" "StatutViolation" NOT NULL DEFAULT 'EN_COURS',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "ficheActiviteId" TEXT NOT NULL,
    "commercantId" TEXT NOT NULL,

    CONSTRAINT "violations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pv_constatation" (
    "id" TEXT NOT NULL,
    "numeroPv" TEXT NOT NULL,
    "dateEtablissement" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "contenu" TEXT NOT NULL,
    "statutJuridique" "StatutJuridique" NOT NULL DEFAULT 'ETABLI',
    "documentPath" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "violationId" TEXT NOT NULL,

    CONSTRAINT "pv_constatation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plans_controle" (
    "id" TEXT NOT NULL,
    "semaineDebut" TIMESTAMP(3) NOT NULL,
    "semaineFin" TIMESTAMP(3) NOT NULL,
    "periodeSensible" "PeriodeSensible" NOT NULL DEFAULT 'NORMALE',
    "typeActiviteCible" "TypeActivite",
    "justification" TEXT,
    "autoGenere" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "brigadeId" TEXT NOT NULL,
    "zoneId" TEXT NOT NULL,

    CONSTRAINT "plans_controle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recommandations" (
    "id" TEXT NOT NULL,
    "typeActivite" "TypeActivite",
    "scorePriorite" INTEGER NOT NULL DEFAULT 0,
    "raison" TEXT NOT NULL,
    "dateGeneration" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "traitee" BOOLEAN NOT NULL DEFAULT false,
    "zoneId" TEXT NOT NULL,

    CONSTRAINT "recommandations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "utilisateurs_email_key" ON "utilisateurs"("email");

-- CreateIndex
CREATE UNIQUE INDEX "bureaux_chefId_key" ON "bureaux"("chefId");

-- CreateIndex
CREATE UNIQUE INDEX "brigades_chefId_key" ON "brigades"("chefId");

-- CreateIndex
CREATE UNIQUE INDEX "agents_matricule_key" ON "agents"("matricule");

-- CreateIndex
CREATE UNIQUE INDEX "agents_utilisateurId_key" ON "agents"("utilisateurId");

-- CreateIndex
CREATE UNIQUE INDEX "ordres_mission_reference_key" ON "ordres_mission"("reference");

-- CreateIndex
CREATE UNIQUE INDEX "pv_constatation_numeroPv_key" ON "pv_constatation"("numeroPv");

-- CreateIndex
CREATE UNIQUE INDEX "pv_constatation_violationId_key" ON "pv_constatation"("violationId");

-- AddForeignKey
ALTER TABLE "bureaux" ADD CONSTRAINT "bureaux_chefId_fkey" FOREIGN KEY ("chefId") REFERENCES "utilisateurs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brigades" ADD CONSTRAINT "brigades_bureauId_fkey" FOREIGN KEY ("bureauId") REFERENCES "bureaux"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "brigades" ADD CONSTRAINT "brigades_chefId_fkey" FOREIGN KEY ("chefId") REFERENCES "utilisateurs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agents" ADD CONSTRAINT "agents_utilisateurId_fkey" FOREIGN KEY ("utilisateurId") REFERENCES "utilisateurs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "agents" ADD CONSTRAINT "agents_brigadeId_fkey" FOREIGN KEY ("brigadeId") REFERENCES "brigades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipes" ADD CONSTRAINT "equipes_brigadeId_fkey" FOREIGN KEY ("brigadeId") REFERENCES "brigades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipe_agents" ADD CONSTRAINT "equipe_agents_equipeId_fkey" FOREIGN KEY ("equipeId") REFERENCES "equipes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipe_agents" ADD CONSTRAINT "equipe_agents_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "agents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "affectations_zones" ADD CONSTRAINT "affectations_zones_brigadeId_fkey" FOREIGN KEY ("brigadeId") REFERENCES "brigades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "affectations_zones" ADD CONSTRAINT "affectations_zones_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commercants" ADD CONSTRAINT "commercants_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordres_mission" ADD CONSTRAINT "ordres_mission_createurId_fkey" FOREIGN KEY ("createurId") REFERENCES "utilisateurs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordres_mission" ADD CONSTRAINT "ordres_mission_brigadeId_fkey" FOREIGN KEY ("brigadeId") REFERENCES "brigades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ordres_mission" ADD CONSTRAINT "ordres_mission_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mission_agents" ADD CONSTRAINT "mission_agents_ordreMissionId_fkey" FOREIGN KEY ("ordreMissionId") REFERENCES "ordres_mission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mission_agents" ADD CONSTRAINT "mission_agents_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "agents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fiches_activite" ADD CONSTRAINT "fiches_activite_ordreMissionId_fkey" FOREIGN KEY ("ordreMissionId") REFERENCES "ordres_mission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fiches_activite" ADD CONSTRAINT "fiches_activite_agentId_fkey" FOREIGN KEY ("agentId") REFERENCES "agents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fiches_activite" ADD CONSTRAINT "fiches_activite_commercantId_fkey" FOREIGN KEY ("commercantId") REFERENCES "commercants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "violations" ADD CONSTRAINT "violations_ficheActiviteId_fkey" FOREIGN KEY ("ficheActiviteId") REFERENCES "fiches_activite"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "violations" ADD CONSTRAINT "violations_commercantId_fkey" FOREIGN KEY ("commercantId") REFERENCES "commercants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pv_constatation" ADD CONSTRAINT "pv_constatation_violationId_fkey" FOREIGN KEY ("violationId") REFERENCES "violations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plans_controle" ADD CONSTRAINT "plans_controle_brigadeId_fkey" FOREIGN KEY ("brigadeId") REFERENCES "brigades"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plans_controle" ADD CONSTRAINT "plans_controle_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recommandations" ADD CONSTRAINT "recommandations_zoneId_fkey" FOREIGN KEY ("zoneId") REFERENCES "zones"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

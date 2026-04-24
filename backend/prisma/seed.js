const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Initialisation des données de test...');
  const hash = async (pwd) => bcrypt.hash(pwd, 12);

  // ─── Utilisateurs ────────────────────────────
  const chefService = await prisma.utilisateur.upsert({
    where: { email: 'chef.service@commerce-guelma.dz' },
    update: {},
    create: {
      nom: 'Benali', prenom: 'Mohamed',
      email: 'chef.service@commerce-guelma.dz',
      motDePasse: await hash('Admin@2026'),
      role: 'CHEF_SERVICE', telephone: '0551000001'
    }
  });

  const chefBureau1 = await prisma.utilisateur.upsert({
    where: { email: 'chef.bureau1@commerce-guelma.dz' },
    update: {},
    create: {
      nom: 'Saadi', prenom: 'Ali',
      email: 'chef.bureau1@commerce-guelma.dz',
      motDePasse: await hash('Bureau@2026'),
      role: 'CHEF_BUREAU', telephone: '0551000002'
    }
  });

  const chefBrigade1 = await prisma.utilisateur.upsert({
    where: { email: 'chef.brigade1@commerce-guelma.dz' },
    update: {},
    create: {
      nom: 'Zerrouk', prenom: 'Kamal',
      email: 'chef.brigade1@commerce-guelma.dz',
      motDePasse: await hash('Brigade@2026'),
      role: 'CHEF_BRIGADE', telephone: '0551000003'
    }
  });

  const agent1 = await prisma.utilisateur.upsert({
    where: { email: 'agent1@commerce-guelma.dz' },
    update: {},
    create: {
      nom: 'Hamdi', prenom: 'Youcef',
      email: 'agent1@commerce-guelma.dz',
      motDePasse: await hash('Agent@2026'),
      role: 'AGENT', telephone: '0551000004'
    }
  });

  const agent2 = await prisma.utilisateur.upsert({
    where: { email: 'agent2@commerce-guelma.dz' },
    update: {},
    create: {
      nom: 'Belkacem', prenom: 'Noureddine',
      email: 'agent2@commerce-guelma.dz',
      motDePasse: await hash('Agent@2026'),
      role: 'AGENT', telephone: '0551000005'
    }
  });

  console.log('✅ Utilisateurs créés');

  // ─── Bureau ──────────────────────────────────
  const bureau1 = await prisma.bureau.upsert({
    where: { id: 'bureau-1-guelma' },
    update: {},
    create: {
      id: 'bureau-1-guelma',
      nom: 'Bureau de contrôle n°1',
      description: 'Responsable des zones centre-ville et cité 8 Mai',
      chefId: chefBureau1.id
    }
  });

  console.log('✅ Bureau créé');

  // ─── Brigade ─────────────────────────────────
  const brigade1 = await prisma.brigade.upsert({
    where: { id: 'brigade-1-guelma' },
    update: {},
    create: {
      id: 'brigade-1-guelma',
      nom: 'Brigade n°1',
      bureauId: bureau1.id,
      chefId: chefBrigade1.id
    }
  });

  console.log('✅ Brigade créée');

  // ─── Agents ──────────────────────────────────
  await prisma.agent.upsert({
    where: { utilisateurId: chefBrigade1.id },
    update: {},
    create: { utilisateurId: chefBrigade1.id, brigadeId: brigade1.id, matricule: 'AG-001', grade: 'Chef de brigade' }
  });

  await prisma.agent.upsert({
    where: { utilisateurId: agent1.id },
    update: {},
    create: { utilisateurId: agent1.id, brigadeId: brigade1.id, matricule: 'AG-002', grade: 'Agent principal' }
  });

  await prisma.agent.upsert({
    where: { utilisateurId: agent2.id },
    update: {},
    create: { utilisateurId: agent2.id, brigadeId: brigade1.id, matricule: 'AG-003', grade: 'Agent' }
  });

  console.log('✅ Agents créés');

  // ─── Zones de Guelma ─────────────────────────
  const zones = [
    { id:'zone-centre',       nom:'Centre-ville',          quartier:'Centre-ville',    densiteCommerciale:3.0, latitude:36.4630, longitude:7.4276 },
    { id:'zone-8mai',         nom:'Cité 8 Mai 1945',       quartier:'8 Mai 1945',      densiteCommerciale:2.5, latitude:36.4610, longitude:7.4250 },
    { id:'zone-amel',         nom:'Cité Amel',             quartier:'Cité Amel',       densiteCommerciale:2.0, latitude:36.4650, longitude:7.4300 },
    { id:'zone-industrielle', nom:'Zone Industrielle',     quartier:'Zone Industrielle',densiteCommerciale:1.5, latitude:36.4580, longitude:7.4320 },
    { id:'zone-marche',       nom:'Marché Central',        quartier:'Marché Central',  densiteCommerciale:3.0, latitude:36.4640, longitude:7.4260 },
  ];
  for (const z of zones) { await prisma.zone.upsert({ where:{id:z.id}, update:{}, create:z }) }
  console.log('✅ Zones de Guelma créées');

  // ─── Affectation Zone ────────────────────────
  await prisma.affectationZone.create({
    data: { brigadeId: brigade1.id, zoneId: 'zone-centre', dateDebut: new Date(), actif: true }
  }).catch(() => {});

  // ─── Commerçants exemples ────────────────────
  const commercants = [
    { nomCommercial:"Boucherie des Frères Ben Ali",  nomGerant:'Ben Ali Ahmed',    numRegistreCommerce:'RC-16-00123', typeActivite:'BOUCHERIE',       adresse:'Rue Okba Ibn Nafaa, Guelma',    zoneId:'zone-centre',  latitude:36.4628, longitude:7.4274 },
    { nomCommercial:'Pâtisserie El Bonheur',         nomGerant:'Kassemi Mahmoud',  numRegistreCommerce:'RC-16-00456', typeActivite:'PATISSERIE',      adresse:'Cité 8 Mai, Guelma',            zoneId:'zone-8mai',    latitude:36.4612, longitude:7.4252 },
    { nomCommercial:'Fruits & Légumes El Rabii',     nomGerant:'Massoudi Youcef',  numRegistreCommerce:'RC-16-00789', typeActivite:'FRUITS_LEGUMES',  adresse:'Marché Central, Guelma',        zoneId:'zone-marche',  latitude:36.4642, longitude:7.4262 },
    { nomCommercial:'Librairie Ennouar',             nomGerant:'Hamza Riadh',      numRegistreCommerce:'RC-16-01011', typeActivite:'PAPETERIE',       adresse:'Centre-ville, Guelma',          zoneId:'zone-centre',  latitude:36.4631, longitude:7.4278 },
    { nomCommercial:'Restaurant Carthage',           nomGerant:'Bouzid Abderrahman',numRegistreCommerce:'RC-16-01213',typeActivite:'RESTAURANT',      adresse:'Cité Amel, Guelma',             zoneId:'zone-amel',    latitude:36.4651, longitude:7.4301 },
  ];
  for (const c of commercants) { await prisma.commercant.create({ data: c }).catch(() => {}) }
  console.log('✅ Commerçants exemples créés');

  console.log('\n🎉 Base de données initialisée avec succès !');
  console.log('\n📋 Comptes de test :');
  console.log('   Chef de Service : chef.service@commerce-guelma.dz  / Admin@2026');
  console.log('   Chef de Bureau  : chef.bureau1@commerce-guelma.dz  / Bureau@2026');
  console.log('   Chef de Brigade : chef.brigade1@commerce-guelma.dz / Brigade@2026');
  console.log('   Agent           : agent1@commerce-guelma.dz         / Agent@2026');
}

main().catch(console.error).finally(() => prisma.$disconnect());

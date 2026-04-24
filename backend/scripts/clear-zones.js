// Script pour supprimer toutes les zones existantes
// Usage: node scripts/clear-zones.js

const prisma = require('../src/config/prisma')

async function main() {
  console.log('🗑️  Suppression de toutes les zones...')

  // D'abord déconnecter les relations (ordres, plans, recommandations)
  await prisma.ordreMission.deleteMany({})
  console.log('  ✓ Ordres de mission supprimés')

  await prisma.planControle.deleteMany({})
  console.log('  ✓ Plans de contrôle supprimés')

  await prisma.recommandation.deleteMany({})
  console.log('  ✓ Recommandations supprimées')

  await prisma.affectationZone.deleteMany({})
  console.log('  ✓ Affectations zones supprimées')

  // Supprimer les fiches et violations liées aux commerçants
  await prisma.violation.deleteMany({})
  await prisma.ficheActivite.deleteMany({})
  await prisma.commercant.deleteMany({})
  console.log('  ✓ Commerçants et fiches supprimés')

  // Supprimer les zones
  const { count } = await prisma.zone.deleteMany({})
  console.log(`  ✓ ${count} zone(s) supprimée(s)`)

  console.log('✅ Nettoyage terminé. Vous pouvez créer de nouvelles zones avec le nouveau système.')
  await prisma.$disconnect()
}

main().catch(e => { console.error(e); process.exit(1) })

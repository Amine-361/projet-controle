import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

// ─── Colors ──────────────────────────────────
const C = {
  primary: [26, 60, 110],
  secondary: [46, 117, 182],
  success: [46, 125, 50],
  warning: [230, 81, 0],
  danger: [198, 40, 40],
  gray: [107, 114, 128],
  lightGray: [245, 245, 245],
  white: [255, 255, 255],
  border: [229, 231, 235],
  text: [26, 26, 46],
}

// ─── Header officiel complet ─────────────────
function drawHeader(doc, title, subtitle = '') {
  const W = doc.internal.pageSize.getWidth()

  // ── Bandeau principal bleu foncé
  doc.setFillColor(...C.primary)
  doc.rect(0, 0, W, 52, 'F')

  // ── Ligne accent secondaire
  doc.setFillColor(...C.secondary)
  doc.rect(0, 52, W, 2.5, 'F')

  doc.setTextColor(...C.white)

  // Ligne 1 — République
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.text('République Algérienne Démocratique et Populaire', W / 2, 10, { align: 'center' })

  // Ligne 2 — Ministère
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.text('Ministère du Commerce Intérieur et de la Régulation du Marché National', W / 2, 18, { align: 'center' })

  // Ligne 3 — Direction
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text('Direction du Commerce — Wilaya de Guelma', W / 2, 27, { align: 'center' })

  // Ligne 4 — Service
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.text('Service de Contrôle des Pratiques Commerciales et des Pratiques Anticoncurrentielles', W / 2, 35, { align: 'center' })

  // Ligne séparatrice fine
  doc.setDrawColor(255, 255, 255)
  doc.setLineWidth(0.3)
  doc.line(20, 39, W - 20, 39)

  // Ligne 5 — Date d'émission (droite)
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(7)
  doc.text(`Guelma, le ${new Date().toLocaleDateString('fr-FR')}`, W - 16, 47, { align: 'right' })

  // ── Bandeau titre du document
  doc.setFillColor(...C.secondary)
  doc.roundedRect(14, 58, W - 28, 13, 2, 2, 'F')
  doc.setTextColor(...C.white)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.text(title.toUpperCase(), W / 2, 66.5, { align: 'center' })

  if (subtitle) {
    doc.setTextColor(...C.gray)
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(9)
    doc.text(subtitle, W / 2, 78, { align: 'center' })
    return 84
  }
  return 78
}

// ─── Footer commun ───────────────────────────
function drawFooter(doc) {
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const pages = doc.internal.getNumberOfPages()

  for (let i = 1; i <= pages; i++) {
    doc.setPage(i)
    doc.setDrawColor(...C.border)
    doc.setLineWidth(0.5)
    doc.line(14, H - 20, W - 14, H - 20)
    doc.setTextColor(...C.gray)
    doc.setFontSize(7)
    doc.setFont('helvetica', 'normal')
    doc.text('Direction du Commerce — Wilaya de Guelma', 14, H - 13)
    doc.text('Service de Contrôle des Pratiques Commerciales et des Pratiques Anticoncurrentielles', 14, H - 8)
    doc.text(`Page ${i} / ${pages}`, W - 14, H - 10, { align: 'right' })
  }
}

// ─── Champ label/valeur ──────────────────────
function field(doc, label, value, x, y, labelW = 55) {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(...C.gray)
  doc.text(label + ' :', x, y)

  doc.setFont('helvetica', 'normal')
  doc.setTextColor(...C.text)
  doc.text(String(value || '—'), x + labelW, y)
}

// ─── Box info ────────────────────────────────
function infoBox(doc, x, y, w, h, color = C.lightGray) {
  doc.setFillColor(...color)
  doc.setDrawColor(...C.border)
  doc.setLineWidth(0.3)
  doc.roundedRect(x, y, w, h, 2, 2, 'FD')
}

// ══════════════════════════════════════════════
// 1. ORDRE DE MISSION
// ══════════════════════════════════════════════
export function generateOrdreMissionPDF(mission) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  let y = drawHeader(doc, "Ordre de Mission", `Référence : ${mission.reference}`)

  // ── Informations générales
  y += 6
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...C.primary)
  doc.text('INFORMATIONS GÉNÉRALES', 14, y)
  y += 4

  infoBox(doc, 14, y, W - 28, 48)
  y += 8

  field(doc, 'Référence', mission.reference, 18, y)
  field(doc, 'Date de mission', formatDate(mission.dateMission), 110, y)
  y += 8
  field(doc, 'Type de mission', getTypeMission(mission.typeMission), 18, y)
  field(doc, 'Statut', getStatutMission(mission.statut), 110, y)
  y += 8
  field(doc, 'Brigade', mission.brigade?.nom || '—', 18, y)
  field(doc, 'Zone de contrôle', mission.zone?.nom || '—', 110, y)
  y += 8
  field(doc, 'Moyen de transport', mission.moyenTransport || 'Véhicule de service', 18, y)
  field(doc, 'Créé par', `${mission.createur?.prenom || ''} ${mission.createur?.nom || ''}`, 110, y)
  y += 14

  // ── Objectif
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...C.primary)
  doc.text('OBJECTIF DE LA MISSION', 14, y)
  y += 4

  infoBox(doc, 14, y, W - 28, 22)
  y += 6
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...C.text)
  const objLines = doc.splitTextToSize(mission.objectif || '—', W - 36)
  doc.text(objLines, 18, y)
  y += 20

  // ── Agents participants
  if (mission.missionAgents && mission.missionAgents.length > 0) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(...C.primary)
    doc.text('AGENTS PARTICIPANTS', 14, y)
    y += 4

    autoTable(doc, {
      startY: y,
      head: [['#', 'Prénom & Nom', 'Matricule', 'Grade', 'Brigade']],
      body: mission.missionAgents.map((ma, i) => [
        i + 1,
        `${ma.agent?.utilisateur?.prenom || ''} ${ma.agent?.utilisateur?.nom || ''}`,
        ma.agent?.matricule || '—',
        ma.agent?.grade || '—',
        ma.agent?.brigade?.nom || '—',
      ]),
      styles: { fontSize: 9, cellPadding: 3 },
      headStyles: { fillColor: C.secondary, textColor: C.white, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: C.lightGray },
      margin: { left: 14, right: 14 },
    })
    y = doc.lastAutoTable.finalY + 8
  }

  // ── Notes
  if (mission.notes) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(...C.primary)
    doc.text('NOTES', 14, y)
    y += 4
    infoBox(doc, 14, y, W - 28, 18)
    y += 6
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(9)
    doc.setTextColor(...C.gray)
    doc.text(doc.splitTextToSize(mission.notes, W - 36), 18, y)
    y += 16
  }

  // ── Signatures — Chef de Service & Chef de Bureau uniquement
  y = Math.max(y, 230)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...C.primary)
  doc.text('SIGNATURES ET VISA', 14, y)
  y += 4

  const sigW = (W - 42) / 2
    ;[
      { label: 'Le Chef de Service', sub: 'Cachet et signature' },
      { label: 'Le Chef de Bureau', sub: 'Cachet et signature' },
    ].forEach(({ label, sub }, i) => {
      const sx = 14 + i * (sigW + 14)
      infoBox(doc, sx, y, sigW, 36)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9)
      doc.setTextColor(...C.primary)
      doc.text(label, sx + sigW / 2, y + 8, { align: 'center' })
      doc.setFont('helvetica', 'italic')
      doc.setFontSize(7.5)
      doc.setTextColor(...C.gray)
      doc.text(sub, sx + sigW / 2, y + 14, { align: 'center' })
      doc.setDrawColor(...C.border)
      doc.line(sx + 6, y + 31, sx + sigW - 6, y + 31)
    })

  drawFooter(doc)
  doc.save(`Ordre-Mission-${mission.reference}.pdf`)
}

// ══════════════════════════════════════════════
// 2. PV DE CONSTATATION
// ══════════════════════════════════════════════
export function generatePVPDF(pv, violation, shouldSave = true) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  let y = drawHeader(doc, "Procès-Verbal de Constatation d'Infraction", `Aux Pratiques Commerciales — N° ${pv.numeroPv}`)

  y += 6

  // ── Cadre Juridique (Lois)
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(8)
  doc.setTextColor(...C.gray)
  const lois = [
    "Vu la Loi n° 04-02 du 5 Joumada El Oula 1425 correspondant au 23 juin 2004 fixant les règles applicables aux pratiques commerciales, modifiée et complétée.",
    "Vu la Loi n° 04-08 du 27 Joumada Ethania 1425 correspondant au 14 août 2004 relative aux conditions d'exercice des activités commerciales, modifiée et complétée."
  ]
  lois.forEach(l => {
    const lines = doc.splitTextToSize(l, W - 28)
    doc.text(lines, 14, y)
    y += lines.length * 4
  })
  
  y += 4

  // ── Date et Agents (Nous soussignés...)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...C.text)
  
  const dateStr = formatDate(pv.dateEtablissement)
  const timeStr = pv.dateEtablissement ? new Date(pv.dateEtablissement).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '—'
  
  // Extraction des agents de la mission
  const missionAgents = violation?.ficheActivite?.ordreMission?.missionAgents || []
  const agentsNoms = missionAgents.map(ma => `${ma.agent?.utilisateur?.prenom} ${ma.agent?.utilisateur?.nom} (Matricule: ${ma.agent?.matricule || '—'})`).join(', ') || "Les agents de contrôle"

  const introText = `L'an deux mille ${new Date().getFullYear()}, le ${dateStr} à ${timeStr}.\nNous, soussignés, ${agentsNoms},\nagissant en qualité d'agents de contrôle habilités et assermentés relevant de la Direction du Commerce de la Wilaya de Guelma, porteurs de nos cartes professionnelles respectives :`
  
  const introLines = doc.splitTextToSize(introText, W - 28)
  doc.text(introLines, 14, y)
  y += introLines.length * 5 + 4

  // ── Commerçant
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...C.primary)
  doc.text('AVONS CONSTATÉ À L\'ENCONTRE DE :', 14, y)
  y += 4

  const c = violation?.commercant
  infoBox(doc, 14, y, W - 28, 48)
  y += 7
  field(doc, 'Nom et Prénom / Raison sociale', c?.nomCommercial || c?.nomGerant || '—', 18, y, 70)
  y += 7
  field(doc, 'Date et lieu de naissance', `${pv.anneeNaissance || '—'} à ${pv.lieuNaissance || '—'}`, 18, y, 70)
  y += 7
  field(doc, 'Fils/Fille de', pv.nomPere || '—', 18, y, 70)
  field(doc, 'et de', pv.nomMere || '—', 110, y, 20)
  y += 7
  field(doc, 'Domicilié(e) à', pv.adresseDomicile || '—', 18, y, 70)
  y += 7
  field(doc, 'Activités exercées', pv.activites || getTypeActivite(c?.typeActivite), 18, y, 70)
  y += 7
  field(doc, 'N° Registre de Commerce', c?.numRegistreCommerce || '—', 18, y, 70)
  field(doc, 'Date RC', formatDate(pv.dateRegistreCommerce), 110, y, 20)
  y += 12

  // ── Infraction / Contenu
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...C.primary)
  doc.text("L'INFRACTION SUIVANTE (Faits et Déclarations) :", 14, y)
  y += 4

  const pvLines = doc.splitTextToSize(pv.contenu || '—', W - 36)
  const pvH = Math.max(40, pvLines.length * 5 + 10)
  infoBox(doc, 14, y, W - 28, pvH, [255, 255, 255])
  y += 7
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...C.text)
  doc.text(pvLines, 18, y)
  y += pvH + 6

  // ── Clôture
  const outroText = `En foi de quoi, nous avons clos ce procès-verbal qui sera transmis aux autorités compétentes pour suites à donner conformément à la loi.`
  const outroLines = doc.splitTextToSize(outroText, W - 28)
  doc.text(outroLines, 14, y)
  y += outroLines.length * 5 + 4

  // ── Signatures
  y = Math.max(y, 230)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...C.primary)
  doc.text('SIGNATURES ET CACHETS', 14, y)
  y += 4

    ;[["L'agent / Les agents verbalisateur(s)", ''], ['Le Contrevenant', '(Lu et approuvé)'], ['Le Chef de Service / Directeur', '(Visa)']].forEach(([label, sub], i) => {
      const sx = 14 + i * 62
      infoBox(doc, sx, y, 58, 35)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(8)
      doc.setTextColor(...C.gray)
      doc.text(label, sx + 29, y + 7, { align: 'center' })
      if (sub) {
        doc.setFont('helvetica', 'italic')
        doc.setFontSize(7)
        doc.text(sub, sx + 29, y + 13, { align: 'center' })
      }
      doc.setDrawColor(...C.border)
      doc.line(sx + 5, y + 30, sx + 53, y + 30)
    })

  drawFooter(doc)
  if (shouldSave) doc.save(`PV-Constatation-${pv.numeroPv}.pdf`)
  return doc
}

// ══════════════════════════════════════════════
// 3. FICHE D'ACTIVITÉ JOURNALIÈRE
// ══════════════════════════════════════════════
export function generateFicheActivitePDF(fiche) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const rows = fiche.lignes || []

  let y = drawHeader(doc, "Fiche d'Activité Journalière de Contrôle",
    `N° Convocation : ${fiche.numConvocation ? String(fiche.numConvocation).padStart(4, '0') : '—'}   |   Date : ${formatDate(fiche.dateVisite)}`)

  // ── Informations de la mission ──
  y += 4
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...C.primary)
  doc.text('INFORMATIONS DE LA MISSION', 14, y); y += 3

  infoBox(doc, 14, y, W - 28, 22)
  y += 6
  field(doc, 'N° Ordre de Mission', fiche.ordreMission?.reference || '—', 18, y, 45)
  field(doc, 'Type', getTypeMission(fiche.ordreMission?.typeMission), 110, y, 25)
  field(doc, 'Date', formatDate(fiche.dateVisite), 185, y, 22)
  y += 7
  field(doc, 'Brigade', fiche.ordreMission?.brigade?.nom || fiche.agent?.brigade?.nom || '—', 18, y, 45)
  field(doc, 'Zone', fiche.ordreMission?.zone?.nom || '—', 110, y, 25)
  field(doc, 'Objectif', fiche.ordreMission?.objectif || '—', 185, y, 22)
  y += 10

  // ── Équipe agents participants ──
  if (fiche.agentsParticipants?.length > 0) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...C.primary)
    doc.text('ÉQUIPE AGENTS PARTICIPANTS', 14, y); y += 3
    infoBox(doc, 14, y, W - 28, 10)
    y += 6
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...C.text)
    const agentsTxt = fiche.agentsParticipants.map(a => `${a.prenom} ${a.nom}`).join('   |   ')
    doc.text(agentsTxt, 18, y)
    y += 8
  }

  // ── Tableau des agents économiques ──
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...C.primary)
  doc.text(`AGENTS ÉCONOMIQUES CONTRÔLÉS (${rows.length} établissement(s))`, 14, y); y += 3

  autoTable(doc, {
    startY: y,
    head: [['N°', 'Agent Économique', 'N° RC', 'Activité Commerciale', 'Localisation Commerciale', 'Nature du Contrôle', "Nature de l'Infraction", 'Résultat', 'Observations']],
    body: rows.map((lg, i) => [
      i + 1,
      `${lg.nomCommercial || lg.commercant?.nomCommercial || '—'}\n${lg.nomGerant || lg.commercant?.nomGerant || ''}`,
      lg.numRegistreCommerce || lg.commercant?.numRegistreCommerce || '—',
      lg.typeActiviteLabel || lg.typeActivite || '—',
      lg.localisationCommerciale || lg.adresse || lg.commercant?.adresse || '—',
      lg.natureControleLabel || getNatureControle(lg.natureControle) || '—',
      lg.natureInfraction || '—',
      lg.resultat === 'CONFORME' ? '✓ Conforme' : lg.resultat === 'NON_CONFORME' ? '✗ Non conforme' : '⚠ Avertissement',
      lg.observations || '—',
    ]),
    styles: { fontSize: 8, cellPadding: 2.5, valign: 'middle' },
    headStyles: { fillColor: C.primary, textColor: C.white, fontStyle: 'bold', fontSize: 8 },
    alternateRowStyles: { fillColor: C.lightGray },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 32 },
      2: { cellWidth: 22 },
      3: { cellWidth: 24 },
      4: { cellWidth: 30 },
      5: { cellWidth: 26 },
      6: { cellWidth: 32 },
      7: { cellWidth: 22, halign: 'center' },
    },
    didDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 7) {
        const val = data.row.raw[7]
        const bg = val?.includes('Conforme') && !val.includes('Non') ? [232, 245, 233] : val?.includes('Non') ? [255, 235, 238] : [255, 243, 224]
        const tc = val?.includes('Conforme') && !val.includes('Non') ? C.success : val?.includes('Non') ? C.danger : C.warning
        doc.setFillColor(...bg); doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, 'F')
        doc.setTextColor(...tc); doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5)
        doc.text(val || '', data.cell.x + data.cell.width / 2, data.cell.y + data.cell.height / 2 + 1, { align: 'center' })
      }
    },
    margin: { left: 14, right: 14 },
  })
  y = doc.lastAutoTable.finalY + 6

  // ── Récapitulatif ──
  const conformes = rows.filter(r => r.resultat === 'CONFORME').length
  const nonConformes = rows.filter(r => r.resultat === 'NON_CONFORME').length
  const infractions = rows.filter(r => r.natureInfraction).length

    ;[
      ['Total contrôlés', rows.length, C.primary],
      ['Conformes', conformes, C.success],
      ['Non conformes', nonConformes, C.danger],
      ['Infractions', infractions, C.warning],
    ].forEach(([label, val, color], i) => {
      const bx = 14 + i * 58
      doc.setFillColor(...color)
      doc.roundedRect(bx, y, 52, 14, 2, 2, 'F')
      doc.setTextColor(...C.white); doc.setFont('helvetica', 'bold'); doc.setFontSize(14)
      doc.text(String(val), bx + 26, y + 9, { align: 'center' })
      doc.setFontSize(7); doc.setFont('helvetica', 'normal')
      doc.text(label, bx + 26, y + 13, { align: 'center' })
    })
  y += 20

  // ── Signatures ──
  y = Math.max(y, doc.internal.pageSize.getHeight() - 50)
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...C.primary)
  doc.text('SIGNATURES', 14, y); y += 3

    ;[
      { label: 'Signature des Agents', sub: 'Membres de l\'équipe' },
      { label: 'Chef de Brigade', sub: 'Visa et signature' },
      { label: 'Chef de Bureau', sub: 'Cachet et signature' },
    ].forEach(({ label, sub }, i) => {
      const sw = (W - 42) / 3
      const sx = 14 + i * (sw + 7)
      infoBox(doc, sx, y, sw, 28)
      doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...C.primary)
      doc.text(label, sx + sw / 2, y + 7, { align: 'center' })
      doc.setFont('helvetica', 'italic'); doc.setFontSize(7); doc.setTextColor(...C.gray)
      doc.text(sub, sx + sw / 2, y + 13, { align: 'center' })
      doc.setDrawColor(...C.border)
      doc.line(sx + 5, y + 24, sx + sw - 5, y + 24)
    })

  drawFooter(doc)
  doc.save(`Fiche-Activite-${fiche.numConvocation ? 'N' + String(fiche.numConvocation).padStart(4, '0') : formatDate(fiche.dateVisite).replace(/\//g, '-')}.pdf`)
}
// ══════════════════════════════════════════════
// 4. RAPPORT DE VIOLATIONS (liste)
// ══════════════════════════════════════════════
export function generateViolationsRapportPDF(violations, filters = {}) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  let y = drawHeader(doc, "Rapport des Violations", `Généré le ${new Date().toLocaleDateString('fr-FR')} — ${violations.length} violation(s)`)

  y += 8

  // Stat boxes
  const total = violations.length
  const graves = violations.filter(v => v.gravite === 'GRAVE').length
  const pvEtabli = violations.filter(v => v.pv).length
  const enCours = violations.filter(v => v.statut === 'EN_COURS').length

    ;[
      ['Total violations', total, C.primary],
      ['Violations graves', graves, C.danger],
      ['PV établis', pvEtabli, C.warning],
      ['En cours', enCours, C.secondary],
    ].forEach(([label, val, color], i) => {
      const bx = 14 + i * 68
      doc.setFillColor(...color)
      doc.roundedRect(bx, y, 62, 20, 3, 3, 'F')
      doc.setTextColor(...C.white)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(18)
      doc.text(String(val), bx + 31, y + 13, { align: 'center' })
      doc.setFontSize(8)
      doc.setFont('helvetica', 'normal')
      doc.text(label, bx + 31, y + 19, { align: 'center' })
    })
  y += 28

  autoTable(doc, {
    startY: y,
    head: [['#', 'Commerçant', 'Activité', 'Zone', 'Type de violation', 'Gravité', 'Amende (DA)', 'Statut', 'N° PV']],
    body: violations.map((v, i) => [
      i + 1,
      v.commercant?.nomCommercial || '—',
      getTypeActivite(v.commercant?.typeActivite),
      v.commercant?.zone?.nom || '—',
      getTypeViolation(v.typeViolation),
      getGravite(v.gravite),
      v.montantAmende || '—',
      getStatutViolation(v.statut),
      v.pv?.numeroPv || '—',
    ]),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: C.primary, textColor: C.white, fontStyle: 'bold', fontSize: 8 },
    alternateRowStyles: { fillColor: C.lightGray },
    columnStyles: {
      0: { cellWidth: 8 },
      4: { cellWidth: 35 },
      5: { cellWidth: 18 },
      6: { cellWidth: 22, halign: 'right' },
    },
    didDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 5) {
        const gravite = data.row.raw[5]
        const colors = { 'Grave': [255, 235, 238], 'Moyenne': [255, 243, 224], 'Légère': [232, 245, 233] }
        const textColors = { 'Grave': C.danger, 'Moyenne': C.warning, 'Légère': C.success }
        if (colors[gravite]) {
          doc.setFillColor(...colors[gravite])
          doc.rect(data.cell.x, data.cell.y, data.cell.width, data.cell.height, 'F')
          doc.setTextColor(...(textColors[gravite] || C.text))
          doc.setFont('helvetica', 'bold')
          doc.setFontSize(8)
          doc.text(gravite, data.cell.x + data.cell.width / 2, data.cell.y + data.cell.height / 2 + 1, { align: 'center' })
        }
      }
    },
    margin: { left: 14, right: 14 },
  })

  drawFooter(doc)
  doc.save(`Rapport-Violations-${new Date().toISOString().slice(0, 10)}.pdf`)
}

// ══════════════════════════════════════════════
// 5. PLAN DE CONTRÔLE HEBDOMADAIRE
// ══════════════════════════════════════════════
export function generatePlanControlePDF(plans, semaine = '') {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  let y = drawHeader(doc, "Plan de Contrôle Hebdomadaire", semaine)

  y += 10

  autoTable(doc, {
    startY: y,
    head: [['Brigade', 'Zone de contrôle', 'Quartier', 'Du', 'Au', 'Période', 'Activité ciblée', 'Source']],
    body: plans.map(p => [
      p.brigade?.nom || '—',
      p.zone?.nom || '—',
      p.zone?.quartier || '—',
      formatDate(p.semaineDebut),
      formatDate(p.semaineFin),
      getPeriodeSensible(p.periodeSensible),
      p.typeActiviteCible ? getTypeActivite(p.typeActiviteCible) : 'Général',
      p.autoGenere ? 'Automatique' : 'Manuel',
    ]),
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: C.primary, textColor: C.white, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: C.lightGray },
    margin: { left: 14, right: 14 },
  })

  drawFooter(doc)
  doc.save(`Plan-Controle-${new Date().toISOString().slice(0, 10)}.pdf`)
}

// ══════════════════════════════════════════════
// 6. LISTE DES MISSIONS
// ══════════════════════════════════════════════
export function generateMissionsRapportPDF(missions) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  let y = drawHeader(doc, "Rapport des Ordres de Mission", `Total : ${missions.length} mission(s)`)

  y += 10

    // Statistiques
    ;['EN_ATTENTE', 'EN_COURS', 'TERMINEE', 'ANNULEE'].forEach((statut, i) => {
      const count = missions.filter(m => m.statut === statut).length
      const colors = { EN_ATTENTE: C.warning, EN_COURS: C.secondary, TERMINEE: C.success, ANNULEE: C.danger }
      const labels = { EN_ATTENTE: 'En attente', EN_COURS: 'En cours', TERMINEE: 'Terminées', ANNULEE: 'Annulées' }
      const bx = 14 + i * 68
      doc.setFillColor(...colors[statut])
      doc.roundedRect(bx, y, 62, 18, 3, 3, 'F')
      doc.setTextColor(...C.white)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(16)
      doc.text(String(count), bx + 31, y + 11, { align: 'center' })
      doc.setFontSize(8)
      doc.setFont('helvetica', 'normal')
      doc.text(labels[statut], bx + 31, y + 17, { align: 'center' })
    })
  y += 26

  autoTable(doc, {
    startY: y,
    head: [['Référence', 'Date', 'Type', 'Brigade', 'Zone', 'Agents', 'Transport', 'Statut']],
    body: missions.map(m => [
      m.reference,
      formatDate(m.dateMission),
      getTypeMission(m.typeMission),
      m.brigade?.nom || '—',
      m.zone?.nom || '—',
      m.missionAgents?.length || 0,
      m.moyenTransport || '—',
      getStatutMission(m.statut),
    ]),
    styles: { fontSize: 9, cellPadding: 2.5 },
    headStyles: { fillColor: C.primary, textColor: C.white, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: C.lightGray },
    margin: { left: 14, right: 14 },
  })

  drawFooter(doc)
  doc.save(`Rapport-Missions-${new Date().toISOString().slice(0, 10)}.pdf`)
}

// ══════════════════════════════════════════════
// 7. LISTE DES COMMERÇANTS PAR ZONE
// ══════════════════════════════════════════════
export function generateCommercantsListePDF(commercants, zoneName = '') {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  let y = drawHeader(doc, "Registre des Commerçants", zoneName ? `Zone : ${zoneName}` : `Total : ${commercants.length} commerçant(s)`)

  y += 10

  autoTable(doc, {
    startY: y,
    head: [['#', 'Raison sociale', 'Gérant', 'Activité', 'Zone', 'Adresse', 'RC', 'Source']],
    body: commercants.map((c, i) => [
      i + 1,
      c.nomCommercial,
      c.nomGerant,
      getTypeActivite(c.typeActivite),
      c.zone?.nom || '—',
      c.adresse,
      c.numRegistreCommerce || '—',
      c.ajouteDepuisTerrain ? 'Terrain' : 'Bureau',
    ]),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: C.primary, textColor: C.white, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: C.lightGray },
    columnStyles: { 0: { cellWidth: 8 } },
    margin: { left: 14, right: 14 },
  })

  drawFooter(doc)
  doc.save(`Registre-Commercants-${new Date().toISOString().slice(0, 10)}.pdf`)
}

// ══════════════════════════════════════════════
// HELPERS
// ══════════════════════════════════════════════
const formatDate = (d) => d ? new Date(d).toLocaleDateString('fr-FR') : '—'

const getTypeMission = (v) => ({ PLAINTE: 'Plainte', ORDRE_MINISTERE: 'Ordre du Ministère', ROUTINE: 'Contrôle de routine' }[v] || v || '—')
const getStatutMission = (v) => ({ EN_ATTENTE: 'En attente', EN_COURS: 'En cours', TERMINEE: 'Terminée', ANNULEE: 'Annulée' }[v] || v || '—')
const getTypeActivite = (v) => ({ BOUCHERIE: 'Boucherie', PATISSERIE: 'Pâtisserie', FRUITS_LEGUMES: 'Fruits & Légumes', EPICERIE: 'Épicerie', PHARMACIE: 'Pharmacie', VETEMENTS: 'Vêtements', PAPETERIE: 'Papeterie', RESTAURANT: 'Restaurant', CAFE: 'Café', MATERIAUX_CONSTRUCTION: 'Matériaux construction', ELECTRONIQUE: 'Électronique', AUTRE: 'Autre' }[v] || v || '—')
const getTypeViolation = (v) => ({ PRIX_EXCESSIF: 'Prix excessif', PRIX_NON_AFFICHE: 'Prix non affiché', QUALITE_INSUFFISANTE: 'Qualité insuffisante', FACTURE_ABSENTE: 'Facture absente', RC_ABSENT: 'RC absent', PRATIQUE_TROMPEUSE: 'Pratique trompeuse', CONCURRENCE_DELOYALE: 'Concurrence déloyale', HYGIENE: 'Hygiène', AUTRE: 'Autre' }[v] || v || '—')
const getGravite = (v) => ({ LEGERE: 'Légère', MOYENNE: 'Moyenne', GRAVE: 'Grave' }[v] || v || '—')
const getStatutViolation = (v) => ({ EN_COURS: 'En cours', PV_ETABLI: 'PV établi', TRANSMIS: 'Transmis', CLOTURE: 'Clôturé' }[v] || v || '—')
const getStatutJuridique = (v) => ({ ETABLI: 'Établi', TRANSMIS_PARQUET: 'Transmis au Parquet', EN_JUGEMENT: 'En jugement', CLOTURE: 'Clôturé' }[v] || v || '—')
const getNatureControle = (v) => ({ PRIX: 'Prix', QUALITE: 'Qualité', AFFICHAGE: 'Affichage des prix', REGISTRE_COMMERCE: 'Registre de commerce', FACTURE: 'Facturation', HYGIENE: 'Hygiène', CONCURRENCE: 'Concurrence', AUTRE: 'Autre' }[v] || v || '—')
const getPeriodeSensible = (v) => ({ RAMADAN: 'Ramadan', RENTREE_SCOLAIRE: 'Rentrée scolaire', FETES_NATIONALES: 'Fêtes nationales', ETE: 'Été', NORMALE: 'Normale' }[v] || v || '—')
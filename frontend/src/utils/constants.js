export const ROLES = {
  CHEF_SERVICE:  'Chef de Service',
  CHEF_BUREAU:   'Chef de Bureau',
  CHEF_BRIGADE:  'Chef de Brigade',
  AGENT:         'Agent de Contrôle',
}
export const ROLE_COLORS = {
  CHEF_SERVICE:  '#1a3c6e',
  CHEF_BUREAU:   '#e65100',
  CHEF_BRIGADE:  '#2e7d32',
  AGENT:         '#6a1b9a',
}
export const TYPE_MISSION = {
  PLAINTE:          'Plainte',
  ORDRE_MINISTERE:  'Ordre du Ministère',
  ROUTINE:          'Contrôle de routine',
}
export const STATUT_MISSION = {
  EN_ATTENTE: 'En attente',
  EN_COURS:   'En cours',
  TERMINEE:   'Terminée',
  ANNULEE:    'Annulée',
}
export const STATUT_MISSION_COLORS = {
  EN_ATTENTE: 'orange',
  EN_COURS:   'blue',
  TERMINEE:   'green',
  ANNULEE:    'red',
}
export const TYPE_ACTIVITE = {
  BOUCHERIE:              'Boucherie',
  PATISSERIE:             'Pâtisserie',
  FRUITS_LEGUMES:         'Fruits & Légumes',
  EPICERIE:               'Épicerie',
  PHARMACIE:              'Pharmacie',
  VETEMENTS:              'Vêtements',
  PAPETERIE:              'Papeterie',
  RESTAURANT:             'Restaurant',
  CAFE:                   'Café',
  MATERIAUX_CONSTRUCTION: 'Matériaux de construction',
  ELECTRONIQUE:           'Électronique',
  AUTRE:                  'Autre',
}
export const NATURE_CONTROLE = {
  PRIX:              'Prix',
  QUALITE:           'Qualité',
  AFFICHAGE:         'Affichage des prix',
  REGISTRE_COMMERCE: 'Registre de commerce',
  FACTURE:           'Facturation',
  HYGIENE:           'Hygiène',
  CONCURRENCE:       'Concurrence',
  AUTRE:             'Autre',
}
export const RESULTAT_CONTROLE = {
  CONFORME:       'Conforme ✓',
  NON_CONFORME:   'Non conforme ✗',
  AVERTISSEMENT:  'Avertissement ⚠️',
}
export const TYPE_VIOLATION = {
  PRIX_EXCESSIF:       'Prix excessif',
  PRIX_NON_AFFICHE:    'Prix non affiché',
  QUALITE_INSUFFISANTE:'Qualité insuffisante',
  FACTURE_ABSENTE:     'Facture absente',
  RC_ABSENT:           'Registre de commerce absent',
  PRATIQUE_TROMPEUSE:  'Pratique trompeuse',
  CONCURRENCE_DELOYALE:'Concurrence déloyale',
  HYGIENE:             'Hygiène',
  AUTRE:               'Autre',
}
export const GRAVITE = {
  LEGERE:  { label: 'Légère',  color: '#2e7d32', bg: '#e8f5e9' },
  MOYENNE: { label: 'Moyenne', color: '#e65100', bg: '#fff3e0' },
  GRAVE:   { label: 'Grave',   color: '#c62828', bg: '#ffebee' },
}
export const STATUT_VIOLATION = {
  EN_COURS:   'En cours',
  PV_ETABLI:  'PV établi',
  TRANSMIS:   'Transmis au Parquet',
  CLOTURE:    'Clôturé',
}
export const STATUT_JURIDIQUE = {
  ETABLI:           'Établi',
  TRANSMIS_PARQUET: 'Transmis au Parquet',
  EN_JUGEMENT:      'En jugement',
  CLOTURE:          'Clôturé',
}
export const PERIODE_SENSIBLE = {
  RAMADAN:          'Ramadan',
  RENTREE_SCOLAIRE: 'Rentrée scolaire',
  FETES_NATIONALES: 'Fêtes nationales',
  ETE:              'Été',
  NORMALE:          'Normale',
}
export const GUELMA_CENTER = [36.4639, 7.4276]

/**
 * Museum objects made for the rooms. They are not visitor creations:
 * never add them to getPieces(), or the counter changes.
 */
export const MUSEUM_OBJECTS = Object.freeze([
  {
    id: "OBJ-001",
    title: "Vase galbé",
    creator: "GBO Studio",
    material: "céramique mate",
    kind: "vase",
    dimensionsCm: {largeur: 14, hauteur: 22, profondeur: 14},
    price: "Prix sur demande",
    credit: "fait maison, procédural",
    side: -1,
    benchZ: 26,
    end: 1,
    room: "Salle 2"
  },
  {
    id: "OBJ-002",
    title: "Bol bas",
    creator: "GBO Studio",
    material: "grès",
    kind: "bowl",
    dimensionsCm: {largeur: 16, hauteur: 8, profondeur: 16},
    price: "Prix sur demande",
    credit: "fait maison, procédural",
    side: 1,
    benchZ: 40,
    end: -1,
    room: "Salle 3"
  },
  {
    id: "OBJ-003",
    title: "Sphère patinée",
    creator: "GBO Studio",
    material: "bronze patiné",
    kind: "sphere",
    dimensionsCm: {largeur: 11, hauteur: 11, profondeur: 11},
    price: "Prix sur demande",
    credit: "fait maison, procédural",
    side: -1,
    benchZ: 54,
    end: 1,
    room: "Salle 4"
  },
  {
    id: "OBJ-004",
    title: "Vase col étroit",
    creator: "GBO Studio",
    material: "céramique mate",
    kind: "vase",
    dimensionsCm: {largeur: 14, hauteur: 22, profondeur: 14},
    price: "Prix sur demande",
    credit: "fait maison, procédural",
    side: 1,
    benchZ: 68,
    end: -1,
    room: "Salle 5"
  },
  {
    id: "OBJ-005",
    title: "Coupe en grès",
    creator: "GBO Studio",
    material: "grès",
    kind: "bowl",
    dimensionsCm: {largeur: 16, hauteur: 8, profondeur: 16},
    price: "Prix sur demande",
    credit: "fait maison, procédural",
    side: -1,
    benchZ: 82,
    end: 1,
    room: "Salle 6"
  },
  {
    id: "OBJ-006",
    title: "Orbe de bronze",
    creator: "GBO Studio",
    material: "bronze patiné",
    kind: "sphere",
    dimensionsCm: {largeur: 11, hauteur: 11, profondeur: 11},
    price: "Prix sur demande",
    credit: "fait maison, procédural",
    side: 1,
    benchZ: 96,
    end: -1,
    room: "Salle 7"
  },
  {
    id: "OBJ-007",
    title: "Vase ventru",
    creator: "GBO Studio",
    material: "céramique mate",
    kind: "vase",
    dimensionsCm: {largeur: 14, hauteur: 22, profondeur: 14},
    price: "Prix sur demande",
    credit: "fait maison, procédural",
    side: -1,
    benchZ: 124,
    end: -1,
    room: "Salle 9"
  },
  {
    id: "OBJ-008",
    title: "Bol évasé",
    creator: "GBO Studio",
    material: "grès",
    kind: "bowl",
    dimensionsCm: {largeur: 16, hauteur: 8, profondeur: 16},
    price: "Prix sur demande",
    credit: "fait maison, procédural",
    side: 1,
    benchZ: 124,
    end: 1,
    room: "Salle 9"
  }
]);

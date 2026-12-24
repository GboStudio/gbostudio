/**
 * Rotonde Pilote — la vie des claveaux du portail.
 * Module pur : pour chaque instant, il dit où en est chaque claveau entre sa place dans l’anneau (0)
 * et le ciel de l’oculus (1).
 *
 * À l’arrivée du visiteur, les derniers claveaux descendent et se calent un par un. Ensuite, sans fin :
 * un claveau repart vers le ciel, puis un autre vient prendre la place laissée vide.
 */
import {RING} from "./rotonde-layout.mjs?v=20261224galerie5";

export const RING_LIFE = {
  // Secondes : attente avant le premier claveau, écart entre deux arrivées, durée d’un vol,
  // temps passé hors de vue, repos entre deux relais.
  start: 1.2,
  stagger: 2.3,
  flight: 3.6,
  hold: 1.1,
  rest: 4.2,
  // Claveaux encore en l’air quand le visiteur arrive, dans l’ordre où ils se posent.
  opening: [4, 9, 1, 11, 7, 2]
};

/** Claveaux qui ne bougent jamais : la clé (elle porte le néon) et ceux pris dans les marches. */
export function ringFixed() {
  const fixed = [RING.blocks / 4];
  const step = Math.PI * 2 / RING.blocks;
  const middle = (RING.inner + RING.outer) / 2;
  for (let index = 0; index < RING.blocks; index++) {
    if (RING.y + Math.sin(index * step) * middle < RING.platform.top + 0.6) fixed.push(index);
  }
  return fixed;
}

/** Claveaux qui peuvent quitter leur place. */
export function ringMovable() {
  const fixed = new Set(ringFixed());
  return Array.from({length: RING.blocks}, (_, index) => index).filter(index => !fixed.has(index));
}

/** Fin de l’assemblage d’ouverture, en secondes. */
export function ringOpeningEnd() {
  return RING_LIFE.start + (RING_LIFE.opening.length - 1) * RING_LIFE.stagger + RING_LIFE.flight;
}

/** Durée d’un relais complet : un départ, un instant hors de vue, une arrivée, un repos. */
export function ringPeriod() {
  return RING_LIFE.flight * 2 + RING_LIFE.hold + RING_LIFE.rest;
}

/** Claveau concerné par le relais numéro `n` : jamais deux fois de suite le même, tous à tour de rôle. */
export function ringTurn(n) {
  const movable = ringMovable();
  const turn = Math.max(0, Math.floor(Number(n) || 0));
  return movable[(turn * 5 + 3) % movable.length];
}

function ease(k) {
  const t = Math.max(0, Math.min(1, k));
  return t * t * (3 - 2 * t);
}

/**
 * Éloignement d’un claveau à l’instant `seconds` : 0 = calé dans l’anneau, 1 = disparu dans le ciel de l’oculus.
 * Le temps se compte depuis l’arrivée du visiteur dans la salle.
 */
export function ringAway(seconds, index) {
  const t = Number(seconds);
  if (!Number.isFinite(t) || !ringMovable().includes(index)) return 0;
  const life = RING_LIFE;
  const openingEnd = ringOpeningEnd();
  if (t < openingEnd) {
    const order = life.opening.indexOf(index);
    if (order < 0) return 0;
    return 1 - ease((t - life.start - order * life.stagger) / life.flight);
  }
  const since = t - openingEnd - life.rest;
  if (since < 0) return 0;
  const period = ringPeriod();
  const n = Math.floor(since / period);
  if (ringTurn(n) !== index) return 0;
  const local = since - n * period;
  if (local < life.flight) return ease(local / life.flight);
  if (local < life.flight + life.hold) return 1;
  if (local < life.flight * 2 + life.hold) return 1 - ease((local - life.flight - life.hold) / life.flight);
  return 0;
}

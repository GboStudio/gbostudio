import {MUSEUM_OBJECTS} from "./objects-catalog.mjs?v=20261220fin3d1";

const REQUESTS_KEY = "tem-object-requests";

function readRequests() {
  try {
    const parsed = JSON.parse(localStorage.getItem(REQUESTS_KEY) || "[]");
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function rememberRequest(id) {
  const requests = readRequests();
  requests.add(id);
  try {
    localStorage.setItem(REQUESTS_KEY, JSON.stringify([...requests]));
  } catch {
    /* The sheet still confirms the request on this visit. */
  }
}

function dimensionsOf(item) {
  const size = item.dimensionsCm || {};
  const width = size.largeur ?? "—";
  const height = size.hauteur ?? "—";
  const depth = size.profondeur ?? "—";
  return `${width} × ${height} × ${depth} cm`;
}

function mailtoFor(item) {
  const subject = `Réservation ${item.id} — ${item.title}`;
  const body = `Référence : ${item.id}\n${item.title}\nGBO Studio`;
  return `mailto:contact.gbostudio@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function openObject(catalogId) {
  const item = MUSEUM_OBJECTS.find(entry => entry.id === catalogId);
  const dialog = document.querySelector("#object");
  if (!item || !dialog) return false;
  document.querySelector("#objectRef").textContent = item.id;
  document.querySelector("#objectTitle").textContent = item.title;
  document.querySelector("#objectCreator").textContent = item.creator;
  document.querySelector("#objectMaterial").textContent = item.material;
  document.querySelector("#objectDimensions").textContent = dimensionsOf(item);
  document.querySelector("#objectPrice").textContent = item.price;
  document.querySelector("#objectCredit").textContent = item.credit;
  const reserve = document.querySelector("#objectReserve");
  reserve.href = mailtoFor(item);
  reserve.dataset.catalogId = item.id;
  const prepared = document.querySelector("#objectPrepared");
  prepared.hidden = !readRequests().has(item.id);
  if (!dialog.open) dialog.showModal();
  document.querySelector("#closeObject")?.focus();
  return true;
}

function install() {
  if (window.TEM) window.TEM.openObject = openObject;
  const dialog = document.querySelector("#object");
  const reserve = document.querySelector("#objectReserve");
  if (!dialog || !reserve) return;
  document.querySelector("#closeObject")?.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  reserve.addEventListener("click", () => {
    const id = reserve.dataset.catalogId;
    if (!id) return;
    rememberRequest(id);
    const prepared = document.querySelector("#objectPrepared");
    prepared.hidden = false;
  });
}

install();

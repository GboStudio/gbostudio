/**
 * Shareable neon creator and studio capture chrome for the immersive visit.
 */
import {
  parseNeonShare,
  neonShareUrl,
  sanitizeNeonText,
  sanitizeNeonColor,
  defaultNeonState
} from "./neon-share.mjs?v=20261219studio";

const PALETTE = ["#e85696", "#2dd8e8", "#e8b85a", "#7dcea0", "#f0a36b", "#c9b6fe"];
const SHAPES = [
  ["flat", "Droit"],
  ["arc", "Arc"],
  ["ring", "Anneau"],
  ["heart", "Cœur"],
  ["halo", "Halo"]
];

function cameraIcon() {
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 8.5h3.1l1.3-2h7.2l1.3 2H20a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18v-8A1.5 1.5 0 0 1 4 8.5z"/><circle cx="12" cy="13.4" r="3.2"/></svg>';
}

export function createNeonStudio({
  overlay,
  canvas,
  renderer,
  scene,
  camera,
  mobile,
  museumApi,
  faceCustomStele,
  refreshObstacles
}) {
  const share = parseNeonShare(location.search);
  let state = {...(share.arrival ? share.state : defaultNeonState())};
  let panelOpen = false;
  let captureOn = false;

  const launch = document.createElement("button");
  launch.type = "button";
  launch.className = "neon-studio-launch";
  launch.id = "museumNeonCreate";
  launch.textContent = "Mon néon 3D";

  const captureBtn = document.createElement("button");
  captureBtn.type = "button";
  captureBtn.className = "neon-studio-capture-btn";
  captureBtn.id = "museumStudioCapture";
  captureBtn.innerHTML = cameraIcon() + "<span>Capturer</span>";

  const panel = document.createElement("aside");
  panel.className = "neon-panel";
  panel.id = "museumNeonPanel";
  panel.hidden = true;
  panel.setAttribute("aria-label", "Créer un néon 3D");
  panel.innerHTML = `
    <button type="button" class="neon-panel-close" aria-label="Fermer le panneau néon">×</button>
    <h2>Mon néon 3D</h2>
    <label for="museumNeonText">TEXTE</label>
    <textarea id="museumNeonText" maxlength="60" rows="2" spellcheck="false"></textarea>
    <div class="neon-label">STYLE</div>
    <div class="neon-choice-row" data-neon-style>
      <button type="button" data-style="neon">Néon</button>
      <button type="button" data-style="gold">Or</button>
    </div>
    <div class="neon-label">FORME</div>
    <div class="neon-choice-row" data-neon-shape>
      ${SHAPES.map(([id, label]) => `<button type="button" data-shape="${id}">${label}</button>`).join("")}
    </div>
    <div class="neon-label">COULEUR</div>
    <div class="neon-swatches" data-neon-colors>
      ${PALETTE.map(color => `<button type="button" class="neon-swatch" data-color="${color}" style="background:${color}" aria-label="Couleur ${color}"></button>`).join("")}
      <input type="color" id="museumNeonColor" value="${state.color}" aria-label="Couleur libre">
    </div>
    <label class="neon-rotate"><input type="checkbox" id="museumNeonRotate"><span>Rotation</span></label>
    <div class="neon-share-row">
      <button type="button" id="museumNeonCopy">Copier le lien</button>
      <button type="button" id="museumNeonShare">Partager</button>
    </div>
    <p class="neon-copy-status" id="museumNeonCopyStatus" aria-live="polite"></p>
  `;

  const layer = document.createElement("div");
  layer.className = "studio-capture-layer";
  layer.innerHTML = `
    <div class="studio-capture-sign">THE UNREAL MUSEUM</div>
    <button type="button" class="studio-capture-shot" id="museumStudioShot" aria-label="Prendre une photo">${cameraIcon()}</button>
  `;

  const tools = document.createElement("div");
  tools.className = "neon-studio-tools";
  tools.append(launch, captureBtn);
  overlay.append(tools, panel, layer);

  const textInput = panel.querySelector("#museumNeonText");
  const colorInput = panel.querySelector("#museumNeonColor");
  const rotateInput = panel.querySelector("#museumNeonRotate");
  const status = panel.querySelector("#museumNeonCopyStatus");

  function syncPanel() {
    textInput.value = state.text;
    colorInput.value = state.color;
    rotateInput.checked = Boolean(state.rotate);
    panel.querySelectorAll("[data-style]").forEach(btn => {
      btn.setAttribute("aria-pressed", String(btn.dataset.style === state.style));
    });
    panel.querySelectorAll("[data-shape]").forEach(btn => {
      btn.setAttribute("aria-pressed", String(btn.dataset.shape === state.shape));
    });
    panel.querySelectorAll("[data-color]").forEach(btn => {
      btn.setAttribute("aria-pressed", String(btn.dataset.color === state.color));
    });
  }

  function applyLive() {
    museumApi.ensureCustomStele?.(state);
    museumApi.updateCustomStele?.(state);
    refreshObstacles?.();
    syncPanel();
  }

  function openPanel() {
    panelOpen = true;
    panel.hidden = false;
    applyLive();
    faceCustomStele?.(true);
  }

  function closePanel() {
    panelOpen = false;
    panel.hidden = true;
    faceCustomStele?.(false);
  }

  function enterCapture() {
    closePanel();
    captureOn = true;
    overlay.classList.add("is-studio-capture");
  }

  function exitCapture() {
    captureOn = false;
    overlay.classList.remove("is-studio-capture");
  }

  async function copyLink() {
    const url = neonShareUrl(state);
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch { copied = false; }
    if (!copied) {
      const helper = document.createElement("textarea");
      helper.value = url;
      helper.setAttribute("readonly", "");
      helper.style.position = "fixed";
      helper.style.left = "-9999px";
      document.body.appendChild(helper);
      helper.select();
      try { copied = document.execCommand("copy"); } catch { copied = false; }
      helper.remove();
    }
    status.textContent = copied ? "Lien copié" : "Copie impossible";
    return copied;
  }

  async function shareLink() {
    const url = neonShareUrl(state);
    if (navigator.share) {
      try {
        await navigator.share({title: "Mon néon 3D", text: state.text, url});
        status.textContent = "Lien partagé";
        return;
      } catch (error) {
        if (error && error.name === "AbortError") return;
      }
    }
    await copyLink();
  }

  function capturePhoto() {
    renderer.render(scene, camera);
    const source = canvas;
    const shot = document.createElement("canvas");
    shot.width = source.width;
    shot.height = source.height;
    const ctx = shot.getContext("2d");
    ctx.drawImage(source, 0, 0);
    const scale = source.width / Math.max(1, source.clientWidth);
    ctx.fillStyle = "rgba(244,241,234,.78)";
    ctx.font = `${Math.round(12 * scale)}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.letterSpacing = `${Math.round(3 * scale)}px`;
    ctx.fillText("THE UNREAL MUSEUM", shot.width / 2, shot.height - Math.round(28 * scale));
    shot.toBlob(async blob => {
      if (!blob) return;
      const file = new File([blob], "the-unreal-museum.png", {type: "image/png"});
      if (navigator.share && navigator.canShare?.({files: [file]})) {
        try {
          await navigator.share({files: [file], title: "THE UNREAL MUSEUM"});
          return;
        } catch (error) {
          if (error && error.name === "AbortError") return;
        }
      }
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "the-unreal-museum.png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1500);
    }, "image/png");
  }

  launch.addEventListener("click", event => {
    event.preventDefault();
    if (panelOpen) closePanel();
    else openPanel();
  });
  captureBtn.addEventListener("click", event => {
    event.preventDefault();
    enterCapture();
  });
  panel.querySelector(".neon-panel-close").addEventListener("click", closePanel);
  textInput.addEventListener("input", () => {
    const cleaned = sanitizeNeonText(textInput.value.replace(/\n{2,}/g, "\n"));
    const lines = textInput.value.replace(/\r/g, "").split("\n").slice(0, 2);
    textInput.value = lines.join("\n").slice(0, 60);
    state.text = sanitizeNeonText(textInput.value) || defaultNeonState().text;
    museumApi.ensureCustomStele?.(state);
    museumApi.updateCustomStele?.(state);
    refreshObstacles?.();
    colorInput.value = state.color;
    rotateInput.checked = Boolean(state.rotate);
  });
  panel.querySelector("[data-neon-style]").addEventListener("click", event => {
    const btn = event.target.closest("[data-style]");
    if (!btn) return;
    state.style = btn.dataset.style;
    applyLive();
  });
  panel.querySelector("[data-neon-shape]").addEventListener("click", event => {
    const btn = event.target.closest("[data-shape]");
    if (!btn) return;
    state.shape = btn.dataset.shape;
    applyLive();
  });
  panel.querySelector("[data-neon-colors]").addEventListener("click", event => {
    const btn = event.target.closest("[data-color]");
    if (!btn) return;
    state.color = sanitizeNeonColor(btn.dataset.color);
    applyLive();
  });
  colorInput.addEventListener("input", () => {
    state.color = sanitizeNeonColor(colorInput.value);
    applyLive();
  });
  rotateInput.addEventListener("change", () => {
    state.rotate = rotateInput.checked;
    applyLive();
  });
  panel.querySelector("#museumNeonCopy").addEventListener("click", () => { copyLink(); });
  panel.querySelector("#museumNeonShare").addEventListener("click", () => { shareLink(); });
  layer.querySelector("#museumStudioShot").addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();
    capturePhoto();
  });
  overlay.addEventListener("pointerdown", event => {
    if (!captureOn) return;
    if (event.target.closest("#museumStudioShot")) return;
    exitCapture();
  });

  if (share.arrival) {
    museumApi.ensureCustomStele?.(state);
    refreshObstacles?.();
  }
  syncPanel();

  return {
    share,
    tools,
    openPanel,
    closePanel,
    enterCapture,
    exitCapture,
    isCapture: () => captureOn,
    isPanelOpen: () => panelOpen,
    handleEscape() {
      if (captureOn) {
        exitCapture();
        return true;
      }
      if (panelOpen) {
        closePanel();
        return true;
      }
      return false;
    },
    faceIfArrival() {
      if (!share.arrival) return false;
      museumApi.ensureCustomStele?.(state);
      refreshObstacles?.();
      if (share.openPanel) openPanel();
      else faceCustomStele?.(false);
      return true;
    }
  };
}

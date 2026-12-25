// The Unreal Museum — progressive WebGL enhancement.
// Keep the legacy canvas renderer as a robust fallback for unsupported browsers and offline/CDN errors.
(async () => {
  let fallbackStarted=false;
  function legacy(reason) {
    if(fallbackStarted)return;
    fallbackStarted=true;
    console.warn("[The Unreal Museum] 3D engine unavailable; switching to canvas fallback.",reason);
    // Browsers cannot reuse a WebGL canvas for a 2D rendering context.
    const oldCanvas=document.getElementById("walkCanvas");
    if(oldCanvas){
      const fresh=document.createElement("canvas");
      fresh.id=oldCanvas.id;
      fresh.setAttribute("aria-label",oldCanvas.getAttribute("aria-label")||"Visite du musée");
      oldCanvas.replaceWith(fresh);
    }
    const script=document.createElement("script");
    script.src="walk.js?v=20261123look1";
    script.onerror=()=>console.error("[The Unreal Museum] Canvas fallback could not be loaded.");
    document.body.appendChild(script);
  }
  try{
    const canvas=document.getElementById("walkCanvas");
    if(!canvas)throw new Error("Museum canvas missing");
    if(!window.WebGLRenderingContext)throw new Error("WebGL not supported");
    // Fix iOS visual vs layout viewport before the WebGL renderer measures its canvas.
    let fitMobile=()=>{};
    if(matchMedia("(pointer:coarse)").matches){
      const {fitMuseumVisualViewport}=await import("./visual-viewport-v1.js?v=20261106v2");
      fitMobile=fitMuseumVisualViewport();
    }
    // The visit overlay is already in the page. Show it, and the navigation
    // shell, before the engine module is evaluated. That evaluation blocks the
    // main thread on a cold desktop; the public check only waits 12 s to see
    // the overlay, then 50 s for the engine.
    const overlay=document.getElementById("walkOverlay");
    const visitParams=new URLSearchParams(location.search);
    const wantsRotonde=visitParams.get("scene")==="rotonde";
    const wantsVisit=wantsRotonde||visitParams.get("visit")==="immersive"||visitParams.has("msg")||visitParams.get("neon")==="1"||visitParams.get("neon")==="true";
    if(wantsVisit && overlay){
      if(!wantsRotonde && !overlay.querySelector(".museum-v5-shell")){
        const shell=document.createElement("div");
        shell.className="museum-v5-shell";
        overlay.appendChild(shell);
      }
      if(wantsRotonde){
        // The Rotonde has its own interface: the classic visit's bar and hints must not show, not even for
        // an instant, while its module loads. Its stylesheet repeats this rule once it arrives.
        overlay.classList.add("is-rotonde");
        if(!document.getElementById("rotondeEarly")){
          const early=document.createElement("style");
          early.id="rotondeEarly";
          early.textContent="#walkOverlay.is-rotonde .walk-topbar,#walkOverlay.is-rotonde .walk-guide,#walkOverlay.is-rotonde .walk-hint,#walkOverlay.is-rotonde .walk-bottom,#walkOverlay.is-rotonde .museum-v5-shell,#walkOverlay.is-rotonde .neon-studio-launch,#walkOverlay.is-rotonde .neon-studio-capture-btn,#walkOverlay.is-rotonde .neon-studio-sound-btn{display:none!important}";
          document.head.appendChild(early);
        }
      }
      overlay.hidden=false;
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    if(wantsRotonde){
      await import("./rotonde-pilote.js?v=20261225reel12");
    }else{
      await import("./engine3d.js?v=20261220da3d");
    }
    // The 3D engine mounts the joystick and dock asynchronously during import.
    fitMobile();
  }catch(error){legacy(error);}
})();
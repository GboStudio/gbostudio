import {chromium} from 'playwright';

/* THE UNREAL MUSEUM — browser acceptance test for the SINGLE PBR viewer.
   Covers actual exploration, not the abandoned frame-by-frame V5 gallery. */
const base=process.env.TEM_BASE_URL||'https://gbostudio.fr/the-unreal-museum/';
const browsers=[
  {name:'desktop',viewport:{width:1200,height:760},mobile:false},
  {name:'mobile',viewport:{width:390,height:844},mobile:true}
];
const browser=await chromium.launch({
  headless:true,
  args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader']
});
let failures=0;
for(const mode of browsers){
  const context=await browser.newContext({
    viewport:mode.viewport,
    isMobile:mode.mobile,
    hasTouch:mode.mobile,
    deviceScaleFactor:mode.mobile?2:1
  });
  const page=await context.newPage();
  const pageErrors=[],consoleErrors=[],requests=[];
  page.on('pageerror',e=>pageErrors.push(e.stack||String(e)));
  page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text())});
  page.on('requestfailed',r=>requests.push(r.url()+' => '+r.failure()?.errorText));
  try{
    const response=await page.goto(base+'?visit=immersive',{waitUntil:'domcontentloaded',timeout:45000});
    if(!response?.ok())throw Error('The Unreal Museum homepage HTTP '+response?.status());
    await page.locator('#walkOverlay').waitFor({state:'attached',timeout:12000});
    await page.waitForFunction(()=>{
      return window.__TUM_PREMIUM_READY===true ||
        (document.querySelector('#walkOverlay')?.hidden===false
          &&!document.querySelector('.museum-v5-shell'));
    },null,{timeout:50000});
    const state=await page.evaluate(()=>{
      const overlay=document.querySelector('#walkOverlay');
      const stick=document.querySelector('.museum-v5-joystick');
      const lookStick=document.querySelector('.museum-v5-lookstick');
      const c=document.querySelector('#walkCanvas');
      let available=false;
      try{const test=document.createElement('canvas');available=!!(test.getContext('webgl')||test.getContext('experimental-webgl'));}catch(e){}
      return {
        premium:window.__TUM_PREMIUM_READY===true,
        visible:overlay?.hidden===false,
        free:document.querySelector('#museumFreeToggle')?.getAttribute('aria-pressed'),
        isFree:document.querySelector('.museum-v5-shell')?.classList.contains('is-free'),
        stickDisplay:stick?getComputedStyle(stick).display:'missing',
        lookDisplay:lookStick?getComputedStyle(lookStick).display:'missing',
        canvasWidth:c?.width||0,canvasHeight:c?.height||0,
        webgl:available,
        progress:document.querySelector('#walkProgress')?.textContent||''
      };
    });
    console.log('MUSEUM STATE',mode.name,JSON.stringify(state));
    if(!state.visible)throw Error('Museum walkthrough overlay is hidden');
    if(state.webgl&&!state.premium)throw Error('Premium immersive engine failed despite WebGL support');
    if(state.premium){
      if(!/PLACES LIBRES/.test(state.progress||''))throw Error('Free-slot counter missing: '+(state.progress||''));
      if(!mode.mobile){
        const canvas=page.locator('#walkCanvas');
        const box=await canvas.boundingBox();
        let opened=false;
        for(const [fx,fy] of [[0.22,0.42],[0.26,0.46],[0.74,0.46],[0.24,0.50]]){
          await page.mouse.click(box.x+box.width*fx, box.y+box.height*fy);
          await page.waitForTimeout(300);
          const which=await page.evaluate(()=>({
            exhibit:document.querySelector('#exhibit')?.open===true,
            piece:document.querySelector('#piece')?.open===true
          }));
          if(which.piece){await page.locator('#closePiece').click();continue;}
          if(which.exhibit){opened=true;break;}
        }
        if(!opened)throw Error('A click on a decorated free slot did not open the expose flow');
        const after=await page.locator('#walkProgress').innerText();
        if(after!==state.progress)throw Error('Free-slot count changed: '+state.progress+' -> '+after);
        await page.locator('#exhibit .x').click();
        await page.waitForFunction(()=>document.querySelector('#exhibit')?.open!==true,null,{timeout:5000});
        console.log('PASS FREE SLOT STAYS FREE',state.progress);
      }
      if(state.free!=='true'||!state.isFree)throw Error('Museum did not start in free exploration');
      if(state.canvasWidth<=0||state.canvasHeight<=0)throw Error('3D canvas was not resized');
      const beforeZ=await page.locator('#walkOverlay').evaluate(el=>Number(el.dataset.tourCameraZ||0));
      if(mode.mobile && [state.stickDisplay,state.lookDisplay].some(v=>v==='none'||v==='missing'))
        throw Error('Both mobile joysticks must be visible');
      if(mode.mobile){
        for(const selector of ['.joystick-ring','.lookstick-ring','#museumZoomIn','#museumZoomOut','#museumTour','#museumFreeToggle']){
          const bounds=await page.locator(selector).evaluate(el=>{
            const r=el.getBoundingClientRect(),v=window.visualViewport;
            const x=v?.offsetLeft||0,y=v?.offsetTop||0;
            const w=v?.width||window.innerWidth,h=v?.height||window.innerHeight;
            return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,x,y,w,h};
          });
          if(!(bounds.left>=bounds.x-1&&bounds.right<=bounds.x+bounds.w+1
            &&bounds.top>=bounds.y-1&&bounds.bottom<=bounds.y+bounds.h+1))
            throw Error('Mobile control outside visual viewport: '+selector+' '+JSON.stringify(bounds));
        }
      }
      try{
        if(mode.mobile){
          const bounds=await page.locator('.joystick-ring').boundingBox();
          if(!bounds)throw Error('No interactive joystick zone');
          const x=bounds.x+bounds.width/2,y=bounds.y+bounds.height/2-30;
          await page.mouse.move(x,y);await page.mouse.down();
        }else{
          await page.keyboard.down('w');
        }
        // SwiftShader WebGL software rendering can run only a few frames per second.
        // Test actual 3D camera position, not the integer metres rounded in the HUD.
        await page.waitForFunction((origin)=>{
          const z=Number(document.querySelector('#walkOverlay')?.dataset.tourCameraZ||0);
          return Number.isFinite(z) && z>origin+.035;
        },beforeZ,{polling:350,timeout:45000});
      }finally{
        if(mode.mobile)await page.mouse.up().catch(()=>{});
        else await page.keyboard.up('w').catch(()=>{});
      }
      const afterZ=await page.locator('#walkOverlay').evaluate(el=>Number(el.dataset.tourCameraZ||0));
      console.log('WALK WORLD Z',mode.name,beforeZ,'→',afterZ);
      if(!(afterZ>beforeZ+.035))throw Error('Visitor did not move forward in the premium museum');

      if(mode.mobile){
        // Keep one finger on the joystick and change from FORWARD to RIGHT.
        // Previously movement could remain stuck on the first direction.
        const bounds=await page.locator('.joystick-ring').boundingBox();
        if(!bounds)throw Error('No joystick bounds for direction-change test');
        const cx=bounds.x+bounds.width/2,cy=bounds.y+bounds.height/2;
        try{
          await page.mouse.move(cx,cy-29);
          await page.mouse.down();
          await page.waitForFunction(()=>
            Number(document.querySelector('#walkOverlay')?.dataset.museumInputForward||0)>.40,
            null,{timeout:25000}
          );
          await page.mouse.move(cx+29,cy,{steps:3});
          await page.waitForFunction(()=>{
            const room=document.querySelector('#walkOverlay');
            return Number(room?.dataset.museumInputStrafe||0)>.40 &&
              Math.abs(Number(room?.dataset.museumInputForward||0))<.22;
          },null,{timeout:25000});
          console.log('PASS MOBILE JOYSTICK LIVE DIRECTION CHANGE');
        }finally{await page.mouse.up().catch(()=>{});}
        await page.waitForFunction(()=>{
          const r=document.querySelector('#walkOverlay');
          return Math.abs(Number(r?.dataset.museumInputForward||0))<.01 &&
            Math.abs(Number(r?.dataset.museumInputStrafe||0))<.01;
        },null,{timeout:25000});
        const left=await page.locator('.lookstick-ring').boundingBox();
        const right=await page.locator('.joystick-ring').boundingBox();
        if(!left||!right)throw Error('Dual-stick touch targets unavailable');
        if(!(left.x+left.width<right.x))
          throw Error('Expected LOOK joystick on LEFT and MOVE joystick on RIGHT');
        const lx=left.x+left.width/2+27,ly=left.y+left.height/2;
        const rx=right.x+right.width/2,ry=right.y+right.height/2-28;
        const cdp=await context.newCDPSession(page);
        try{
          await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[
            {id:1,x:lx,y:ly},{id:2,x:rx,y:ry}
          ]});
          await page.waitForFunction(()=>{
            const el=document.querySelector('#walkOverlay');
            return Number(el?.dataset.museumInputForward||0)>.4 &&
              Number(el?.dataset.museumInputLookX||0)>.4;
          },null,{timeout:30000});
          const yawBefore=Number(await page.locator('#walkOverlay').getAttribute('data-tour-camera-yaw'));
          await page.waitForFunction(previous=>
            Number(document.querySelector('#walkOverlay')?.dataset.tourCameraYaw||0)>previous+.012,
            yawBefore,{timeout:30000});
          console.log('PASS MOBILE SIMULTANEOUS LEFT LOOK + RIGHT MOVE');
        }finally{
          await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}).catch(()=>{});
          await cdp.detach().catch(()=>{});
        }
        await page.waitForFunction(()=>{
          const el=document.querySelector('#walkOverlay');
          return Math.abs(Number(el?.dataset.museumInputLookX||0))<.01 &&
            Math.abs(Number(el?.dataset.museumInputForward||0))<.01;
        },null,{timeout:25000});
        const fovBefore=Number(await page.locator('#walkOverlay').getAttribute('data-museum-camera-fov'));
        const zoomDiagnostics=await page.locator('#museumZoomIn').evaluate(el=>{
          const parent=el.parentElement,cs=getComputedStyle(el),ps=getComputedStyle(parent);
          const rect=el.getBoundingClientRect(),pr=parent.getBoundingClientRect();
          return {
            buttonDisplay:cs.display,buttonVisibility:cs.visibility,
            parentDisplay:ps.display,parentVisibility:ps.visibility,
            width:rect.width,height:rect.height,parentWidth:pr.width,parentHeight:pr.height,
            hit:document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2)?.id||''
          };
        });
        console.log('MOBILE ZOOM CONTROL',JSON.stringify(zoomDiagnostics));
        const zoom=await page.locator('#museumZoomIn').boundingBox();
        if(!zoom)throw Error('Zoom button unavailable: '+JSON.stringify(zoomDiagnostics));
        if(zoomDiagnostics.hit!=='museumZoomIn')
          throw Error('Zoom button obscured by '+zoomDiagnostics.hit);
        await page.touchscreen.tap(zoom.x+zoom.width/2,zoom.y+zoom.height/2);
        await page.waitForFunction(before=>
          Number(document.querySelector('#walkOverlay')?.dataset.museumCameraFov||0)<before-1,
          fovBefore,{timeout:25000});
        console.log('PASS MOBILE ZOOM IN');
      }
      const hit=await page.locator('#museumTour').evaluate(btn=>{
        const r=btn.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        const top=document.elementFromPoint(x,y);
        const layer=btn.closest('.museum-v5-shell');
        return {top:top?.id||top?.className||top?.nodeName,
          buttonVisible:getComputedStyle(btn).visibility,
          buttonPointer:getComputedStyle(btn).pointerEvents,
          shellZ:getComputedStyle(layer).zIndex,
          shellPointer:getComputedStyle(layer).pointerEvents};
      });
      console.log('GUIDED BUTTON HIT TARGET',mode.name,JSON.stringify(hit));
      if(String(hit.top)!=='museumTour')
        throw Error('Guided tour button is covered by '+hit.top);
      // Mobile: tap fixed-screen coordinates like an actual finger.
      // Playwright locator.click() may scroll the 3D viewport before clicking.
      async function tapTour(){
        // Direct input avoids Playwright's "stable element" animation wait,
        // which can time out when SwiftShader renders the large 3D museum.
        // The preceding hit-test already proves the button is unobstructed.
        const box=await page.locator('#museumTour').boundingBox();
        if(!box)throw Error('Cannot locate guided tour button');
        const x=box.x+box.width/2,y=box.y+box.height/2;
        if(mode.mobile)await page.touchscreen.tap(x,y);
        else await page.mouse.click(x,y);
      }
      await tapTour();
      await page.waitForFunction(()=>document.querySelector('#museumTour')?.getAttribute('aria-pressed')==='true',null,{timeout:15000});
      await tapTour();
      await page.waitForFunction(()=>document.querySelector('#museumTour')?.getAttribute('aria-pressed')==='false',null,{timeout:15000});

      if(mode.mobile){
        // Simulate an actual camera swipe while guided mode controls motion.
        // It must hand control to the visitor immediately, not snap back to
        // an old tour camera path during the asset-loading phase.
        await tapTour();
        await page.waitForFunction(()=>
          document.querySelector('#museumTour')?.getAttribute('aria-pressed')==='true',
          null,{timeout:15000});
        const beforeYaw=Number(await page.locator('#walkOverlay').getAttribute('data-tour-camera-yaw'));
        const bounds=await page.locator('#walkCanvas').boundingBox();
        if(!bounds)throw Error('3D canvas missing for guided-to-manual transition');
        const x=bounds.x+bounds.width*.42,y=bounds.y+bounds.height*.40;
        await page.mouse.move(x,y);
        await page.mouse.down();
        await page.mouse.move(x+83,y+7,{steps:4});
        await page.mouse.up();
        await page.waitForFunction(()=>
          document.querySelector('#museumTour')?.getAttribute('aria-pressed')==='false' &&
          document.querySelector('#museumFreeToggle')?.getAttribute('aria-pressed')==='true',
          null,{timeout:17000});
        await page.waitForFunction(yaw=>
          Math.abs(Number(document.querySelector('#walkOverlay')?.dataset.tourCameraYaw)-yaw)>.045,
          beforeYaw,{timeout:26000});
        console.log('PASS MOBILE GUIDED CAMERA INTERRUPT + FREE TURN');
      }
      if(/\d+\s*\/\s*\d+\s*M/.test(state.progress||''))
        throw Error('Progress bar still prints a length: '+state.progress);
      const tourPressed=await page.locator('#museumTour').getAttribute('aria-pressed');
      if(tourPressed==='true')await tapTour();
      // The movement window starts only once the scene is idle and the tour
      // is actually playing. A missed tap is retried. The camera must still
      // advance 0.2 m under its own guided motion.
      await page.waitForFunction(()=>{
        const room=document.querySelector('#walkOverlay');
        if(!room || window.__TUM_PREMIUM_READY!==true) return false;
        return Math.abs(Number(room.dataset.museumInputForward||0))<.01 &&
          Math.abs(Number(room.dataset.museumInputStrafe||0))<.01 &&
          Math.abs(Number(room.dataset.museumInputLookX||0))<.01 &&
          Math.abs(Number(room.dataset.museumInputLookY||0))<.01;
      },null,{timeout:20000});
      const tourHit=await page.locator('#museumTour').evaluate(btn=>{
        const r=btn.getBoundingClientRect();
        const top=document.elementFromPoint(r.left+r.width/2, r.top+r.height/2);
        return top?.id||'';
      });
      if(tourHit!=='museumTour')
        throw Error('Guided tour button is covered before the forward check: '+tourHit);
      const zBeforeTour=Number(await page.locator('#walkOverlay').getAttribute('data-tour-camera-z'));
      await tapTour();
      try{
        await page.waitForFunction(()=>document.querySelector('#museumTour')?.getAttribute('aria-pressed')==='true',null,{timeout:8000});
      }catch{
        await tapTour();
        await page.waitForFunction(()=>document.querySelector('#museumTour')?.getAttribute('aria-pressed')==='true',null,{timeout:8000});
      }
      await page.waitForFunction(start=>
        Number(document.querySelector('#walkOverlay')?.dataset.tourCameraZ)>start+.2,
        zBeforeTour,{timeout:20000});
      await tapTour();
      await page.waitForFunction(()=>
        document.querySelector('#museumTour')?.getAttribute('aria-pressed')==='false',
        null,{timeout:15000});
      const zStopped=Number(await page.locator('#walkOverlay').getAttribute('data-tour-camera-z'));
      await page.waitForTimeout(450);
      const zLater=Number(await page.locator('#walkOverlay').getAttribute('data-tour-camera-z'));
      if(Math.abs(zLater-zStopped)>.35)
        throw Error('After the guided tour stopped, the camera kept moving from '+zStopped+' to '+zLater);
      console.log('PASS FREE/GUIDED NO JUMP',mode.name,zStopped.toFixed(2),'→',zLater.toFixed(2));
      await page.waitForFunction(()=>Number(document.querySelector('#walkOverlay')?.dataset.museumDrawCalls)>0,null,{timeout:20000});
      const perf=await page.evaluate(()=>{
        const room=document.querySelector('#walkOverlay');
        return {calls:Number(room?.dataset.museumDrawCalls||0),frameMs:Number(room?.dataset.museumFrameMs||0)};
      });
      console.log('DRAW CALLS',mode.name,JSON.stringify(perf));
      if(mode.mobile && perf.calls>=200)
        throw Error('Mobile draw calls '+perf.calls+' exceed 199');
      console.log('PASS',mode.name,'PBR gallery, default free roam, movement, guided mode');
    }else{
      console.log('WebGL not available in this environment; accessible fallback shown:',mode.name);
    }
    if(mode.mobile){
      const host=await page.locator('.walk-close').count();
      if(!host)throw Error('No visible way to leave the immersive museum');
    }
  }catch(e){
    failures++;
    console.error('FAIL',mode.name,e?.stack||String(e));
    console.error('BROWSER PAGE ERRORS',JSON.stringify(pageErrors.slice(0,10)));
    console.error('BROWSER CONSOLE ERRORS',JSON.stringify(consoleErrors.slice(0,10)));
    console.error('FAILED REQUESTS',JSON.stringify(requests.slice(0,12)));
    await page.screenshot({path:'/tmp/tem-'+mode.name+'-failure.png',fullPage:true}).catch(()=>{});
  }finally{await context.close();}
}
await browser.close();
if(failures>0)process.exit(1);

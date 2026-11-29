import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile, writeFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { once } from "node:events";
const root = resolve("dist");
const mime = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};
let serverAvailable = true;
const server = createServer(async (req, res) => {
  if (!serverAvailable) return req.socket.destroy();
  const path = new URL(req.url, "http://localhost").pathname;
  if (!path.startsWith("/central-de-estudos/")) return res.writeHead(404).end();
  const file = resolve(
    root,
    path.slice("/central-de-estudos/".length) || "index.html",
  );
  if (!file.startsWith(root + sep)) return res.writeHead(404).end();
  try {
    const data = await readFile(file);
    res
      .writeHead(200, {
        "Content-Type": mime[extname(file)] ?? "application/octet-stream",
        "Cache-Control": "no-store",
      })
      .end(data);
  } catch {
    res.writeHead(404).end();
  }
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const base = `http://127.0.0.1:${server.address().port}/central-de-estudos/`;
const scratch = resolve("work");
await mkdir(scratch, { recursive: true });
const profile = await mkdtemp(scratch + sep + "qa-chrome-");
const chrome = spawn(
  process.env.CENTRAL_CHROME ||
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  [
    "--headless=new",
    ...(process.env.CI ? ["--no-sandbox","--disable-dev-shm-usage"] : []),
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-background-networking",
    `--user-data-dir=${profile}`,
    "--remote-debugging-port=0",
    "about:blank",
  ],
  { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] },
);
let socket;
let chromeDiagnostics="";
chrome.stderr.on("data",chunk=>{ chromeDiagnostics=(chromeDiagnostics+String(chunk)).slice(-3000); });
try {
  const debuggerUrl = await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Chrome debugger unavailable: "+chromeDiagnostics)),
      30000,
    );
    chrome.on("error", reject);
    chrome.on("exit", (code) => reject(new Error(`Chrome exited ${code}`)));
    chrome.stderr.on("data", (chunk) => {
      const match = String(chunk).match(
        /DevTools listening on (ws:\/\/[^\s]+)/,
      );
      if (match) {
        clearTimeout(timer);
        resolve(match[1]);
      }
    });
  });
  const tabs = await (
    await fetch(new URL("/json/list", debuggerUrl.replace("ws:", "http:")))
  ).json();
  socket = new WebSocket(
    tabs.find((tab) => tab.type === "page").webSocketDebuggerUrl,
  );
  await once(socket, "open");
  let messageId = 0;
  const pending = new Map();
  socket.addEventListener("message", (e) => {
    const message = JSON.parse(e.data);
    pending.get(message.id)?.(message);
  });
  const call = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++messageId;
      const timer = setTimeout(
        () => reject(new Error(method + " timed out")),
        6000,
      );
      pending.set(id, (message) => {
        clearTimeout(timer);
        pending.delete(id);
        if (message.error) reject(new Error(JSON.stringify(message.error)));
        else resolve(message.result);
      });
      socket.send(JSON.stringify({ id, method, params }));
    });
  async function evaluate(expression) {
    const result = await call("Runtime.evaluate", {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (result.exceptionDetails)
      throw new Error(
        result.exceptionDetails.exception?.description ??
          "Browser evaluation failed",
      );
    return result.result.value;
  }
  async function until(expression) {
    for (let i = 0; i < 100; i++) {
      if (await evaluate(expression)) return;
      await new Promise((resolve) => setTimeout(resolve, 60));
    }
    throw new Error(
      "Condition not found: " +
        expression +
        " | " +
        (await evaluate("document.body.innerText.slice(-1100)")),
    );
  }
  const press = (key, code, virtualKey) =>
    call("Input.dispatchKeyEvent", {
      type: "keyDown",
      key,
      code,
      windowsVirtualKeyCode: virtualKey,
      text: key === "Enter" ? "\r" : undefined,
      unmodifiedText: key === "Enter" ? "\r" : undefined,
    }).then(() =>
      call("Input.dispatchKeyEvent", {
        type: "keyUp",
        key,
        code,
        windowsVirtualKeyCode: virtualKey,
      }),
    );
  const runtimeErrors=[];
  socket.addEventListener("message",e=>{ const event=JSON.parse(e.data); if(event.method==="Runtime.exceptionThrown") runtimeErrors.push(event.params.exceptionDetails.exception?.description ?? event.params.exceptionDetails.text); if(event.method==="Runtime.consoleAPICalled" && event.params.type==="error") runtimeErrors.push(event.params.args.map(a=>a.value ?? a.description).join(" ")); });
  await call("Runtime.enable");
  await call("Network.enable");
  await call("Page.navigate", { url: base });
  await until("!!document.querySelector('.home-page')");
  for (const [width, height] of [
    [1440, 900],
    [768, 1024],
    [390, 844],
  ]) {
    await call("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 800,
    });
    assert.equal(await evaluate("innerWidth"), width);
    assert.equal(
      await evaluate(
        "document.documentElement.scrollWidth <= document.documentElement.clientWidth",
      ),
      true,
    );
    if (width <= 800) {
      await evaluate("document.querySelector('.menu').click()");
      assert.equal(
        await evaluate("!!document.querySelector('.mobile-open')"),
        true,
      );
      await evaluate("document.querySelector('.scrim').click()");
    } else {
      await evaluate("document.querySelector('.collapse-control').click()");
      assert.equal(
        await evaluate(
          "document.querySelector('.sidebar').getBoundingClientRect().width",
        ),
        76,
      );
      await evaluate("document.querySelector('.collapse-control').click()");
    }
    await evaluate("document.querySelector('.profile-trigger').click()");
    await until("!!document.querySelector('[role=menu]')");
    await evaluate("[...document.querySelectorAll('[role=menuitem]')].find(b => b.textContent.includes('Configurações do perfil')).click()");
    await until(
      "document.querySelector('#profile-title')?.textContent === 'Meu perfil'",
    );
    assert.equal(
      await evaluate(
        "document.documentElement.scrollWidth <= document.documentElement.clientWidth",
      ),
      true,
    );
    assert.equal(
      await evaluate("!!document.querySelector('.profile-form')"),
      true,
    );
    await evaluate("document.querySelector('.profile-back').click()");
    await until("!!document.querySelector('.home-intro')");
    await evaluate("document.querySelector('.home-intro button').focus()");
    await press("Enter", "Enter", 13);
    await until("!!document.querySelector('.tabs')");
    assert.equal(
      await evaluate(
        "document.documentElement.scrollWidth <= document.documentElement.clientWidth",
      ),
      true,
    );
    await evaluate("document.querySelector('.brand').click()");
    await until("!!document.querySelector('.home-page')");
    for (const [page,title] of [["catalog","Meus concursos"],["notice&item=demo-contest","Abrir Edital"],["library","Biblioteca"],["planner","Plano de Estudos"],["productivity","Meu desempenho"]]) {
      await evaluate(`history.pushState(null,"","?page=${page}");window.dispatchEvent(new PopStateEvent("popstate"))`);
      await until(`document.querySelector("main h1")?.textContent===${JSON.stringify(title)}`);
      await until("!document.body.innerText.includes('Carregando dados')");
      assert.equal(await evaluate("document.querySelectorAll('main').length"),1);
      assert.equal(await evaluate("!!document.querySelector('dialog[open]')"),false);
      assert.equal(await evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth"),true,`Overflow: ${page} at ${width}`);
      if(page==="notice&item=demo-contest") {
        await until("!!document.querySelector('.notice-tree')");
        await evaluate("document.querySelector('.notice-tree details').open=true");
        assert.equal(await evaluate("!!document.querySelector('.bottom-checklist')"),false);
      }
      if(page==="library") {
        await until("!!document.querySelector('.library-row')");
        await evaluate("document.querySelector('.library-row').open=true");
        await evaluate("document.querySelector('.material-card .action-menu summary').scrollIntoView({block:'center'});document.querySelector('.material-card .action-menu summary').click()");
        await until("!!document.querySelector('.material-card .action-menu[open]')");
        assert.equal(await evaluate("(()=>{const r=document.querySelector('.material-card .action-menu-options').getBoundingClientRect();return r.left>=0 && r.right<=innerWidth})()"),true);
        await press("Escape","Escape",27);
        assert.equal(await evaluate("!!document.querySelector('.material-card .action-menu[open]')"),false);
        await evaluate("window.scrollTo(0,0)");
        assert.equal(await evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth"),true);

        // Exercise the real Library importer; data is explicitly fictitious.
        await evaluate("[...document.querySelectorAll('.library-toolbar summary')].find(b=>b.textContent.includes('Mais opções')).click()");
        await evaluate("[...document.querySelectorAll('.library-toolbar button')].find(b=>b.textContent==='Importar materiais JSON').click()");
        const reviewFixture={schema_version:"1.0",type:"library_batch",materials:[{id:"qa-ficticio",title:"a".repeat(181),section:"Teoria e resumos",kind:"text",body:"Material inteiramente fictício para QA."}]};
        await evaluate(`(()=>{const el=document.querySelector('[name=library-json]');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,${JSON.stringify(JSON.stringify(reviewFixture))});el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
        await until("!!document.querySelector('.json-field.invalid')");
        assert.equal(await evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth"),true,"Overflow review invalid "+width);
        const invalidShot=await call("Page.captureScreenshot",{format:"png",captureBeyondViewport:true});
        await writeFile(resolve(scratch,`ui-${width}-json-errors.png`),Buffer.from(invalidShot.data,"base64"));
        await evaluate("(()=>{const el=[...document.querySelectorAll('.json-field input')].find(e=>e.id.endsWith('$.materials[0].title'));Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'Material fictício revisado');el.dispatchEvent(new Event('input',{bubbles:true}));})()");
        await until("!document.querySelector('.json-issues')");
        await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Gerar prévia de materiais').click()");
        await until("!!document.querySelector('.library-import-preview')");
        assert.equal(await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Baixar JSON revisado').disabled"),false);
        assert.equal(await evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth"),true,"Overflow review valid "+width);
        const reviewShot=await call("Page.captureScreenshot",{format:"png",captureBeyondViewport:true});
        await writeFile(resolve(scratch,`ui-${width}-json-reviewed.png`),Buffer.from(reviewShot.data,"base64"));
        await evaluate("(()=>{const el=[...document.querySelectorAll('.json-field input')].find(e=>e.id.endsWith('$.materials[0].title'));Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'Segunda revisão fictícia');el.dispatchEvent(new Event('input',{bubbles:true}));})()");
        await until("!document.querySelector('.library-import-preview')");
      }
      if(page==="productivity") {
        await until("document.querySelectorAll('.collapsible-trigger').length>=4");
        assert.equal(await evaluate("[...document.querySelectorAll('.collapsible-trigger')].every(b=>b.getAttribute('aria-expanded')==='false')"),true);
        await evaluate("document.querySelector('.collapsible-trigger').click()");
        await evaluate("document.querySelector('.collapsible-trigger').click()");
      }
      const shot=await call("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
      await writeFile(resolve(scratch,`ui-${width}-${page.split("&")[0]}.png`),Buffer.from(shot.data,"base64"));
    }
    await evaluate('history.pushState(null,"","?page=study&item=demo-topic");window.dispatchEvent(new PopStateEvent("popstate"))');
    await until("!!document.querySelector('.tabs')");
    await evaluate('history.pushState(null,"","?page=home");window.dispatchEvent(new PopStateEvent("popstate"))');
    await until("!!document.querySelector('.home-page')");
    console.log(`OK: ${width}x${height}, início, perfil, edital, biblioteca, plano, desempenho, navegação e Enter.`);
  }

  // An isolated student journey seeded from the supplied Guaratinguetá notice.
  // This runs only on the CI's local server; it never connects to Supabase.
  const guara=JSON.parse(await readFile(resolve("examples/guaratingueta-001-2026-coordenador-pedagogico.json"),"utf8"));
  const demoUser="00000000-0000-4000-8000-000000000001";
  const nodeId=i=>"90000000-0000-4000-8000-"+String(i).padStart(12,"0");
  const guaraIds=new Map(guara.items.map((n,i)=>[n.id,nodeId(i+2)]));
  const guaraState={nodes:[{id:nodeId(1),parent_id:null,kind:"contest",name:guara.name,board:guara.board,owner_id:"qa-admin",position:0},
    ...guara.items.map((n,i)=>({id:guaraIds.get(n.id),parent_id:n.parent?guaraIds.get(n.parent):nodeId(1),kind:n.kind,name:n.name,board:"",owner_id:"qa-admin",position:i,catalog_key:n.id}))],
    materials:guara.resources.map((r,i)=>({id:nodeId(1000+i),topic_id:guaraIds.get(r.item),owner_id:"qa-admin",section:"Bibliografia",title:r.title,kind:r.url?"link":"text",url:r.url??"",body:r.text??"",back:"",file_path:"",visibility:"shared",shared_with:[demoUser],position:i,embed:false,verified:false,catalog_managed:true,author:r.author,work:r.title,edition:r.edition})),checks:[],notes:[],materialLinks:[],libraryReady:true};
  const guaraTopic=guaraIds.get("ce-01");
  const qaIncidence={topic_id:guaraTopic,board:guara.board,measure:"exams",sample:2,occurrences:1,
    source_url:"https://github.com/felipeeliascs/central-de-estudos/blob/main/tests/fixtures/prompt-audit-corpus.json",
    period_start:"2026-11-27",period_end:"2026-11-28"};
  await evaluate(`localStorage.setItem("central-productivity:"+${JSON.stringify(demoUser)},${JSON.stringify(JSON.stringify({sessions:[],results:[],incidence:[qaIncidence]}))})`);

  await evaluate(`localStorage.setItem("central-estudos-demo-v1",${JSON.stringify(JSON.stringify(guaraState))})`);
  await call("Emulation.setDeviceMetricsOverride",{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await call("Page.navigate",{url:base+"?page=study&item="+guaraTopic});
  await until("document.querySelector('main h1')?.textContent==='Legislação'");
  await evaluate("[...document.querySelectorAll('[role=tab]')].find(b=>b.textContent==='Bibliografia').click()");
  await until("document.querySelectorAll('.material-card').length===75");
  assert.equal(await evaluate("[...document.querySelectorAll('.summary-card span')].find(e=>e.textContent==='Materiais disponíveis').closest('.summary-card').querySelector('strong').textContent.trim()"),"75");
  await evaluate("[...document.querySelectorAll('[role=tab]')].find(b=>b.textContent==='Anotações').click()");
  await evaluate("(()=>{const el=document.querySelector('#personal-notes');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,'Nota privada fictícia da jornada de Guaratinguetá.');el.dispatchEvent(new Event('input',{bubbles:true}));})()");
  await evaluate("[...document.querySelectorAll('button')].find(b=>b.textContent==='Salvar anotações').click()");
  await until("document.body.innerText.includes('Todas as anotações salvas')");
  await evaluate("[...document.querySelectorAll('[role=tab]')].find(b=>b.textContent==='Progresso e checklist').click()");
  await evaluate("[...document.querySelectorAll('label')].find(l=>l.textContent.includes('Estudar a teoria')).querySelector('input').click()");
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem("central-estudos-demo-v1")).checks.some(c=>c.topic_id===${JSON.stringify(guaraTopic)}&&c.step===1&&c.done)`),true);
  for(const [width,height] of [[1440,900],[768,1024],[390,844]]) {
    await call("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:width<800});
    for(const [page,title] of [["study&item="+guaraTopic,"Legislação"],["library","Biblioteca"],["planner","Plano de Estudos"],["trails","Trilha da Semana"],["productivity","Meu desempenho"]]) {
      await evaluate(`history.pushState(null,"","?page=${page}");window.dispatchEvent(new PopStateEvent("popstate"))`);
      await until(`document.querySelector("main h1")?.textContent===${JSON.stringify(title)}`);
      await until("!document.body.innerText.includes('Atualizando o planejamento')&&!document.body.innerText.includes('Carregando dados')");
      assert.equal(await evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth"),true,`Guaratinguetá overflow: ${page} at ${width}`);
      if(page.startsWith("study&")) {
        await evaluate("[...document.querySelectorAll('[role=tab]')].find(b=>b.textContent==='Bibliografia').click()");
        await until("document.querySelectorAll('.material-card').length===75");
        await until("document.querySelector('.collapsible-section .collapsible-meta')?.textContent==='50%'");
        assert.equal(await evaluate("[...document.querySelectorAll('.collapsible-compact .collapsible-title,.collapsible-compact .collapsible-meta,.collapsible-compact .collapsible-action')].map(e=>e.textContent).join(' ')"),"Incidência Histórica 50% Exibir");
        assert.equal(await evaluate("(()=>{const els=[...document.querySelectorAll('.collapsible-compact .collapsible-title,.collapsible-compact .collapsible-meta,.collapsible-compact .collapsible-action')];return els.length===3&&Math.max(...els.map(e=>e.getBoundingClientRect().top))<Math.min(...els.map(e=>e.getBoundingClientRect().bottom))})()"),true,"Cabeçalho na mesma linha em "+width);
        await evaluate("document.querySelector('.collapsible-section .collapsible-trigger').click()");
        await until("document.querySelector('.incidence-rate strong')?.textContent==='50%'");
        assert.equal(await evaluate("document.querySelector('.incidence-rate').textContent.includes('Simulação')"),true);
        assert.equal(await evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth"),true,"Incidência percentual: overflow em "+width);
      }
      if(page==="library") {
        assert.equal(await evaluate("document.querySelectorAll('.library-row').length"),75);
        await evaluate("(()=>{const el=document.querySelector('.library-toolbar input[type=search]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'Pedagogia da Autonomia');el.dispatchEvent(new Event('input',{bubbles:true}));})()");
        await until("document.querySelectorAll('.library-row').length===1");
      }
      if(page==="planner") {
        await until("!!document.querySelector('.plan-study-link')");
      }
      const shot=await call("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
      await writeFile(resolve(scratch,`ui-guara-${width}-${page.split("&")[0]}.png`),Buffer.from(shot.data,"base64"));
    }
  }
  // Check contextual return from an actual planned task.
  await evaluate('history.pushState(null,"","?page=planner");window.dispatchEvent(new PopStateEvent("popstate"))');
  await until("!!document.querySelector('.plan-study-link')");
  await evaluate("document.querySelector('.plan-study-link').click()");
  await until("!!document.querySelector('.tabs')");
  const contextual=await evaluate("new URL(location.href).searchParams.get('item')");
  assert.equal(guaraState.nodes.some(n=>n.id===contextual),true);
  await call("Page.navigate",{url:base+"?page=study&item="+guaraTopic});
  await until("document.querySelector('main h1')?.textContent==='Legislação'");
  await evaluate("[...document.querySelectorAll('[role=tab]')].find(b=>b.textContent==='Anotações').click()");
  assert.equal(await evaluate("document.querySelector('#personal-notes').value"),"Nota privada fictícia da jornada de Guaratinguetá.");
  await evaluate('history.pushState(null,"","?page=home");window.dispatchEvent(new PopStateEvent("popstate"))');
  await until("!!document.querySelector('.home-page')");
  console.log("OK: Guaratinguetá — 179 itens, 75 obras, nota/checklist persistentes, acervo e filtros, plano contextual, trilhas e desempenho em 1440/768/390 px.");

  assert.deepEqual(runtimeErrors,[],"Erros de runtime/console no navegador");
  await writeFile(resolve(scratch,"ui-report.json"),JSON.stringify({viewports:[1440,768,390],pages:["home","profile","study","catalog","notice","library","planner","productivity"],guaratingueta:{items:179,bibliography:75,source:"supplied PDF",activities:"fictitious",storage:"isolated demo",contextualPlanTask:true,notesPersisted:true},jsonReview:["invalid field","table correction","fresh preview","stale preview invalidated"],runtimeErrors},null,2));
  await evaluate("document.querySelector('.theme-toggle').click()");
  assert.equal(
    await evaluate("document.documentElement.dataset.theme"),
    "dark",
  );
  for (const path of [
    "manifest.webmanifest",
    "icons/icon-192.png",
    "icons/icon-512.png",
  ]) {
    assert.equal((await fetch(base + path)).ok, true);
  }
  await until("navigator.serviceWorker.getRegistration().then(r=>!!r?.active)");
  const appCacheUrls = await evaluate(
    "caches.keys().then(async keys => (await Promise.all(keys.map(async k => (await (await caches.open(k)).keys()).map(r => r.url)))).flat())",
  );
  assert.deepEqual(appCacheUrls, [base + "offline.html"]);
  await call("Page.reload");
  await until(
    "!!navigator.serviceWorker.controller && !!document.querySelector('.home-page')",
  );
  await call("Network.emulateNetworkConditions", {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
  });
  await until("!!document.querySelector('.offline-notice')");
  await call("Network.emulateNetworkConditions", {
    offline: false,
    latency: 0,
    downloadThroughput: -1,
    uploadThroughput: -1,
  });
  serverAvailable = false;
  await call("Page.reload");
  await until(
    "document.body.innerText.includes('A Central de Estudos precisa de conexão')",
  );
  console.log(
    "OK: subpasta, service worker ativo, cache só informativo, aviso e recarga offline.",
  );
} finally {
  socket?.close();
  chrome.kill();
  server.close();
  await rm(profile, {
    recursive: true,
    force: true,
    maxRetries: 2,
    retryDelay: 300,
  }).catch(() => {});
}

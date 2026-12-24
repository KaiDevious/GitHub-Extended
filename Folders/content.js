(() => {
  if (window.__githubFoldersLoaded) return;
  window.__githubFoldersLoaded = true;

  const KEY = "githubFoldersData";
  const VERSION = "0.2.0";
  const UPDATE_MANIFEST = "https://raw.githubusercontent.com/KaiDevious/GitHub-Folders/main/manifest.json";
  const UPDATE_PAGE = "https://github.com/KaiDevious/GitHub-Folders";
  let updateState = { status: "idle", latest: null, error: null };
  let updateCheckPromise = null;
  const compareVersions = (a, b) => {
    const aa = String(a).split(".").map(n => parseInt(n, 10) || 0);
    const bb = String(b).split(".").map(n => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(aa.length, bb.length); i++) {
      if ((aa[i] || 0) > (bb[i] || 0)) return 1;
      if ((aa[i] || 0) < (bb[i] || 0)) return -1;
    }
    return 0;
  };
  const checkForUpdates = async (force = false) => {
    if (updateCheckPromise) return updateCheckPromise;
    updateCheckPromise = (async () => {
      updateState.status = "checking";
      try {
        const cached = await chrome.storage.local.get(["githubFoldersLastUpdateCheck","githubFoldersLatestVersion"]);
        const last = cached.githubFoldersLastUpdateCheck || 0;
        if (!force && Date.now() - last < 6 * 60 * 60 * 1000 && cached.githubFoldersLatestVersion) {
          updateState.latest = String(cached.githubFoldersLatestVersion);
          updateState.status = "checked";
          return updateState;
        }
        const response = await fetch(UPDATE_MANIFEST, {cache:"no-store"});
        if (!response.ok) throw new Error("GitHub returned HTTP " + response.status);
        const remote = await response.json();
        if (!remote.version) throw new Error("The online manifest has no version.");
        updateState.latest = String(remote.version);
        updateState.status = "checked";
        updateState.error = null;
        await chrome.storage.local.set({githubFoldersLastUpdateCheck:Date.now(),githubFoldersLatestVersion:updateState.latest});
      } catch (error) {
        updateState.status = "error";
        updateState.error = error.message || "Could not check for updates.";
      } finally {
        updateCheckPromise = null;
        if (panel.classList.contains("open")) renderBody();
      }
      return updateState;
    })();
    return updateCheckPromise;
  };
  const $ = (tag, attrs = {}, text = "") => {
    const el = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (k === "className") el.className = v;
      else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
      else el.setAttribute(k, v);
    });
    if (text) el.textContent = text;
    return el;
  };
  const repoFromPage = () => {
    const parts = location.pathname.split("/").filter(Boolean);
    if (parts.length < 2 || ["settings", "notifications", "marketplace", "login", "signup", "features", "topics", "collections"].includes(parts[0])) return null;
    return { fullName: parts[0] + "/" + parts[1], url: "https://github.com/" + parts[0] + "/" + parts[1] };
  };
  const defaultData = () => ({ folders: [{id:"projects",name:"Projects",color:"#8b7cff",icon:"📁",parentId:null}], repos: [] });
  const load = async () => {
    const saved = await chrome.storage.local.get(KEY);
    return saved[KEY] || defaultData();
  };
  const save = async data => chrome.storage.local.set({[KEY]:data});
  const id = () => Math.random().toString(36).slice(2,10);
  const panel = $("aside", {id:"gh-folders-panel", "aria-label":"GitHub Folders"});
  const toggle = $("button", {id:"gh-folders-toggle", "aria-label":"Open GitHub Folders"}, "▣");
  document.documentElement.append(toggle, panel);

  let data = defaultData(), query = "", activeFolder = null, expanded = new Set();
  const btn = (label, action, cls="") => $( "button", {className:"gf-btn "+cls, onClick:action}, label);
  const render = () => {
    panel.replaceChildren();
    const head = $("div",{className:"gf-head"});
    const brand = $("div",{className:"gf-brand"});
    brand.append($("span",{className:"gf-mark"},"▣"), $("div",{}, "GitHub Folders"), $("small",{},"v"+VERSION+""));
    head.append(brand, btn("×",()=>panel.classList.remove("open"),"gf-close"));
    const toolbar = $("div",{className:"gf-toolbar"});
    const search = $("input",{type:"search",placeholder:"Search folders and repositories…",value:query,"aria-label":"Search"});
    search.addEventListener("input",()=>{query=search.value; renderBody();});
    toolbar.append(search,btn("+ Folder",()=>createFolder(null),"gf-primary"));
    const body = $("div",{className:"gf-body",id:"gf-body"});
    panel.append(head,toolbar,body);
    renderBody();
  };
  const renderBody = () => {
    const body = panel.querySelector("#gf-body");
    if (!body) return;
    body.replaceChildren();
    const updateBox = $("div",{className:"gf-update"});
    const updateTitle = $("strong",{}, "Updates");
    const updateText = $("span",{}, updateState.status === "checking" ? "Checking for updates…" :
      updateState.status === "error" ? "Update check failed: " + updateState.error :
      updateState.latest && compareVersions(updateState.latest, VERSION) > 0 ? "Version " + updateState.latest + " is available." :
      updateState.status === "checked" ? "You're up to date (v" + VERSION + ")." : "Check whether a newer version is available.");
    const updateActions = $("div",{className:"gf-update-actions"});
    updateActions.append(btn(updateState.status === "checking" ? "Checking…" : "Check for updates",()=>checkForUpdates(true),"gf-icon-btn"));
    if (updateState.latest && compareVersions(updateState.latest, VERSION) > 0) {
      updateActions.append(btn("Open update page",()=>window.open(UPDATE_PAGE,"_blank","noopener"),"gf-primary"));
    }
    updateBox.append(updateTitle,updateText,updateActions);
    body.append(updateBox);
    const current = repoFromPage();
    if (current) {
      const add = $("div",{className:"gf-current"});
      add.append($("div",{}, "CURRENT REPOSITORY"), $("strong",{},current.fullName),
        btn(data.repos.some(r=>r.fullName.toLowerCase()===current.fullName.toLowerCase())?"✓ Saved":"＋ Add repository",()=>addCurrent(current),"gf-primary"));
      body.append(add);
    }
    const heading = $("div",{className:"gf-section-title"},"YOUR FOLDERS");
    body.append(heading);
    const filter = query.trim().toLowerCase();
    const childrenOf = parentId => data.folders.filter(f=>(f.parentId||null)===(parentId||null));
    const drawFolder = (folder, depth=0) => {
      const repos = data.repos.filter(r=>r.folderId===folder.id && (!filter || r.fullName.toLowerCase().includes(filter) || folder.name.toLowerCase().includes(filter)));
      const kids = childrenOf(folder.id);
      const hasMatch = !filter || folder.name.toLowerCase().includes(filter) || repos.length || kids.some(k=>folderHasMatch(k));
      if (!hasMatch) return;
      const line = $("div",{className:"gf-folder",style:"--depth:"+depth});
      const exp = expanded.has(folder.id) || !!filter;
      const label = $("button",{className:"gf-folder-label",title:folder.name});
      label.append($("span",{className:"gf-chevron"},exp?"⌄":"›"),$("span",{className:"gf-folder-icon"},folder.icon||"📁"),$("span",{className:"gf-folder-name"},folder.name),$("span",{className:"gf-count"},String(repos.length)));
      label.addEventListener("click",()=>{activeFolder=folder.id; exp?expanded.delete(folder.id):expanded.add(folder.id);renderBody();});
      line.append(label);
      const actions = $("div",{className:"gf-actions"});
      actions.append(btn("＋",()=>createFolder(folder.id),"gf-icon-btn"),btn("⋯",()=>folderMenu(folder),"gf-icon-btn"));
      line.append(actions); body.append(line);
      if (exp) {
        repos.forEach(repo=>drawRepo(repo));
        kids.forEach(k=>drawFolder(k,depth+1));
      }
    };
    const folderHasMatch = f => f.name.toLowerCase().includes(filter) || data.repos.some(r=>r.folderId===f.id && r.fullName.toLowerCase().includes(filter)) || childrenOf(f.id).some(folderHasMatch);
    childrenOf(null).forEach(f=>drawFolder(f));
    const loose = data.repos.filter(r=>!data.folders.some(f=>f.id===r.folderId) && (!filter || r.fullName.toLowerCase().includes(filter)));
    if (loose.length) {
      body.append($("div",{className:"gf-section-title"},"UNCATEGORIZED"));
      loose.forEach(drawRepo);
    }
    if (!data.folders.length && !data.repos.length) body.append($("p",{className:"gf-empty"},"Create a folder, then add repositories to it."));
    if (filter && !body.children.length) body.append($("p",{className:"gf-empty"},"No matches found."));
  };
  const drawRepo = repo => {
    const row = $("div",{className:"gf-repo"});
    const link = $("a",{href:repo.url||"https://github.com/"+repo.fullName,target:"_self",className:"gf-repo-link"}, "↗ "+repo.fullName);
    row.append(link,btn("⋯",()=>repoMenu(repo),"gf-icon-btn"));
    panel.querySelector("#gf-body").append(row);
  };
  const createFolder = parentId => {
    const name = prompt("Folder name:");
    if (!name || !name.trim()) return;
    const folder={id:id(),name:name.trim().slice(0,50),color:"#8b7cff",icon:"📁",parentId};
    data.folders.push(folder); expanded.add(parentId); expanded.add(folder.id); save(data).then(render);
  };
  const addCurrent = repo => {
    const existing=data.repos.find(r=>r.fullName.toLowerCase()===repo.fullName.toLowerCase());
    if (existing) { alert("This repository is already saved in "+(data.folders.find(f=>f.id===existing.folderId)?.name||"Uncategorized")+"."); return; }
    const folderId=activeFolder || data.folders[0]?.id || null;
    data.repos.push({...repo,folderId});
    if(folderId) expanded.add(folderId);
    save(data).then(render);
  };
  const folderMenu = folder => {
    const action=prompt("Folder: "+folder.name+"\nType: rename, color, icon, delete, or subfolder");
    if(!action)return;
    if(action==="rename"){const n=prompt("New folder name:",folder.name);if(n?.trim())folder.name=n.trim().slice(0,50);}
    else if(action==="color"){const c=prompt("Hex color (example #8b7cff):",folder.color);if(c && /^#[0-9a-f]{6}$/i.test(c))folder.color=c;}
    else if(action==="icon"){const i=prompt("Folder icon (emoji):",folder.icon);if(i)folder.icon=i.slice(0,4);}
    else if(action==="subfolder"){createFolder(folder.id);return;}
    else if(action==="delete"){
      if(!confirm("Delete this folder? Repositories inside it will become uncategorized and subfolders will move up one level."))return;
      data.repos.forEach(r=>{if(r.folderId===folder.id)r.folderId=null;});
      data.folders.forEach(f=>{if(f.parentId===folder.id)f.parentId=folder.parentId;});
      data.folders=data.folders.filter(f=>f.id!==folder.id);
    } else {alert("Unknown action.");return;}
    save(data).then(render);
  };
  const repoMenu = repo => {
    const action=prompt(repo.fullName+"\nType: move, rename, remove");
    if(!action)return;
    if(action==="move"){
      const options=data.folders.map((f,i)=>(i+1)+". "+f.name).join("\n");
      const n=prompt("Move to folder (enter number), or 0 for Uncategorized:\n"+options);
      if(n===null)return;
      if(n==="0")repo.folderId=null;
      else if(Number(n)>=1 && Number(n)<=data.folders.length)repo.folderId=data.folders[Number(n)-1].id;
      else {alert("Invalid folder number.");return;}
    } else if(action==="rename"){
      const n=prompt("Repository display name:",repo.fullName);
      if(n?.trim())repo.fullName=n.trim();
    } else if(action==="remove"){
      if(!confirm("Remove "+repo.fullName+" from your folders?"))return;
      data.repos=data.repos.filter(r=>r!==repo);
    } else {alert("Unknown action.");return;}
    save(data).then(render);
  };
  toggle.addEventListener("click",()=>{panel.classList.toggle("open");if(panel.classList.contains("open"))render();});
  chrome.storage.onChanged.addListener(changes=>{if(changes[KEY]){data=changes[KEY].newValue||defaultData();if(panel.classList.contains("open"))render();}});
  load().then(value=>{data=value;if(!Array.isArray(data.folders))data=defaultData();});
  checkForUpdates(false);
})();
// Build trigger: signed CRX release.

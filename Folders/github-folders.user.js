// ==UserScript==
// @name         GitHub Folders
// @namespace    https://github.com/KaiDevious/GitHub-Folders
// @version      0.9.2
// @description  Organize repositories into folders directly on GitHub's Repositories page.
// @author       KaiDevious
// @match        https://github.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/KaiDevious/GitHub-Extended/main/Folders/github-folders.user.js
// @downloadURL  https://raw.githubusercontent.com/KaiDevious/GitHub-Extended/main/Folders/github-folders.user.js
// ==/UserScript==

(function () {
  "use strict";

  const KEY = "githubFoldersData";
  const VERSION = "0.9.2";
  const EXCLUDED = new Set(["settings", "notifications", "marketplace", "login", "signup", "features", "topics", "collections", "orgs", "organizations", "new"]);
  let data = { folders: [], repos: [] };
  let initialized = false;
  let refreshQueued = false;
  let cleanupStarted = false;

  const $ = (tag, attrs = {}, text = "") => {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (key === "className") el.className = value;
      else if (key === "dataset") Object.assign(el.dataset, value);
      else el.setAttribute(key, value);
    }
    if (text) el.textContent = text;
    return el;
  };

  const validData = value =>
    value && Array.isArray(value.folders) && Array.isArray(value.repos);

  const load = async () => {
    let value = null;
    try {
      value = await GM_getValue(KEY, null);
    } catch (error) {
      console.warn("[GitHub Folders] Could not read Tampermonkey storage:", error);
    }

    // Keep a browser-local backup as well, so saved folders can be recovered
    // if userscript storage is temporarily unavailable.
    if (!validData(value)) {
      try {
        const backup = localStorage.getItem(KEY);
        if (backup) value = JSON.parse(backup);
      } catch (error) {
        console.warn("[GitHub Folders] Could not read local backup:", error);
      }
    }

    if (validData(value)) {
      data = {
        folders: value.folders,
        repos: value.repos.filter(repo =>
          repo && typeof repo.fullName === "string" && repo.fullName.includes("/")
        )
      };
    } else {
      data = {
        folders: [{ id: "projects", name: "Projects", color: "#1f6feb", icon: "folder", parentId: null }],
        repos: []
      };
      await save();
    }
  };

  const save = async () => {
    const snapshot = JSON.stringify(data);
    const tasks = [];
    try {
      tasks.push(Promise.resolve(GM_setValue(KEY, data)));
    } catch (error) {
      console.warn("[GitHub Folders] Tampermonkey save failed:", error);
    }
    try {
      localStorage.setItem(KEY, snapshot);
    } catch (error) {
      console.warn("[GitHub Folders] Browser backup save failed:", error);
    }
    await Promise.allSettled(tasks);
  };
  const makeId = () => Math.random().toString(36).slice(2, 10);
  const repoFromUrl = href => {
    try {
      const url = new URL(href, location.origin);
      if (url.origin !== location.origin) return null;
      const parts = url.pathname.split("/").filter(Boolean);
      if (parts.length !== 2 || EXCLUDED.has(parts[0].toLowerCase())) return null;
      if (["pull", "issues", "tree", "blob", "actions", "projects", "wiki", "discussions", "settings"].includes(parts[1].toLowerCase())) return null;
      return { fullName: parts.join("/"), url: "/" + parts.join("/") };
    } catch { return null; }
  };
  const profileRepositoriesPage = () => {
    const parts = location.pathname.split("/").filter(Boolean);
    return parts.length === 1 && !EXCLUDED.has(parts[0].toLowerCase()) &&
      (new URLSearchParams(location.search).get("tab") === "repositories" ||
       !!document.querySelector("#user-repositories-list, [data-testid='repositories-list'], .repo-list"));
  };
  const style = $("style");
  style.textContent = `
    #gh-folders-root{margin:0 0 24px;padding:16px;border:1px solid var(--borderColor-default,var(--color-border-default));border-radius:8px;background:var(--bgColor-default,var(--color-canvas-default));color:var(--fgColor-default,var(--color-fg-default));font:inherit;box-shadow:0 1px 0 var(--color-shadow-small,transparent)}
    #gh-folders-root *{box-sizing:border-box}
    .ghf-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 0 14px;border-bottom:1px solid var(--borderColor-muted,var(--color-border-muted))}
    .ghf-title{font-size:16px;font-weight:600;letter-spacing:-.2px}
    .ghf-subtitle{margin:4px 0 0;color:var(--fgColor-muted,var(--color-fg-muted));font-size:12px;line-height:1.5}
    .ghf-version{color:var(--fgColor-muted,var(--color-fg-muted));font-size:11px;font-variant-numeric:tabular-nums}
    .ghf-create{display:flex;gap:8px;align-items:center;margin:14px 0}
    .ghf-input,.ghf-select{min-width:0;padding:6px 10px;border:1px solid var(--control-borderColor-rest,var(--borderColor-default,var(--color-border-default)));border-radius:6px;background:var(--control-bgColor-rest,var(--bgColor-default,var(--color-canvas-default)));color:inherit;font:inherit;font-size:13px;outline:none;box-shadow:var(--shadow-inset,var(--color-primer-shadow-inset))}
    .ghf-input{width:min(320px,100%)}
    .ghf-input:focus,.ghf-select:focus{border-color:var(--focus-outlineColor,var(--color-accent-fg));box-shadow:0 0 0 2px var(--focus-outlineColor,var(--color-accent-muted))}
    .ghf-button{padding:6px 12px;border:1px solid var(--button-default-borderColor-rest,var(--borderColor-default,var(--color-border-default)));border-radius:6px;background:var(--button-default-bgColor-rest,var(--color-btn-bg));color:var(--button-default-fgColor-rest,var(--fgColor-default,var(--color-fg-default)));font:inherit;font-size:12px;font-weight:500;white-space:nowrap;cursor:pointer}
    .ghf-button:hover{background:var(--button-default-bgColor-hover,var(--color-btn-hover-bg));border-color:var(--button-default-borderColor-hover,var(--borderColor-default,var(--color-border-default)))}
    .ghf-primary{background:var(--button-primary-bgColor-rest,var(--color-btn-primary-bg));border-color:var(--button-primary-borderColor-rest,var(--color-btn-primary-border));color:var(--button-primary-fgColor-rest,var(--color-btn-primary-text))}
    .ghf-primary:hover{background:var(--button-primary-bgColor-hover,var(--color-btn-primary-hover-bg))}
    .ghf-add-repo{display:flex;gap:8px;align-items:center;margin:0 0 12px;padding:10px;border:1px solid var(--borderColor-muted,var(--color-border-muted));border-radius:6px;background:var(--bgColor-muted,var(--color-canvas-subtle))}
    .ghf-add-repo .ghf-input{flex:1;width:auto;background:var(--bgColor-default,var(--color-canvas-default))}
    .ghf-folder{margin:0;border:0;border-bottom:1px solid var(--borderColor-muted,var(--color-border-muted));background:transparent}
    .ghf-folder:last-of-type{border-bottom:0}
    .ghf-folder summary{display:flex;align-items:center;gap:9px;min-height:42px;padding:8px 2px;cursor:pointer;list-style:none}
    .ghf-folder summary::-webkit-details-marker{display:none}
    .ghf-folder summary:before{content:"";flex:0 0 6px;width:6px;height:6px;border-right:1.5px solid var(--fgColor-muted,var(--color-fg-muted));border-bottom:1.5px solid var(--fgColor-muted,var(--color-fg-muted));transform:rotate(-45deg);transition:transform .12s}
    .ghf-folder[open] summary:before{transform:rotate(45deg)}
    .ghf-folder-icon{position:relative;display:inline-block;flex:0 0 15px;width:15px;height:10px;margin:0 1px 0 2px;border:1.5px solid var(--fgColor-muted,var(--color-fg-muted));border-radius:2px;opacity:.85}
    .ghf-folder-icon:before{content:"";position:absolute;left:-1px;top:-4px;width:7px;height:3px;border:1.5px solid var(--fgColor-muted,var(--color-fg-muted));border-bottom:0;border-radius:2px 2px 0 0}
    .ghf-folder-name{font-weight:600;font-size:13px;flex:1;min-width:0;overflow-wrap:anywhere}
    .ghf-count{padding:2px 7px;border-radius:2em;background:var(--bgColor-muted,var(--color-canvas-subtle));color:var(--fgColor-muted,var(--color-fg-muted));font-size:11px;white-space:nowrap}
    .ghf-folder-actions{display:flex;gap:5px;margin-left:4px}
    .ghf-folder-actions .ghf-button{padding:4px 8px;font-size:11px}
    .ghf-folder-content{padding:0 0 10px 17px}
    .ghf-repo{display:flex;align-items:center;gap:9px;padding:8px 4px;border-top:1px solid var(--borderColor-muted,var(--color-border-muted));font-size:13px}
    .ghf-repo a{color:var(--fgColor-accent,var(--color-accent-fg));text-decoration:none;flex:1;min-width:0;overflow-wrap:anywhere;font-weight:500}
    .ghf-repo a:hover{text-decoration:underline}
    .ghf-repo .ghf-button{padding:4px 8px;font-size:11px}
    .ghf-empty{padding:9px 0;color:var(--fgColor-muted,var(--color-fg-muted));font-size:12px}
    .ghf-note{margin:10px 0 0;padding:10px 12px;border:1px solid var(--borderColor-muted,var(--color-border-muted));border-radius:6px;color:var(--fgColor-muted,var(--color-fg-muted));font-size:12px}
    .ghf-add-wrap{position:relative;display:inline-flex;align-items:center;margin:6px 0 0 8px}
    .ghf-add-button{display:inline-flex;align-items:center;justify-content:center;min-width:28px;height:28px;padding:0 8px;border:1px solid var(--borderColor-default,var(--color-border-default));border-radius:6px;background:var(--bgColor-default,var(--color-canvas-default));color:var(--fgColor-default,var(--color-fg-default));font-size:12px;font-weight:500;line-height:1;cursor:pointer}
    .ghf-add-button:hover{background:var(--bgColor-muted,var(--color-canvas-subtle))}
    .ghf-menu{position:absolute;z-index:1000;top:calc(100% + 6px);right:0;min-width:205px;max-height:280px;overflow:auto;padding:4px;border:1px solid var(--borderColor-default,var(--color-border-default));border-radius:6px;background:var(--overlay-bgColor,var(--color-canvas-overlay));box-shadow:var(--shadow-floating-large,0 8px 24px #0003)}
    .ghf-menu[hidden]{display:none}
    .ghf-menu button{display:block;width:100%;padding:7px 9px;border:0;border-radius:4px;background:transparent;color:var(--fgColor-default,var(--color-fg-default));text-align:left;font:inherit;font-size:12px;cursor:pointer}
    .ghf-menu button:hover{background:var(--bgColor-muted,var(--color-canvas-subtle))}
    .ghf-menu .ghf-menu-current{font-weight:600;color:var(--fgColor-success,var(--color-success-fg))}
    @media(max-width:544px){#gh-folders-root{padding:12px}.ghf-heading{align-items:flex-start}.ghf-folder summary{gap:7px;padding:8px 1px}.ghf-folder-actions .ghf-button{padding:4px 6px}.ghf-folder-content{padding-left:13px}.ghf-create,.ghf-add-repo{align-items:stretch;flex-wrap:wrap}.ghf-input,.ghf-add-repo .ghf-input{flex:1;width:100%}.ghf-select{flex:1}}
  `;
  (document.head || document.documentElement).appendChild(style);

  const savedRepo = fullName => data.repos.find(r => r.fullName.toLowerCase() === fullName.toLowerCase());
  const button = (label, action, primary = false) => {
    const el = $("button", { type: "button", className: "ghf-button" + (primary ? " ghf-primary" : "") }, label);
    el.addEventListener("click", action);
    return el;
  };

  function renderFolderSection(host) {
    let root = document.querySelector("#gh-folders-root");
    if (!root) {
      root = $("section", { id: "gh-folders-root", "aria-label": "Repository folders" });
      host.insertAdjacentElement("beforebegin", root);
    }
    root.replaceChildren();

    const heading = $("div", { className: "ghf-heading" });
    const titleWrap = $("div");
    titleWrap.append($("div", { className: "ghf-title" }, "Folders"),
      $("p", { className: "ghf-subtitle" }, "Organize repositories into groups. Only visible to you in this browser."));
    heading.append(titleWrap, $("span", { className: "ghf-version" }, "v" + VERSION));
    root.append(heading);

    const create = $("form", { className: "ghf-create" });
    const input = $("input", { className: "ghf-input", type: "text", maxlength: "50", placeholder: "New folder name", "aria-label": "New folder name" });
    create.append(input, button("New folder", () => {
      const name = input.value.trim();
      if (!name) { input.focus(); return; }
      if (data.folders.some(f => f.name.toLowerCase() === name.toLowerCase())) { input.setCustomValidity("A folder with that name already exists."); input.reportValidity(); return; }
      data.folders.push({ id: makeId(), name, color: "#1f6feb", icon: "folder", parentId: null });
      save().then(scheduleRefresh);
    }, true));
    create.addEventListener("submit", event => event.preventDefault());
    root.append(create);

    const addRepoForm = $("form", { className: "ghf-add-repo" });
    const repoInput = $("input", { className: "ghf-input", type: "text", placeholder: "owner/repository", "aria-label": "Repository name", autocomplete: "off" });
    const folderSelect = $("select", { className: "ghf-select", "aria-label": "Destination folder" });
    data.folders.forEach(folder => folderSelect.append($("option", { value: folder.id }, folder.name)));
    if (!data.folders.length) folderSelect.append($("option", { value: "", disabled: "" }, "Create a folder first"));
    addRepoForm.append(repoInput, folderSelect, button("Add repository", () => {
      const fullName = repoInput.value.trim().replace(/^https?:\/\/github\.com\//i, "").replace(/^\/+|\/+$/g, "");
      if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(fullName)) {
        repoInput.setCustomValidity("Enter a repository as owner/name.");
        repoInput.reportValidity();
        return;
      }
      if (!folderSelect.value) { folderSelect.focus(); return; }
      const existing = savedRepo(fullName);
      if (existing) existing.folderId = folderSelect.value;
      else data.repos.push({ fullName, url: "/" + fullName, folderId: folderSelect.value });
      save().then(scheduleRefresh);
    }, true));
    repoInput.addEventListener("input", () => repoInput.setCustomValidity(""));
    addRepoForm.addEventListener("submit", event => event.preventDefault());
    root.append(addRepoForm);

    const renderFolder = folder => {
      const repos = data.repos.filter(r => r.folderId === folder.id);
      const details = $("details", { className: "ghf-folder" });
      const summary = $("summary");
      summary.append($("span", { className: "ghf-folder-icon", "aria-hidden": "true" }));
      summary.append($("span", { className: "ghf-folder-name" }, folder.name));
      summary.append($("span", { className: "ghf-count" }, repos.length + (repos.length === 1 ? " repository" : " repositories")));
      const actions = $("span", { className: "ghf-folder-actions" });
      actions.append(button("Rename", event => {
        event.preventDefault(); event.stopPropagation();
        const next = prompt("Rename folder:", folder.name);
        if (next && next.trim()) { folder.name = next.trim().slice(0, 50); save().then(scheduleRefresh); }
      }), button("Delete", event => {
        event.preventDefault(); event.stopPropagation();
        if (!confirm('Delete "' + folder.name + '"? Repositories will become uncategorized.')) return;
        data.repos.forEach(r => { if (r.folderId === folder.id) r.folderId = null; });
        data.folders = data.folders.filter(f => f.id !== folder.id);
        save().then(scheduleRefresh);
      }));
      summary.append(actions);
      details.append(summary);
      const content = $("div", { className: "ghf-folder-content" });
      if (!repos.length) content.append($("div", { className: "ghf-empty" }, "No repositories in this folder yet. Use the folder selector beside a repository below."));
      repos.forEach(repo => {
        const row = $("div", { className: "ghf-repo" });
        const link = $("a", { href: repo.url || "/" + repo.fullName }, repo.fullName);
        row.append(link, button("Remove", () => {
          data.repos = data.repos.filter(r => r !== repo);
          save().then(scheduleRefresh);
        }));
        content.append(row);
      });
      details.append(content);
      root.append(details);
    };
    data.folders.filter(f => !f.parentId || !data.folders.some(p => p.id === f.parentId)).forEach(renderFolder);

    const loose = data.repos.filter(r => !data.folders.some(f => f.id === r.folderId));
    if (loose.length) {
      const uncategorized = $("details", { className: "ghf-folder" });
      const summary = $("summary");
      summary.append($("span", { className: "ghf-folder-icon", "aria-hidden": "true" }), $("span", { className: "ghf-folder-name" }, "Uncategorized"), $("span", { className: "ghf-count" }, loose.length + " repositories"));
      uncategorized.append(summary);
      const content = $("div", { className: "ghf-folder-content" });
      loose.forEach(repo => {
        const row = $("div", { className: "ghf-repo" });
        row.append($("a", { href: repo.url || "/" + repo.fullName }, repo.fullName),
          button("Remove", () => { data.repos = data.repos.filter(r => r !== repo); save().then(scheduleRefresh); }));
        content.append(row);
      });
      uncategorized.append(content); root.append(uncategorized);
    }
    if (!data.repos.length) root.append($("p", { className: "ghf-note" }, "Create a folder, then use the selectors beside repositories below to add them."));
  }

  function addRepositorySelectors() {
    const candidates = document.querySelectorAll("#user-repositories-list li, .repo-list-item, [data-testid='repositories-list'] li, [data-testid='repository']");
    candidates.forEach(item => {
      if (item.querySelector(".ghf-add-wrap")) return;
      const anchors = [...item.querySelectorAll('a[href^="/"]')];
      const repo = anchors.map(a => repoFromUrl(a.getAttribute("href"))).find(Boolean);
      if (!repo) return;

      const wrap = $("span", { className: "ghf-add-wrap" });
      const add = $("button", {
        type: "button",
        className: "ghf-add-button",
        title: "Add or move " + repo.fullName + " to a folder",
        "aria-label": "Add or move " + repo.fullName + " to a folder",
        "aria-expanded": "false"
      }, "+");
      const menu = $("div", { className: "ghf-menu", hidden: "" });
      const current = savedRepo(repo.fullName);

      const closeMenu = () => {
        menu.hidden = true;
        add.setAttribute("aria-expanded", "false");
      };
      const addChoice = (label, folderId, isCurrent = false) => {
        const choice = $("button", {
          type: "button",
          className: isCurrent ? "ghf-menu-current" : ""
        }, label + (isCurrent ? " (current)" : ""));
        choice.addEventListener("click", async event => {
          event.stopPropagation();
          const saved = savedRepo(repo.fullName);
          if (folderId === null) {
            if (saved) data.repos = data.repos.filter(r => r !== saved);
          } else if (saved) {
            saved.folderId = folderId;
          } else {
            data.repos.push({ ...repo, folderId });
          }
          await save();
          closeMenu();
          scheduleRefresh();
        });
        menu.append(choice);
      };

      addChoice("Not in a folder", null, !current);
      data.folders.forEach(folder => addChoice(folder.name, folder.id, current?.folderId === folder.id));

      add.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        const opening = menu.hidden;
        document.querySelectorAll(".ghf-menu").forEach(other => { other.hidden = true; });
        document.querySelectorAll(".ghf-add-button").forEach(other => other.setAttribute("aria-expanded", "false"));
        menu.hidden = !opening;
        add.setAttribute("aria-expanded", String(opening));
      });
      menu.addEventListener("click", event => event.stopPropagation());
      wrap.append(add, menu);
      item.append(wrap);
    });
  }

  function locateRepoList() {
    return document.querySelector("#user-repositories-list") ||
      document.querySelector("[data-testid='repositories-list']") ||
      document.querySelector(".repo-list");
  }
  async function removeDeletedRepositories() {
    if (cleanupStarted || !profileRepositoriesPage() || !data.repos.length) return;
    cleanupStarted = true;

    const missing = new Set();
    for (const repo of [...data.repos]) {
      if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo.fullName)) continue;
      try {
        const response = await fetch("/" + repo.fullName, {
          method: "HEAD",
          credentials: "same-origin",
          cache: "no-store",
          redirect: "follow"
        });
        // Only a confirmed 404 removes an entry. Network errors, rate limits,
        // permission errors, and other responses leave saved folders untouched.
        if (response.status === 404) missing.add(repo.fullName.toLowerCase());
      } catch (error) {
        console.warn("[GitHub Folders] Could not verify repository:", repo.fullName, error);
      }
    }

    if (missing.size) {
      data.repos = data.repos.filter(repo => !missing.has(repo.fullName.toLowerCase()));
      await save();
      console.info("[GitHub Folders] Removed deleted repositories:", [...missing]);
      scheduleRefresh();
    }
  }

  function refresh() {
    if (!profileRepositoriesPage()) return;
    removeDeletedRepositories();
    const host = locateRepoList();
    if (!host || !host.parentElement) return;
    renderFolderSection(host);
    addRepositorySelectors();
  }
  function scheduleRefresh() {
    if (refreshQueued) return;
    refreshQueued = true;
    requestAnimationFrame(() => { refreshQueued = false; refresh(); });
  }

  async function start() {
    await load();
    refresh();
    const observer = new MutationObserver(records => {
      const relevant = records.some(record => {
        if (record.target.nodeType === 1 && record.target.closest?.("#gh-folders-root, .ghf-native-control")) return false;
        return [...record.addedNodes].some(node =>
          node.nodeType === 1 &&
          !node.matches?.("#gh-folders-root, .ghf-native-control") &&
          !node.closest?.("#gh-folders-root, .ghf-native-control")
        );
      });
      if (relevant) scheduleRefresh();
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
    document.addEventListener("turbo:load", scheduleRefresh);
    document.addEventListener("pjax:end", scheduleRefresh);
    window.addEventListener("popstate", scheduleRefresh);
    let lastUrl = location.href;
    setInterval(() => {
      if (location.href !== lastUrl) { lastUrl = location.href; scheduleRefresh(); }
    }, 700);
  }

  if (!initialized) { initialized = true; start(); }
})();

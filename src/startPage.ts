import * as crypto from "crypto";
import * as vscode from "vscode";
import { listProjects, ProjectEntry } from "./sessionScanner";
import { projectName, relativeTime, sessionLabel } from "./format";

const MAX_ITEMS = 10;

type InboundMessage =
  | { type: "open"; cwd: string }
  | { type: "showAll" }
  | { type: "openFolder" }
  | { type: "refresh" };

export class StartPage {
  private static current: StartPage | undefined;

  private readonly panel: vscode.WebviewPanel;
  private projects: ProjectEntry[] = [];
  private readonly disposables: vscode.Disposable[] = [];

  static show(): void {
    if (StartPage.current) {
      StartPage.current.panel.reveal();
      void StartPage.current.load();
      return;
    }
    StartPage.current = new StartPage();
  }

  private constructor() {
    this.panel = vscode.window.createWebviewPanel(
      "ccLooker.startPage",
      "CC Looker",
      vscode.ViewColumn.Active,
      { enableScripts: true, localResourceRoots: [] }
    );
    this.panel.iconPath = new vscode.ThemeIcon("history");

    this.panel.onDidDispose(() => this.dispose(), null, this.disposables);
    this.panel.webview.onDidReceiveMessage(
      (msg: InboundMessage) => this.onMessage(msg),
      null,
      this.disposables
    );

    void this.load();
  }

  private async load(): Promise<void> {
    this.panel.webview.html = this.render({ state: "loading" });
    try {
      const all = await listProjects();
      this.projects = all.slice(0, MAX_ITEMS);
      this.panel.webview.html = this.render({
        state: "ready",
        total: all.length,
      });
    } catch (err) {
      this.projects = [];
      this.panel.webview.html = this.render({
        state: "error",
        message: (err as Error).message,
      });
    }
  }

  private onMessage(msg: InboundMessage): void {
    switch (msg.type) {
      case "open": {
        // Only open paths we actually listed; never trust the webview blindly.
        const project = this.projects.find((p) => p.cwd === msg.cwd);
        if (project) {
          openProjectFolder(project.cwd);
        }
        break;
      }
      case "showAll":
        void vscode.commands.executeCommand("cc-looker.openProject");
        break;
      case "openFolder":
        void vscode.commands.executeCommand("workbench.action.files.openFolder");
        break;
      case "refresh":
        void this.load();
        break;
    }
  }

  private render(
    view:
      | { state: "loading" }
      | { state: "ready"; total: number }
      | { state: "error"; message: string }
  ): string {
    const nonce = crypto.randomBytes(16).toString("base64");
    const csp = [
      "default-src 'none'",
      `style-src 'nonce-${nonce}'`,
      `script-src 'nonce-${nonce}'`,
    ].join("; ");

    let body: string;
    if (view.state === "loading") {
      body = `<p class="muted">Loading projects…</p>`;
    } else if (view.state === "error") {
      body = `<p class="error">Failed to load Claude Code sessions — ${esc(
        view.message
      )}</p>`;
    } else if (this.projects.length === 0) {
      body = `<p class="muted">No projects found.</p>`;
    } else {
      const rows = this.projects
        .map((p, i) => this.renderRow(p, i))
        .join("\n");
      const more =
        view.total > this.projects.length
          ? `<button class="link" data-action="showAll">Show all ${view.total} projects…</button>`
          : "";
      body = `<ol class="list">${rows}</ol>${more}`;
    }

    return /* html */ `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<style nonce="${nonce}">
  body {
    font-family: var(--vscode-font-family);
    color: var(--vscode-foreground);
    background: var(--vscode-editor-background);
    padding: 48px 32px;
  }
  main { max-width: 760px; margin: 0 auto; }
  header { display: flex; align-items: baseline; gap: 16px; margin-bottom: 24px; }
  h1 { font-size: 26px; font-weight: 400; margin: 0; flex: 1; }
  h1 .sub { color: var(--vscode-descriptionForeground); font-size: 14px; margin-left: 8px; }
  .actions { display: flex; gap: 12px; }
  button {
    font: inherit; cursor: pointer; border: none; background: none;
    color: var(--vscode-textLink-foreground); padding: 0;
  }
  button:hover { color: var(--vscode-textLink-activeForeground); text-decoration: underline; }
  .list { list-style: none; margin: 0 0 16px; padding: 0; }
  .item {
    display: grid; grid-template-columns: 24px 1fr auto; gap: 2px 12px;
    width: 100%; text-align: left; color: inherit;
    padding: 10px 12px; border-radius: 6px;
  }
  .item:hover, .item:focus {
    background: var(--vscode-list-hoverBackground);
    text-decoration: none; color: inherit; outline: none;
  }
  .item:focus-visible { outline: 1px solid var(--vscode-focusBorder); }
  .key {
    grid-row: span 2; align-self: center; text-align: center;
    font-family: var(--vscode-editor-font-family); font-size: 12px;
    color: var(--vscode-descriptionForeground);
    border: 1px solid var(--vscode-widget-border, var(--vscode-panel-border));
    border-radius: 4px; line-height: 20px;
  }
  .name { font-size: 15px; color: var(--vscode-textLink-foreground); }
  .meta { color: var(--vscode-descriptionForeground); font-size: 12px; text-align: right; white-space: nowrap; }
  .path, .snippet {
    grid-column: 2 / span 2; font-size: 12px;
    color: var(--vscode-descriptionForeground);
    overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .snippet { grid-column: 2 / span 2; font-style: italic; opacity: 0.85; }
  .muted { color: var(--vscode-descriptionForeground); }
  .error { color: var(--vscode-errorForeground); }
  .link { margin-left: 12px; }
</style>
</head>
<body>
<main>
  <header>
    <h1>CC Looker<span class="sub">Recent Claude Code projects</span></h1>
    <div class="actions">
      <button data-action="openFolder">Open Folder…</button>
      <button data-action="showAll">Search…</button>
      <button data-action="refresh">Refresh</button>
    </div>
  </header>
  ${body}
</main>
<script nonce="${nonce}">
  const vscode = acquireVsCodeApi();
  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    const action = el.dataset.action;
    if (action === "open") vscode.postMessage({ type: "open", cwd: el.dataset.cwd });
    else vscode.postMessage({ type: action });
  });
  // 1–9, 0 open the corresponding row.
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (!/^[0-9]$/.test(e.key)) return;
    const index = e.key === "0" ? 9 : Number(e.key) - 1;
    const row = document.querySelectorAll(".item")[index];
    if (row) row.click();
  });
  const first = document.querySelector(".item");
  if (first) first.focus();
</script>
</body>
</html>`;
  }

  private renderRow(project: ProjectEntry, index: number): string {
    const key = index === 9 ? "0" : String(index + 1);
    const metaParts: string[] = [];
    if (project.sessionCount > 0) {
      metaParts.push(sessionLabel(project.sessionCount));
      if (project.lastActive) {
        metaParts.push(relativeTime(project.lastActive));
      }
    } else {
      metaParts.push("No sessions yet");
    }
    const snippet = project.snippet
      ? `<span class="snippet">“${esc(project.snippet)}”</span>`
      : "";
    return `<li><button class="item" data-action="open" data-cwd="${esc(
      project.cwd
    )}" title="${esc(project.cwd)}">
      <span class="key">${key}</span>
      <span class="name">${esc(projectName(project))}</span>
      <span class="meta">${esc(metaParts.join(" · "))}</span>
      <span class="path">${esc(project.cwd)}</span>
      ${snippet}
    </button></li>`;
  }

  private dispose(): void {
    StartPage.current = undefined;
    while (this.disposables.length) {
      this.disposables.pop()?.dispose();
    }
  }
}

/**
 * Opens a project folder. From an empty window we always reuse the window
 * (opening a new one would leave a blank window behind); otherwise we honour
 * `ccLooker.openInNewWindow`.
 */
export function openProjectFolder(cwd: string): void {
  const isEmptyWindow = !vscode.workspace.workspaceFolders?.length;
  const openInNewWindow =
    !isEmptyWindow &&
    vscode.workspace
      .getConfiguration("ccLooker")
      .get<boolean>("openInNewWindow", true);
  void vscode.commands.executeCommand(
    "vscode.openFolder",
    vscode.Uri.file(cwd),
    { forceNewWindow: openInNewWindow }
  );
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

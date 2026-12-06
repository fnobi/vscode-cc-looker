# CC Looker

Incrementally search your local Claude Code sessions, grouped by project, and jump straight into one in VS Code.

## Usage

Run **CC Looker: Open Claude Code Project** from the Command Palette (`Cmd+Shift+P`).

A quick-pick list appears showing every project that has Claude Code sessions under
`~/.claude/projects` (or `$CLAUDE_CONFIG_DIR/projects`), sorted by most recently active.
Each entry shows the project path, session count, last-active time, and a snippet of the
most recent prompt. Type to fuzzy-filter, then press Enter to open that project folder.

### Start page

Run **CC Looker: Show Start Page** to open a start page listing your 10 most recent
projects. Click a row (or press `1`–`9`, `0`) to open it. The start page also opens
automatically whenever VS Code starts with no folder or workspace.

## Settings

- `ccLooker.claudeProjectsPath` — override the Claude Code projects directory.
- `ccLooker.extraProjectsRoot` — directory whose subfolders are always listed (default: `~/Projects`).
- `ccLooker.openInNewWindow` — open the selected project in a new window (default: `true`).
  From an empty window the start page always reuses the current window.
- `ccLooker.showStartPageOnEmptyWindow` — show the start page automatically in empty windows (default: `true`).
  Pair it with `"workbench.startupEditor": "none"` to hide the built-in Welcome page.

## Development

```sh
npm install
npm run watch
```

Then press `F5` in VS Code to launch an Extension Development Host.

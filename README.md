<div align="center">
  <img src="images/icon.png" alt="TailwindCSS Clutter Toggle icon" width="112">
  <h1>TailwindCSS Clutter Toggle</h1>
  <p><strong>Hide Tailwind CSS visual noise in <code>.jsx</code> and <code>.tsx</code> files with a single shortcut — without touching your code.</strong></p>
</div>

Reading complex React components packed with long `className` utility strings makes it harder to follow component structure, props, and conditional logic. **TailwindCSS Clutter Toggle** visually collapses `className` attributes into compact, unobtrusive pills (`⋯`) so you can focus on your logic, and brings them right back whenever you need them.

> **Non-Destructive by Design:** This extension uses native VS Code editor decorations. It **does not modify, format, or save** changes to your files, never creates dirty tabs, and never affects Git diffs.

**On this page:** [Before & After](#before--after) · [Features](#features) · [Usage](#usage) · [Extension Settings](#extension-settings) · [Installation](#installation) · [About the Author](#about-the-author) · [Support the Project](#support-the-project) · [License](#license)

---

## Before & After

### BEFORE — TailwindCSS Clutter Visible

<p align="center">
  <img src="images/before.png" alt="Before toggling TailwindCSS Clutter" width="50%">
</p>

### AFTER — Clean Logic (`Ctrl+Alt+T` / `Cmd+Alt+T`)

<p align="center">
  <img src="images/after.png" alt="After toggling TailwindCSS Clutter" width="50%">
</p>

---

## Features

- **Toggle Current File (`Ctrl+Alt+T` / `Cmd+Alt+T`):** Instantly clip or reveal `className` attributes in the file you are currently reading.
- **Toggle Entire Project (`Ctrl+Alt+Shift+T` / `Cmd+Alt+Shift+T`):** Collapse Tailwind CSS clutter across every `.jsx` and `.tsx` file in your workspace (remembered per workspace).
- **Per-File Override:** Keep project-wide clipping turned on while temporarily revealing a single file you are actively styling.
- **Hover to Inspect:** Hover over any clipped `⋯` badge to see the full, syntax-highlighted `className` in a tooltip.
- **Auto-Reveal on Cursor:** Move your cursor onto any line with a clipped `className` and it automatically expands so you can edit it immediately.
- **Smart JSX & TSX Parsing:** Accurately handles static strings (`"..."`, `'...'`), template literals (`` `...` ``), multi-line `clsx` / `cn` / `twMerge` expressions, nested JSX props (`icon={<Icon className="..." />}`), and TypeScript generics — while ignoring comments and plain JS strings.
- **Two Clipping Modes:**
  - **`attribute` mode (default):** Collapses the entire `className="..."` attribute into `⋯ 5`.
  - **`value` mode:** Keeps `className=""` or `className={}` visible and collapses only the inner classes (`className="⋯ 5"`).

---

## Usage

### Keyboard Shortcuts

| Action | Windows / Linux | macOS |
| :--- | :---: | :---: |
| **Toggle `className` in Current File** | `Ctrl+Alt+T` | `Cmd+Alt+T` |
| **Toggle `className` in Whole Project** | `Ctrl+Alt+Shift+T` | `Cmd+Alt+Shift+T` |

### Toolbar, Status Bar & Command Palette

- **Editor Toolbar:** Click the **eye icon** in the top-right corner of any `.jsx` or `.tsx` editor.
- **Status Bar:** Click **`TW Visible`**, **`TW Clipped (File)`**, or **`TW Clipped (Project)`** in the bottom-right status bar.
- **Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`):**
  - `TailwindCSS Clutter: Toggle className Clipping (Current File)`
  - `TailwindCSS Clutter: Toggle className Clipping (Whole Project)`
  - `TailwindCSS Clutter: Clip className in Whole Project`
  - `TailwindCSS Clutter: Show className in Whole Project`
  - `TailwindCSS Clutter: Switch Clip Mode (Attribute / Value)`

---

## Extension Settings

Customize behavior in VS Code **Settings** (`Ctrl+,` / `Cmd+,`) under **TailwindCSS Clutter Toggle**:

| Setting | Default | Description |
| :--- | :---: | :--- |
| `tailwindClutter.clipMode` | `"attribute"` | `"attribute"` clips the entire `className=...`; `"value"` keeps `className=""` / `className={}` and clips only the inner value. |
| `tailwindClutter.placeholder` | `"⋯"` | Text displayed inside the clipped badge. |
| `tailwindClutter.showClassCount` | `true` | Displays the utility class count next to the badge for static strings (e.g., `⋯ 6`). |
| `tailwindClutter.unfoldOnCursor` | `true` | Automatically reveals a clipped `className` when your cursor is on its line(s). |
| `tailwindClutter.minLength` | `0` | Only clip `className` values with at least this many characters (`0` clips all). |
| `tailwindClutter.attributes` | `["className"]` | JSX attribute names to clip (e.g., add `"class"` if needed). |
| `tailwindClutter.supportedLanguages` | `["javascriptreact", "typescriptreact"]` | Language IDs where clipping is active. |

---

## Installation

1. Open the **Extensions** view in VS Code (`Ctrl+Shift+X` / `Cmd+Shift+X`).
2. Search for **TailwindCSS Clutter Toggle** (or run `ext install manan-k.tailwindcss-clutter-toggle` in Quick Open `Ctrl+P`).
3. Click **Install** and open any `.jsx` or `.tsx` file.

---

## About the Author

Built by **Manan K** — a software engineer focused on web development, developer tooling, and AI-powered applications. I build practical utilities that remove day-to-day friction from modern React and TypeScript workflows.

---

## Support the Project

If **TailwindCSS Clutter Toggle** makes reading your React components cleaner and saves you time every day, consider buying me a coffee!

<p align="center">
  <a href="https://www.buymeacoffee.com/manankateshiya" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" style="height: 120px !important;width: 424px !important;" height="60" width="217"></a>
</p>

---

## License

See [LICENSE](LICENSE).

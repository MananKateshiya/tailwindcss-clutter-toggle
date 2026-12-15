'use strict';

const vscode = require('vscode');
const { scanClassNames } = require('./classNameScanner');
const { ClutterStateManager } = require('./stateManager');

const WORKSPACE_STATE_KEY = 'tailwindClutter.projectClipped';

/**
 * Reads extension settings from VS Code workspace configuration.
 */
function getConfig() {
  const cfg = vscode.workspace.getConfiguration('tailwindClutter');
  return {
    clipMode: /** @type {'attribute' | 'value'} */ (cfg.get('clipMode', 'attribute')),
    placeholder: String(cfg.get('placeholder', '⋯')),
    showClassCount: Boolean(cfg.get('showClassCount', true)),
    unfoldOnCursor: Boolean(cfg.get('unfoldOnCursor', true)),
    minLength: Number(cfg.get('minLength', 0)) || 0,
    attributes: /** @type {string[]} */ (cfg.get('attributes', ['className'])),
    supportedLanguages: /** @type {string[]} */ (cfg.get('supportedLanguages', ['javascriptreact', 'typescriptreact']))
  };
}

/**
 * Checks whether a document's language is supported (JSX / TSX by default).
 * @param {vscode.TextDocument | undefined} document
 * @param {string[]} supportedLanguages
 * @returns {boolean}
 */
function isSupportedDocument(document, supportedLanguages) {
  if (!document) {
    return false;
  }
  return supportedLanguages.includes(document.languageId);
}

/**
 * Checks whether any cursor/selection in the editor overlaps the lines of a range.
 * @param {vscode.TextEditor} editor
 * @param {vscode.Range} range
 * @returns {boolean}
 */
function selectionIntersectsLines(editor, range) {
  for (const sel of editor.selections) {
    const selStartLine = sel.start.line;
    const selEndLine = sel.end.line;
    if (selStartLine <= range.end.line && selEndLine >= range.start.line) {
      return true;
    }
  }
  return false;
}

/**
 * Builds the hover tooltip showing the full original className content.
 * @param {import('./classNameScanner').ClassNameMatch} match
 * @returns {vscode.MarkdownString}
 */
function buildHoverMessage(match) {
  const md = new vscode.MarkdownString();
  md.isTrusted = false;
  const countSuffix = match.classCount !== null ? ` (${match.classCount} classes)` : '';
  md.appendMarkdown(`**Clipped \`${match.attributeName}\`**${countSuffix}\n\n`);
  md.appendCodeblock(match.rawAttribute, 'tsx');
  return md;
}

/**
 * Builds the compact placeholder badge text.
 * @param {import('./classNameScanner').ClassNameMatch} match
 * @param {ReturnType<typeof getConfig>} config
 * @returns {string}
 */
function buildPlaceholderText(match, config) {
  if (config.showClassCount && match.classCount !== null && match.classCount > 0) {
    return `${config.placeholder} ${match.classCount}`;
  }
  return config.placeholder;
}

/** @type {vscode.TextEditorDecorationType | undefined} */
let clipDecorationType;
/** @type {Map<string, ReturnType<typeof setTimeout>>} */
const debounceTimers = new Map();

/**
 * Creates the non-destructive decoration type that visually clips text without altering document data.
 * @returns {vscode.TextEditorDecorationType}
 */
function createClipDecorationType() {
  return vscode.window.createTextEditorDecorationType({
    textDecoration: 'none; display: none;',
    rangeBehavior: vscode.DecorationRangeBehavior.ClosedClosed
  });
}

/**
 * Activates the Tailwind Clutter Toggle extension.
 * @param {vscode.ExtensionContext} context
 */
function activate(context) {
  const initialProjectState = Boolean(context.workspaceState.get(WORKSPACE_STATE_KEY, false));
  const state = new ClutterStateManager(initialProjectState);

  clipDecorationType = createClipDecorationType();

  const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
  statusBarItem.command = 'tailwindClutter.toggleFile';
  context.subscriptions.push(statusBarItem);

  /**
   * Updates the status bar indicator based on active editor and clipping state.
   */
  function updateStatusBar() {
    const config = getConfig();
    const editor = vscode.window.activeTextEditor;

    if (!editor || !isSupportedDocument(editor.document, config.supportedLanguages)) {
      if (state.projectClipped) {
        statusBarItem.text = '$(eye-closed) TW Clipped (Project)';
        statusBarItem.tooltip = 'Tailwind Clutter Toggle: Project-wide clipping is ON. Open a JSX/TSX file or run "Toggle className Clipping (Whole Project)".';
        statusBarItem.show();
      } else {
        statusBarItem.hide();
      }
      return;
    }

    const uri = editor.document.uri.toString();
    const scope = state.getScope(uri);

    if (scope === 'project') {
      statusBarItem.text = '$(eye-closed) TW Clipped (Project)';
      statusBarItem.tooltip = 'className attributes are visually clipped across the project. Click to reveal in this file (Ctrl+Alt+T / Cmd+Alt+T).';
    } else if (scope === 'file') {
      statusBarItem.text = '$(eye-closed) TW Clipped (File)';
      statusBarItem.tooltip = 'className attributes are visually clipped in this file. Click to reveal (Ctrl+Alt+T / Cmd+Alt+T).';
    } else {
      statusBarItem.text = '$(eye) TW Visible';
      statusBarItem.tooltip = 'className attributes are visible. Click to clip in this file (Ctrl+Alt+T / Cmd+Alt+T).';
    }
    statusBarItem.show();
  }

  /**
   * Applies or clears visual clipping decorations on a single editor.
   * @param {vscode.TextEditor} editor
   */
  function updateEditor(editor) {
    if (!clipDecorationType || !editor) {
      return;
    }

    const config = getConfig();
    const doc = editor.document;

    if (!isSupportedDocument(doc, config.supportedLanguages)) {
      editor.setDecorations(clipDecorationType, []);
      return;
    }

    const uri = doc.uri.toString();
    if (!state.isClipped(uri)) {
      editor.setDecorations(clipDecorationType, []);
      return;
    }

    const text = doc.getText();
    const matches = scanClassNames(text, {
      attributes: config.attributes,
      minLength: config.minLength
    });

    /** @type {vscode.DecorationOptions[]} */
    const decorations = [];

    for (const match of matches) {
      const startOffset = config.clipMode === 'value' ? match.valueStart : match.attrStart;
      const endOffset = config.clipMode === 'value' ? match.valueEnd : match.attrEnd;

      // Nothing to clip if range is empty (e.g. className="" in value mode)
      if (endOffset <= startOffset) {
        continue;
      }

      const range = new vscode.Range(
        doc.positionAt(startOffset),
        doc.positionAt(endOffset)
      );

      // Reveal automatically when the user's cursor is on the same line(s)
      if (config.unfoldOnCursor && selectionIntersectsLines(editor, range)) {
        continue;
      }

      decorations.push({
        range,
        hoverMessage: buildHoverMessage(match),
        renderOptions: {
          before: {
            contentText: buildPlaceholderText(match, config),
            color: new vscode.ThemeColor('editorCodeLens.foreground'),
            backgroundColor: new vscode.ThemeColor('editor.foldBackground'),
            margin: '0 2px',
            textDecoration: 'none; border-radius: 3px; padding: 0 4px;'
          }
        }
      });
    }

    editor.setDecorations(clipDecorationType, decorations);
  }

  /**
   * Refreshes clipping decorations across all currently visible editors.
   */
  function updateAllVisibleEditors() {
    for (const editor of vscode.window.visibleTextEditors) {
      updateEditor(editor);
    }
    updateStatusBar();
  }

  /**
   * Schedules a debounced decoration refresh for a document after edits.
   * @param {vscode.TextDocument} document
   */
  function scheduleDocumentUpdate(document) {
    const uri = document.uri.toString();
    const existing = debounceTimers.get(uri);
    if (existing) {
      clearTimeout(existing);
    }
    const timer = setTimeout(() => {
      debounceTimers.delete(uri);
      for (const editor of vscode.window.visibleTextEditors) {
        if (editor.document.uri.toString() === uri) {
          updateEditor(editor);
        }
      }
    }, 60);
    debounceTimers.set(uri, timer);
  }

  // Register Commands
  context.subscriptions.push(
    vscode.commands.registerCommand('tailwindClutter.toggleFile', () => {
      const config = getConfig();
      const editor = vscode.window.activeTextEditor;
      if (!editor || !isSupportedDocument(editor.document, config.supportedLanguages)) {
        vscode.window.showInformationMessage('Tailwind Clutter Toggle: Open a JSX or TSX file to toggle className clipping.');
        return;
      }

      const uri = editor.document.uri.toString();
      state.toggleFile(uri);

      // Refresh all visible editors showing this document (supports split views)
      for (const visible of vscode.window.visibleTextEditors) {
        if (visible.document.uri.toString() === uri) {
          updateEditor(visible);
        }
      }
      updateStatusBar();
    }),

    vscode.commands.registerCommand('tailwindClutter.toggleProject', async () => {
      const next = state.toggleProject();
      await context.workspaceState.update(WORKSPACE_STATE_KEY, next);
      updateAllVisibleEditors();
      vscode.window.setStatusBarMessage(
        next
          ? 'Tailwind Clutter: Clipped className across whole project'
          : 'Tailwind Clutter: Revealed className across whole project',
        3000
      );
    }),

    vscode.commands.registerCommand('tailwindClutter.clipProject', async () => {
      state.setProjectClipped(true);
      await context.workspaceState.update(WORKSPACE_STATE_KEY, true);
      updateAllVisibleEditors();
      vscode.window.setStatusBarMessage('Tailwind Clutter: Clipped className across whole project', 3000);
    }),

    vscode.commands.registerCommand('tailwindClutter.unclipProject', async () => {
      state.setProjectClipped(false);
      await context.workspaceState.update(WORKSPACE_STATE_KEY, false);
      updateAllVisibleEditors();
      vscode.window.setStatusBarMessage('Tailwind Clutter: Revealed className across whole project', 3000);
    }),

    vscode.commands.registerCommand('tailwindClutter.toggleClipMode', async () => {
      const cfg = vscode.workspace.getConfiguration('tailwindClutter');
      const current = cfg.get('clipMode', 'attribute');
      const next = current === 'attribute' ? 'value' : 'attribute';
      await cfg.update('clipMode', next, vscode.ConfigurationTarget.Workspace);
      updateAllVisibleEditors();
      vscode.window.setStatusBarMessage(`Tailwind Clutter: Clip mode switched to "${next}"`, 3000);
    })
  );

  // Register Event Listeners
  context.subscriptions.push(
    vscode.window.onDidChangeActiveTextEditor(() => {
      updateAllVisibleEditors();
    }),

    vscode.window.onDidChangeVisibleTextEditors(() => {
      updateAllVisibleEditors();
    }),

    vscode.window.onDidChangeTextEditorSelection((event) => {
      const config = getConfig();
      if (!config.unfoldOnCursor) {
        return;
      }
      if (isSupportedDocument(event.textEditor.document, config.supportedLanguages)) {
        updateEditor(event.textEditor);
      }
    }),

    vscode.workspace.onDidChangeTextDocument((event) => {
      const config = getConfig();
      if (isSupportedDocument(event.document, config.supportedLanguages)) {
        scheduleDocumentUpdate(event.document);
      }
    }),

    vscode.workspace.onDidCloseTextDocument((document) => {
      const uri = document.uri.toString();
      state.clearFile(uri);
      const timer = debounceTimers.get(uri);
      if (timer) {
        clearTimeout(timer);
        debounceTimers.delete(uri);
      }
    }),

    vscode.workspace.onDidChangeConfiguration((event) => {
      if (event.affectsConfiguration('tailwindClutter')) {
        updateAllVisibleEditors();
      }
    })
  );

  // Initial pass for any already-open JSX/TSX editors
  updateAllVisibleEditors();
}

function deactivate() {
  for (const timer of debounceTimers.values()) {
    clearTimeout(timer);
  }
  debounceTimers.clear();
  if (clipDecorationType) {
    clipDecorationType.dispose();
    clipDecorationType = undefined;
  }
}

module.exports = {
  activate,
  deactivate
};

'use strict';

/**
 * Manages two-tier clipping state:
 * - Project-wide (workspace) clipping flag
 * - Per-file overrides keyed by document URI string
 */
class ClutterStateManager {
  /**
   * @param {boolean} [initialProjectClipped=false]
   */
  constructor(initialProjectClipped = false) {
    /** @type {boolean} */
    this.projectClipped = Boolean(initialProjectClipped);
    /** @type {Map<string, boolean>} */
    this.fileOverrides = new Map();
  }

  /**
   * Returns whether clipping is currently active for the given document URI.
   * @param {string} uri
   * @returns {boolean}
   */
  isClipped(uri) {
    if (this.fileOverrides.has(uri)) {
      return Boolean(this.fileOverrides.get(uri));
    }
    return this.projectClipped;
  }

  /**
   * Returns the effective scope label for status bar display.
   * @param {string} uri
   * @returns {'project' | 'file' | 'off'}
   */
  getScope(uri) {
    if (!this.isClipped(uri)) {
      return 'off';
    }
    if (this.fileOverrides.has(uri)) {
      return 'file';
    }
    return 'project';
  }

  /**
   * Toggles clipping for a single file without altering other files.
   * @param {string} uri
   * @returns {boolean} New clipped state for this file.
   */
  toggleFile(uri) {
    const next = !this.isClipped(uri);
    if (next === this.projectClipped) {
      // Matches workspace default, so remove redundant override
      this.fileOverrides.delete(uri);
    } else {
      this.fileOverrides.set(uri, next);
    }
    return next;
  }

  /**
   * Toggles clipping across the entire project and clears per-file overrides.
   * @returns {boolean} New project-wide clipped state.
   */
  toggleProject() {
    this.projectClipped = !this.projectClipped;
    this.fileOverrides.clear();
    return this.projectClipped;
  }

  /**
   * Explicitly sets project-wide clipping state and clears per-file overrides.
   * @param {boolean} clipped
   * @returns {boolean}
   */
  setProjectClipped(clipped) {
    this.projectClipped = Boolean(clipped);
    this.fileOverrides.clear();
    return this.projectClipped;
  }

  /**
   * Removes any per-file override for a closed document.
   * @param {string} uri
   */
  clearFile(uri) {
    this.fileOverrides.delete(uri);
  }
}

module.exports = {
  ClutterStateManager
};

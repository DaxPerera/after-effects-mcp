/*************************************************************************
 * ADOBE CONFIDENTIAL
 * ___________________
 *
 * Copyright 2026 Adobe
 * All Rights Reserved.
 *
 * NOTICE: Adobe permits you to use, modify, and distribute this file in
 * accordance with the terms of the Adobe license agreement accompanying
 * it. If you have received this file from a source other than Adobe,
 * then your use, modification, or distribution of it requires the prior
 * written permission of Adobe.
 **************************************************************************/

/*
 * The panel's behavior: wire up the two buttons in index.html and show what
 * dom.js reads from After Effects.
 *
 *   index.html  the buttons and text areas (what you see)
 *   main.js    this file (what the buttons do)
 *   dom.js      reads the After Effects project (what gets shown)
 *   style.css   colors and layout
 *
 * To change WHAT is listed, edit dom.js. To change HOW it is shown, edit this
 * file.
 */

const { walkDOM, MAX_ENTRIES } = require("./dom");

// The After Effects scripting API.
const ae = require("aftereffects");

// Pause after this many lines so the panel can redraw while a long project is
// being shown. Without it, the panel looks frozen until everything is added.
const LINES_PER_REPAINT = 50;

const CLEARED_MESSAGE = "Cleared. Click Populate Application Info.";

// ---------------------------------------------------------------------------
// Reading entries
// ---------------------------------------------------------------------------

// Read entries from dom.js until we have one more than we can show. The extra
// entry tells us the output was cut off, and lets the last visible line know
// whether it has siblings below it.
function readEntries() {
  const entries = [];
  for (const entry of walkDOM(ae)) {
    entries.push(entry);
    if (entries.length > MAX_ENTRIES) {
      break;
    }
  }
  return entries;
}

// ---------------------------------------------------------------------------
// Drawing the tree
// ---------------------------------------------------------------------------

// Is this the last entry at its depth before the tree moves back up?
function isLastSibling(entries, index) {
  const depth = entries[index].depth;
  for (let next = index + 1; next < entries.length; next++) {
    if (entries[next].depth <= depth) {
      return entries[next].depth < depth;
    }
  }
  return true;
}

// Work out the "├─", "└─" and "│" characters that draw each line's branch.
// Returns one string per entry.
function getTreeGuides(entries) {
  const guides = [];
  // For each depth above the current line: does that ancestor have siblings
  // still to come? If so, a "│" runs down through this line.
  const ancestorContinues = [];

  entries.forEach((entry, index) => {
    const isLast = isLastSibling(entries, index);

    let guide = "";
    for (let level = 1; level < entry.depth; level++) {
      guide += ancestorContinues[level] ? "│  " : "   ";
    }
    if (entry.depth > 0) {
      guide += isLast ? "└─ " : "├─ ";
    }
    guides.push(guide);

    ancestorContinues[entry.depth] = !isLast;
    ancestorContinues.length = entry.depth + 1;
  });

  return guides;
}

// Make one <span> with a class so style.css can color it.
function createSpan(className, text) {
  const span = document.createElement("span");
  span.className = className;
  span.textContent = text;
  return span;
}

// Add one line to the output area: the branch, the text, and the dimmed code
// that reads it. Entries come from dom.js; see createEntry there.
function appendLine(outputArea, entry, guide) {
  const line = document.createElement("div");
  line.className = `tree-line ${entry.kind} type-${entry.type}`;
  // textContent (not innerHTML) so project names can't inject markup.
  line.appendChild(createSpan("guide", guide));
  line.appendChild(createSpan("label", entry.text));
  if (entry.access) {
    line.appendChild(createSpan("access", `  → ${entry.access}`));
  }
  outputArea.appendChild(line);

  if (entry.kind === "error") {
    console.error(entry.text);
  }
}

// Let the browser redraw before we continue.
function waitForRepaint() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

// Build the final status line, e.g.
// "Traversal complete: 42 entries, 0 errors, 0 truncations."
function describeResult({ entryCount, errorCount, truncationCount }) {
  const outcome =
    errorCount || truncationCount
      ? "Traversal incomplete"
      : "Traversal complete";
  return (
    `${outcome}: ${entryCount.toLocaleString()} entries, ` +
    `${errorCount} errors, ${truncationCount} truncations.`
  );
}

// ---------------------------------------------------------------------------
// Theme
// ---------------------------------------------------------------------------

// After Effects has three themes: "darkest", "dark" and "light". We add the
// current one to <body> as a class (theme-dark, and so on) and style.css picks
// the colors to match.
//
// After Effects doesn't tell panels when the theme changes, so the panel
// checks for a change four times a second. Reading the theme is cheap, and
// the page is only touched when the theme actually changed.
const THEME_CHECK_INTERVAL_MS = 250;

let currentTheme = null;

// Changing the <body> class alone doesn't update the colors of elements that
// are already on screen: UXP leaves them as they were. Setting each element's
// class again makes UXP work out its colors from the new theme.
function refreshStyles() {
  for (const element of document.body.querySelectorAll("*")) {
    element.className = element.className;
  }
}

function applyHostTheme() {
  try {
    const themeName = ae.app.getAppTheme;
    if (themeName && themeName !== currentTheme) {
      currentTheme = themeName;
      document.body.className = `theme-${themeName}`;
      refreshStyles();
    }
  } catch (error) {
    // Keep the current colors if the host can't tell us.
    console.error(`Could not read the host theme: ${String(error)}`);
  }
}

// ---------------------------------------------------------------------------
// The panel
// ---------------------------------------------------------------------------

function initializePanel() {
  applyHostTheme();
  setInterval(applyHostTheme, THEME_CHECK_INTERVAL_MS);

  const outputArea = document.getElementById("dom-output");
  const placeholder = document.getElementById("placeholder");
  const statusLabel = document.getElementById("status");
  const populateButton = document.getElementById("btnPopulate");
  const clearButton = document.getElementById("clear-btn");

  let isPopulating = false;

  // Disable both buttons while reading so a second click can't start another
  // read, or clear the output halfway through.
  function setBusy(busy) {
    isPopulating = busy;
    populateButton.disabled = busy;
    clearButton.disabled = busy;
  }

  // The hint ("Open a project...") shows only while the output is empty.
  function showPlaceholder(visible) {
    placeholder.style.display = visible ? "block" : "none";
  }

  function clearOutput() {
    outputArea.textContent = "";
    showPlaceholder(true);
    statusLabel.textContent = CLEARED_MESSAGE;
  }

  // Add the entries to the output area, a batch at a time.
  async function showEntries(entries, guides) {
    for (let index = 0; index < entries.length; index++) {
      appendLine(outputArea, entries[index], guides[index]);

      const shownCount = index + 1;
      if (shownCount % LINES_PER_REPAINT === 0) {
        statusLabel.textContent =
          `Showing ${shownCount.toLocaleString()} of ` +
          `${entries.length.toLocaleString()} entries...`;
        await waitForRepaint();
      }
    }
  }

  // Read the project with dom.js and show up to MAX_ENTRIES lines. Returns
  // the totals for the status line.
  async function showProjectTree() {
    const allEntries = readEntries();
    const guides = getTreeGuides(allEntries);
    const wasCutOff = allEntries.length > MAX_ENTRIES;
    const shown = allEntries.slice(0, MAX_ENTRIES);

    await showEntries(shown, guides);

    if (wasCutOff) {
      appendLine(
        outputArea,
        {
          depth: 0,
          kind: "warning",
          type: "message",
          text: `TRUNCATED: output limit of ${MAX_ENTRIES.toLocaleString()} entries reached.`,
        },
        "",
      );
    }

    return {
      entryCount: shown.length,
      errorCount: shown.filter((entry) => entry.kind === "error").length,
      truncationCount:
        shown.filter((entry) => entry.kind === "warning").length +
        (wasCutOff ? 1 : 0),
    };
  }

  async function populate() {
    if (isPopulating) {
      return;
    }
    setBusy(true);
    clearOutput();
    showPlaceholder(false);
    statusLabel.textContent = "Reading the project tree...";

    try {
      const totals = await showProjectTree();
      statusLabel.textContent = describeResult(totals);
    } catch (error) {
      appendLine(
        outputArea,
        {
          depth: 0,
          kind: "error",
          type: "message",
          text: `ERROR: Could not read the AE DOM: ${String(error)}`,
        },
        "",
      );
      statusLabel.textContent = "Traversal failed. See the error above.";
    } finally {
      setBusy(false);
    }
  }

  populateButton.addEventListener("click", populate);
  clearButton.addEventListener("click", clearOutput);
}

// Wait until index.html has loaded so the elements above exist.
window.addEventListener("load", initializePanel);

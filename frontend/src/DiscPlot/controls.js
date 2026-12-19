/**
 * @file controls.js
 * @author Jan Wiesmann
 * @version 0.0.1
 * @created 2026-06-05
 *
 * Discplot Controls Module
 *
 * This file implements control of the Discplot via the control elements (f.e. input fields, checkboxes).
 *
 *
 * Usage:
 * No public API is exposed by this module. It is used internally by the Discplot component to manage user interactions and update the plot accordingly.
 */

import discplot from "./discplot.js";

/* Mirror Checkbox */
document.getElementById("mirror_checkbox").addEventListener("change", function() {
    discplot.draw();
    if (window.updateBoostplot) window.updateBoostplot(discplot.discConfig);
    if (window.updateEFieldPlot) window.updateEFieldPlot();
    if (window.updateNoisePlots) window.updateNoisePlots();
});

/* Material & Frequency Range Inputs */
const epsEl = document.getElementById("eps");
const tandEl = document.getElementById("tand");
const fminEl = document.getElementById("fmin");
const fmaxEl = document.getElementById("fmax");

function refreshAllSimPlots() {
    if (window.updateBoostplot) window.updateBoostplot(discplot.discConfig);
    if (window.updateEFieldPlot) window.updateEFieldPlot();
    if (window.updateNoisePlots) window.updateNoisePlots();
}

if (epsEl) epsEl.addEventListener("change", refreshAllSimPlots);
if (tandEl) tandEl.addEventListener("change", refreshAllSimPlots);

if (fminEl && fmaxEl) {
    fminEl.addEventListener("change", function() {
        const vMin = parseFloat(fminEl.value);
        const vMax = parseFloat(fmaxEl.value);
        if (Number.isFinite(vMin) && Number.isFinite(vMax) && vMin > vMax) {
            fminEl.value = String(vMax);
        }
        if (window.updateBoostplot) window.updateBoostplot(discplot.discConfig);
    });

    fmaxEl.addEventListener("change", function() {
        const vMin = parseFloat(fminEl.value);
        const vMax = parseFloat(fmaxEl.value);
        if (Number.isFinite(vMin) && Number.isFinite(vMax) && vMax < vMin) {
            fmaxEl.value = String(vMin);
        }
        if (window.updateBoostplot) window.updateBoostplot(discplot.discConfig);
    });
}

/* Disc Counter +/- Buttons */
const discNumberInput = document.getElementById("disc-number-input");
const discMinusBtn = document.getElementById("disc-number-minus");
const discPlusBtn = document.getElementById("disc-number-plus");

if (discMinusBtn && discNumberInput) {
    discMinusBtn.addEventListener("click", () => {
        const cur = parseInt(discNumberInput.value, 10) || 0;
        discNumberInput.value = String(Math.max(cur - 1, 0));
        discNumberInput.dispatchEvent(new Event("change"));
    });
}

if (discPlusBtn && discNumberInput) {
    discPlusBtn.addEventListener("click", () => {
        const cur = parseInt(discNumberInput.value, 10) || 0;
        discNumberInput.value = String(cur + 1);
        discNumberInput.dispatchEvent(new Event("change"));
    });
}

/* Delete Button */
document.getElementById("deleteDisc").addEventListener("click", () => {
    discplot.discConfig.deleteSelectedDiscs();
});


/* Positioning Inputs */
document.getElementById("disc-number-input").onchange = function(event) {
    const targetCount = parseInt(event.target.value, 10);
    if (!Number.isFinite(targetCount) || targetCount < 0) {
        event.target.value = String(discplot.discConfig.length);
        return;
    }
    const diff = targetCount - discplot.discConfig.length;
    if (diff > 0) {
        discplot.discConfig.addDiscs(diff);
    } else if (diff < 0) {
        discplot.discConfig.deleteDiscs(-diff);
    }
    if (discplot.adjustAxisOnDemand) discplot.adjustAxisOnDemand();
};

document.getElementById("position-input").onchange = function(event) {
    const targetPos = parseFloat(event.target.value);
    const first = window.discplot.discConfig.firstSelectedDisc;
    if (!Number.isFinite(targetPos) || !first) return;

    const dx = targetPos - first.position;
    window.discplot.discConfig.loopSelection((disc, i, kwargs) => {
        disc.move(kwargs.dx, true);
    }, {dx});
};

document.getElementById("rel-position-input").onchange = function(event) {
    const targetRel = parseFloat(event.target.value);
    const first = window.discplot.discConfig.firstSelectedDisc;
    if (!Number.isFinite(targetRel) || !first) return;

    const prevEdge = first.before ? first.before.rightEdge : 0;
    const dx = targetRel - (first.position - prevEdge);
    window.discplot.discConfig.loopSelection((disc, i, kwargs) => {
        disc.move(kwargs.dx, true);
    }, {dx});
};

document.getElementById("width-input").onchange = function(event) {
    const width = parseFloat(event.target.value);
    if (!Number.isFinite(width) || width <= 0) return;

    window.discplot.discConfig.loopSelection((disc, i, kwargs) => {
        disc.changeProperty(kwargs);
    }, {width});
};



let compilationStatus = true;
export default compilationStatus;
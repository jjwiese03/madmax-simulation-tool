/**
 * 
 * @file handleClick.js
 * @author Jan Wiesmann
 * @version 0.0.1
 * @created 2026-06-05
 *
 * Click Event Module
 * 
 * This file handles the click Events on the discplot
 * 
 * Usage:
 * A public API is not exposed by this module. 
 */

import { Disc } from "./DiscCollection.js";
import discplot from "./discplot.js"

// Handler als echte Closure mit disc im Scope
let mouseMoveHandler = null;

function getCanvasX(event) {
    const rect = discplot.discCanvas.getBoundingClientRect();
    return event.clientX - rect.left;
}

function getCanvasY(event) {
    const rect = discplot.discCanvas.getBoundingClientRect();
    return event.clientY - rect.top;
}

const handleMouseMove = (discs, offsets) => (event) => {
    const xCm = discplot.pixel_to_cm(getCanvasX(event), false);
    for (let i = 0; i < discs.length; i++) {
        discplot.discConfig.moveDiscs(discs[i], xCm - offsets[i], false, discplot.axis.xmax, true);
    }
};

discplot.discCanvas.addEventListener("mousedown", (event) => {
    const canvasY = getCanvasY(event);
    if (canvasY > discplot.discCanvas.height || canvasY < 0) return; // ignore clicks outside the canvas
    const X = discplot.pixel_to_cm(getCanvasX(event), false);
    const disc = discplot.discConfig.onDisc(X);

    if (disc != null) {
        if (event.button === 0) {
            const keepMultiSelection = event.ctrlKey || (disc.selected && discplot.discConfig.selectedDiscs.length > 1);
            disc.select(!keepMultiSelection);
        }
        else if (event.button === 2 && event.ctrlKey) {
            if (disc.selected) {
                disc.deselect();
                return;
            }
            else {
                disc.select(false);
            }
        }

        // Alten Listener entfernen, falls noch aktiv
        if (mouseMoveHandler) window.removeEventListener("mousemove", mouseMoveHandler);

        // Neue Closure mit aktuellem disc erstellen und speichern
        const offsets = discplot.discConfig.selectedDiscs.map(d => X - d.position);
        mouseMoveHandler = handleMouseMove(discplot.discConfig.selectedDiscs, offsets);
        window.addEventListener("mousemove", mouseMoveHandler);
    }
    else discplot.discConfig.clearSelection();
});

window.addEventListener("mouseup", () => {
    if (mouseMoveHandler) {
        window.removeEventListener("mousemove", mouseMoveHandler);
        mouseMoveHandler = null;
    }
});


// deactivate context menu on right click
discplot.discCanvas.addEventListener("contextmenu", (event) => {
    event.preventDefault();
});

// changing the cursor when holding down the control key
document.addEventListener("keydown", (event) => {
    if (event.key === "Control") {
        discplot.discCanvas.style.cursor = "pointer";
    }
});

document.addEventListener("keyup", (event) => {
    if (event.key === "Control") {
        discplot.discCanvas.style.cursor = "default";
    }
});


const Status = true;
export default Status;
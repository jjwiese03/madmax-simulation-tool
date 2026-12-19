import evaluateText from "./parser_model.js";

const modal = document.getElementById("file-upload-modal");
const apply = document.getElementById("apply");
const submit = document.getElementById("submit");
const uploadBtn = document.getElementById("upload");
const clearBtn = document.getElementById("clear-import");
const closeModalBtn = document.getElementById("close-modal");
const discardBtn = document.getElementById("discard-import");
const fileInput = document.getElementById("file-input");
const pasteInput = document.getElementById("paste-data-input");
const examineData = document.getElementById("examine-data");

function tryStructuredParse(rawText) {
    const trimmed = rawText.trim();
    if (!trimmed) return null;

    // 1. Direct JSON export format: [{"position": ..., "width": ..., "epsilon": ...}, ...]
    if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
        try {
            const parsed = JSON.parse(trimmed);
            const items = Array.isArray(parsed) ? parsed : [parsed];
            if (items.length > 0 && items.every(it => it && typeof it === "object" && ("position" in it || "distance" in it))) {
                const res = { none: [], position: [], distance: [], width: [], epsilon: [] };
                items.forEach(it => {
                    if (Number.isFinite(Number(it.position))) res.position.push(Number(it.position));
                    if (Number.isFinite(Number(it.distance))) res.distance.push(Number(it.distance));
                    if (Number.isFinite(Number(it.width))) res.width.push(Number(it.width));
                    if (Number.isFinite(Number(it.epsilon))) res.epsilon.push(Number(it.epsilon));
                });
                return res;
            }
        } catch (_) {
            // fall through to CSV / ML parser
        }
    }

    // 2. Direct CSV export format with header: position,width,epsilon
    const lines = trimmed.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length >= 2 && /^position\s*,\s*width(\s*,\s*epsilon)?/i.test(lines[0])) {
        const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
        const res = { none: [], position: [], distance: [], width: [], epsilon: [] };
        for (let i = 1; i < lines.length; i++) {
            const cols = lines[i].split(",").map(c => parseFloat(c.trim()));
            headers.forEach((h, idx) => {
                if (h in res && Number.isFinite(cols[idx])) {
                    res[h].push(cols[idx]);
                }
            });
        }
        if (res.position.length > 0) return res;
    }

    return null;
}

const addDiscsParser = (TextEvaluation) => {
    const epsArr = TextEvaluation["epsilon"] || [];
    const eps = epsArr.length === 0 ? 24 : (epsArr.length === 1 ? epsArr[0] : epsArr);
    const widths = (TextEvaluation["width"] && TextEvaluation["width"].length > 0) ? TextEvaluation["width"] : 0.1;

    if (TextEvaluation["position"] && TextEvaluation["position"].length > 0) {
        window.discplot.discConfig.addMultipleDiscs(TextEvaluation["position"], widths, eps, false, true);
    } else if (TextEvaluation["distance"] && TextEvaluation["distance"].length > 0) {
        window.discplot.discConfig.addMultipleDiscs(TextEvaluation["distance"], widths, eps, true, true);
    } else {
        return;
    }

    if (epsArr.length > 0 && Number.isFinite(epsArr[0]) && epsArr[0] > 0) {
        const epsInput = document.getElementById("eps");
        if (epsInput) epsInput.value = String(epsArr[0]);
    }

    if (window.discplot.adjustAxisOnDemand) window.discplot.adjustAxisOnDemand();
    if (window.updateBoostplot) window.updateBoostplot(window.discplot.discConfig);
    if (window.updateEFieldPlot) window.updateEFieldPlot();
    if (window.updateNoisePlots) window.updateNoisePlots();
};

if (uploadBtn && fileInput) {
    uploadBtn.addEventListener("click", () => fileInput.click());
}
if (clearBtn && pasteInput) {
    clearBtn.addEventListener("click", () => { pasteInput.value = ""; });
}
if (closeModalBtn && modal) {
    closeModalBtn.addEventListener("click", () => { modal.style.display = "none"; });
}
if (discardBtn && modal) {
    discardBtn.addEventListener("click", () => { modal.style.display = "none"; });
}

submit.addEventListener("click", async () => {
    const text = pasteInput.value;

    if (!text.trim()) {
        alert("Fill in the text field so that data can be submitted.");
        return;
    }

    modal.style.display = "block";
    examineData.textContent = "";
    const loader = document.createElement("div");
    loader.className = "loader";
    loader.style.justifySelf = "center";
    examineData.appendChild(loader);
    apply.disabled = true;

    try {
        const data = tryStructuredParse(text) ?? await evaluateText(text);

        let examinationText = "";
        for (const [key, value] of Object.entries(data)) {
            if (value.length !== 0) {
                examinationText += `${key}: ${value.join(", ")}\n`;
            }
        }

        examineData.innerText = examinationText || "No disc parameters recognized.";
        apply.disabled = !examinationText;

        apply.onclick = () => {
            addDiscsParser(data);
            modal.style.display = "none";
        };
    } catch (err) {
        console.error("Failed to parse input data:", err);
        examineData.innerText = "Error analyzing text: " + (err?.message || String(err));
        apply.disabled = true;
    }
});

fileInput.addEventListener("change", function () {
    const file = this.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (event) {
        pasteInput.value = event.target.result;
    };
    reader.readAsText(file);
});



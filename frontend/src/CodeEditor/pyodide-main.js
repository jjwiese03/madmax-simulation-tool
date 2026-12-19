/**
 * Lazily loads Pyodide when the user clicks Run in Advanced Controls.
 */

let pyodidePromise = null;

async function ensurePyodide() {
    if (!pyodidePromise) {
        pyodidePromise = (async () => {
            if (typeof window.loadPyodide !== "function") {
                await new Promise((resolve, reject) => {
                    const script = document.createElement("script");
                    script.src = "https://cdn.jsdelivr.net/pyodide/v0.27.0/full/pyodide.js";
                    script.onload = resolve;
                    script.onerror = () => reject(new Error("Failed to load Pyodide from CDN"));
                    document.head.appendChild(script);
                });
            }
            return await window.loadPyodide();
        })().catch((err) => {
            pyodidePromise = null;
            throw err;
        });
    }
    return pyodidePromise;
}

const runBtn = document.getElementById("run");
const loadCodeBtn = document.getElementById("load-code");

if (loadCodeBtn) {
    loadCodeBtn.addEventListener("click", () => {
        const select = document.getElementById("example-code");
        const example = select ? select.value : null;
        if (window.editor && example && window.CODE_EXAMPLES && example in window.CODE_EXAMPLES) {
            window.editor.setValue(window.CODE_EXAMPLES[example]);
        }
    });
}

if (runBtn) {
    runBtn.addEventListener("click", async () => {
        if (window.editor == null) return;

        const originalLabel = runBtn.textContent;
        runBtn.disabled = true;
        runBtn.textContent = pyodidePromise ? "Running..." : "Loading...";

        try {
            const pyodide = await ensurePyodide();
            runBtn.textContent = "Running...";
            await pyodide.runPythonAsync(window.editor.getValue());
        } catch (err) {
            console.error("Python execution error:", err);
            alert("Python error:\n" + (err?.message || String(err)));
        } finally {
            runBtn.disabled = false;
            runBtn.textContent = originalLabel;
        }
    });
}

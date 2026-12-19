// Flag to check if Genie WebChannels are enabled in the browser
if (!Object.getOwnPropertyDescriptor(window, "WEBCHANNELS_ENABLED")) {
    Object.defineProperty(window, "WEBCHANNELS_ENABLED", {
        get() {
            return (
                typeof Genie !== "undefined" &&
                typeof Genie.WebChannels !== "undefined"
            );
        },
        configurable: false
    });
}

// Hidden credits easter egg (press j + k together)
const pressedKeys = new Set();
let confettiFn = null;

const easterEggModal = document.createElement("div");
easterEggModal.innerHTML = `
    <div class="modal-content-addition"
        style="display: flex; flex-direction: column; background-color: white;
                width: 100vw; height: 100vh; align-items: center; justify-content: center;">
        <h1>Easter Egg</h1>
        <img src="https://www.institut3a.physik.rwth-aachen.de/global/show_picture.asp?id=aaaaaaaadindnlt&w=1200&q=75"
            height="40%" alt="MADMAX Easter Egg">
        <span style="font-size: x-small;">thx Dominik</span>
        <span style="margin-top: 10%;">
            credits Sim Tool:
            Jan Wiesmann (gh: <a href="https://github.com/jjwiese03">jjwiese03</a>),
            Kenan Ak (gh: <a href="https://github.com/Keknan">keknan</a>)
        </span>
    </div>
`;

document.addEventListener("keydown", async (event) => {
    // Avoid triggering easter egg when typing inside inputs, textareas, or Monaco editor
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || document.activeElement?.closest("#editor")) {
        return;
    }

    if (pressedKeys.has(event.key)) return;
    pressedKeys.add(event.key);

    if (pressedKeys.has("j") && pressedKeys.has("k")) {
        document.body.appendChild(easterEggModal);
        try {
            if (!confettiFn) {
                const mod = await import("https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.3/dist/confetti.module.mjs");
                confettiFn = mod.default;
            }
            confettiFn({
                particleCount: 200,
                spread: 100,
                zIndex: 10000
            });
        } catch (_) {
            // ignore offline confetti failure
        }
    }
});

document.addEventListener("keyup", (event) => {
    if (document.body.contains(easterEggModal) && (event.key === "j" || event.key === "k")) {
        document.body.removeChild(easterEggModal);
    }
    pressedKeys.delete(event.key);
});

// Initialize Monaco Editor
if (typeof window.require === "function") {
    window.require.config({ paths: { vs: "https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs" } });

    const savedCode = localStorage.getItem("pythonCode") ?? "";

    window.require(["vs/editor/editor.main"], function () {
        const editorEl = document.getElementById("editor");
        if (!editorEl) return;

        window.editor = window.monaco.editor.create(editorEl, {
            value: savedCode,
            language: "python",
            theme: "vs",
            minimap: { enabled: false },
            lineNumbers: "on",
            folding: true,
            lineDecorationsWidth: 0,
            lineNumbersMinChars: 0,
            scrollBeyondLastLine: false,
            fontSize: 12,
            automaticLayout: true,
            overviewRulerLanes: 0
        });

        window.editor.onDidChangeModelContent(() => {
            localStorage.setItem("pythonCode", window.editor.getValue());
        });

        if (typeof window.define !== "undefined") {
            window.define.amd = false;
        }
    });
}

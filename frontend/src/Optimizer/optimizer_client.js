let optWorker = null;
let isOptimizing = false;
let latestPositions = null;
const startBtn = document.getElementById("opt-start-btn");
const statusDisplay = document.getElementById("opt-status-display");

function renderStatus(headlineText, headlineColor, detailText = "") {
    statusDisplay.style.color = "";
    statusDisplay.textContent = "";

    const headSpan = document.createElement("span");
    headSpan.style.color = headlineColor;
    headSpan.textContent = headlineText;
    statusDisplay.appendChild(headSpan);

    if (detailText) {
        statusDisplay.appendChild(document.createElement("br"));
        const detailSpan = document.createElement("span");
        detailSpan.style.fontWeight = "normal";
        detailSpan.style.fontSize = "11px";
        detailSpan.textContent = detailText;
        statusDisplay.appendChild(detailSpan);
    }
}

function applyPositionsAndRedraw(positionsMeters) {
    const discs = window.discplot?.discConfig?.discs;
    if (!discs || discs.length !== positionsMeters.length) return;

    for (let i = 0; i < discs.length; i++) {
        discs[i].position = positionsMeters[i] * 100.0;
    }

    if (window.discplot.adjustAxisOnDemand) window.discplot.adjustAxisOnDemand();
    window.discplot.draw(true, true);
    if (window.updateBoostplot) window.updateBoostplot(window.discplot.discConfig);
    if (window.updateEFieldPlot) window.updateEFieldPlot();
    if (window.updateNoisePlots) window.updateNoisePlots();
}

function ensureWorker() {
    if (optWorker) return optWorker;

    optWorker = new Worker("src/Optimizer/worker.js");
    
    optWorker.onmessage = (event) => {
        if (event.data.status === "progress") {
            latestPositions = event.data.best_positions;

            requestAnimationFrame(() => {
                applyPositionsAndRedraw(event.data.current_positions);
            });
            
            const percent = Math.round((event.data.current / event.data.max) * 100);
            let detail = `Progress: ${percent}% (${event.data.current}/${event.data.max})`;
            
            if (event.data.stuck_max > 0) {
                const stuckPercent = Math.round((event.data.stuck_current / event.data.stuck_max) * 100);
                detail += ` | Stuck: ${stuckPercent}% (${event.data.stuck_current}/${event.data.stuck_max})`;
            }

            renderStatus("Running 三三ᕕ( ᐛ )ᕗ", "#333", detail);
            return;
        }

        if (event.data.status === "success") {
            isOptimizing = false;
            startBtn.textContent = "Run Optimization";
            
            const positions_m = event.data.positions;
            const metrics = event.data.metrics;
            applyPositionsAndRedraw(positions_m);

            const detail = `Avg Boost: ${metrics.avg_boost.toFixed(2)} | Iterations: ${metrics.nit} | Evaluations: ${metrics.nfev}`;
            renderStatus(`Complete ᕙ(  •̀ ᗜ •́  )ᕗ: ${metrics.message}`, "green", detail);
        } else if (event.data.status === "error") {
            isOptimizing = false;
            startBtn.textContent = "Run Optimization";
            renderStatus("Error: " + event.data.message, "red");
            console.error(event.data.message);
        }
    };

    optWorker.onerror = (err) => {
        isOptimizing = false;
        startBtn.textContent = "Run Optimization";
        renderStatus("Worker error: " + (err.message || "Failed to initialize optimizer"), "red");
        optWorker.terminate();
        optWorker = null;
    };

    return optWorker;
}

startBtn.addEventListener("click", () => {
    if (isOptimizing) {
        if (optWorker) {
            optWorker.terminate();
            optWorker = null;
        }
        isOptimizing = false;
        startBtn.textContent = "Run Optimization";
        renderStatus("Interrupted ( ꩜ ᯅ ꩜;)⁭", "rgba(210, 150, 0, 0.95)", "Showing best intermediate result.");

        if (latestPositions) {
            applyPositionsAndRedraw(latestPositions);
        }
        return;
    }

    const discs = window.discplot?.discConfig?.discs;

    if (!discs || discs.length === 0) {
        renderStatus("( ͡• _•) where are the discs?", "red");
        return;
    }

    const fminInput = parseFloat(document.getElementById("opt-fmin").value);
    const fmaxInput = parseFloat(document.getElementById("opt-fmax").value);
    if (!Number.isFinite(fminInput) || !Number.isFinite(fmaxInput) || fminInput <= 0 || fmaxInput < fminInput) {
        renderStatus("Invalid frequency range (check f_min and f_max).", "red");
        return;
    }

    isOptimizing = true;
    latestPositions = null;
    startBtn.textContent = "Stop Optimization";

    const isFirstLoad = !optWorker;
    const worker = ensureWorker();
    renderStatus(
        "Running 三三ᕕ( ᐛ )ᕗ",
        "#333",
        isFirstLoad ? "Loading Python & SciPy runtime..." : "Starting up..."
    );

    const freq_min = fminInput * 1e9;
    const freq_max = fmaxInput * 1e9;
    const algorithm = document.getElementById("opt-algorithm").value;

    const rawEps = parseFloat(document.getElementById("eps").value);
    const rawTand = parseFloat(document.getElementById("tand").value);
    const eps = (Number.isFinite(rawEps) && rawEps > 0) ? rawEps : 24.0;
    const tand = ((Number.isFinite(rawTand) && rawTand >= 0) ? rawTand : 0.0) * 1e-6;
    const mirrorToggle = document.getElementById("mirror_checkbox");
    const nm = (mirrorToggle && !mirrorToggle.checked) ? 1.0 : 1e15;

    const sortedDiscs = [...discs].sort((a, b) => a.position - b.position);
    const distances = [];
    const thicknesses = [];
    let currentPosCm = 0.0;

    for (let i = 0; i < sortedDiscs.length; i++) {
        const discPos = sortedDiscs[i].position;
        const widthCm = sortedDiscs[i].width;

        const dist_m = Math.max(0, (discPos - currentPosCm) / 100.0);
        distances.push(dist_m);
        thicknesses.push(widthCm / 100.0);

        currentPosCm = discPos + widthCm;
    }

    worker.postMessage({
        freq_min,
        freq_max,
        distances,
        thicknesses,
        eps,
        tand,
        nm,
        algorithm
    });
});
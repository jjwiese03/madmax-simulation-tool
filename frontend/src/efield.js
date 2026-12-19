const c0 = 299792458;

//Helper functions and new class for complex numbers
// This code is a JS version of PlotEFieldOneDim.jl
// I will guide you through the Code :)

// JS does not have a native complex number integration, therefore we construct a class Complex
// which represents complex numbers
class Complex{
    constructor(re, im) {
        this.re = re;
        this.im = im;
    }

    // The basic arithmetic operations between two complex numbers are added as methods
    add(c) {
        return new Complex(this.re + c.re, this.im + c.im);
    }
    sub(c) {
        return new Complex(this.re - c.re, this.im - c.im);
    }
    mul(c) {
        return new Complex(this.re * c.re - this.im * c.im, this.re * c.im + this.im * c.re);
    }
    div(c) {
        const denom = c.re * c.re + c.im * c.im;
        return new Complex((this.re * c.re + this.im * c.im) / denom, (this.im * c.re - this.re * c.im) / denom);
    }
    scale(s) {
        return new Complex(this.re * s, this.im * s);
    }
}

// Deconstruct exp(-i * pi * x) into real and imaginary parts for cispi implementation of Julia
function cispiComplex(c) {
    const damp = Math.exp(-Math.PI * c.im);
    return new Complex(damp * Math.cos(Math.PI * c.re), damp * Math.sin(Math.PI * c.re));
}

//Complex Square Root
function csqrtComplex(c) {
    const r = Math.sqrt(c.re * c.re + c.im * c.im);
    const theta = Math.atan2(c.im, c.re);
    return new Complex(Math.sqrt(r) * Math.cos(theta / 2), Math.sqrt(r) * Math.sin(theta / 2));
}

//Vector - Matrix multiplication
function multMatVec(M, v) {
    return [
     M[0][0].mul(v[0]).add(M[0][1].mul(v[1])),
     M[1][0].mul(v[0]).add(M[1][1].mul(v[1]))
    ];
}

//Since transfer_matrix returns the squared boost and reflectivity, we have to calculate r and b again
//This is transfer_matrix.jl rewritten essentially
function getRAndB(freq, distances, eps, tand, thicknesses, nmVal = 1e15) {
    const epsC = new Complex(eps, -tand * eps);
    const nd = csqrtComplex(epsC);
    const nm = new Complex(nmVal, 0);

    const A = (new Complex(1, 0)).sub((new Complex(1,0).div(epsC)));
    const A0 = (new Complex(1,0)).sub((new Complex(1,0)).div(nm.mul(nm)));
    
    const Gd = [
        [(new Complex(1, 0)).add(nd).scale(0.5), (new Complex(1, 0)).sub(nd).scale(0.5)],
        [(new Complex(1, 0)).sub(nd).scale(0.5), (new Complex(1, 0)).add(nd).scale(0.5)]
    ];
    const twoNd = nd.scale(2);
    const Gv = [
        [nd.add(new Complex(1,0)).div(twoNd), nd.sub(new Complex(1, 0)).div(twoNd)],
        [nd.sub(new Complex(1,0)).div(twoNd), nd.add(new Complex(1, 0)).div(twoNd)]
    ];
    const G0 = [
        [(new Complex(1,0).add(nm)).scale(0.5), (new Complex(1,0)).sub(nm).scale(0.5)],
        [(new Complex(1,0)).sub(nm).scale(0.5), (new Complex(1,0)).add(nm).scale(0.5)]
    ];

    const S = [[A.scale(0.5), new Complex(0,0)], [new Complex(0, 0), A.scale(0.5)]];
    const S0 = [[A0.scale(0.5), new Complex(0,0)], [new Complex(0, 0), A0.scale(0.5)]];

    let T = [[Gd[0][0], Gd[0][1]], [Gd[1][0], Gd[1][1]]];
    let M = [[S[0][0], S[0][1]], [S[1][0], S[1][1]]];

    function matMul(m1, m2) {
        return [
            [m1[0][0].mul(m2[0][0]).add(m1[0][1].mul(m2[1][0])), m1[0][0].mul(m2[0][1]).add(m1[0][1].mul(m2[1][1]))],
            [m1[1][0].mul(m2[0][0]).add(m1[1][1].mul(m2[1][0])), m1[1][0].mul(m2[0][1]).add(m1[1][1].mul(m2[1][1]))]
        ];
    }
    function matAdd(m1, m2) {
        return [[m1[0][0].add(m2[0][0]), m1[0][1].add(m2[0][1])], [m1[1][0].add(m2[1][0]), m1[1][1].add(m2[1][1])]];
    }
    function matSub(m1, m2) {
        return [[m1[0][0].sub(m2[0][0]), m1[0][1].sub(m2[0][1])], [m1[1][0].sub(m2[1][0]), m1[1][1].sub(m2[1][1])]];
    }

    for (let i = distances.length -1; i>= 0; i--) {
        let thick = thicknesses[i];
        let pd1 = cispiComplex(nd.scale(-2 * freq * thick / c0));
        let pd2 = cispiComplex(nd.scale(2 * freq * thick / c0));
        
        T[0][0] = T[0][0].mul(pd1);
        T[0][1] = T[0][1].mul(pd2);
        T[1][0] = T[1][0].mul(pd1);
        T[1][1] = T[1][1].mul(pd2);

        M = matSub(M, matMul(T, S));
        T = matMul(T, Gv);

        let d = distances[i];
        let pp1 = cispiComplex(new Complex(-2 * freq * d /c0, 0));
        let pp2 = cispiComplex(new Complex(2 * freq * d /c0, 0));

        T[0][0] = T[0][0].mul(pp1);
        T[0][1] = T[0][1].mul(pp2);
        T[1][0] = T[1][0].mul(pp1);
        T[1][1] = T[1][1].mul(pp2);

        if (i>0) {
            M = matAdd(M, matMul(T, S));
            T = matMul(T, Gd);
        } else {
            M = matAdd(M, matMul(T, S0));
            T = matMul(T, G0);
        }
    }

    let R = T[0][1].div(T[1][1]);
    let sumM0 = M[0][0].add(M[0][1]);
    let sumM1 = M[1][0].add(M[1][1]);
    let B = sumM0.sub(sumM1.mul(R));

    return {r: R, b: B, Gd: Gd, Gv: Gv};
}

function calculateField(isAxion, freq, distances, eps = 24.0, tand = 0.0, thicknesses = [], dpi = 500, nmVal = 1e15) {
    if (!distances || distances.length === 0) {
        return {z : [], E_re: [], E_im: []};
    }

    const safeDpi = Math.max(2, dpi);
    const rbData = getRAndB(freq, distances, eps, tand, thicknesses, nmVal);
    const R = rbData.r;
    const B = rbData.b;
    const G_d2v = rbData.Gd;
    const G_v2d = rbData.Gv;

    const epsC = new Complex(eps, -tand * eps);
    const nd = csqrtComplex(epsC);
    const twoNd = nd.scale(2.0);

    let V;
    let S_axion;
    let E_a;
    let E_a_vac;

    if (isAxion) {
        V = [B, new Complex(0.0, 0.0)];
        S_axion = new Complex(1.0, 0.0).div(epsC).sub(new Complex(1, 0)).scale(0.5);
        E_a = new Complex(1.0, 0.0).div(epsC);
        E_a_vac = new Complex(1.0, 0.0);
    } else {
        V = [R, new Complex(1.0, 0.0)];
        S_axion = new Complex(0.0, 0.0);
        E_a = new Complex(0.0, 0.0);
        E_a_vac = new Complex(0.0, 0.0);
    }

    let z_vals = [];
    let E_vals = [];

    let current_z = distances.reduce((acc, val) => acc + val, 0) + thicknesses.reduce((acc, val) => acc + val, 0);

    for (let i = distances.length - 1; i >= 0; i--) {
        V = multMatVec(G_v2d, V);
        if (isAxion) {
            V = [V[0].add(S_axion), V[1].add(S_axion)];
        }

        let thick = thicknesses[i];
        let z_next = current_z - thick;

        for (let k = 0; k < safeDpi; k++) {
            let z = current_z - k * ((current_z - z_next) / (safeDpi - 1));
            z_vals.push(z);
            let phase = nd.scale((2 * freq * (current_z - z)) / c0);

            let E_prop = V[0].mul(cispiComplex(phase)).add(V[1].mul(cispiComplex(phase.scale(-1))));
            
            if (isAxion) {
                E_vals.push(E_a.sub(E_prop));
            } else {
                E_vals.push(E_prop);
            }
        }

        let phase_disc = nd.scale((2 * freq * thick) / c0);
        V = [V[0].mul(cispiComplex(phase_disc)), V[1].mul(cispiComplex(phase_disc.scale(-1)))];
        current_z = z_next;

        V = multMatVec(G_d2v, V);
        if (isAxion) {
            V = [V[0].sub(S_axion), V[1].sub(S_axion)];
        }

        let d = distances[i];
        z_next = current_z - d;

        for (let k = 0; k < safeDpi; k++) {
            let z = current_z - k * ((current_z - z_next) / (safeDpi - 1));
            z_vals.push(z);
            let phase = new Complex((2 * freq * (current_z - z)) / c0, 0);

            let E_prop = V[0].mul(cispiComplex(phase)).add(V[1].mul(cispiComplex(phase.scale(-1))));
            
            if (isAxion) {
                E_vals.push(E_a_vac.sub(E_prop));
            } else {
                E_vals.push(E_prop);
            }
        }

        let phase_vac = new Complex((2 * freq * d) / c0, 0);
        V = [V[0].mul(cispiComplex(phase_vac)), V[1].mul(cispiComplex(phase_vac.scale(-1)))];
        current_z = z_next;
    }

    z_vals.reverse();
    E_vals.reverse();

    if (!isAxion) {
        let lastE = E_vals[E_vals.length - 1];
        let ang = Math.atan2(lastE.im, lastE.re);
        let rot = new Complex(Math.cos(-ang), Math.sin(-ang));

        for (let i = 0; i < E_vals.length; i++) {
            E_vals[i] = E_vals[i].mul(rot);
        }
    } else {
        let ang = (Math.PI / 2) * 0.95;
        let rot = new Complex(Math.cos(-ang), Math.sin(-ang));

        for (let i = 0; i < E_vals.length; i++) {
            E_vals[i] = E_vals[i].mul(rot);
        }
    }

    return { z: z_vals, E_re: E_vals.map(e => e.re), E_im: E_vals.map(e => e.im) };
}

//Next step is to extract data from the discplot to put it into calculateField and create the canvas
function getCurrentSetup() {
    const arrangement = window.discplot;
    if (!arrangement || !arrangement.discConfig) {
        return null;
    }

    const discs = arrangement.discConfig.discs;
    if (!discs || discs.length === 0) {
        return null;
    }

    const sortedDiscs = [...discs].sort((a, b) => a.position - b.position);
    const distances = [];
    const thicknesses = [];

    let currentPosCm = 0.0;
    for (let i = 0; i < sortedDiscs.length; i++) {
        let discPos = parseFloat(sortedDiscs[i].position);
        let widthCm;

        if (sortedDiscs[i].width !== undefined) {
            widthCm = parseFloat(sortedDiscs[i].width);
        } else {
            widthCm = 0.2;
        }

        let dist_m = (discPos - currentPosCm) / 100.0;
        distances.push(Math.max(0, dist_m));
        thicknesses.push(widthCm / 100.0);

        currentPosCm = discPos + widthCm;
    }

    return {distances, thicknesses};
}

window.updateEFieldPlot = function() {
    const eCanvas = document.getElementById('efield-canvas');
    const arrangement = window.discplot;
    const eFieldToggle = document.getElementById("efield-toggle-switch");

    if (!eCanvas || !arrangement) {
        return undefined;
    }

    const ctx = eCanvas.getContext("2d");
    eCanvas.width = arrangement.discCanvas.width;
    eCanvas.height = arrangement.discCanvas.height;
    ctx.clearRect(0, 0, eCanvas.width, eCanvas.height);

    if (eFieldToggle && !eFieldToggle.checked) {
        return undefined;
    }

    const setup = getCurrentSetup();
    if (!setup) {
        return undefined;
    }

    const epsInput = document.getElementById("eps");
    const tandInput = document.getElementById("tand");
    const freqInput = document.getElementById("freq-input");
    const selection = document.getElementById("induction-type");
    const mirrorToggle = document.getElementById("mirror_checkbox");

    const rawEps = epsInput ? parseFloat(epsInput.value) : 24.0;
    const rawTand = tandInput ? parseFloat(tandInput.value) * 1e-6 : 0.0;
    const rawFreq = freqInput ? parseFloat(freqInput.value) : 29.9;

    const eps = (Number.isFinite(rawEps) && rawEps > 0) ? rawEps : 24.0;
    const tand = (Number.isFinite(rawTand) && rawTand >= 0) ? rawTand : 0.0;
    const freqGHz = (Number.isFinite(rawFreq) && rawFreq > 0) ? rawFreq : 29.9;
    const isAxionMode = selection ? (selection.value === "WithAxion") : true;
    const nm = (mirrorToggle && !mirrorToggle.checked) ? 1.0 : 1e15;
    const freqHz = freqGHz * 1e9;

    const fieldData = calculateField(isAxionMode, freqHz, setup.distances, eps, tand, setup.thicknesses, 500, nm);

    const centerY = eCanvas.height - arrangement.padd[2];
    let rawMaxE = 0;
    for (let i = 0; i < fieldData.E_re.length; i++) {
        const reAbs = Math.abs(fieldData.E_re[i]);
        const imAbs = Math.abs(fieldData.E_im[i]);
        if (reAbs > rawMaxE) rawMaxE = reAbs;
        if (imAbs > rawMaxE) rawMaxE = imAbs;
    }
    const maxE = Math.max(rawMaxE, 1);
    const bodyH = eCanvas.height - arrangement.padd[0] - arrangement.padd[2];
    const scaleY = (bodyH * 0.4) / maxE;

    function getPixelX(cm) {
        return arrangement.padd[3] + arrangement.cm_to_pixel(cm);
    }

    function drawLine(data, color, isDashed = false) {
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;

        if (isDashed) {
            ctx.setLineDash([5,5]);
        }

        for (let i = 0; i< fieldData.z.length; i++) {
            let zCm = fieldData.z[i] * 100.0;
            let pixelX = getPixelX(zCm);
            let pixelY = centerY - (data[i] * scaleY);

            if (i === 0) {
                ctx.moveTo(pixelX, pixelY);
            } else {
                ctx.lineTo(pixelX, pixelY);
            }
        }
        ctx.stroke();
        ctx.setLineDash([]);
    }

    drawLine(fieldData.E_im, "#2D325966", true);
    drawLine(fieldData.E_re, "#E3A869");

    const maxAmpDisplay = document.getElementById("max-amplitude-display");
    if (maxAmpDisplay) {
        maxAmpDisplay.textContent = `Max Amplitude |E|/E0: ${rawMaxE.toFixed(2)}`;
    }
};

//lastly, add event handlers 
document.addEventListener("DOMContentLoaded", () => {
    const slider = document.getElementById("freq-slider");
    const input = document.getElementById("freq-input");
    const selection = document.getElementById("induction-type");
    const minInput = document.getElementById("fmin");
    const maxInput = document.getElementById("fmax");

    if (selection) {
        selection.addEventListener("change", () => {
            window.updateEFieldPlot();
        });
    }

    if (slider && input) {
        slider.addEventListener("input", (e) => {
            input.value = e.target.value;
            window.updateEFieldPlot();
        });

        input.addEventListener("change", (e) => {
            slider.value = e.target.value;
            window.updateEFieldPlot();
        });
    }

    if (minInput && slider) {
        minInput.addEventListener("change", (e) => {
            const val = parseFloat(e.target.value);
            if (Number.isFinite(val)) slider.min = val;
        });
    }
    if (maxInput && slider) {
        maxInput.addEventListener("change", (e) => {
            const val = parseFloat(e.target.value);
            if (Number.isFinite(val)) slider.max = val;
        });
    }

    const eFieldToggle = document.getElementById("efield-toggle-switch");
    if (eFieldToggle) {
        eFieldToggle.addEventListener("change", () => {
            window.updateEFieldPlot();
            if (window.discplot) window.discplot.draw();
        });
    }

    setTimeout(() => {
        if (typeof window.updateEFieldPlot === "function") {
            window.updateEFieldPlot();
        }
    }, 100);
});

let plotlyPromise = null;

async function ensurePlotly() {
    if (typeof window.Plotly !== "undefined") return window.Plotly;
    if (!plotlyPromise) {
        plotlyPromise = new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "https://cdn.plot.ly/plotly-2.27.0.min.js";
            script.onload = () => resolve(window.Plotly);
            script.onerror = () => {
                plotlyPromise = null;
                reject(new Error("Failed to load Plotly.js from CDN"));
            };
            document.head.appendChild(script);
        });
    }
    return plotlyPromise;
}

window.generateHeatmap = async function() {
    const plotArea = document.getElementById("heatmap-plot-area");
    const loader = document.getElementById("heatmap-loader");
    if (!plotArea || !loader) return;

    const setup = getCurrentSetup();
    if (!setup) {
        plotArea.style.display = "none";
        loader.textContent = "Add at least one disc to generate an E-field heatmap.";
        loader.style.display = "block";
        return;
    }

    plotArea.style.display = "none";
    loader.textContent = "Calculating Matrix...";
    loader.style.display = "block";

    // Yield so the modal & loader text render before computation
    await new Promise(resolve => setTimeout(resolve, 20));

    try {
        const Plotly = await ensurePlotly();

        const fminRaw = parseFloat(document.getElementById("fmin")?.value);
        const fmaxRaw = parseFloat(document.getElementById("fmax")?.value);
        let fmin = Number.isFinite(fminRaw) ? fminRaw : 29.8;
        let fmax = Number.isFinite(fmaxRaw) ? fmaxRaw : 30.0;
        if (fmax <= fmin) {
            fmin = Math.max(0.1, fmin - 0.1);
            fmax = fmin + 0.2;
        }

        const rawEps = parseFloat(document.getElementById("eps")?.value);
        const rawTand = parseFloat(document.getElementById("tand")?.value) * 1e-6;
        const eps = (Number.isFinite(rawEps) && rawEps > 0) ? rawEps : 24.0;
        const tand = (Number.isFinite(rawTand) && rawTand >= 0) ? rawTand : 0.0;
        const selection = document.getElementById("induction-type");
        const isAxionMode = selection ? (selection.value === "WithAxion") : true;
        const mirrorToggle = document.getElementById("mirror_checkbox");
        const nm = (mirrorToggle && !mirrorToggle.checked) ? 1.0 : 1e15;

        const nFreqs = 80;
        const heatmapDpi = 80;
        const freqsGHz = [];
        const ampRows = [];
        let zCm = null;

        for (let j = 0; j < nFreqs; j++) {
            const fGHz = fmin + (j / (nFreqs - 1)) * (fmax - fmin);
            freqsGHz.push(fGHz);

            const field = calculateField(isAxionMode, fGHz * 1e9, setup.distances, eps, tand, setup.thicknesses, heatmapDpi, nm);
            if (!zCm) {
                zCm = field.z.map(z => z * 100.0);
            }

            const row = new Array(field.z.length);
            for (let k = 0; k < field.z.length; k++) {
                row[k] = Math.hypot(field.E_re[k], field.E_im[k]);
            }
            ampRows.push(row);
        }

        loader.style.display = "none";
        plotArea.style.display = "block";

        await Plotly.react(
            plotArea,
            [{
                z: ampRows,
                x: zCm,
                y: freqsGHz,
                type: "heatmap",
                colorscale: "Viridis",
                colorbar: { title: "|E| / E0" }
            }],
            {
                margin: { t: 25, r: 20, b: 50, l: 60 },
                xaxis: { title: "Position z [cm]" },
                yaxis: { title: "Frequency [GHz]" }
            },
            { responsive: true }
        );
    } catch (err) {
        console.error("Heatmap generation failed:", err);
        plotArea.style.display = "none";
        loader.textContent = "Failed to generate heatmap: " + (err?.message || String(err));
        loader.style.display = "block";
    }
};

window.getRAndB = getRAndB;
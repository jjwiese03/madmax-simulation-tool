import { colors } from "../utils.js";

function arange(start, stop, step){
    let arr = []
    while(start<=stop){
        arr.push(start)
        start+=step
    }
    return arr
}

export class Axis{
    constructor(canvas, padd, xmax=10, unit="cm"){
        this.canvas = canvas;
        this.context = canvas.getContext("2d");

        this.xmax = xmax;
        this.unit = unit;
        this.padd = padd;
        this.ticks = [];

        this.wanted_num_ticks = 5;

        this.init();
    }
    init(){
        // initializes the ticks of the axis
        this.updateTicks();
    }
    get stepvalue(){
        // finds the right stepsize for an Intervall [start, stop] an the approximately wanted number of ticks num so that the steps are beautifully spaced
        const idealStep = this.xmax/this.wanted_num_ticks;
        const decimals = Math.floor(Math.log10(idealStep));

        const bestFit = [1,2,5].sort((a, b) => Math.abs(idealStep*10**-decimals-a)-Math.abs(idealStep*10**-decimals-b));

        return bestFit[0]*10**decimals;
    }
    draw(){
        // draws the axis on the axis canvas
        this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);

        this.context.beginPath();
        this.context.strokeStyle = colors.color_dark_gray;
        this.context.fillStyle   = colors.color_dark_gray;
        this.context.lineWidth   = 0.5;

        this.context.moveTo(this.padd[3], this.canvas.height - this.padd[2]);
        this.context.lineTo(this.canvas.width - this.padd[1], this.canvas.height - this.padd[2]);

        this.ticks.forEach(tick => {
            const x = this.padd[3] + this.cm_to_pixel(tick);
            const y = this.canvas.height - this.padd[2];
            this.context.moveTo(x, y);
            this.context.lineTo(x, y + 8);
        });
        this.context.stroke(); // einmal für Achslinie + alle Ticks

        // Tick-Labels
        this.context.fillStyle = colors.color_dark_gray;
        this.context.textAlign = "center";
        this.ticks.forEach(tick => {
            const x = this.padd[3] + this.cm_to_pixel(tick);
            this.context.fillText(tick, x, this.canvas.height - this.padd[2] + 25);
        });

        // Achsbeschriftung
        this.context.fillText(
            "Position [" + this.unit + "]",
            this.padd[3] + (this.canvas.width - this.padd[1] - this.padd[3]) / 2,
            this.canvas.height - this.padd[2] + this.context.measureText("Position").emHeightAscent * 4.5
        );

        this.context.stroke();
        this.context.fill();
    }
    defineActions(){
        // currently no actions defined for the axis
    }
    setXmax(xmax){
        this.xmax = xmax;
        return this.xmax;
    }
    setUnit(unit){
        this.unit = unit;
        return this.unit;
    }
    updateTicks(){
        this.ticks = arange(0, this.xmax, this.stepvalue);
        return this.ticks;
    }
        /**
     * Converts a pixel coordinate on the axis canvas to a position in the
     * plot's real-world unit (e.g. cm), based on the current axis scale.
     *
     * @param {number} x_pixel - The pixel coordinate to convert.
     * @param {boolean} [includesPadding=true] - Whether `x_pixel` already includes the left padding offset. If `false`, the left padding is subtracted before conversion.
     * @returns {number} The corresponding position in the plot's real-world unit.
     */
    pixel_to_cm(x_pixel, includesPadding = true) {
        const position = x_pixel - (includesPadding ? 0 : this.padd[3])
        return (position / (this.canvas.width - this.padd[1] - this.padd[3] - 20)) * this.xmax;
    }

    /**
     * Converts a position in the axis's real-world unit (e.g. cm) to a
     * pixel offset on the axis canvas, based on the current axis scale.
     *
     * @param {number} x - The position (in the plot's real-world unit) to convert.
     * @returns {number} The corresponding pixel offset, truncated to an integer.
     */
    cm_to_pixel(x){
        return Math.trunc(x*(this.canvas.width-this.padd[1]-this.padd[3]-20)/this.xmax)
    }
    updatePadding(padd){
        this.padd = padd;
        return this.padd;
    }
}


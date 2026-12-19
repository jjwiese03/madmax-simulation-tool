import Plugin from "./Plugin.js";

function getCanvasCoords(canvas, event) {
    const rect = canvas.getBoundingClientRect();
    return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top
    };
}

export default class MarqueeSelection extends Plugin {
    constructor(){
        super(true, "MarqueeSelection");

        this.start = [0, 0];
        this.end = [0, 0];
        this.active = false;   // gibt an, ob die Marquee Selection aktiv ist (wird auf false gesetzt, wenn die Maustaste losgelassen wird)

        // nearest disc left and right from click origin
        this._left = null;  
        this._right = null;
    }
    draw(){
        this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);

        if (this.active) {
            this.context.beginPath();
            this.context.rect(
                this.start[0],
                this.canvas.height - this.start[1],
                this.end[0]   - this.start[0],
                this.start[1] - this.end[1]
            );

            this.context.strokeStyle = "rgba(39, 51, 161, 0.35)";
            this.context.lineWidth   = 0.5;
            this.context.fillStyle   = "rgba(145, 163, 209, 0.27)";
            this.context.fill();
            this.context.stroke();
        }
    }
    handleEvents(){
        this.eventCatcher.addEventListener("mousedown", (event) => {
            if (event.button !== 0) return;
            const { x, y } = getCanvasCoords(this.canvas, event);
            if (y > this.canvas.height || y < 0) return;
            if (this.discplot.discConfig.onDisc(this.discplot.pixel_to_cm(x, false)) !== null) return;

            this.start = [x, this.canvas.height - y];
            this.end = [x, this.canvas.height - y];

            const startCm = this.discplot.pixel_to_cm(this.start[0], false);
            this._right = this.discplot.discConfig.positionNeighbour(startCm, "right");
            this._left = (this._right != null) ? this._right.before : this.discplot.discConfig.lastDisc;

            this._selectOverlap();
            this.active = true;
        });

        window.addEventListener("mousemove", (event) => {
            if (this.active) {
                const { x, y } = getCanvasCoords(this.canvas, event);
                this.end = [x, this.canvas.height - y];
                this._selectOverlap();
                this.draw();
            }
        });

        window.addEventListener("mouseup", () => {
            if (this.active) {
                this.active = false;
                this.draw();
            }
        });
    }
    _selectOverlap(){
        // selects all discs that overlap with the marquee selection rectangle
        this.discplot.discConfig.clearSelection();

        const endCm = this.discplot.pixel_to_cm(this.end[0], false);
        let disc;
        
        if (this.start[0] > this.end[0]) {
            // go left
            disc = this._left;
            while (disc != null && disc.rightEdge > endCm) {
                disc.select(false);
                disc = disc.before;
            }
        }
        else {
            // go right
            disc = this._right;
            while (disc != null && disc.leftEdge < endCm) {
                disc.select(false);
                disc = disc.after;
            }
        }
        this.discplot.draw();
    }
}


    
    
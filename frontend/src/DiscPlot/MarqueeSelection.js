import Plugin from "./Plugin.js";

export default class MarqueeSelection extends Plugin {
    constructor(){
        super(true);

        this.start = [0, 0];
        this.end = [0, 0];
        this.active = false;   // gibt an, ob die Marquee Selection aktiv ist (wird auf false gesetzt, wenn die Maustaste losgelassen wird)

        // nearest disc left and right from click origon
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

            if(this.discplot.discConfig.onDisc(this.discplot.pixel_to_cm(event.clientX, false)) !== null) return; // check if the mouseclick is on a disc, if so, disable the marquee selection
            if(event.clientY > this.canvas.height || event.clientY < 0) return; // ignore clicks outside the canvas

            this.start = [event.clientX, this.canvas.height - event.clientY];
            this.end = [event.clientX, this.canvas.height - event.clientY];

            this._right = this.discplot.discConfig.positionNeighbour(this.discplot.pixel_to_cm(this.start[0]), "right");
            this._left = (this._right != null) ? this._right.before : this.discplot.discConfig.lastDisc

            this._selectOverlap()

            this.active = true;
        });

        this.eventCatcher.addEventListener("mousemove", (event) => {
            if(this.active){
                this.end = [event.clientX, this.canvas.height - event.clientY];
                this._selectOverlap()
                this.draw();
            }
        });

        this.eventCatcher.addEventListener("mouseup", () => {
            if(this.active){
                this.active = false;
                this.draw();
            }
        });
    }
    _selectOverlap(){
        // selects all discs that overlap with the marquee selection rectangle
    
        this.discplot.discConfig.clearSelection();

        var disc;
        
        if (this.start > this.end) {
            // go left
            disc = this._left;
            while (disc != null && disc.rightEdge > this.discplot.pixel_to_cm(this.end[0], false)) {
                disc.select(false);
                disc = disc.before;
            }
        }
        else {
            // go right
            disc = this._right;

            while (disc != null && disc.leftEdge < this.discplot.pixel_to_cm(this.end[0], false)) {
                disc.select(false);
                disc = disc.after;
            }
        this.discplot.draw();
        }
    }
}


    
    
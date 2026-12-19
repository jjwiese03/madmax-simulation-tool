export default class Plugin {
    /**
     * Initializes the plugin with the given discplot.
     */
    constructor(addWithOwnCanvas = true, name = null) {
        this.name = name || this.constructor.name;
        this.discplot;
        this.eventCatcher; // default event element is the disc canvas

        this.addWithOwnCanvas = addWithOwnCanvas; // if true, the plugin will create its own canvas for drawing (for intense drawing operations)

        this.canvas;
        this.context;


        this.creationTime = new Date(); // timestamp for the creation of the plugin instance
    }
    draw() {
        // This method should be overridden by subclasses to implement custom drawing logic.
    }
    handleEvents(event) {
        // This method should be overridden by subclasses to implement custom event handling logic.
    }
}
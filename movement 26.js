var Movement = pc.createScript('movement');

/**
 * @typedef {Object} state - returnData
 * @property {boolean} move - move
 * @property {number} speed? - speed
 * @property {pc.Vec3} vector? - vector
 */

/**
 * @param {pc.Entity} entityData - targetEntity
 * @param {function(Object): state} event? - func
 * @param {pc.Vec3} vector? - moveVector
 * @param {{teleport?: boolean, velocity?: boolean, deltatime?: boolean, occur?: boolean, local?: boolean, normalize?: boolean, customVector?: boolean}} moveOption? - option
 * @param {state} state? - object
 * @param {any} context? - contextMatching
 */
class MovementListener {
    constructor(entityData, event = (state) => state, vector = new pc.Vec3(0, 0, 0), moveOption, state, context = "update") {
        this.backup = {
            state: {
                move: false
            },
            moveOption: {
                deltatime: true
            }
        };
        this.entity = entityData;
        this.event = event === undefined ? (state) => state : event;
        this.context = context;
        this.lastFrame = false;
        this.on = true;
        const {move: stateMove = false, speed: stateSpeed = 1, vector: stateVector = new pc.Vec3(0, 0, 0)} = state === undefined ? this.backup.state : state;
        this.state = {
            move: stateMove,
            speed: stateSpeed,
            vector: stateVector
        };
        this.stateBackup = Object.freeze({...this.state, move: false});
        const {teleport = false, velocity = false, deltatime = true, occur = false, local = false, normalize = false, customVector = false} = moveOption === undefined ? this.backup.moveOption : moveOption;
        this.teleport = teleport;
        this.velocity = velocity;
        this.deltatime = deltatime;
        this.occur = occur;
        this.local = local;
        this.normalize = normalize;
        this.customVector = customVector;
        this.vector = vector;
        this._vectorTMP = new pc.Vec3(0, 0, 0);
        this._vectorTMP2 = new pc.Vec3(0, 0, 0);
        this._vectorTMP3 = new pc.Vec3(0, 0, 0);
    }
    /**
     * @param {number} dt - deltatiming
     */
    move(dt) {
        if(!this.on) {
            this.lastFrame = false;
            return this.stateBackup;
        }
        const eventReturn = this.event(this.state);
        const move = eventReturn === undefined ? this.state : eventReturn;
        const vectorScale = (this.deltatime && !this.velocity ? dt : 1);
        const vector = this._vectorTMP.copy(this.customVector ? ( move.vector === undefined ? pc.Vec3.ZERO : move.vector) : this.vector);
        if(this.normalize && this._vectorTMP.lengthSq() > 0) vector.normalize();
        vector.mulScalar(vectorScale * (move.speed === undefined ? 1 : move.speed));
        if(move.move && (!this.occur || !this.lastFrame)) {
            const rigidOn = this.entity.rigidbody && (this.teleport || this.velocity);
            if(rigidOn) {
                const addPosition = !this.velocity;
                const targetVector = addPosition ? this.entity.getPosition() : this.entity.rigidbody.linearVelocity;
                if(this.local) {// rigid & local
                    this.entity.getRotation().transformVector(vector, this._vectorTMP3);
                    this._vectorTMP2.copy(targetVector).add(this._vectorTMP3);
                }else {// rigid & global
                    this._vectorTMP2.copy(targetVector).add(vector);
                }
                this._vectorTMP3.copy(this.entity.rigidbody.linearVelocity);
                if(this.velocity){
                    this.entity.rigidbody.linearVelocity = this._vectorTMP2;
                }else {
                    this.entity.rigidbody.teleport(this._vectorTMP2);
                    this.entity.rigidbody.linearVelocity = this._vectorTMP3;
                }
            }else {
                if(this.local) {// unrigid & local
                    this.entity.translateLocal(vector);
                }else {// unrigid & global 
                    this.entity.translate(vector);
                }
            }
        }
        this.lastFrame = move.move;
        return move;
    }
    /**
     * @param {boolean} booleanData? - toggle
     */
    onSwitch(booleanData = null){
        if(booleanData === null) {
            this.on = !this.on;
        }else{
            this.on = booleanData;
        }
    }
}

// initialize code called once per entity
Movement.prototype.initialize = function() {
    this.movementListener = new Map();
    this.movementResult = new Map();
    this.app.movement = this;
};

// update code called every frame
Movement.prototype.update = function(dt) {
    this.listenerUpdate(dt, "update");
};

Movement.prototype.postUpdate = function(dt) {
    this.listenerUpdate(dt, "postUpdate");
};

Movement.prototype.swap = function(old) {
    this.movementListener = old.movementListener;
    this.movementResult = old.movementResult;
    this.app.movement = this;
};

Movement.prototype.MovementListener = MovementListener;

/**
 * @param {number} dt - deltatime
 * @param {any} authContext
 */
Movement.prototype.listenerUpdate = function(dt, authContext) {
    for(const [name, movementListener] of this.movementListener) {
        if(movementListener.entity && !movementListener.entity.destroyed) {
            if(movementListener.context === authContext) this.movementResult.set(name, movementListener.move(dt));
        }else {
            this.delMovementListener(name);
        }
    }
};

/**
 * @param {string} name - listenerName
 * @param {MovementListener} movementListener - listenerData
 */
Movement.prototype.addListener = function(name , movementListener = new MovementListener()) {
    this.movementListener.set(name, movementListener);
    this.movementResult.set(name, movementListener.stateBackup);
    return true;
};

/**
 * @param {string} name - listenerName
 * @param {pc.Entity} entityData - targetEntity
 * @param {function(Object): struct} event? - func
 * @param {pc.Vec3} vector? - moveVector
 * @param {{teleport?: boolean, velocity?: boolean, velocity?: boolean, deltatime?: boolean, occur?: boolean, local?: boolean, normalize?: boolean, customVector?: boolean}} moveOption? - option
 * @param {state} state? - object 
 * @param {any} context? contextMatching
 */
Movement.prototype.addMovementListener = function(name, entityData = null, event, vector, moveOption, state, context) {
    if(entityData === null) return undefined;
    if(this.movementListener.get(name) !== undefined) return false;
    return this.addListener(name, new MovementListener(entityData, event, vector, moveOption, state, context));
};

/**
 * @param {string} name - target
 */
Movement.prototype.delMovementListener = function(name) {
    return {movementListener: this.movementListener.delete(name),
        movementResult: this.movementResult.delete(name)
    };
};
// uncomment the swap method to enable hot-reloading for this script
// update the method body to copy state from the old instance
// Movement.prototype.swap = function(old) { };

// learn more about scripting here:
// https://developer.playcanvas.com/user-manual/scripting/
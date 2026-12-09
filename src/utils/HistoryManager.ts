export interface HistoryEntry<T> {
    label?: string;
    state: T;
    timestamp: number;
}

export interface HistoryStatus {
    canUndo: boolean;
    canRedo: boolean;
    undoCount: number;
    redoCount: number;
    currentLabel?: string;
}

export type HistoryListener = (status: HistoryStatus) => void;

export interface HistoryManagerOptions<T> {
    maxHistory?: number;
    clone?: (state: T) => T;
    isEqual?: (prev: T, next: T) => boolean;
}

function defaultClone<T>(state: T): T {
    if (typeof structuredClone === 'function') {
        return structuredClone(state);
    }
    return JSON.parse(JSON.stringify(state)) as T;
}

export class HistoryManager<T> {
    private readonly maxHistory: number;
    private readonly clone: (state: T) => T;
    private readonly isEqual: (prev: T, next: T) => boolean;

    private undoStack: HistoryEntry<T>[] = [];
    private redoStack: HistoryEntry<T>[] = [];
    private present: T | null = null;
    private presentLabel: string | undefined = undefined;
    private isApplying = false;
    private listeners = new Set<HistoryListener>();

    constructor(initialState?: T, options: HistoryManagerOptions<T> = {}) {
        this.maxHistory = Math.max(1, options.maxHistory ?? 100);
        this.clone = options.clone ?? defaultClone;
        this.isEqual = options.isEqual ?? ((a, b) => JSON.stringify(a) === JSON.stringify(b));

        if (initialState !== undefined) {
            this.present = this.clone(initialState);
        }
    }

    /** Initialize or reset history with a clean baseline state. */
    public reset(state: T, label?: string): void {
        this.undoStack = [];
        this.redoStack = [];
        this.present = this.clone(state);
        this.presentLabel = label;
        this.emit();
    }

    /** Record a new state after a user mutation. */
    public push(nextState: T, label?: string): boolean {
        if (this.isApplying) {
            return false;
        }

        const clonedNext = this.clone(nextState);

        if (this.present === null) {
            this.present = clonedNext;
            this.presentLabel = label;
            this.emit();
            return true;
        }

        if (this.isEqual(this.present, clonedNext)) {
            return false;
        }

        this.undoStack.push({
            label: this.presentLabel,
            state: this.clone(this.present),
            timestamp: Date.now(),
        });

        if (this.undoStack.length > this.maxHistory) {
            this.undoStack.shift();
        }

        this.present = clonedNext;
        this.presentLabel = label;
        this.redoStack = [];
        this.emit();
        return true;
    }

    /** Step back one state in history. Returns the restored snapshot or null if unavailable. */
    public undo(): T | null {
        if (!this.canUndo || this.present === null) {
            return null;
        }

        const previous = this.undoStack.pop()!;
        this.redoStack.push({
            label: this.presentLabel,
            state: this.clone(this.present),
            timestamp: Date.now(),
        });

        this.present = this.clone(previous.state);
        this.presentLabel = previous.label;
        this.emit();
        return this.getPresent();
    }

    /** Step forward one state in redo history. Returns the restored snapshot or null if unavailable. */
    public redo(): T | null {
        if (!this.canRedo || this.present === null) {
            return null;
        }

        const next = this.redoStack.pop()!;
        this.undoStack.push({
            label: this.presentLabel,
            state: this.clone(this.present),
            timestamp: Date.now(),
        });

        if (this.undoStack.length > this.maxHistory) {
            this.undoStack.shift();
        }

        this.present = this.clone(next.state);
        this.presentLabel = next.label;
        this.emit();
        return this.getPresent();
    }

    /** Run a state-restoration callback while `push()` calls are ignored. */
    public runWithoutRecording<R>(fn: () => R): R {
        const prev = this.isApplying;
        this.isApplying = true;
        try {
            return fn();
        } finally {
            this.isApplying = prev;
        }
    }

    public get canUndo(): boolean {
        return this.undoStack.length > 0 && this.present !== null;
    }

    public get canRedo(): boolean {
        return this.redoStack.length > 0;
    }

    public getPresent(): T | null {
        return this.present === null ? null : this.clone(this.present);
    }

    public getStatus(): HistoryStatus {
        return {
            canUndo: this.canUndo,
            canRedo: this.canRedo,
            undoCount: this.undoStack.length,
            redoCount: this.redoStack.length,
            currentLabel: this.presentLabel,
        };
    }

    public subscribe(listener: HistoryListener): () => void {
        this.listeners.add(listener);
        listener(this.getStatus());
        return () => {
            this.listeners.delete(listener);
        };
    }

    private emit(): void {
        const status = this.getStatus();
        for (const listener of this.listeners) {
            listener(status);
        }
    }
}
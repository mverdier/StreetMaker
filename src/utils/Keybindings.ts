export interface KeybindingActions {
    repeatLastConfig: () => void;
    closeEverything: () => void;
    trashDraw: () => void;
    updateExtensionHandles: () => void;
    undo: () => void;
    redo: () => void;
}

export function setupKeybindings(actions: KeybindingActions): void {
    window.addEventListener('keydown', (e: KeyboardEvent) => {
        const target = e.target as HTMLElement | null;
        if (
            target &&
            (target.tagName === 'INPUT' ||
                target.tagName === 'TEXTAREA' ||
                target.tagName === 'SELECT' ||
                target.isContentEditable)
        ) {
            return;
        }

        const hasModifier = e.ctrlKey || e.metaKey;
        if (hasModifier && !e.altKey) {
            const key = e.key.toLowerCase();
            if (key === 'z' && !e.shiftKey) {
                e.preventDefault();
                actions.undo();
                return;
            }
            if (key === 'y' || (key === 'z' && e.shiftKey)) {
                e.preventDefault();
                actions.redo();
                return;
            }
        }

        if (e.ctrlKey || e.metaKey || e.altKey) return;

        if (e.key === 'n' || e.key === 'N') {
            e.preventDefault();
            actions.repeatLastConfig();
        }
        if (e.key === 'Escape') {
            actions.closeEverything();
        }
        if (e.key === 'Delete' || e.key === 'Backspace') {
            actions.trashDraw();
            actions.updateExtensionHandles();
            actions.closeEverything();
        }
    });
}
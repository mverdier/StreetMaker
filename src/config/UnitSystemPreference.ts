import type { UnitSystem } from '../utils/UnitConversion';

const UNIT_SYSTEM_STORAGE_KEY = 'streetmaker_unit_system_v1';

// Regions that default to imperial. Only the US for now, since that is the case the feature was requested for.
const IMPERIAL_DEFAULT_REGIONS = ['US'];

type UnitSystemChangeListener = (newUnitSystem: UnitSystem) => void;

const unitSystemChangeListeners: UnitSystemChangeListener[] = [];
let currentUnitSystem: UnitSystem = loadUnitSystem();

function isUnitSystem(possibleUnitSystem: unknown): possibleUnitSystem is UnitSystem {
    return possibleUnitSystem === 'metric' || possibleUnitSystem === 'imperial';
}

function guessUnitSystemFromBrowserLanguage(): UnitSystem {
    try {
        const browserRegion = new Intl.Locale(navigator.language).region;
        const isImperialRegion = browserRegion !== undefined && IMPERIAL_DEFAULT_REGIONS.includes(browserRegion);
        return isImperialRegion ? 'imperial' : 'metric';
    } catch (err) {
        console.error('Could not read the browser language to pick a default unit system:', err);
        return 'metric';
    }
}

function loadUnitSystem(): UnitSystem {
    try {
        const savedUnitSystem = localStorage.getItem(UNIT_SYSTEM_STORAGE_KEY);
        if (isUnitSystem(savedUnitSystem)) return savedUnitSystem;
    } catch (err) {
        console.error('Failed to load the unit system from localStorage:', err);
    }
    return guessUnitSystemFromBrowserLanguage();
}

export function getUnitSystem(): UnitSystem {
    return currentUnitSystem;
}

/**
 * Switches the unit system, remembers it for next visit, and tells every listener.
 */
export function setUnitSystem(newUnitSystem: UnitSystem): void {
    if (newUnitSystem === currentUnitSystem) return;

    currentUnitSystem = newUnitSystem;
    try {
        localStorage.setItem(UNIT_SYSTEM_STORAGE_KEY, newUnitSystem);
    } catch (err) {
        console.error('Failed to save the unit system to localStorage:', err);
    }
    unitSystemChangeListeners.forEach((listener) => listener(newUnitSystem));
}

export function onUnitSystemChange(listener: UnitSystemChangeListener): void {
    unitSystemChangeListeners.push(listener);
}

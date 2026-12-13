import { getUnitSystem, onUnitSystemChange } from '../config/UnitSystemPreference';
import { formatLengthForInput, parseLengthFromInput, type UnitSystem } from '../utils/UnitConversion';

const WIDTH_LABEL_TEXT_BY_UNIT_SYSTEM: Record<UnitSystem, string> = {
    metric: 'Width (meters)',
    imperial: 'Width (feet and inches)',
};

const IMPERIAL_PLACEHOLDER_TEXT = `e.g. 11' 6"`;

const widthInputByElement = new WeakMap<HTMLInputElement, WidthInput>();

/**
 * Returns the one WidthInput for this box, creating it the first time.
 * Needed because the lane panel and the marking panel share the same box in the page.
 */
export function findOrCreateWidthInput(inputElement: HTMLInputElement): WidthInput {
    const existingWidthInput = widthInputByElement.get(inputElement);
    if (existingWidthInput) return existingWidthInput;

    const newWidthInput = new WidthInput(inputElement);
    widthInputByElement.set(inputElement, newWidthInput);
    return newWidthInput;
}

/**
 * Wraps one width box so the rest of the app can keep working in meters.
 * Shows and reads meters or feet and inches depending on the unit system setting,
 * and redraws itself when the setting changes.
 */
export class WidthInput {
    private readonly inputElement: HTMLInputElement;
    private readonly labelElement: HTMLElement | null;
    private readonly originalMetricAttributes: { step: string; min: string; max: string };

    private displayedUnitSystem: UnitSystem;

    // Remembered so that reading an untouched box returns the exact stored meters
    // instead of a value rounded to the nearest inch.
    private lastShownText = '';
    private lastShownMeters: number | null = null;

    // Use findOrCreateWidthInput instead: two wrappers on one box would corrupt each other on a unit switch.
    constructor(inputElement: HTMLInputElement) {
        this.inputElement = inputElement;
        this.labelElement = inputElement.parentElement?.querySelector('.width-label') ?? null;
        this.originalMetricAttributes = {
            step: inputElement.getAttribute('step') ?? '',
            min: inputElement.getAttribute('min') ?? '',
            max: inputElement.getAttribute('max') ?? '',
        };
        this.displayedUnitSystem = getUnitSystem();

        this.applyUnitSystemToInputElement();
        this.tidyTextWhenUserLeavesBox();
        onUnitSystemChange((newUnitSystem) => this.switchUnitSystem(newUnitSystem));
    }

    public setWidthMeters(widthMeters: number): void {
        this.lastShownMeters = widthMeters;
        this.lastShownText = formatLengthForInput({ lengthMeters: widthMeters, unitSystem: this.displayedUnitSystem });
        this.inputElement.value = this.lastShownText;
    }

    /**
     * Returns the typed width in meters, or null when the box is empty, unreadable, or not above zero.
     */
    public readWidthMeters(): number | null {
        const isTextUntouched = this.inputElement.value === this.lastShownText && this.lastShownMeters !== null;
        const widthMeters = isTextUntouched
            ? this.lastShownMeters
            : parseLengthFromInput({ inputText: this.inputElement.value, unitSystem: this.displayedUnitSystem });

        const isUsableWidth = widthMeters !== null && Number.isFinite(widthMeters) && widthMeters > 0;
        return isUsableWidth ? widthMeters : null;
    }

    public listenForTyping(listener: () => void): void {
        this.inputElement.addEventListener('input', listener);
    }

    private switchUnitSystem(newUnitSystem: UnitSystem): void {
        const widthMetersBeforeSwitch = this.readWidthMeters();
        this.displayedUnitSystem = newUnitSystem;
        this.applyUnitSystemToInputElement();

        if (widthMetersBeforeSwitch !== null) {
            this.setWidthMeters(widthMetersBeforeSwitch);
        }
    }

    // A number box can't hold text like 11' 6", so imperial uses a plain text box.
    private applyUnitSystemToInputElement(): void {
        const isImperial = this.displayedUnitSystem === 'imperial';
        this.inputElement.type = isImperial ? 'text' : 'number';

        if (isImperial) {
            this.inputElement.removeAttribute('step');
            this.inputElement.removeAttribute('min');
            this.inputElement.removeAttribute('max');
            this.inputElement.placeholder = IMPERIAL_PLACEHOLDER_TEXT;
        } else {
            this.inputElement.setAttribute('step', this.originalMetricAttributes.step);
            this.inputElement.setAttribute('min', this.originalMetricAttributes.min);
            this.inputElement.setAttribute('max', this.originalMetricAttributes.max);
            this.inputElement.placeholder = '';
        }

        if (this.labelElement) {
            this.labelElement.textContent = WIDTH_LABEL_TEXT_BY_UNIT_SYSTEM[this.displayedUnitSystem];
        }
    }

    // Typing "11 ft 6" is fine while editing; once the user leaves the box, show it as 11' 6".
    private tidyTextWhenUserLeavesBox(): void {
        this.inputElement.addEventListener('change', () => {
            const typedWidthMeters = this.readWidthMeters();
            if (typedWidthMeters !== null) {
                this.setWidthMeters(typedWidthMeters);
            }
        });
    }
}

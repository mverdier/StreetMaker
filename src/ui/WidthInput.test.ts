// @vitest-environment jsdom
import { beforeEach, describe, expect, test } from 'vitest';
import { setUnitSystem } from '../config/UnitSystemPreference';
import { findOrCreateWidthInput } from './WidthInput';

const METERS_PER_INCH = 0.0254;

function buildWidthBoxInPage(): HTMLInputElement {
    document.body.innerHTML = `
        <div>
            <label class="width-label">Width (meters)</label>
            <input id="test-width" type="number" step="0.1" min="0.1" max="20" />
        </div>`;
    return document.getElementById('test-width') as HTMLInputElement;
}

function typeIntoBox(inputElement: HTMLInputElement, typedText: string): void {
    inputElement.value = typedText;
    inputElement.dispatchEvent(new Event('input', { bubbles: true }));
}

function leaveBox(inputElement: HTMLInputElement): void {
    inputElement.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('width box in metric', () => {
    beforeEach(() => setUnitSystem('metric'));

    test('is a number box with its original limits and a meters label', () => {
        const inputElement = buildWidthBoxInPage();
        findOrCreateWidthInput(inputElement);

        expect(inputElement.type).toBe('number');
        expect(inputElement.getAttribute('max')).toBe('20');
        expect(document.querySelector('.width-label')?.textContent).toBe('Width (meters)');
    });

    test('shows and reads meters', () => {
        const inputElement = buildWidthBoxInPage();
        const widthInput = findOrCreateWidthInput(inputElement);

        widthInput.setWidthMeters(2.3);

        expect(inputElement.value).toBe('2.3');
        expect(widthInput.readWidthMeters()).toBe(2.3);
    });

    test('returns null for an empty box', () => {
        const inputElement = buildWidthBoxInPage();
        const widthInput = findOrCreateWidthInput(inputElement);

        expect(widthInput.readWidthMeters()).toBeNull();
    });

    test('returns null for zero', () => {
        const inputElement = buildWidthBoxInPage();
        const widthInput = findOrCreateWidthInput(inputElement);

        typeIntoBox(inputElement, '0');

        expect(widthInput.readWidthMeters()).toBeNull();
    });
});

describe('width box in imperial', () => {
    beforeEach(() => setUnitSystem('imperial'));

    test('is a text box with a feet and inches label and a hint', () => {
        const inputElement = buildWidthBoxInPage();
        findOrCreateWidthInput(inputElement);

        expect(inputElement.type).toBe('text');
        expect(inputElement.hasAttribute('max')).toBe(false);
        expect(inputElement.placeholder).toBe(`e.g. 11' 6"`);
        expect(document.querySelector('.width-label')?.textContent).toBe('Width (feet and inches)');
    });

    test('shows meters as feet and inches', () => {
        const inputElement = buildWidthBoxInPage();
        const widthInput = findOrCreateWidthInput(inputElement);

        widthInput.setWidthMeters(3.5052);

        expect(inputElement.value).toBe("11' 6\"");
    });

    test('reads typed feet and inches as meters', () => {
        const inputElement = buildWidthBoxInPage();
        const widthInput = findOrCreateWidthInput(inputElement);

        typeIntoBox(inputElement, '12 ft 3 in');

        expect(widthInput.readWidthMeters()).toBeCloseTo((12 * 12 + 3) * METERS_PER_INCH, 9);
    });

    test('an untouched box returns the exact stored meters, not an inch-rounded value', () => {
        const inputElement = buildWidthBoxInPage();
        const widthInput = findOrCreateWidthInput(inputElement);

        widthInput.setWidthMeters(1.5);

        expect(widthInput.readWidthMeters()).toBe(1.5);
    });

    test('leaving the box tidies typed text into feet and inches', () => {
        const inputElement = buildWidthBoxInPage();
        const widthInput = findOrCreateWidthInput(inputElement);
        widthInput.setWidthMeters(2);

        typeIntoBox(inputElement, '11 ft 6');
        leaveBox(inputElement);

        expect(inputElement.value).toBe("11' 6\"");
    });

    test('unreadable text returns null and is left for the user to fix', () => {
        const inputElement = buildWidthBoxInPage();
        const widthInput = findOrCreateWidthInput(inputElement);

        typeIntoBox(inputElement, 'abc');
        leaveBox(inputElement);

        expect(widthInput.readWidthMeters()).toBeNull();
        expect(inputElement.value).toBe('abc');
    });

    test('notifies the listener when the user types', () => {
        const inputElement = buildWidthBoxInPage();
        const widthInput = findOrCreateWidthInput(inputElement);
        let typingNotificationCount = 0;
        widthInput.listenForTyping(() => {
            typingNotificationCount += 1;
        });

        typeIntoBox(inputElement, '9');

        expect(typingNotificationCount).toBe(1);
    });
});

describe('switching the unit system while the box is on the page', () => {
    test('keeps the same width and swaps the box type, label, and text both ways', () => {
        setUnitSystem('metric');
        const inputElement = buildWidthBoxInPage();
        const widthInput = findOrCreateWidthInput(inputElement);
        widthInput.setWidthMeters(3.5052);

        setUnitSystem('imperial');
        expect(inputElement.type).toBe('text');
        expect(inputElement.value).toBe("11' 6\"");
        expect(document.querySelector('.width-label')?.textContent).toBe('Width (feet and inches)');

        setUnitSystem('metric');
        expect(inputElement.type).toBe('number');
        expect(inputElement.value).toBe('3.505');
        expect(inputElement.getAttribute('max')).toBe('20');
        expect(widthInput.readWidthMeters()).toBe(3.5052);
    });

    test('keeps a width typed but not yet tidied', () => {
        setUnitSystem('imperial');
        const inputElement = buildWidthBoxInPage();
        const widthInput = findOrCreateWidthInput(inputElement);

        typeIntoBox(inputElement, '10 ft');
        setUnitSystem('metric');

        expect(widthInput.readWidthMeters()).toBeCloseTo(3.048, 9);
    });

    test('one box shared by two panels is wrapped once, so a switch does not corrupt it', () => {
        setUnitSystem('metric');
        const inputElement = buildWidthBoxInPage();
        const widthInputForLanePanel = findOrCreateWidthInput(inputElement);
        const widthInputForMarkingPanel = findOrCreateWidthInput(inputElement);
        widthInputForLanePanel.setWidthMeters(3.5052);

        setUnitSystem('imperial');

        expect(widthInputForMarkingPanel).toBe(widthInputForLanePanel);
        expect(inputElement.value).toBe("11' 6\"");
    });
});

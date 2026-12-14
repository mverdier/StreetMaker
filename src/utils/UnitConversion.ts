/**
 * Converts, formats, and parses lengths for display in metric or imperial (feet and inches).
 *
 * The app always stores lengths in meters (for example `widthMeters` in the saved GeoJSON).
 * Only what the user sees and types changes with the unit system.
 */

export type UnitSystem = 'metric' | 'imperial';

// The international inch is defined as exactly 25.4 mm (1959 international agreement).
const METERS_PER_INCH = 0.0254;
const INCHES_PER_FOOT = 12;
const FEET_PER_MILE = 5280;
const METERS_PER_KILOMETER = 1000;
const METERS_PER_MILLIMETER = 0.001;

// Past this length, whole feet read better than feet plus inches (inches are noise on a 300 ft block).
const MAXIMUM_FEET_SHOWN_WITH_INCHES = 100;

// Matches a non-negative decimal such as "11", "11.5", or ".5".
const DECIMAL_NUMBER_PATTERN = '(\\d*\\.?\\d+)';

const FEET_MARKER_PATTERN = `(?:'|feet|foot|ft)`;
const INCHES_MARKER_PATTERN = `(?:"|inches|inch|in)`;

// Either feet with optional inches after them (the inches marker may be left off, and a dash may separate them),
// or inches with a required marker. Example matches: 11' 6" | 11'6 | 11 ft 6 in | 11'-6" | 11.5' | 6" | 6 in
const FEET_AND_OR_INCHES_REGEX = new RegExp(
    `^(?:${DECIMAL_NUMBER_PATTERN}\\s*${FEET_MARKER_PATTERN}` +
    `(?:\\s*-?\\s*${DECIMAL_NUMBER_PATTERN}\\s*${INCHES_MARKER_PATTERN}?)?` +
    `|${DECIMAL_NUMBER_PATTERN}\\s*${INCHES_MARKER_PATTERN})$`
);

// Example match: 11 or 11.5 (no unit written, so it is read as feet, the US street design habit).
const BARE_DECIMAL_REGEX = /^\d*\.?\d+$/;

function convertMetersToInches(lengthMeters: number): number {
    return lengthMeters / METERS_PER_INCH;
}

/**
 * Formats a length as feet and whole inches, for example 3.505 m becomes 11' 6".
 */
export function formatLengthAsFeetAndInches(lengthMeters: number): string {
    const totalWholeInches = Math.round(convertMetersToInches(lengthMeters));
    const wholeFeet = Math.floor(totalWholeInches / INCHES_PER_FOOT);
    const remainingInches = totalWholeInches % INCHES_PER_FOOT;
    return `${wholeFeet}' ${remainingInches}"`;
}

/**
 * Formats a width for an input box: millimeter-rounded meters, or feet and inches.
 */
export function formatLengthForInput(options: { lengthMeters: number; unitSystem: UnitSystem }): string {
    if (options.unitSystem === 'imperial') {
        return formatLengthAsFeetAndInches(options.lengthMeters);
    }
    const lengthRoundedToMillimeters = Math.round(options.lengthMeters / METERS_PER_MILLIMETER) * METERS_PER_MILLIMETER;
    return Number(lengthRoundedToMillimeters.toFixed(3)).toString();
}

/**
 * Reads what the user typed into a width box and returns meters, or null if it can't be understood.
 * Metric accepts "1.5" or "1,5". Imperial accepts the forms listed at FEET_AND_OR_INCHES_REGEX.
 */
export function parseLengthFromInput(options: { inputText: string; unitSystem: UnitSystem }): number | null {
    const trimmedText = options.inputText.trim().toLowerCase();
    if (trimmedText === '') return null;

    if (options.unitSystem === 'metric') {
        const parsedMeters = parseFloat(trimmedText.replace(',', '.'));
        return Number.isFinite(parsedMeters) ? parsedMeters : null;
    }
    return parseImperialLengthToMeters(trimmedText);
}

function parseImperialLengthToMeters(trimmedLowercaseText: string): number | null {
    // Typographic quotes are what phones and word processors produce for ' and ".
    const textWithPlainQuotes = trimmedLowercaseText
        .replace(/[’′]/g, "'")
        .replace(/[”″]/g, '"')
        .replace(',', '.');

    if (BARE_DECIMAL_REGEX.test(textWithPlainQuotes)) {
        return parseFloat(textWithPlainQuotes) * INCHES_PER_FOOT * METERS_PER_INCH;
    }

    const feetAndInchesMatch = FEET_AND_OR_INCHES_REGEX.exec(textWithPlainQuotes);
    if (!feetAndInchesMatch) return null;

    const [, feetText, inchesAfterFeetText, inchesAloneText] = feetAndInchesMatch;
    const inchesText = inchesAfterFeetText ?? inchesAloneText;

    const wholeFeet = feetText === undefined ? 0 : parseFloat(feetText);
    const inches = inchesText === undefined ? 0 : parseFloat(inchesText);
    return (wholeFeet * INCHES_PER_FOOT + inches) * METERS_PER_INCH;
}

/**
 * Formats a measured distance in imperial units: feet and inches, then whole feet, then miles.
 */
export function formatImperialDistance(distanceMeters: number): string {
    const distanceFeet = convertMetersToInches(distanceMeters) / INCHES_PER_FOOT;

    if (distanceFeet >= FEET_PER_MILE) {
        return `${(distanceFeet / FEET_PER_MILE).toFixed(2)} mi`;
    }
    if (distanceFeet >= MAXIMUM_FEET_SHOWN_WITH_INCHES) {
        return `${Math.round(distanceFeet)} ft`;
    }
    return formatLengthAsFeetAndInches(distanceMeters);
}

/**
 * Formats a measured distance in metric units: meters, then kilometers.
 */
export function formatMetricDistance(distanceMeters: number): string {
    if (distanceMeters >= METERS_PER_KILOMETER) {
        return `${(distanceMeters / METERS_PER_KILOMETER).toFixed(2)} km`;
    }
    return `${distanceMeters.toFixed(1)} m`;
}

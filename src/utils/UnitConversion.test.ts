import { describe, expect, test } from 'vitest';
import {
    formatImperialDistance,
    formatLengthAsFeetAndInches,
    formatLengthForInput,
    formatMetricDistance,
    parseLengthFromInput,
} from './UnitConversion';

const METERS_PER_INCH = 0.0254;
const ELEVEN_FEET_SIX_INCHES_METERS = (11 * 12 + 6) * METERS_PER_INCH;

function parseImperial(inputText: string): number | null {
    return parseLengthFromInput({ inputText, unitSystem: 'imperial' });
}

function parseMetric(inputText: string): number | null {
    return parseLengthFromInput({ inputText, unitSystem: 'metric' });
}

describe('parsing imperial text', () => {
    test.each([
        ["11' 6\""],
        ["11'6\""],
        ["11'6"],
        ["11'-6\""],
        ['11 ft 6 in'],
        ['11 FEET 6 INCHES'],
        ['11 foot 6 inch'],
        ['11\u2019 6\u201d'],
        ['11.5'],
        ['11,5'],
        ["11.5'"],
        ['138"'],
        ['138 in'],
    ])('%s is read as eleven feet six inches', (inputText) => {
        expect(parseImperial(inputText)).toBeCloseTo(ELEVEN_FEET_SIX_INCHES_METERS, 9);
    });

    test('feet alone is read as feet', () => {
        expect(parseImperial("4'")).toBeCloseTo(4 * 12 * METERS_PER_INCH, 9);
    });

    test('a number with no unit is read as feet', () => {
        expect(parseImperial('12')).toBeCloseTo(12 * 12 * METERS_PER_INCH, 9);
    });

    test('decimal inches are accepted', () => {
        expect(parseImperial('6.5"')).toBeCloseTo(6.5 * METERS_PER_INCH, 9);
    });

    test.each([[''], ['   '], ['abc'], ["'"], ['11 6'], ['11\' 6" extra'], ['-5'], ['6 1/2"']])(
        '%j cannot be understood and returns null',
        (inputText) => {
            expect(parseImperial(inputText)).toBeNull();
        },
    );
});

describe('parsing metric text', () => {
    test('a dot decimal is read as meters', () => {
        expect(parseMetric('1.5')).toBe(1.5);
    });

    test('a comma decimal is read as meters', () => {
        expect(parseMetric('1,5')).toBe(1.5);
    });

    test('empty text returns null', () => {
        expect(parseMetric('')).toBeNull();
    });

    test('letters return null', () => {
        expect(parseMetric('abc')).toBeNull();
    });
});

describe('formatting a length as feet and inches', () => {
    test('eleven feet six inches round trips', () => {
        expect(formatLengthAsFeetAndInches(ELEVEN_FEET_SIX_INCHES_METERS)).toBe("11' 6\"");
    });

    test('3 meters is nine feet ten inches', () => {
        expect(formatLengthAsFeetAndInches(3.0)).toBe("9' 10\"");
    });

    test('10 centimeters is zero feet four inches', () => {
        expect(formatLengthAsFeetAndInches(0.1)).toBe("0' 4\"");
    });

    test('eleven feet eleven and a half inches rounds up to twelve feet', () => {
        const almostTwelveFeetMeters = (11 * 12 + 11.6) * METERS_PER_INCH;
        expect(formatLengthAsFeetAndInches(almostTwelveFeetMeters)).toBe("12' 0\"");
    });

    test('typing the formatted text back gives a length within half an inch of the original', () => {
        const originalMeters = 2.3;
        const roundTripMeters = parseImperial(formatLengthAsFeetAndInches(originalMeters));
        expect(Math.abs((roundTripMeters ?? 0) - originalMeters)).toBeLessThanOrEqual(METERS_PER_INCH / 2);
    });
});

describe('formatting a length for an input box', () => {
    test('metric shows plain meters', () => {
        expect(formatLengthForInput({ lengthMeters: 1.5, unitSystem: 'metric' })).toBe('1.5');
    });

    test('metric rounds to the nearest millimeter', () => {
        expect(formatLengthForInput({ lengthMeters: 1.4986, unitSystem: 'metric' })).toBe('1.499');
    });

    test('imperial shows feet and inches', () => {
        expect(formatLengthForInput({ lengthMeters: 1.5, unitSystem: 'imperial' })).toBe("4' 11\"");
    });
});

describe('formatting a measured distance', () => {
    test('metric under a kilometer shows meters', () => {
        expect(formatMetricDistance(45.24)).toBe('45.2 m');
    });

    test('metric from a kilometer shows kilometers', () => {
        expect(formatMetricDistance(1240)).toBe('1.24 km');
    });

    test('imperial under 100 feet shows feet and inches', () => {
        expect(formatImperialDistance(3.7)).toBe("12' 2\"");
    });

    test('imperial from 100 feet shows whole feet', () => {
        expect(formatImperialDistance(45.24)).toBe('148 ft');
    });

    test('imperial under a mile shows feet', () => {
        expect(formatImperialDistance(1240)).toBe('4068 ft');
    });

    test('imperial from a mile shows miles', () => {
        expect(formatImperialDistance(2000)).toBe('1.24 mi');
    });
});

import type { VertexOverrideEntry } from '../ui/InspectorPanel';

export function reverseVertexOverrides(
    rawOverrides: unknown,
    coordCount: number
): Record<number, VertexOverrideEntry> | undefined {
    if (!rawOverrides || typeof rawOverrides !== 'object' || coordCount <= 0) {
        return undefined;
    }

    const result: Record<number, VertexOverrideEntry> = {};
    for (const [key, val] of Object.entries(rawOverrides as Record<string, VertexOverrideEntry>)) {
        const idx = Number(key);
        if (!Number.isInteger(idx) || idx < 0 || idx >= coordCount || !val || typeof val !== 'object') {
            continue;
        }

        const entry: VertexOverrideEntry = {};
        if (typeof val.smooth === 'boolean') entry.smooth = val.smooth;
        if (typeof val.widthMeters === 'number' && !Number.isNaN(val.widthMeters)) {
            entry.widthMeters = val.widthMeters;
        }
        if (Object.keys(entry).length > 0) {
            result[coordCount - 1 - idx] = entry;
        }
    }

    return Object.keys(result).length > 0 ? result : undefined;
}

export function remapVertexOverridesByCoordinates(
    prevCoords: number[][],
    nextCoords: number[][],
    rawOverrides: unknown
): Record<number, VertexOverrideEntry> | undefined {
    if (!rawOverrides || typeof rawOverrides !== 'object') return undefined;

    const entries = Object.entries(rawOverrides as Record<string, unknown>)
        .map(([k, v]) => [Number(k), normalizeVertexOverrideEntry(v)] as const)
        .filter(([idx, v]) => Number.isInteger(idx) && idx >= 0 && v !== null);

    if (entries.length === 0) return undefined;

    //Same vertex count = vertex moved/dragged
    if (prevCoords.length === nextCoords.length) {
        const direct: Record<number, VertexOverrideEntry> = {};
        for (const [idx, val] of entries) {
            if (idx < nextCoords.length && val) {
                direct[idx] = val;
            }
        }
        return Object.keys(direct).length > 0 ? direct : undefined;
    }

    //Vertex added or removed = match old [lng, lat] coordinates to new index
    const usedNextIndices = new Set<number>();
    const remapped: Record<number, VertexOverrideEntry> = {};
    const eps = 1e-9;

    for (const [oldIdx, val] of entries) {
        if (!val) continue;
        const oldPt = prevCoords[oldIdx];
        if (!Array.isArray(oldPt) || oldPt.length < 2) continue;

        let matchedNextIdx = -1;
        for (let j = 0; j < nextCoords.length; j++) {
            if (usedNextIndices.has(j)) continue;
            const nextPt = nextCoords[j];
            if (
                Array.isArray(nextPt) &&
                nextPt.length >= 2 &&
                Math.abs(nextPt[0] - oldPt[0]) < eps &&
                Math.abs(nextPt[1] - oldPt[1]) < eps
            ) {
                matchedNextIdx = j;
                break;
            }
        }

        if (matchedNextIdx !== -1) {
            usedNextIndices.add(matchedNextIdx);
            remapped[matchedNextIdx] = val;
        }
    }

    return Object.keys(remapped).length > 0 ? remapped : undefined;
}

function normalizeVertexOverrideEntry(entry: unknown): VertexOverrideEntry | null {
    if (!entry || typeof entry !== 'object') return null;
    const raw = entry as VertexOverrideEntry;
    const out: VertexOverrideEntry = {};
    if (typeof raw.smooth === 'boolean') out.smooth = raw.smooth;
    if (typeof raw.widthMeters === 'number' && !Number.isNaN(raw.widthMeters)) {
        out.widthMeters = raw.widthMeters;
    }
    return Object.keys(out).length > 0 ? out : null;
}
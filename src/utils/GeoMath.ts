import { LINE_INFRASTRUCTURE_SPECS } from '../config/infrastructure';
import { formatImperialDistance, formatMetricDistance, type UnitSystem } from './UnitConversion';
import type { VertexOverrideEntry } from '../ui/InspectorPanel';

/**
 * Computes exact ground resolution in meters per CSS pixel at a given zoom & latitude.
 */
export function getMetersPerPixelAtZoom(zoom: number, latitude: number, tileSize: number = 512): number {
    const EARTH_CIRCUMFERENCE_METERS = 40075016.685;
    const latRad = (latitude * Math.PI) / 180;
    return (EARTH_CIRCUMFERENCE_METERS * Math.cos(latRad)) / (tileSize * Math.pow(2, zoom));
}

/**
 * Builds a MapLibre zoom-interpolated line width expression scaling real meters on the basemap.
 */
export function getMeterLineWidthExpression(widthMeters: number, latitude: number = 52.37): any {
    const safeWidth = typeof widthMeters === 'number' && !isNaN(widthMeters) && isFinite(widthMeters) && widthMeters > 0
        ? widthMeters
        : LINE_INFRASTRUCTURE_SPECS.bicycle_path.widthMeters;

    const metersPerPxZoom20 = getMetersPerPixelAtZoom(20, latitude, 512);
    const pxPerMeterZoom20 = 1 / metersPerPxZoom20;
    const targetPixelsAtZoom20 = safeWidth * pxPerMeterZoom20;

    return [
        'interpolate',
        ['exponential', 2],
        ['zoom'],
        10, Math.max(1, targetPixelsAtZoom20 / Math.pow(2, 10)),
        20, targetPixelsAtZoom20,
    ];
}

/**
 * Calculates the bounding box coordinates [minLng, minLat, maxLng, maxLat] for a GeoJSON FeatureCollection.
 * Returns null if no valid coordinates are found.
 */
export function getGeoJSONBounds(
    geojson: GeoJSON.FeatureCollection
): [[number, number], [number, number]] | null {
    if (!geojson.features || geojson.features.length === 0) return null;

    let minLng = Infinity;
    let maxLng = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;

    geojson.features.forEach((feature) => {
        if (feature.geometry && feature.geometry.type === 'LineString') {
            feature.geometry.coordinates.forEach(([lng, lat]) => {
                if (lng < minLng) minLng = lng;
                if (lng > maxLng) maxLng = lng;
                if (lat < minLat) minLat = lat;
                if (lat > maxLat) maxLat = lat;
            });
        }
    });

    if (minLng === Infinity || minLat === Infinity) return null;

    return [
        [minLng, minLat],
        [maxLng, maxLat],
    ];
}

/**
 * Calculates the great-circle distance between two [lng, lat] points in meters using the Haversine formula.
 */
export function calculateHaversineDistance(
    [lng1, lat1]: [number, number],
    [lng2, lat2]: [number, number]
): number {
    const R = 6371008.8;
    const radLat1 = (lat1 * Math.PI) / 180;
    const radLat2 = (lat2 * Math.PI) / 180;
    const deltaLat = ((lat2 - lat1) * Math.PI) / 180;
    const deltaLng = ((lng2 - lng1) * Math.PI) / 180;

    const a =
        Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
        Math.cos(radLat1) * Math.cos(radLat2) * Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);

    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

/**
 * Formats meters into human-readable distance (e.g. "45.2 m" or "1.24 km", or "148' 3\"" or "1.24 mi" in imperial).
 */
export function formatDistance(meters: number, unitSystem: UnitSystem = 'metric'): string {
    return unitSystem === 'imperial' ? formatImperialDistance(meters) : formatMetricDistance(meters);
}

function catmullRomPoint(p0: number[], p1: number[], p2: number[], p3: number[], t: number): [number, number] {
    const tt = t * t;
    const ttt = tt * t;

    const x = 0.5 * (
        (2 * p1[0]) +
        (-p0[0] + p2[0]) * t +
        (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * tt +
        (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * ttt
    );

    const y = 0.5 * (
        (2 * p1[1]) +
        (-p0[1] + p2[1]) * t +
        (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * tt +
        (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * ttt
    );

    return [x, y];
}

function isVertexSmooth(
    vertexIndex: number,
    defaultSmooth: boolean,
    vertexOverrides?: Record<number | string, VertexOverrideEntry>
): boolean {
    if (!vertexOverrides) return defaultSmooth;
    const entry = vertexOverrides[vertexIndex] ?? vertexOverrides[String(vertexIndex)];
    if (entry && typeof entry.smooth === 'boolean') {
        return entry.smooth;
    }
    return defaultSmooth;
}

function getVertexWidthOverride(
    vertexIndex: number,
    defaultWidthMeters: number,
    vertexOverrides?: Record<number | string, VertexOverrideEntry>
): number {
    if (!vertexOverrides) return defaultWidthMeters;
    const entry = vertexOverrides[vertexIndex] ?? vertexOverrides[String(vertexIndex)];
    if (entry && typeof entry.widthMeters === 'number' && !Number.isNaN(entry.widthMeters) && entry.widthMeters > 0) {
        return entry.widthMeters;
    }
    return defaultWidthMeters;
}

export function hasAnyWidthOverride(
    pointsLength: number,
    vertexOverrides?: Record<number | string, VertexOverrideEntry>
): boolean {
    if (!vertexOverrides || pointsLength < 2) return false;
    for (let i = 0; i < pointsLength; i++) {
        const entry = vertexOverrides[i] ?? vertexOverrides[String(i)];
        if (entry && typeof entry.widthMeters === 'number' && !Number.isNaN(entry.widthMeters) && entry.widthMeters > 0) {
            return true;
        }
    }
    return false;
}

/**
 * Smooths a line while keeping only vertices marked `smooth: false` sharp
 */
export function smoothLineCoordinatesWithOverrides(
    points: number[][],
    defaultSmooth: boolean,
    vertexOverrides?: Record<number | string, VertexOverrideEntry>,
    resolution: number = 10
): number[][] {
    if (!points || points.length < 2) {
        return points ? [...points] : [];
    }

    const n = points.length;
    const smoothFlags = points.map((_, idx) => isVertexSmooth(idx, defaultSmooth, vertexOverrides));

    if (smoothFlags.every((s) => !s) || n === 2) {
        return points.map((p) => [...p]);
    }

    const smoothed: number[][] = [];

    for (let seg = 0; seg < n - 1; seg++) {
        const p1 = points[seg];
        const p2 = points[seg + 1];

        if (!smoothFlags[seg] && !smoothFlags[seg + 1]) {
            if (seg === 0) smoothed.push([...p1]);
            smoothed.push([...p2]);
            continue;
        }

        const p0 = !smoothFlags[seg] || seg === 0 ? p1 : points[seg - 1];
        const p3 = !smoothFlags[seg + 1] || seg + 2 >= n ? p2 : points[seg + 2];

        const startStep = seg === 0 ? 0 : 1;
        for (let j = startStep; j <= resolution; j++) {
            const t = j / resolution;
            smoothed.push(catmullRomPoint(p0, p1, p2, p3, t));
        }
    }

    return smoothed;
}

/**
 * Smooths a closed polygon ring while keeping only vertices marked `smooth: false` sharp
 */
export function smoothPolygonRingWithOverrides(
    ring: number[][],
    defaultSmooth: boolean,
    vertexOverrides?: Record<number | string, VertexOverrideEntry>,
    resolution: number = 10
): number[][] {
    if (!ring || !Array.isArray(ring) || ring.length < 4) {
        return ring ? [...ring] : [];
    }

    const validPoints = ring.filter(
        (p) => p && Array.isArray(p) && p.length >= 2 && typeof p[0] === 'number' && typeof p[1] === 'number'
    );

    if (validPoints.length < 3) {
        return [...ring];
    }

    const points = [...validPoints];
    if (
        points.length > 1 &&
        points[0][0] === points[points.length - 1][0] &&
        points[0][1] === points[points.length - 1][1]
    ) {
        points.pop();
    }

    if (points.length < 3) return [...ring];

    const n = points.length;
    const smoothFlags = points.map((_, idx) => isVertexSmooth(idx, defaultSmooth, vertexOverrides));

    if (smoothFlags.every((s) => !s)) {
        return [...points.map((p) => [...p]), [...points[0]]];
    }

    const smoothed: number[][] = [];

    for (let i = 0; i < n; i++) {
        const nextIdx = (i + 1) % n;
        const p1 = points[i];
        const p2 = points[nextIdx];

        if (!smoothFlags[i] && !smoothFlags[nextIdx]) {
            if (i === 0) smoothed.push([...p1]);
            smoothed.push([...p2]);
            continue;
        }

        const prevIdx = (i - 1 + n) % n;
        const nextNextIdx = (i + 2) % n;
        const p0 = !smoothFlags[i] ? p1 : points[prevIdx];
        const p3 = !smoothFlags[nextIdx] ? p2 : points[nextNextIdx];

        const startStep = i === 0 ? 0 : 1;
        for (let j = startStep; j <= resolution; j++) {
            const t = j / resolution;
            smoothed.push(catmullRomPoint(p0, p1, p2, p3, t));
        }
    }

    if (smoothed.length > 0) {
        smoothed.push([...smoothed[0]]);
    }

    return smoothed;
}

/**
 * Generates a closed Polygon ribbon representing a LineString whose width tapers smoothly
 * between per-vertex width overrides along the path.
 */
export function buildTaperedLinePolygon(
    controlPoints: number[][],
    defaultWidthMeters: number,
    defaultSmooth: boolean,
    vertexOverrides?: Record<number | string, VertexOverrideEntry>,
    samplesPerSegment: number = 12
): number[][] | null {
    if (!controlPoints || controlPoints.length < 2) return null;

    const n = controlPoints.length;
    const vertexWidths = controlPoints.map((_, idx) =>
        getVertexWidthOverride(idx, defaultWidthMeters, vertexOverrides)
    );

    const sampledCoords: [number, number][] = [];
    const sampledWidths: number[] = [];

    const pathCoords = smoothLineCoordinatesWithOverrides(
        controlPoints,
        defaultSmooth,
        vertexOverrides,
        samplesPerSegment
    );

    if (!pathCoords || pathCoords.length < 2) return null;

    const ctrlCumDist: number[] = [0];
    for (let i = 1; i < n; i++) {
        ctrlCumDist.push(
            ctrlCumDist[i - 1] +
            calculateHaversineDistance(
                controlPoints[i - 1] as [number, number],
                controlPoints[i] as [number, number]
            )
        );
    }
    const totalCtrlLen = ctrlCumDist[ctrlCumDist.length - 1];

    const sampleCumDist: number[] = [0];
    for (let i = 1; i < pathCoords.length; i++) {
        sampleCumDist.push(
            sampleCumDist[i - 1] +
            calculateHaversineDistance(
                pathCoords[i - 1] as [number, number],
                pathCoords[i] as [number, number]
            )
        );
    }
    const totalSampleLen = sampleCumDist[sampleCumDist.length - 1];

    for (let i = 0; i < pathCoords.length; i++) {
        sampledCoords.push([pathCoords[i][0], pathCoords[i][1]]);

        let widthAtSample = vertexWidths[0];
        if (totalCtrlLen > 0 && totalSampleLen > 0) {
            const normalizedDist = (sampleCumDist[i] / totalSampleLen) * totalCtrlLen;
            let segIdx = 0;
            while (segIdx < n - 2 && ctrlCumDist[segIdx + 1] < normalizedDist) {
                segIdx++;
            }
            const segStartDist = ctrlCumDist[segIdx];
            const segEndDist = ctrlCumDist[segIdx + 1];
            const segSpan = Math.max(segEndDist - segStartDist, 1e-9);
            const alpha = Math.min(Math.max((normalizedDist - segStartDist) / segSpan, 0), 1);
            widthAtSample = vertexWidths[segIdx] + (vertexWidths[segIdx + 1] - vertexWidths[segIdx]) * alpha;
        }
        sampledWidths.push(widthAtSample);
    }

    const refLat =
        sampledCoords.reduce((acc, c) => acc + c[1], 0) / sampledCoords.length;
    const metersPerDegLat = 111320;
    const metersPerDegLng = 111320 * Math.cos((refLat * Math.PI) / 180);

    const toMeters = ([lng, lat]: [number, number]): [number, number] => [
        lng * metersPerDegLng,
        lat * metersPerDegLat,
    ];
    const toLngLat = ([mx, my]: [number, number]): [number, number] => [
        mx / metersPerDegLng,
        my / metersPerDegLat,
    ];

    const ptsMeters = sampledCoords.map(toMeters);
    const leftSide: [number, number][] = [];
    const rightSide: [number, number][] = [];

    for (let i = 0; i < ptsMeters.length; i++) {
        const prev = ptsMeters[Math.max(0, i - 1)];
        const curr = ptsMeters[i];
        const next = ptsMeters[Math.min(ptsMeters.length - 1, i + 1)];

        let tx = next[0] - prev[0];
        let ty = next[1] - prev[1];
        const len = Math.hypot(tx, ty);
        if (len < 1e-9) {
            tx = 1;
            ty = 0;
        } else {
            tx /= len;
            ty /= len;
        }

        const nx = -ty;
        const ny = tx;
        const halfWidth = Math.max(sampledWidths[i], 0.05) * 0.5;

        leftSide.push(toLngLat([curr[0] + nx * halfWidth, curr[1] + ny * halfWidth]));
        rightSide.push(toLngLat([curr[0] - nx * halfWidth, curr[1] - ny * halfWidth]));
    }

    const ring: number[][] = [
        ...leftSide,
        ...rightSide.reverse(),
        [...leftSide[0]],
    ];

    return ring.length >= 4 ? ring : null;
}
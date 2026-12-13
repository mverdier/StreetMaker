// LINE INFRASTRUCTURE
export type LineInfrastructureType =
    | 'bicycle_path'
    | 'roadway'
    | 'tram_tracks'
    | 'sidewalk'
    | 'pedestrian_crossing'
    | 'square_markings'
    | 'continuous_line'
    | 'triangle_markings'
    | 'dashed_line';

export const LANE_TYPES: LineInfrastructureType[] = [
    'bicycle_path',
    'roadway',
    'tram_tracks',
    'sidewalk',
];

export const MARKING_TYPES: LineInfrastructureType[] = [
    'pedestrian_crossing',
    'square_markings',
    'continuous_line',
    'triangle_markings',
    'dashed_line',
];

export interface LineInfrastructureConfig {
    color: string;
    widthMeters: number;
    isDouble: boolean;
    smooth: boolean;
}

export const LINE_INFRASTRUCTURE_SPECS: Record<LineInfrastructureType, LineInfrastructureConfig> = {
    bicycle_path: {
        color: '#B85D4D',
        widthMeters: 2.3,
        isDouble: false,
        smooth: true,
    },
    roadway: {
        color: '#615D5C',
        widthMeters: 3.0,
        isDouble: false,
        smooth: true,
    },
    tram_tracks: {
        color: '#948D79',
        widthMeters: 2.9, // 1.435m standard gauge + spacing (approx)
        isDouble: false,
        smooth: true,
    },
    sidewalk: {
        color: '#A39887',
        widthMeters: 1.5,
        isDouble: false,
        smooth: true,
    },


    pedestrian_crossing: {
        color: '#ffffff',
        widthMeters: 6,
        isDouble: false,
        smooth: false,
    },
    square_markings: {
        color: '#ffffff',
        widthMeters: 0.5,
        isDouble: false,
        smooth: true,
    },
    continuous_line: {
        color: '#ffffff',
        widthMeters: 0.2,
        isDouble: false,
        smooth: true,
    },
    triangle_markings: {
        color: '#ffffff',
        widthMeters: 0.6,
        isDouble: false,
        smooth: true,
    },
    dashed_line: {
        color: '#ffffff',
        widthMeters: 0.3,
        isDouble: false,
        smooth: true,
    },
};

// POLYGON INFRASTRUCTURE
export type PolygonInfrastructureType =
    | 'sidewalk'
    | 'road_markings'
    | 'grass'
    | 'roadway';

export interface PolygonInfrastructureConfig {
    color: string;
    fillOpacity: number;
    smooth: boolean;
}

export const POLYGON_INFRASTRUCTURE_SPECS: Record<PolygonInfrastructureType, PolygonInfrastructureConfig> = {
    sidewalk: {
        color: '#A39887',
        fillOpacity: 1,
        smooth: false
    },
    road_markings: {
        color: '#ffffff',
        fillOpacity: 1,
        smooth: false
    },
    grass: {
        color: '#138510',
        fillOpacity: 1,
        smooth: false
    },
    roadway: {
        color: '#615D5C',
        fillOpacity: 1,
        smooth: false
    },
};

// SINGLE POINT INFRASTRUCTURE
export type PointInfrastructureType = 'arrow_left' | 'arrow_forward' | 'arrow_right' | 'bus_label' | 'bicycle_logo' | 'speed_bump_marking' | 'pedestrian_marking'
    | 'traffic_light' | 'yield_sign' | 'no_entry_sign' | 'stop_sign'
    | 'tree' | 'planter'
    | 'bus_shelter' | 'bicycle_racks' | 'underground_bin' | 'bench' | 'bollard' | 'retractable_bollard'
    | 'bus' | 'car';

export interface PointInfrastructureConfig {
    color: string;
    widthMeters: number;
    rotation: number;
}

export const POINT_INFRASTRUCTURE_SPECS: Record<PointInfrastructureType, PointInfrastructureConfig> = {
    arrow_left: { color: '#ffffff', widthMeters: 3.0, rotation: 0 },
    arrow_forward: { color: '#ffffff', widthMeters: 3.0, rotation: 0 },
    arrow_right: { color: '#ffffff', widthMeters: 3.0, rotation: 0 },
    bus_label: { color: '#ffffff', widthMeters: 2.5, rotation: 0 },
    bicycle_logo: { color: '#ffffff', widthMeters: 1.0, rotation: 0 },
    speed_bump_marking: { color: '#ffffff', widthMeters: 3.0, rotation: 0 },
    pedestrian_marking: { color: '#ffffff', widthMeters: 1.0, rotation: 0 },

    traffic_light: { color: '#000000', widthMeters: 2.0, rotation: 0 },
    yield_sign: { color: '#000000', widthMeters: 1.0, rotation: 0 },
    no_entry_sign: { color: '#000000', widthMeters: 1.0, rotation: 0 },
    stop_sign: { color: '#000000', widthMeters: 1.0, rotation: 0 },

    tree: { color: '#2e7d32', widthMeters: 10.0, rotation: 0 },
    planter: { color: '#000000', widthMeters: 1.5, rotation: 0 },

    bus_shelter: { color: '#000000', widthMeters: 4.0, rotation: 0 },
    bicycle_racks: { color: '#000000', widthMeters: 1.5, rotation: 0 },
    underground_bin: { color: '#000000', widthMeters: 1.7, rotation: 0 },
    bench: { color: '#000000', widthMeters: 1.5, rotation: 0 },
    bollard: { color: '#000000', widthMeters: 0.5, rotation: 0 },
    retractable_bollard: { color: '#000000', widthMeters: 1.0, rotation: 0 },

    bus: { color: '#000000', widthMeters: 12.0, rotation: 0 },
    car: { color: '#000000', widthMeters: 2.1, rotation: 0 },
};

export const SINGLE_POINT_TYPES: PointInfrastructureType[] = [
    'arrow_left',
    'arrow_forward',
    'arrow_right',
    'bus_label',
    'bicycle_logo',
    'speed_bump_marking',
    'pedestrian_marking',

    'traffic_light',
    'yield_sign',
    'no_entry_sign',
    'stop_sign',

    'tree',
    'planter',

    'bus_shelter',
    'bicycle_racks',
    'underground_bin',
    'bench',
    'bollard',
    'retractable_bollard',

    'bus',
    'car',
];

export type PointTheme =
    | 'markings'
    | 'signals'
    | 'vehicles'
    | 'street_furniture'
    | 'greenery';

export const POINT_THEMES: { id: PointTheme; label: string }[] = [
    { id: 'markings', label: 'Markings' },
    { id: 'signals', label: 'Signals' },
    { id: 'vehicles', label: 'Vehicles' },
    { id: 'street_furniture', label: 'Street Furniture' },
    { id: 'greenery', label: 'Greenery' },
];

export const POINT_TYPE_THEMES: Record<PointInfrastructureType, PointTheme> = {
    arrow_left: 'markings',
    arrow_forward: 'markings',
    arrow_right: 'markings',
    bus_label: 'markings',
    bicycle_logo: 'markings',
    speed_bump_marking: 'markings',
    pedestrian_marking: 'markings',

    traffic_light: 'signals',
    yield_sign: 'signals',
    no_entry_sign: 'signals',
    stop_sign: 'signals',

    tree: 'greenery',
    planter: 'greenery',

    bus_shelter: 'street_furniture',
    bicycle_racks: 'street_furniture',
    underground_bin: 'street_furniture',
    bench: 'street_furniture',
    bollard: 'street_furniture',
    retractable_bollard: 'street_furniture',

    bus: 'vehicles',
    car: 'vehicles',
};

export const HEX_COLOR_REGEX = /^#([0-9a-f]{6})$/i;
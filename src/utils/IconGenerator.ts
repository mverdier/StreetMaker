import { Map } from 'maplibre-gl';
import type {PointInfrastructureType} from "../config/infrastructure";

export const POINT_SVG_PATHS: Partial<Record<PointInfrastructureType, string>> = {
    arrow_left: '../resources/single_points/road_marking_left.svg',
    arrow_forward: '../resources/single_points/road_marking_forward.svg',
    arrow_right: '../resources/single_points/road_marking_right.svg',
    bicycle_logo: '../resources/single_points/bicycle_logo_svgrepo.svg',
    speed_bump_marking: '../resources/single_points/speed_bump_marking.svg',
    pedestrian_marking: '../resources/single_points/road_marking_pedestrian_svgrepo.svg',

    traffic_light: '../resources/single_points/traffic_light_wikimedia.svg',
    yield_sign: '../resources/single_points/yield_sign.svg',
    no_entry_sign: '../resources/single_points/no_entry_sign.svg',
    stop_sign: '../resources/single_points/stop_sign.svg',

    tree: '../resources/single_points/tree.svg',
    planter: '../resources/single_points/planter.svg',

    bus_shelter: '../resources/single_points/bus_shelter.svg',
    bicycle_racks: '../resources/single_points/bicycle_racks.svg',
    underground_bin: '../resources/single_points/underground_bin.svg',
    bench: '../resources/single_points/bench.svg',
    bollard: '../resources/single_points/bollard.svg',
    retractable_bollard: '../resources/single_points/retractable_bollard.svg',

    bus: '../resources/single_points/bus.svg',
    car: '../resources/single_points/car_top_svgrepo.svg',
};

const POINT_ICON_NAMES: Partial<Record<PointInfrastructureType, string>> = {
    arrow_left: 'arrow-left-icon',
    arrow_forward: 'arrow-forward-icon',
    arrow_right: 'arrow-right-icon',
    bicycle_logo: 'bicycle-logo-icon',
    speed_bump_marking: 'speed-bump-marking-icon',
    pedestrian_marking: 'pedestrian-marking-icon',

    traffic_light: 'traffic-light-icon',
    yield_sign: 'yield-sign-icon',
    no_entry_sign: 'no-entry-sign-icon',
    stop_sign: 'stop-sign-icon',

    tree: 'tree-icon',
    planter: 'planter-icon',

    bus_shelter: 'bus-shelter-icon',
    bicycle_racks: 'bicycle-racks-icon',
    underground_bin: 'underground-bin-icon',
    bench: 'bench-icon',
    bollard: 'bollard-icon',
    retractable_bollard: 'retractable-bollard-icon',

    bus: 'bus-icon',
    car: 'car-icon',
};

export function registerMapIcons(map: Map): void {

    for (const [type, path] of Object.entries(POINT_SVG_PATHS) as [PointInfrastructureType, string][]) {
        const iconName = POINT_ICON_NAMES[type];
        if (iconName) {
            registerSvgIcon(map, iconName, path);
        }
    }

    // Triangle marking pattern image
    const canvas = document.createElement('canvas');
    canvas.width = 34;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    if (ctx) {
        ctx.clearRect(0, 0, 34, 32);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(17, 2);
        ctx.lineTo(29, 30);
        ctx.lineTo(5, 30);
        ctx.closePath();
        ctx.fill();
        map.addImage('triangle-markings-pattern', ctx.getImageData(0, 0, 34, 32), { pixelRatio: 2 });
    }
}

function registerSvgIcon(map: Map, iconName: string, iconPath: string) {
    if (map.hasImage(iconName)) return;

    const img = new Image();
    img.src = iconPath;

    img.onload = () => {
        if (map.hasImage(iconName)) return;

        img.src = iconPath;

        img.onload = () => {
            if (map.hasImage(iconName)) return;
            map.addImage(iconName, img);
        };
    };
}
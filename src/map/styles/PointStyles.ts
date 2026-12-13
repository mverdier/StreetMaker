import type { AddLayerObject } from "maplibre-gl";

export function getNativePointLayerSpec(pxPerMeterZoom20: number): AddLayerObject {

    const isLargeSprite: any = [
        'any',
        ['==', ['get', 'infrastructureType'], 'traffic_light'],
        ['==', ['get', 'infrastructureType'], 'car'],
        ['==', ['get', 'infrastructureType'], 'tree'],
        ['==', ['get', 'infrastructureType'], 'bus'],
    ];

    const divisorExpr: any = [
        'case',
        ['==', ['get', 'infrastructureType'], 'arrow_left'], 240,
        ['==', ['get', 'infrastructureType'], 'arrow_forward'], 200,
        ['==', ['get', 'infrastructureType'], 'arrow_right'], 240,
        ['==', ['get', 'infrastructureType'], 'bicycle_logo'], 800,
        ['==', ['get', 'infrastructureType'], 'no_entry_sign'], 800,
        ['==', ['get', 'infrastructureType'], 'speed_bump_marking'], 300,
        ['==', ['get', 'infrastructureType'], 'pedestrian_marking'], 800,

        ['==', ['get', 'infrastructureType'], 'planter'], 160,

        ['==', ['get', 'infrastructureType'], 'yield_sign'], 200,
        ['==', ['get', 'infrastructureType'], 'stop_sign'], 200,
        ['==', ['get', 'infrastructureType'], 'bus_shelter'], 200,
        ['==', ['get', 'infrastructureType'], 'bicycle_racks'], 184,
        ['==', ['get', 'infrastructureType'], 'underground_bin'], 100,
        ['==', ['get', 'infrastructureType'], 'bench'], 200,
        ['==', ['get', 'infrastructureType'], 'bollard'], 80,
        ['==', ['get', 'infrastructureType'], 'retractable_bollard'], 80,

        ['==', ['get', 'infrastructureType'], 'bus'], 280,

        isLargeSprite, 330,
        32,
    ];

    const minScaleZoom10Expr: any = [
        'case',
        ['==', ['get', 'infrastructureType'], 'arrow_left'], 0.0002,
        ['==', ['get', 'infrastructureType'], 'arrow_forward'], 0.0002,
        ['==', ['get', 'infrastructureType'], 'arrow_right'], 0.0002,
        ['==', ['get', 'infrastructureType'], 'bicycle_logo'], 0.0002,
        ['==', ['get', 'infrastructureType'], 'speed_bump_marking'], 0.005,
        ['==', ['get', 'infrastructureType'], 'pedestrian_marking'], 0.0002,

        ['==', ['get', 'infrastructureType'], 'planter'], 0.005,

        ['==', ['get', 'infrastructureType'], 'yield_sign'], 0.005,
        ['==', ['get', 'infrastructureType'], 'no_entry_sign'], 0.001,
        ['==', ['get', 'infrastructureType'], 'stop_sign'], 0.005,

        ['==', ['get', 'infrastructureType'], 'bus_shelter'], 0.005,
        ['==', ['get', 'infrastructureType'], 'bicycle_racks'], 0.005,
        ['==', ['get', 'infrastructureType'], 'underground_bin'], 0.005,
        ['==', ['get', 'infrastructureType'], 'bench'], 0.005,
        ['==', ['get', 'infrastructureType'], 'bollard'], 0.005,
        ['==', ['get', 'infrastructureType'], 'retractable_bollard'], 0.005,

        ['==', ['get', 'infrastructureType'], 'bus'], 0.005,

        isLargeSprite, 0.005,
        0.05,
    ];

    const widthMetersExpr: any = ['coalesce', ['get', 'widthMeters'], 1.5];

    const scaleExpression = [
        'interpolate',
        ['exponential', 2],
        ['zoom'],
        10, [
            'max',
            minScaleZoom10Expr,
            [
                '/',
                ['/', ['*', widthMetersExpr, pxPerMeterZoom20], divisorExpr],
                Math.pow(2, 10),
            ],
        ],
        20, [
            '/',
            ['*', widthMetersExpr, pxPerMeterZoom20],
            divisorExpr,
        ],
        24, [
            '/',
            ['*', ['*', widthMetersExpr, pxPerMeterZoom20], 16],
            divisorExpr,
        ],
    ];

    const textSizeExpression = [
        'interpolate',
        ['exponential', 2],
        ['zoom'],
        10, [
            'min',
            255,
            ['max', 2, ['/', ['/', ['*', widthMetersExpr, pxPerMeterZoom20], 1.75], Math.pow(2, 10)]],
        ],
        20, [
            'min',
            255,
            ['/', ['*', widthMetersExpr, pxPerMeterZoom20], 1.75],
        ],
        24, [
            'min',
            255,
            ['/', ['*', ['*', widthMetersExpr, pxPerMeterZoom20], 16], 1.75],
        ],
    ];

    return {
        id: 'single-points-native-layer',
        type: 'symbol',
        source: 'single-points-source',
        layout: {
            // Icon properties
            'icon-image': [
                'case',
                ['==', ['get', 'infrastructureType'], 'arrow_left'], 'arrow-left-icon',
                ['==', ['get', 'infrastructureType'], 'arrow_forward'], 'arrow-forward-icon',
                ['==', ['get', 'infrastructureType'], 'arrow_right'], 'arrow-right-icon',
                ['==', ['get', 'infrastructureType'], 'bus_label'], '',
                ['==', ['get', 'infrastructureType'], 'bicycle_logo'], 'bicycle-logo-icon',
                ['==', ['get', 'infrastructureType'], 'speed_bump_marking'], 'speed-bump-marking-icon',
                ['==', ['get', 'infrastructureType'], 'pedestrian_marking'], 'pedestrian-marking-icon',

                ['==', ['get', 'infrastructureType'], 'traffic_light'], 'traffic-light-icon',
                ['==', ['get', 'infrastructureType'], 'yield_sign'], 'yield-sign-icon',
                ['==', ['get', 'infrastructureType'], 'no_entry_sign'], 'no-entry-sign-icon',
                ['==', ['get', 'infrastructureType'], 'stop_sign'], 'stop-sign-icon',

                ['==', ['get', 'infrastructureType'], 'tree'], 'tree-icon',
                ['==', ['get', 'infrastructureType'], 'planter'], 'planter-icon',

                ['==', ['get', 'infrastructureType'], 'bus_shelter'], 'bus-shelter-icon',
                ['==', ['get', 'infrastructureType'], 'bicycle_racks'], 'bicycle-racks-icon',
                ['==', ['get', 'infrastructureType'], 'underground_bin'], 'underground-bin-icon',
                ['==', ['get', 'infrastructureType'], 'bench'], 'bench-icon',
                ['==', ['get', 'infrastructureType'], 'bollard'], 'bollard-icon',
                ['==', ['get', 'infrastructureType'], 'retractable_bollard'], 'retractable-bollard-icon',

                ['==', ['get', 'infrastructureType'], 'bus'], 'bus-icon',
                ['==', ['get', 'infrastructureType'], 'car'], 'car-icon',
                ['coalesce', ['get', 'iconName'], ''],
            ],
            'icon-size': scaleExpression as any,
            'icon-rotate': ['coalesce', ['get', 'rotation'], 0],
            'icon-rotation-alignment': 'map',
            'icon-allow-overlap': true,
            'icon-optional': true,

            // Text properties for text labels (like bus labels)
            'text-field': [
                'case',
                ['==', ['get', 'infrastructureType'], 'bus_label'], 'BUS',
                '',
            ],
            'text-font': ['Open Sans Semibold'],
            'text-size': textSizeExpression as any,
            'text-rotate': ['coalesce', ['get', 'rotation'], 0],
            'text-rotation-alignment': 'map',
            'text-allow-overlap': true,
            'text-anchor': 'center',
            'text-optional': true,
        },
        paint: {
            'icon-color': '#ffffff',
            'icon-opacity': 1,
            'text-color': '#ffffff',
            'text-opacity': 1,
        },
    };
}
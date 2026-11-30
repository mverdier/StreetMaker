import type { AddLayerObject } from "maplibre-gl";

export function getNativePointLayerSpec(pxPerMeterZoom20: number): AddLayerObject {
    const isArrow: any = [
        'any',
        ['==', ['get', 'infrastructureType'], 'arrow_left'],
        ['==', ['get', 'infrastructureType'], 'arrow_forward'],
        ['==', ['get', 'infrastructureType'], 'arrow_right'],
    ];

    const isLargeSprite: any = [
        'any',
        ['==', ['get', 'infrastructureType'], 'traffic_light'],
        ['==', ['get', 'infrastructureType'], 'car'],
        ['==', ['get', 'infrastructureType'], 'tree'],
        ['==', ['get', 'infrastructureType'], 'bus'],
    ];

    const divisorExpr: any = [
        'case',
        ['==', ['get', 'infrastructureType'], 'bus_shelter'], 200,
        ['==', ['get', 'infrastructureType'], 'bus'], 280,
        isArrow, 330,
        isLargeSprite, 330,
        32,
    ];

    const minScaleZoom10Expr: any = [
        'case',
        ['==', ['get', 'infrastructureType'], 'bus_shelter'], 0.005,
        ['==', ['get', 'infrastructureType'], 'bus'], 0.005,
        isArrow, 0.005,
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
                ['==', ['get', 'infrastructureType'], 'bus_label'], '',
                ['==', ['get', 'infrastructureType'], 'traffic_light'], 'traffic-light-icon',
                ['==', ['get', 'infrastructureType'], 'car'], 'car-icon',
                ['==', ['get', 'infrastructureType'], 'tree'], 'tree-icon',
                ['==', ['get', 'infrastructureType'], 'bus_shelter'], 'bus-shelter-icon',
                ['==', ['get', 'infrastructureType'], 'bus'], 'bus-icon',
                ['==', ['get', 'infrastructureType'], 'arrow_forward'], 'arrow-forward-icon',
                ['==', ['get', 'infrastructureType'], 'arrow_left'], 'arrow-left-icon',
                ['==', ['get', 'infrastructureType'], 'arrow_right'], 'arrow-right-icon',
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
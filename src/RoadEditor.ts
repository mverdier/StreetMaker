import {Map, NavigationControl, setWorkerUrl, type IControl, GeoJSONSource} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import MapboxDraw from '@mapbox/mapbox-gl-draw';

import {
    type LineInfrastructureType, type PointInfrastructureType,
    POLYGON_INFRASTRUCTURE_SPECS, type PolygonInfrastructureType
} from './config/infrastructure';
import { LINE_INFRASTRUCTURE_SPECS, HEX_COLOR_REGEX } from './config/infrastructure';

import {
    getMetersPerPixelAtZoom, getMeterLineWidthExpression, getGeoJSONBounds,
} from './utils/GeoMath';
import {
    getNativeRoadLayerSpec,
    getNativeRoadCenterlineLayerSpec,
    getRoadStyles,
    getExtensionHandleLayers,
    getNativePolygonLayerSpec,
    getNativePedestrianCrossingLayerSpec,
    getNativeSquareMarkingsLayerSpec,
    getNativeContinuousLineLayerSpec,
    getNativeTriangleMarkingsLayerSpec,
    getNativePointLayerSpec,
    getNativeDashedLineLayerSpec,
    getNativeSingleTramRailLeftLayerSpec,
    getNativeSingleTramRailRightLayerSpec,
    getNativeDoubleTramRailsLayerSpec
} from './map/RoadStyles';
import { ExtensionHandleManager } from './map/ExtensionHandleManager';
import { MeasureTool } from './map/MeasureTool';
import { SplitTool } from './map/SplitTool';
import {
    DEFAULT_MAP_CENTER,
    DEFAULT_MAP_ZOOM,
    GOOGLE_BASE_LAYERS,
    GOOGLE_BASE_SOURCES,
    GOOGLE_SATELLITE_STYLE
} from "./map/styles/MapStyle";
import {registerMapIcons} from "./utils/IconGenerator";
import {
    setupFileImportExport,
    saveProjectToLocalStorage,
    loadSavedProject,
    clearSavedProject,
    loadExportFromServer,
    getClientSessionId
} from "./utils/FileExportManager";
import {setupKeybindings} from "./utils/Keybindings";
import {PanelManager} from "./ui/PanelManager";
import type { VertexOverrideEntry } from "./ui/InspectorPanel";
import {processGeometryFeatures} from "./utils/GeometryProcessor";
import { RectangleSelectTool } from './map/RectangleSelectTool';
import { HistoryManager } from './utils/HistoryManager';
import {
    getRectSelectBoxLayerSpec, getRectSelectBoxSourceSpec,
    getRectSelectVerticesLayerSpec,
    getRectSelectVerticesSourceSpec, getSnapIndicatorLayerSpec, getSnapIndicatorSourceSpec, RECT_SELECT_BOX_SOURCE_ID,
    RECT_SELECT_VERTICES_SOURCE_ID, SNAP_INDICATOR_SOURCE_ID
} from "./map/styles/ToolStyles";
import {WelcomeModal} from "./ui/WelcomeModal";
import {logVisit} from "./utils/VisitorData";

import {
    getLineDefaultsForType, getPointDefaultsForType, getPolygonDefaultsForType,
    loadInfraOverrides,
    saveInfraOverrides,
    type StoredInfraOverrides,
} from './config/UserDefaults';
import {GuidedTour} from "./ui/GuidedTour";
import {
    reverseVertexOverrides,
    remapVertexOverridesByCoordinates,
} from './utils/VertexOverrides';

export type { LineInfrastructureType };
export { LINE_INFRASTRUCTURE_SPECS };

const ALL_ROAD_LINE_LAYERS = [
    'roads-native-layer',
    'roads-native-centerline-layer',
    'roads-native-crossing-layer',
    'roads-native-square-markings-layer',
    'roads-native-continuous-line-layer',
    'roads-native-markings-triangle-layer',
    'roads-native-dashed-line-layer',
    'roads-native-single-tram-rail-left-layer',
    'roads-native-single-tram-rail-right-layer',
    'roads-native-double-tram-rail-0',
    'roads-native-double-tram-rail-1',
    'roads-native-double-tram-rail-2',
    'roads-native-double-tram-rail-3',
] as const;

const WELCOME_SEEN_KEY = 'road_editor_welcome_seen';

type LastConfig =
    | {
    kind: 'line';
    type: LineInfrastructureType;
    color: string;
    widthMeters: number;
    isDouble: boolean;
    smooth: boolean;
}
    | {
    kind: 'polygon';
    type: PolygonInfrastructureType;
    color: string;
    smooth: boolean;
}
    | {
    kind: 'point';
    type: PointInfrastructureType;
    color: string;
    widthMeters: number;
    rotation: number;
};

setWorkerUrl(maplibreWorkerUrl);

class RoadEditor {
    private map: Map;
    private draw: MapboxDraw;
    private pxPerMeterZoom20: number = 3.2;
    private extensionHandleManager!: ExtensionHandleManager;
    private polygonSmoothingEnabled: boolean = true;
    private measureTool!: MeasureTool;
    private splitTool!: SplitTool;
    private rectSelectTool!: RectangleSelectTool;
    private panelManager!: PanelManager;

    private selectedFeatureId: string | null = null;
    private previousFeaturesById = new globalThis.Map<string, GeoJSON.Feature>();
    private activeLineinfrastructureType: LineInfrastructureType = 'bicycle_path';

    private activeConfig: {
        infrastructureType: LineInfrastructureType;
        color: string;
        widthMeters: number;
        isDouble: boolean;
        smooth: boolean;
        zIndex: number;
    } = {
        infrastructureType: 'bicycle_path',
        color: LINE_INFRASTRUCTURE_SPECS.bicycle_path.color,
        widthMeters: LINE_INFRASTRUCTURE_SPECS.bicycle_path.widthMeters,
        isDouble: false,
        smooth: true,
        zIndex: 50,
    };

    private activePolygonConfig: {
        infrastructureType: PolygonInfrastructureType;
        color: string;
        smooth: boolean;
        zIndex: number;
    } = {
        infrastructureType: 'sidewalk',
        color: POLYGON_INFRASTRUCTURE_SPECS.sidewalk.color,
        smooth: true,
        zIndex: 50,
    };

    private activeSinglePointConfig = {
        infrastructureType: 'arrow_forward' as PointInfrastructureType,
        color: '#ffffff',
        widthMeters: 1.0,
        rotation: 0,
        iconName: 'arrow-forward-icon',
    };

    private history = new HistoryManager<GeoJSON.FeatureCollection>();
    private lastConfig: LastConfig | null = null;
    private infraOverrides: StoredInfraOverrides = loadInfraOverrides();
    private guidedTour!: GuidedTour;
    private saveTimeout: ReturnType<typeof setTimeout> | null = null;

    constructor(containerId: string) {
        this.map = new Map({
            container: containerId,
            style: GOOGLE_SATELLITE_STYLE,
            center: DEFAULT_MAP_CENTER,
            zoom: DEFAULT_MAP_ZOOM,
            dragRotate: false,
            doubleClickZoom: false,
        });

        const currentLat = DEFAULT_MAP_CENTER[1];
        this.pxPerMeterZoom20 = 1 / getMetersPerPixelAtZoom(20, currentLat, 512);

        this.draw = new MapboxDraw({
            displayControlsDefault: false,
            defaultMode: 'simple_select',
            styles: getRoadStyles(this.activeLineinfrastructureType, this.pxPerMeterZoom20),
        });

        this.init();
    }

    private setupMapSourcesAndLayers(): void {
        this.setupSources();
        this.setupBaseMapLayers();
        this.setupDrawIntegration();
        this.setupCoreLayers();
        this.setupOverlayLayers();
        this.setupToolOverlays();
    }

    private setupSources(): void {
        for (const [id, sourceSpec] of Object.entries(GOOGLE_BASE_SOURCES)) {
            this.map.addSource(id, sourceSpec);
        }

        this.map.addSource('polygons-source', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        this.map.addSource('roads-source', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        this.map.addSource('extension-handles-source', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        this.map.addSource('single-points-source', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    }

    private setupBaseMapLayers(): void {
        GOOGLE_BASE_LAYERS.forEach(layer => {
            this.map.addLayer(layer);
        });
    }

    public setBaseMapType(type: 'satellite' | 'hybrid'): void {
        if (!this.map.getLayer('google-satellite-layer') || !this.map.getLayer('google-hybrid-layer')) return;

        if (type === 'satellite') {
            this.map.setLayoutProperty('google-satellite-layer', 'visibility', 'visible');
            this.map.setLayoutProperty('google-hybrid-layer', 'visibility', 'none');
        } else {
            this.map.setLayoutProperty('google-satellite-layer', 'visibility', 'none');
            this.map.setLayoutProperty('google-hybrid-layer', 'visibility', 'visible');
        }
    }

    private setupDrawIntegration(): void {
        getExtensionHandleLayers().forEach(layer => this.map.addLayer(layer));

        const currentStyle = this.map.getStyle();
        if (currentStyle && currentStyle.layers) {
            currentStyle.layers.forEach((layer) => {
                if (layer.id.startsWith('gl-draw-')) {
                    if (this.map.getLayer(layer.id)) {
                        this.map.removeLayer(layer.id);
                    }
                }
            });

            registerMapIcons(this.map);

            this.map.addControl(new NavigationControl());
            this.map.addControl(this.draw as unknown as IControl, 'top-left');
        }
    }

    private setupCoreLayers(): void {
        this.map.addLayer(getNativePolygonLayerSpec());

        this.map.addLayer(getNativeRoadLayerSpec(this.pxPerMeterZoom20));
        this.map.addLayer(getNativeRoadCenterlineLayerSpec(this.pxPerMeterZoom20));
    }

    private setupOverlayLayers(): void {
        if (!this.map.getLayer('roads-native-crossing-layer')) {
            this.map.addLayer(getNativePedestrianCrossingLayerSpec(this.pxPerMeterZoom20));
        }
        if (!this.map.getLayer('roads-native-square-markings-layer')) {
            this.map.addLayer(getNativeSquareMarkingsLayerSpec(this.pxPerMeterZoom20));
        }
        if (!this.map.getLayer('roads-native-continuous-line-layer')) {
            this.map.addLayer(getNativeContinuousLineLayerSpec(this.pxPerMeterZoom20));
        }
        if (!this.map.getLayer('roads-native-markings-triangle-layer')) {
            this.map.addLayer(getNativeTriangleMarkingsLayerSpec(this.pxPerMeterZoom20));
        }
        if (!this.map.getLayer('roads-native-dashed-line-layer')) {
            this.map.addLayer(getNativeDashedLineLayerSpec(this.pxPerMeterZoom20));
        }

        if (!this.map.getLayer('roads-native-single-tram-rail-left-layer')) {
            this.map.addLayer(getNativeSingleTramRailLeftLayerSpec(this.pxPerMeterZoom20));
            this.map.addLayer(getNativeSingleTramRailRightLayerSpec(this.pxPerMeterZoom20));
        }

        if (!this.map.getLayer('roads-native-double-tram-rail-0')) {
            getNativeDoubleTramRailsLayerSpec(this.pxPerMeterZoom20).forEach(railLayer => {
                this.map.addLayer(railLayer);
            });
        }

        this.map.addLayer(getNativePointLayerSpec(this.pxPerMeterZoom20));
    }

    private setupToolOverlays(): void {
        if (!this.map.getSource(SNAP_INDICATOR_SOURCE_ID)) {
            this.map.addSource(SNAP_INDICATOR_SOURCE_ID, getSnapIndicatorSourceSpec());
            this.map.addLayer(getSnapIndicatorLayerSpec());
        }

        if (!this.map.getSource(RECT_SELECT_BOX_SOURCE_ID)) {
            this.map.addSource(RECT_SELECT_BOX_SOURCE_ID, getRectSelectBoxSourceSpec());
            this.map.addLayer(getRectSelectBoxLayerSpec());
        }

        if (!this.map.getSource(RECT_SELECT_VERTICES_SOURCE_ID)) {
            this.map.addSource(RECT_SELECT_VERTICES_SOURCE_ID, getRectSelectVerticesSourceSpec());
            this.map.addLayer(getRectSelectVerticesLayerSpec());
        }
    }

    private setupDrawEventHandlers(): void {
        this.map.on('click', () => {
            if (this.panelManager && this.panelManager.confirmOpenPanel()) {
                return;
            }
        });
        this.map.on('draw.create' as any, (e: any) => {
            this.handleCreate(e);
            this.extensionHandleManager.updateHandles();
            this.recordHistory('Create');
        });
        this.map.on('draw.update' as any, (_e: any) => {
            this.handleUpdate(_e);
            this.handleGeometryChange();
            this.extensionHandleManager.updateHandles();
            this.recordHistory('Edit');
        });
        this.map.on('draw.delete' as any, (_e: any) => {
            this.handleGeometryChange();
            this.extensionHandleManager.updateHandles();
            this.recordHistory('Delete');
        });
        this.map.on('draw.render' as any, () => {
            this.handleGeometryChange();
            this.syncSelectedVertexForInspector();
        });
        this.map.on('draw.modechange' as any, (e: { mode: string }) => {
            this.measureTool.deactivate();
            this.splitTool.deactivate();
            this.rectSelectTool.deactivate();
            this.handleModeChange(e);

            if (e.mode === 'direct_select') {
                this.syncSelectedVertexForInspector();
            } else {
                this.panelManager?.inspectorPanel.setSelectedVertex(null);
            }
        });

        this.map.on('draw.selectionchange' as any, (e: { features: GeoJSON.Feature[] }) => {
            if (e.features && e.features.length > 0) {
                const selected = e.features[0];
                const props = selected.properties || {};
                const color = props.color || LINE_INFRASTRUCTURE_SPECS.bicycle_path.color;
                const widthMeters = props.widthMeters || LINE_INFRASTRUCTURE_SPECS.bicycle_path.widthMeters;

                this.updateActiveLayerPaint(color, widthMeters);

                if (selected.id) {
                    this.selectedFeatureId = selected.id.toString();
                    this.panelManager.inspectorPanel.open(selected);
                    this.syncSelectedVertexForInspector(selected);
                }
            } else {
                const spec = LINE_INFRASTRUCTURE_SPECS[this.activeLineinfrastructureType];
                this.updateActiveLayerPaint(spec.color, spec.widthMeters);
                this.selectedFeatureId = null;
                this.panelManager.inspectorPanel.close();
            }
            this.extensionHandleManager.setSelectedFeatureId(this.selectedFeatureId);
        });

        this.map.on('moveend', () => {
            this.updateScaleForCurrentCenter();
        });

        this.map.on('zoomend', () => {
            this.updateScaleForCurrentCenter();
        });

        const canvas = this.map.getCanvas();

        canvas.addEventListener('mousedown', (e: MouseEvent) => {
            if (e.button === 2) {
                const currentMode = this.draw.getMode();
                if (currentMode && currentMode.startsWith('draw_')) {
                    e.stopPropagation();
                    e.preventDefault();
                    this.stopDrawing();
                }
            }
        }, { capture: true });

        canvas.addEventListener('contextmenu', (e: MouseEvent) => {
            const currentMode = this.draw.getMode();
            if (currentMode && currentMode.startsWith('draw_')) {
                e.stopPropagation();
                e.preventDefault();
            }
        }, { capture: true });
    }

    private init(): void {
        const currentLat = DEFAULT_MAP_CENTER[1];
        this.pxPerMeterZoom20 = 1 / getMetersPerPixelAtZoom(20, currentLat, 512);

        this.map.on('load', () => {
            this.setupMapSourcesAndLayers();

            this.initExtensionHandleManager();

            this.setupPanels();
            this.setupFileImportExport();
            this.setupAutoSave();
            this.bindHistoryControls();

            this.measureTool = new MeasureTool(this.map);
            this.splitTool = new SplitTool({
                map: this.map,
                draw: this.draw,
                onGeometryChange: () => this.handleGeometryChange(),
                onUpdateHandles: () => this.extensionHandleManager.updateHandles(),
                showSnapIndicator: (coord) => this.showSnapIndicator(coord),
                clearSnapIndicator: () => this.clearSnapIndicator(),
            });
            this.setupGuidedTour();
            const welcomeModal = new WelcomeModal({ onStartTour: () => this.guidedTour.start() });
            if (!localStorage.getItem(WELCOME_SEEN_KEY)) {
                welcomeModal.open();
                localStorage.setItem(WELCOME_SEEN_KEY, 'true');
            } else {
                welcomeModal.close();
            }

            const sessionId = getClientSessionId();
            void logVisit(sessionId ? { clientSessionId: sessionId } : {});

            this.bindSplitButton();
            this.bindMeasureButton();
            this.bindShowWelcomeButton();
            this.bindClearAutosaveButton();
            this.bindRepeatConfigButton();

            this.setupDrawEventHandlers();
            this.setupKeybindings();

            this.rectSelectTool = new RectangleSelectTool({
                map: this.map,
                draw: this.draw,
                onGeometryChange: () => this.handleGeometryChange(),
                onUpdateHandles: () => this.extensionHandleManager.updateHandles(),
                onHideHandles: () => this.extensionHandleManager.hideHandles(),
                onCommitChange: (label) => this.recordHistory(label ?? 'Move vertices'),
            });
            this.bindRectSelectButton();

            this.loadSavedProject();
        });

        (window as unknown as { loadServerExport?: (relativePath: string) => Promise<void> }).loadServerExport =
            (relativePath: string) => this.loadServerExport(relativePath);
    }

    private initExtensionHandleManager(): void {
        this.extensionHandleManager = new ExtensionHandleManager({
            map: this.map,
            draw: this.draw,
            onExtend: (featureIdToExtend, handleType, _targetCoord) => {
                this.handleLineExtension(featureIdToExtend, handleType);
            }
        });
    }

    private applyPropertiesToActiveFeatures(properties: Record<string, any>): void {
        const allFeatures = this.draw.getAll();
        allFeatures.features.forEach((feature: any) => {
            if (feature.properties && feature.properties.active === 'true' && feature.id) {
                for (const [key, val] of Object.entries(properties)) {
                    this.draw.setFeatureProperty(feature.id, key, val);
                }
            }
        });
    }

    private bindClearAutosaveButton(): void {
        const btnClear = document.getElementById('btn-clear-autosave');
        btnClear?.addEventListener('click', () => {
            const confirmed = window.confirm(
                'Clear auto-saved data and remove all currently drawn features from the map?\n\n' +
                'Considering exporting your project first, this cannot be undone.'
            );
            if (!confirmed) return;

            clearSavedProject();

            this.draw.deleteAll();
            this.selectedFeatureId = null;
            this.panelManager?.inspectorPanel.close();
            this.extensionHandleManager?.hideHandles();
            this.handleGeometryChange();
            this.closeEverything();
        });
    }

    private bindRepeatConfigButton(): void {
        this.syncRepeatConfigButton();
        const btnRepeat = document.getElementById('btn-repeat-config');
        btnRepeat?.addEventListener('click', () => {
            this.repeatLastDrawConfig();
        });
    }

    private bindShowWelcomeButton(): void {
        const btnShowWelcome = document.getElementById('btn-show-welcome');
        btnShowWelcome?.addEventListener('click', () => {
            this.closeEverything();
            this.openWelcomeModal();
        });
    }

    private bindSplitButton(): void {
        const btnSplit = document.getElementById('btn-split');
        btnSplit?.addEventListener('click', () => {
            this.closeEverything();
            this.splitTool.toggle();
        });
    }

    private bindMeasureButton(): void {
        const btnMeasure = document.getElementById('btn-measure');
        btnMeasure?.addEventListener('click', () => {
            this.closeEverything();
            this.measureTool.toggle();
        });
    }

    private bindRectSelectButton(): void {
        const btnRect = document.getElementById('btn-rect-select');
        btnRect?.addEventListener('click', () => {
            this.closeEverything();
            this.rectSelectTool.toggle();
        });
    }

    public openWelcomeModal(): void {
        const welcomeModal = new WelcomeModal();
        welcomeModal.open();
    }

    private loadSavedProject(): void {
        loadSavedProject({
            deactivateMeasureTool: () => this.measureTool.deactivate(),
            getDrawData: () => this.draw.getAll(),
            setDrawData: (geojson) => this.draw.set(geojson),
            handleGeometryChange: () => this.handleGeometryChange(),
            fitMapToGeoJSON: (geojson) => this.fitMapToGeoJSON(geojson, false),
            onLoaded: () => this.resetHistoryBaseline('Initial'),
        });
    }

    private setupFileImportExport(): void {
        setupFileImportExport({
            deactivateMeasureTool: () => this.measureTool.deactivate(),
            getDrawData: () => this.draw.getAll() as GeoJSON.FeatureCollection,
            setDrawData: (geojson) => this.draw.set(geojson),
            handleGeometryChange: () => this.handleGeometryChange(),
            fitMapToGeoJSON: (geojson) => this.fitMapToGeoJSON(geojson, true),
            onProjectLoaded: (label) => this.recordHistory(label ?? 'Load project'),
        });
    }

    private setupPanels(): void {
        this.panelManager = new PanelManager({
            onStartDrawingLine: (type, color, widthMeters, isDouble, smooth) =>
                this.startDrawingWithConfig(type, color, widthMeters, isDouble, smooth),
            onStartDrawingPolygon: (type, color, smooth) =>
                this.startDrawingPolygonWithConfig(type, color, smooth),
            onStartDrawingPoint: (type, color, widthMeters, rotation) =>
                this.startDrawingSinglePointWithConfig(type, color, widthMeters, rotation),
            onTogglePolygonSmoothing: (enabled) => {
                this.polygonSmoothingEnabled = enabled;
                this.handleGeometryChange();
            },
            onToggleLabels: (enabled) => {
                this.setBaseMapType(enabled ? 'hybrid' : 'satellite');
            },
            onUpdateFeatureProperty: (key, value) => this.updateSelectedFeatureProperty(key, value),
            onMoveFeatureOrder: (direction) => this.moveSelectedFeatureZOrder(direction),
            onDeleteFeature: () => {
                if (this.selectedFeatureId) {
                    this.draw.delete(this.selectedFeatureId);
                    this.selectedFeatureId = null;
                    this.panelManager.inspectorPanel.close();
                    this.extensionHandleManager.updateHandles();
                    this.recordHistory('Delete feature');
                    this.handleGeometryChange();
                }
            },
            onCloseInspector: () => {
                this.draw.changeMode('simple_select');
                this.selectedFeatureId = null;
                this.panelManager.inspectorPanel.close();
            },
            onGlobalOpacityChange: (opacity) => this.setGlobalOverlayOpacity(opacity),
            closeEverything: () => this.closeEverything(),
            getLineTypeDefaults: (type) => this.getLineTypeDefaults(type),
            getPolygonTypeDefaults: (type) => this.getPolygonTypeDefaults(type),
            getPointTypeDefaults: (type) => this.getPointTypeDefaults(type),
            onUpdateVertexOverride: (vertexIndex, patch) => this.updateSelectedVertexOverride(vertexIndex, patch),
            onClearVertexOverrides: (vertexIndex) => this.clearSelectedVertexOverrides(vertexIndex),
        });
    }

    private setDrawingCursorActive(active: boolean): void {
        const container = this.map.getContainer();
        if (active) {
            container.classList.add('drawing-mode');
        } else {
            container.classList.remove('drawing-mode');
        }
    }

    private updateSelectedFeatureProperty(key: string, value: any): void {
        if (!this.selectedFeatureId || value === null || value === undefined || value === '') return;

        const existingFeature = this.draw.get(this.selectedFeatureId);
        if (!existingFeature) return;

        this.draw.setFeatureProperty(this.selectedFeatureId, key, value);

        const currentId = this.selectedFeatureId;
        this.draw.changeMode('simple_select', { featureIds: [currentId] });

        const updatedFeature = this.draw.get(currentId);
        if (updatedFeature) {
            this.draw.add(updatedFeature);
            const props = updatedFeature.properties || {};
            this.updateActiveLayerPaint(props.color, props.widthMeters);
        }

        this.recordHistory('Update property');
        this.handleGeometryChange();
    }

    private updateActiveLayerPaint(color: string, widthMeters: number): void {
        const widthExpr = getMeterLineWidthExpression(widthMeters);
        const cappedCenterwidth = Math.min(Math.max(widthMeters * 0.1, 0.1), 0.5);
        const centerlineWidthExpr = getMeterLineWidthExpression(cappedCenterwidth);

        ['gl-draw-line-active.hot', 'gl-draw-line-active.cold'].forEach((layerId) => {
            if (this.map.getLayer(layerId)) {
                if (typeof color === 'string' && color.trim().length > 0 && HEX_COLOR_REGEX.test(color)) {
                    this.map.setPaintProperty(layerId, 'line-color', color);
                }
                this.map.setPaintProperty(layerId, 'line-width', widthExpr as any);
            }
        });

        ['gl-draw-line-active-centerline.hot', 'gl-draw-line-active-centerline.cold'].forEach((layerId) => {
            if (this.map.getLayer(layerId)) {
                this.map.setPaintProperty(layerId, 'line-width', centerlineWidthExpr as any);
            }
        });
    }

    private syncRepeatConfigButton(): void {
        const btnRepeat = document.getElementById('btn-repeat-config') as HTMLButtonElement | null;
        if (!btnRepeat) return;

        const hasConfig = this.lastConfig !== null;
        btnRepeat.disabled = !hasConfig;
        btnRepeat.style.display = hasConfig ? '' : 'none';
    }

    public repeatLastDrawConfig(): void {
        if (!this.lastConfig) return;

        const startNextDrawing = () => {
            if (!this.lastConfig) return;

            if (this.lastConfig.kind === 'line') {
                this.startDrawingWithConfig(
                    this.lastConfig.type,
                    this.lastConfig.color,
                    this.lastConfig.widthMeters,
                    this.lastConfig.isDouble,
                    this.lastConfig.smooth
                );
            } else if (this.lastConfig.kind === 'polygon') {
                this.startDrawingPolygonWithConfig(
                    this.lastConfig.type,
                    this.lastConfig.color,
                    this.lastConfig.smooth
                );
            } else if (this.lastConfig.kind === 'point') {
                this.startDrawingSinglePointWithConfig(
                    this.lastConfig.type,
                    this.lastConfig.color,
                    this.lastConfig.widthMeters,
                    this.lastConfig.rotation
                );
            }
        };

        const currentMode = this.draw.getMode();
        if (currentMode.startsWith('draw_')) {
            this.draw.changeMode('simple_select');
            setTimeout(startNextDrawing, 0);
        } else {
            startNextDrawing();
        }
    }

    public startDrawingSinglePointWithConfig(
        type: PointInfrastructureType,
        color: string,
        widthMeters: number,
        rotation: number
    ): void {
        this.lastConfig = { kind: 'point', type, color, widthMeters, rotation };
        this.syncRepeatConfigButton();
        this.infraOverrides.points[type] = { color, widthMeters, rotation };
        saveInfraOverrides(this.infraOverrides);

        this.setDrawingCursorActive(true);

        let iconName = '';
        if (type === 'arrow_left') {
            iconName = 'arrow-left-icon';
        } else if (type === 'arrow_right') {
            iconName = 'arrow-right-icon';
        } else if (type === 'arrow_forward') {
            iconName = 'arrow-forward-icon';
        }

        this.activeSinglePointConfig = {
            infrastructureType: type,
            color,
            widthMeters,
            rotation,
            iconName
        };

        this.draw.changeMode('draw_point');

        this.applyPropertiesToActiveFeatures({
            infrastructureType: type,
            color,
            widthMeters,
            iconName,
            rotation,
            zIndex: 50,
        });
    }

    public startDrawingWithConfig(type: LineInfrastructureType, color: string, widthMeters: number, isDouble: boolean, smooth: boolean): void {
        this.lastConfig = { kind: 'line', type, color, widthMeters, isDouble, smooth };
        this.syncRepeatConfigButton();
        this.infraOverrides.lines[type] = { color, widthMeters, isDouble, smooth };
        saveInfraOverrides(this.infraOverrides);

        this.setDrawingCursorActive(true);

        this.activeConfig = { infrastructureType: type, color, widthMeters, isDouble, smooth, zIndex: 50 };
        this.updateActiveLayerPaint(color, widthMeters);
        this.draw.changeMode('draw_line_string');
        this.guidedTour?.advanceFrom('create-line-panel');

        this.applyPropertiesToActiveFeatures({
            infrastructureType: type,
            color,
            widthMeters,
            isDouble,
            smooth,
            zIndex: 50,
        });
    }

    public startDrawingPolygonWithConfig(type: PolygonInfrastructureType, color: string, smooth: boolean): void {
        this.lastConfig = { kind: 'polygon', type, color, smooth };
        this.syncRepeatConfigButton();
        this.infraOverrides.polygons[type] = { color, smooth };
        saveInfraOverrides(this.infraOverrides);

        this.setDrawingCursorActive(true);

        this.activePolygonConfig = { infrastructureType: type, color, smooth, zIndex: 50 };
        this.draw.changeMode('draw_polygon');

        this.applyPropertiesToActiveFeatures({
            infrastructureType: type,
            color,
            smooth,
            fillOpacity: 1,
            zIndex: 50,
        });
    }

    public stopDrawing(): void {
        this.draw.changeMode('simple_select');
        this.setDrawingCursorActive(false);
    }

    private handleModeChange(e: { mode: string }): void {
        console.log('Active Draw Mode:', e.mode);

        if (e.mode === 'draw_line_string') {
            this.applyPropertiesToActiveFeatures({
                infrastructureType: this.activeConfig.infrastructureType,
                color: this.activeConfig.color,
                widthMeters: this.activeConfig.widthMeters,
                isDouble: this.activeConfig.isDouble,
                smooth: this.activeConfig.smooth,
            });
        }

        if (e.mode === 'draw_polygon') {
            this.applyPropertiesToActiveFeatures({
                infrastructureType: this.activePolygonConfig.infrastructureType,
                color: this.activePolygonConfig.color,
                smooth: this.activePolygonConfig.smooth,
                fillOpacity: 1,
            });
        }

        if (e.mode === 'simple_select') {
            const allFeatures = this.draw.getAll();
            let needsUpdate = false;

            allFeatures.features.forEach((feature) => {
                if (feature.id && feature.properties?.extendingEnd) {
                    const extendingEnd = feature.properties.extendingEnd;

                    if (extendingEnd === 'start' && feature.geometry.type === 'LineString') {
                        feature.geometry.coordinates.reverse();
                        const reversedOverrides = reverseVertexOverrides(
                            feature.properties.vertexOverrides,
                            feature.geometry.coordinates.length
                        );
                        if (reversedOverrides) {
                            feature.properties.vertexOverrides = reversedOverrides;
                        } else {
                            delete feature.properties.vertexOverrides;
                        }
                    }

                    delete feature.properties.extendingEnd;
                    this.draw.add(feature);
                    needsUpdate = true;
                }
            });

            if (needsUpdate) {
                this.handleGeometryChange();
            }
        }
    }

    private handleCreate(e: { features: GeoJSON.Feature[] }): void {
        if (!e.features || e.features.length === 0) return;

        let createdId: string | null = null;

        e.features.forEach((feature) => {
            if (feature.id && feature.geometry) {
                const id = feature.id.toString();
                createdId = id;

                this.initializeFeatureProperties(id, feature.geometry.type);
            }
        });

        this.handleGeometryChange();

        if (createdId) {
            const targetId = createdId;
            setTimeout(() => {
                this.draw.changeMode('simple_select', { featureIds: [targetId] });

                this.selectedFeatureId = targetId;
                const fullFeature = this.draw.get(targetId);

                if (fullFeature) {
                    const props = fullFeature.properties || {};
                    this.updateActiveLayerPaint(props.color, props.widthMeters);

                    this.panelManager.inspectorPanel.open(fullFeature);
                    this.extensionHandleManager.setSelectedFeatureId(this.selectedFeatureId);
                    this.extensionHandleManager.updateHandles();
                }
            }, 0);
        }
    }

    private handleUpdate(e: {features: GeoJSON.Feature[] }): void {
        if (Array.isArray(e?.features)) {
            for (const updated of e.features) {
                if (!updated.id || !updated.properties?.vertexOverrides) continue;
                const prev = this.previousFeaturesById.get(String(updated.id));
                if (!prev?.geometry) continue;

                if (
                    prev.geometry.type === 'LineString' &&
                    updated.geometry?.type === 'LineString' &&
                    prev.geometry.coordinates.length !== updated.geometry.coordinates.length
                ) {
                    const remapped = remapVertexOverridesByCoordinates(
                        prev.geometry.coordinates as number[][],
                        updated.geometry.coordinates as number[][],
                        updated.properties.vertexOverrides
                    );
                    this.draw.setFeatureProperty(String(updated.id), 'vertexOverrides', remapped);
                } else if (
                    prev.geometry.type === 'Polygon' &&
                    updated.geometry?.type === 'Polygon'
                ) {
                    const prevRing = prev.geometry.coordinates[0] as number[][] | undefined;
                    const nextRing = updated.geometry.coordinates[0] as number[][] | undefined;
                    if (prevRing && nextRing && prevRing.length !== nextRing.length) {
                        const prevOpen =
                            prevRing.length > 1 &&
                            prevRing[0][0] === prevRing[prevRing.length - 1][0] &&
                            prevRing[0][1] === prevRing[prevRing.length - 1][1]
                                ? prevRing.slice(0, -1)
                                : prevRing;
                        const nextOpen =
                            nextRing.length > 1 &&
                            nextRing[0][0] === nextRing[nextRing.length - 1][0] &&
                            nextRing[0][1] === nextRing[nextRing.length - 1][1]
                                ? nextRing.slice(0, -1)
                                : nextRing;

                        const remapped = remapVertexOverridesByCoordinates(
                            prevOpen,
                            nextOpen,
                            updated.properties.vertexOverrides
                        );
                        this.draw.setFeatureProperty(String(updated.id), 'vertexOverrides', remapped);
                    }
                }
            }
        }
    }

    private initializeFeatureProperties(id: string, geometryType: string): void {
        if (geometryType === 'Polygon') {
            this.draw.setFeatureProperty(id, 'infrastructureType', this.activePolygonConfig.infrastructureType);
            this.draw.setFeatureProperty(id, 'color', this.activePolygonConfig.color);
            this.draw.setFeatureProperty(id, 'fillOpacity', 1);
            this.draw.setFeatureProperty(id, 'smooth', this.activePolygonConfig.smooth);
            this.draw.setFeatureProperty(id, 'zIndex', this.activePolygonConfig.zIndex);
        } else if (geometryType === 'Point') {
            this.draw.setFeatureProperty(id, 'infrastructureType', this.activeSinglePointConfig.infrastructureType);
            this.draw.setFeatureProperty(id, 'color', this.activeSinglePointConfig.color);
            this.draw.setFeatureProperty(id, 'widthMeters', this.activeSinglePointConfig.widthMeters);
            this.draw.setFeatureProperty(id, 'rotation', this.activeSinglePointConfig.rotation);
            this.draw.setFeatureProperty(id, 'iconName', this.activeSinglePointConfig.iconName || '');
        } else { // LineString / Roads
            this.draw.setFeatureProperty(id, 'infrastructureType', this.activeConfig.infrastructureType);
            this.draw.setFeatureProperty(id, 'color', this.activeConfig.color);
            this.draw.setFeatureProperty(id, 'widthMeters', this.activeConfig.widthMeters);
            this.draw.setFeatureProperty(id, 'isDouble', this.activeConfig.isDouble);
            this.draw.setFeatureProperty(id, 'smooth', this.activeConfig.smooth);
            this.draw.setFeatureProperty(id, 'zIndex', this.activeConfig.zIndex);
        }

        this.draw.setFeatureProperty(id, 'createdAt', new Date().toISOString());
    }

    private handleGeometryChange(): void {
        const geojson = this.draw.getAll() as GeoJSON.FeatureCollection;

        const { lineFeatures, polygonFeatures, pointFeatures } = processGeometryFeatures(geojson, {
            activeConfig: this.activeConfig,
            activePolygonConfig: this.activePolygonConfig,
            activeSinglePointConfig: this.activeSinglePointConfig,
            polygonSmoothingEnabled: this.polygonSmoothingEnabled,
        });

        const roadsSource = this.map.getSource('roads-source') as any;
        if (roadsSource) {
            roadsSource.setData({ type: 'FeatureCollection', features: lineFeatures });
        }

        const polygonsSource = this.map.getSource('polygons-source') as any;
        if (polygonsSource) {
            polygonsSource.setData({ type: 'FeatureCollection', features: polygonFeatures });
        }

        const singlePointsSource = this.map.getSource('single-points-source') as any;
        if (singlePointsSource) {
            singlePointsSource.setData({ type: 'FeatureCollection', features: pointFeatures });
        }

        this.previousFeaturesById.clear();
        for (const f of geojson.features) {
            if (f.id !== undefined && f.id !== null) {
                this.previousFeaturesById.set(String(f.id), structuredClone(f));
            }
        }
    }

    public loadExistingRoads(geojson: GeoJSON.FeatureCollection): void {
        if (this.map.isStyleLoaded()) {
            this.draw.set(geojson);
        } else {
            this.map.once('load', () => this.draw.set(geojson));
        }
    }

    private setupKeybindings(): void {
        setupKeybindings({
            repeatLastConfig: () => this.repeatLastDrawConfig(),
            closeEverything: () => this.closeEverything(),
            trashDraw: () => this.draw.trash(),
            updateExtensionHandles: () => this.extensionHandleManager.updateHandles(),
            undo: () => this.undo(),
            redo: () => this.redo(),
        });
    }
    private setGlobalOverlayOpacity(opacity: number): void {
        ALL_ROAD_LINE_LAYERS.forEach(layerId => {
            if (this.map.getLayer(layerId)) {
                this.map.setPaintProperty(layerId, 'line-opacity', opacity);
            }
        });

        // Polygon layers (fill and outline)
        if (this.map.getLayer('polygons-native-layer')) {
            this.map.setPaintProperty(
                'polygons-native-layer',
                'fill-opacity',
                ['*', ['coalesce', ['get', 'fillOpacity'], 0.6], opacity] as any
            );
        }
        if (this.map.getLayer('polygons-native-outline-layer')) {
            this.map.setPaintProperty(
                'polygons-native-outline-layer',
                'line-opacity',
                ['*', 0.9, opacity] as any
            );
        }

        // Point layers
        if (this.map.getLayer('single-points-native-layer')) {
            this.map.setPaintProperty(
                'single-points-native-layer',
                'icon-opacity',
                ['*', ['coalesce', ['get', 'opacity'], 1], opacity] as any
            );
            this.map.setPaintProperty(
                'single-points-native-layer',
                'text-opacity',
                ['*', ['coalesce', ['get', 'opacity'], 1], opacity] as any
            );
        }
    }

    private fitMapToGeoJSON(geojson: GeoJSON.FeatureCollection, animate: boolean): void {
        const bounds = getGeoJSONBounds(geojson);
        if (bounds) {
            this.map.fitBounds(bounds, { padding: 50, maxZoom: 19, animate: animate });
        }
    }

    private setupAutoSave() {
        const triggerAutoSave = () => this.scheduleAutoSave();

        this.map.on('draw.create' as any, triggerAutoSave);
        this.map.on('draw.update' as any, triggerAutoSave);
        this.map.on('draw.delete' as any, triggerAutoSave);
    }

    private scheduleAutoSave(): void {
        if (this.saveTimeout) clearTimeout(this.saveTimeout);
        this.saveTimeout = setTimeout(() => {
            saveProjectToLocalStorage(this.draw.getAll());
        }, 300);
    }

    private closeEverything(): void {
        this.panelManager.closeAll();
        this.stopDrawing();
        this.selectedFeatureId = null;
        this.extensionHandleManager.hideHandles();
        this.measureTool.deactivate();
        this.splitTool.deactivate();
        this.rectSelectTool.deactivate();
        this.setDrawingCursorActive(false);
    }

    private handleLineExtension(featureIdToExtend: string, handleType: 'start' | 'end'): void {
        const feature = this.draw.get(featureIdToExtend);
        if (!feature || feature.geometry.type !== 'LineString') return;

        const props = feature.properties || {};

        this.activeConfig = {
            infrastructureType: props.infrastructureType || this.activeLineinfrastructureType,
            color: props.color || LINE_INFRASTRUCTURE_SPECS.bicycle_path.color,
            widthMeters: props.widthMeters || LINE_INFRASTRUCTURE_SPECS.bicycle_path.widthMeters,
            isDouble: !!props.isDouble,
            smooth: props.smooth ?? LINE_INFRASTRUCTURE_SPECS.bicycle_path.smooth,
            zIndex: props.zIndex ?? 50,
        };

        this.updateActiveLayerPaint(this.activeConfig.color, this.activeConfig.widthMeters);

        this.panelManager.inspectorPanel.close();
        this.selectedFeatureId = null;
        this.extensionHandleManager.hideHandles();

        const coords = [...feature.geometry.coordinates];

        if (handleType === 'start') {
            this.draw.setFeatureProperty(featureIdToExtend, 'extendingEnd', 'start');
            const startCoord = coords[0] as [number, number];
            coords.reverse();

            const nextProps: Record<string, any> = { ...props, ...this.activeConfig };
            const reversedOverrides = reverseVertexOverrides(props.vertexOverrides, coords.length);
            if (reversedOverrides) {
                nextProps.vertexOverrides = reversedOverrides;
            } else {
                delete nextProps.vertexOverrides;
            }

            feature.geometry.coordinates = coords;
            feature.properties = nextProps;
            this.draw.add(feature);

            (this.draw.changeMode as any)('draw_line_string', {
                featureId: featureIdToExtend,
                from: startCoord,
            });
        } else {
            this.draw.setFeatureProperty(featureIdToExtend, 'extendingEnd', 'end');
            const endCoord = coords[coords.length - 1] as [number, number];

            feature.properties = { ...props, ...this.activeConfig };
            this.draw.add(feature);

            (this.draw.changeMode as any)('draw_line_string', {
                featureId: featureIdToExtend,
                from: endCoord,
            });
        }

        const allFeatures = (this.draw as any).getAll();
        allFeatures.features.forEach((f: any) => {
            if (f.id === featureIdToExtend || f.properties?.active === 'true') {
                this.draw.setFeatureProperty(f.id, 'color', this.activeConfig.color);
                this.draw.setFeatureProperty(f.id, 'widthMeters', this.activeConfig.widthMeters);
                this.draw.setFeatureProperty(f.id, 'isDouble', this.activeConfig.isDouble);
                this.draw.setFeatureProperty(f.id, 'infrastructureType', this.activeConfig.infrastructureType);
                this.draw.setFeatureProperty(f.id, 'smooth', this.activeConfig.smooth);
            }
        });
    }

    private showSnapIndicator(coord: [number, number]): void {
        const source = this.map.getSource('snap-indicator-source') as GeoJSONSource;
        if (source) {
            source.setData({
                type: 'FeatureCollection',
                features: [{
                    type: 'Feature',
                    properties: {},
                    geometry: {
                        type: 'Point',
                        coordinates: coord
                    }
                }]
            });
        }
    }

    private clearSnapIndicator(): void {
        const source = this.map.getSource('snap-indicator-source') as GeoJSONSource;
        if (source) {
            source.setData({
                type: 'FeatureCollection',
                features: []
            });
        }
    }

    public moveSelectedFeatureZOrder(direction: 'up' | 'down'): void {
        if (!this.selectedFeatureId) return;

        const allFeatures = this.draw.getAll() as GeoJSON.FeatureCollection;
        const features = allFeatures.features;

        const currentFeature = features.find((f) => f.id?.toString() === this.selectedFeatureId);
        if (!currentFeature) return;

        // Initialize zIndex on all features if missing
        features.forEach((f) => {
            if (f.properties && f.properties.zIndex === undefined) {
                const defaultZ = 50;
                f.properties.zIndex = defaultZ;
                if (f.id) {
                    this.draw.setFeatureProperty(f.id.toString(), 'zIndex', defaultZ);
                }
            }
        });

        const currentZ = currentFeature.properties?.zIndex ?? 50;
        const newZ = direction === 'up' ? currentZ + 1 : currentZ - 1;

        this.draw.setFeatureProperty(this.selectedFeatureId, 'zIndex', newZ);

        this.draw.changeMode('simple_select', { featureIds: [this.selectedFeatureId] });
        this.recordHistory('Reorder layer');
        this.handleGeometryChange();
        this.extensionHandleManager.updateHandles();
    }

    private updateScaleForCurrentCenter(): void {
        const currentLat = this.map.getCenter().lat;
        this.pxPerMeterZoom20 = 1 / getMetersPerPixelAtZoom(20, currentLat, 512);

        const pointSpec = getNativePointLayerSpec(this.pxPerMeterZoom20);
        const pointLayout = (pointSpec as any).layout;
        if (this.map.getLayer('single-points-native-layer') && pointLayout) {
            if (pointLayout['icon-size']) {
                this.map.setLayoutProperty('single-points-native-layer', 'icon-size', pointLayout['icon-size']);
            }
            if (pointLayout['text-size']) {
                this.map.setLayoutProperty('single-points-native-layer', 'text-size', pointLayout['text-size']);
            }
        }

        const roadSpec = getNativeRoadLayerSpec(this.pxPerMeterZoom20);
        if (this.map.getLayer('roads-native-layer') && (roadSpec as any).paint?.['line-width']) {
            this.map.setPaintProperty('roads-native-layer', 'line-width', (roadSpec as any).paint['line-width']);
        }

        const centerlineSpec = getNativeRoadCenterlineLayerSpec(this.pxPerMeterZoom20);
        if (this.map.getLayer('roads-native-centerline-layer') && (centerlineSpec as any).paint?.['line-width']) {
            this.map.setPaintProperty('roads-native-centerline-layer', 'line-width', (centerlineSpec as any).paint['line-width']);
        }

        const crossingSpec = getNativePedestrianCrossingLayerSpec(this.pxPerMeterZoom20);
        if (this.map.getLayer('roads-native-crossing-layer') && (crossingSpec as any).paint?.['line-width']) {
            this.map.setPaintProperty('roads-native-crossing-layer', 'line-width', (crossingSpec as any).paint['line-width']);
        }

        const squareSpec = getNativeSquareMarkingsLayerSpec(this.pxPerMeterZoom20);
        if (this.map.getLayer('roads-native-square-markings-layer') && (squareSpec as any).paint?.['line-width']) {
            this.map.setPaintProperty('roads-native-square-markings-layer', 'line-width', (squareSpec as any).paint['line-width']);
        }

        const continuousSpec = getNativeContinuousLineLayerSpec(this.pxPerMeterZoom20);
        if (this.map.getLayer('roads-native-continuous-line-layer') && (continuousSpec as any).paint?.['line-width']) {
            this.map.setPaintProperty('roads-native-continuous-line-layer', 'line-width', (continuousSpec as any).paint['line-width']);
        }

        const triangleSpec = getNativeTriangleMarkingsLayerSpec(this.pxPerMeterZoom20);
        if (this.map.getLayer('roads-native-markings-triangle-layer') && (triangleSpec as any).paint?.['line-width']) {
            this.map.setPaintProperty('roads-native-markings-triangle-layer', 'line-width', (triangleSpec as any).paint['line-width']);
        }

        const dashedSpec = getNativeDashedLineLayerSpec(this.pxPerMeterZoom20);
        if (this.map.getLayer('roads-native-dashed-line-layer') && (dashedSpec as any).paint?.['line-width']) {
            this.map.setPaintProperty('roads-native-dashed-line-layer', 'line-width', (dashedSpec as any).paint['line-width']);
        }

        const tramLeftSpec = getNativeSingleTramRailLeftLayerSpec(this.pxPerMeterZoom20);
        if (this.map.getLayer('roads-native-single-tram-rail-left-layer')) {
            if ((tramLeftSpec as any).paint?.['line-width']) {
                this.map.setPaintProperty('roads-native-single-tram-rail-left-layer', 'line-width', (tramLeftSpec as any).paint['line-width']);
            }
            if ((tramLeftSpec as any).paint?.['line-offset']) {
                this.map.setPaintProperty('roads-native-single-tram-rail-left-layer', 'line-offset', (tramLeftSpec as any).paint['line-offset']);
            }
        }

        const tramRightSpec = getNativeSingleTramRailRightLayerSpec(this.pxPerMeterZoom20);
        if (this.map.getLayer('roads-native-single-tram-rail-right-layer')) {
            if ((tramRightSpec as any).paint?.['line-width']) {
                this.map.setPaintProperty('roads-native-single-tram-rail-right-layer', 'line-width', (tramRightSpec as any).paint['line-width']);
            }
            if ((tramRightSpec as any).paint?.['line-offset']) {
                this.map.setPaintProperty('roads-native-single-tram-rail-right-layer', 'line-offset', (tramRightSpec as any).paint['line-offset']);
            }
        }

        const doubleTramSpecs = getNativeDoubleTramRailsLayerSpec(this.pxPerMeterZoom20);
        doubleTramSpecs.forEach((railSpec, index) => {
            const layerId = `roads-native-double-tram-rail-${index}`;
            if (this.map.getLayer(layerId)) {
                if ((railSpec as any).paint?.['line-width']) {
                    this.map.setPaintProperty(layerId, 'line-width', (railSpec as any).paint['line-width']);
                }
                if ((railSpec as any).paint?.['line-offset']) {
                    this.map.setPaintProperty(layerId, 'line-offset', (railSpec as any).paint['line-offset']);
                }
            }
        });
    }

    public getLineTypeDefaults(type: LineInfrastructureType) {
        return getLineDefaultsForType(this.infraOverrides, type);
    }

    public getPolygonTypeDefaults(type: PolygonInfrastructureType) {
        return getPolygonDefaultsForType(this.infraOverrides, type);
    }

    public getPointTypeDefaults(type: PointInfrastructureType) {
        return getPointDefaultsForType(this.infraOverrides, type);
    }

    private startDrawingLineDefaultTour() {
        const bikePath = LINE_INFRASTRUCTURE_SPECS["bicycle_path"];
        this.startDrawingWithConfig("bicycle_path", bikePath.color, bikePath.widthMeters * 2, true, true);
    }

    private setupGuidedTour(): void {
        this.guidedTour = new GuidedTour(
            [
                {
                    id: 'create-line-panel',
                    title: 'Configure a Line',
                    description: 'Pick an infrastructure type, width, color, or smoothing, then click Start Drawing. All configurations can be changed later.',
                    selector: ['#btn-new-line', '#line-creation-panel'],
                    advanceHint: 'Click Start Drawing, or press Next to start with a default bicycle path.',
                    onEnter: () => {
                        this.closeEverything();
                        document.getElementById('btn-new-line')?.click();
                    },
                    onNext: () => {
                        if (this.draw.getMode() !== 'draw_line_string') {
                            this.panelManager.closeAll();
                            this.startDrawingLineDefaultTour();
                        }
                    },
                },
                {
                    id: 'draw-line-canvas',
                    title: 'Draw Your Line',
                    description: 'Click on the map to add points along your line. You can right click, double click,  press Enter, or Escape to finish.' +
                        ' You can add new points, or move the existing ones via the inspector panel that will appear on the right.',
                    dimmed: false,
                    selector: ['#editor-controls'],
                    advanceHint: 'Finish drawing your line to continue.',
                },
                {
                    id: 'create-other-infra',
                    title: 'Create other infrastructure',
                    description: 'Clicking any of these tabs will allow you to draw other types of infrastructure. Road markings, polygons, or placing single points such as traffic lights or bus labels.',
                    selector: ['#btn-new-markings', '#btn-new-single-point', '#btn-new-poly'],
                },
                {
                    id: 'rect-select',
                    title: 'Rectangle Select',
                    description: 'Click and drag a box on the map with Rectangle Select to select multiple points' +
                        ' at once. You can then move them around separately.',
                    selector: '#btn-rect-select',
                },
                {
                    id: 'measure-tool',
                    title: 'Measure Distances',
                    description: 'Use the Measure tool to check lengths and distances directly on the map.',
                    selector: '#btn-measure',
                },
                {
                    id: 'import-export',
                    title: 'Import and Export',
                    description: 'All of your data is stored on your browser. No accounts, no cloud, all local storage. We recommend exporting it to save your data to a file, that way you can always get it back later.',
                    advanceHint: 'When you reload, it\'ll still be there unless the browser\'s data was cleared.',
                    selector: ['#btn-import', '#btn-export'],
                },{
                    id: 'undo-redo',
                    title: 'Undo and Redo',
                    description: 'You can press these buttons to undo or redo a task. You can also hit ctrl+Z (cmd+Z on macOS) to undo, and ctrl+Y (cmd+Y) to redo.',
                    selector: ['#btn-undo', '#btn-redo'],
                },
                {
                    id: 'settings-panel',
                    title: 'Settings',
                    description: 'In the Settings, you can toggle labels on and off, clear your canvas, try some ' +
                        'pre-made examples, or look at the welcome screen again.',
                    selector: ['#btn-settings', '#settings-panel'],
                    dimmed: true,
                    onEnter: () => {
                        this.closeEverything();
                        this.panelManager.settingsPanel.toggle();
                    },
                },
                {
                    id: 'examples',
                    title: 'Examples',
                    description: 'Try some examples if you want some inspiration on how to get started, or feel free to get right to designing on your own.',
                    selector: ['#example-buttons'],
                    dimmed: true,
                    onEnter: () => {
                        this.closeEverything();
                        this.panelManager.settingsPanel.toggle();
                    },
                },
            ],
            () => {
                this.closeEverything();
            }
        );
    }

    private getFeatureCollectionSnapshot(): GeoJSON.FeatureCollection {
        const data = this.draw.getAll() as GeoJSON.FeatureCollection;
        return typeof structuredClone === 'function'
            ? structuredClone(data)
            : (JSON.parse(JSON.stringify(data)) as GeoJSON.FeatureCollection);
    }

    private recordHistory(label?: string): void {
        this.history.push(this.getFeatureCollectionSnapshot(), label);
    }

    private applyHistorySnapshot(snapshot: GeoJSON.FeatureCollection): void {
        this.history.runWithoutRecording(() => {
            this.selectedFeatureId = null;
            this.panelManager?.inspectorPanel.close();
            this.extensionHandleManager?.hideHandles();
            this.rectSelectTool?.clearSelection();

            this.draw.set(snapshot);
            if (snapshot.features.length > 0 && !this.hasAnyFeatureInViewport(snapshot)) {
                this.fitMapToGeoJSON(snapshot, true);
            }
            this.handleGeometryChange();
            saveProjectToLocalStorage(this.draw.getAll());
        });
    }

    public undo(): void {
        const prev = this.history.undo();
        if (prev) {
            this.applyHistorySnapshot(prev);
        }
    }

    public redo(): void {
        const next = this.history.redo();
        if (next) {
            this.applyHistorySnapshot(next);
        }
    }

    private bindHistoryControls(): void {
        const btnUndo = document.getElementById('btn-undo') as HTMLButtonElement | null;
        const btnRedo = document.getElementById('btn-redo') as HTMLButtonElement | null;

        btnUndo?.addEventListener('click', () => this.undo());
        btnRedo?.addEventListener('click', () => this.redo());

        this.history.subscribe(({ canUndo, canRedo }) => {
            if (btnUndo) btnUndo.disabled = !canUndo;
            if (btnRedo) btnRedo.disabled = !canRedo;
        });
    }

    public resetHistoryBaseline(label = 'Initial'): void {
        this.history.reset(this.getFeatureCollectionSnapshot(), label);
    }

    private hasAnyFeatureInViewport(geojson: GeoJSON.FeatureCollection): boolean {
        if (!geojson.features || geojson.features.length === 0) return true;

        const bounds = this.map.getBounds();

        const coordInBounds = (coord: unknown): boolean => {
            if (!Array.isArray(coord) || coord.length < 2) return false;
            const [lng, lat] = coord;
            return typeof lng === 'number' && typeof lat === 'number' && bounds.contains([lng, lat]);
        };

        const coordsInGeometry = (geom: GeoJSON.Geometry | null | undefined): boolean => {
            if (!geom) return false;
            switch (geom.type) {
                case 'Point':
                    return coordInBounds(geom.coordinates);
                case 'MultiPoint':
                case 'LineString':
                    return geom.coordinates.some(coordInBounds);
                case 'MultiLineString':
                case 'Polygon':
                    return geom.coordinates.some((ring) => ring.some(coordInBounds));
                case 'MultiPolygon':
                    return geom.coordinates.some((poly) => poly.some((ring) => ring.some(coordInBounds)));
                case 'GeometryCollection':
                    return geom.geometries.some(coordsInGeometry);
                default:
                    return false;
            }
        };

        return geojson.features.some((f) => coordsInGeometry(f.geometry));
    }

    public async loadServerExport(relativePath: string): Promise<void> {
        await loadExportFromServer(
            {
                deactivateMeasureTool: () => this.measureTool.deactivate(),
                getDrawData: () => this.draw.getAll() as GeoJSON.FeatureCollection,
                setDrawData: (geojson) => this.draw.set(geojson),
                handleGeometryChange: () => this.handleGeometryChange(),
                fitMapToGeoJSON: (geojson) => this.fitMapToGeoJSON(geojson, true),
                onProjectLoaded: (label) => this.recordHistory(label ?? 'Load server export'),
            },
            relativePath
        );
    }

    private getSelectedSingleVertexIndex(feature: GeoJSON.Feature): number | null {
        if (this.draw.getMode() !== 'direct_select') return null;
        if (!feature.geometry) return null;

        const drawWithPoints = this.draw as unknown as {
            getSelectedPoints?: () => GeoJSON.FeatureCollection<GeoJSON.Point>;
        };
        const selectedPoints = drawWithPoints.getSelectedPoints?.();
        if (!selectedPoints || !Array.isArray(selectedPoints.features) || selectedPoints.features.length !== 1) {
            return null;
        }

        const ptCoord = selectedPoints.features[0]?.geometry?.coordinates;
        if (!Array.isArray(ptCoord) || ptCoord.length < 2) return null;

        const [px, py] = ptCoord;
        const eps = 1e-9;

        const matchCoord = (coords: number[][], maxExclusive?: number): number | null => {
            const limit = maxExclusive ?? coords.length;
            for (let i = 0; i < limit; i++) {
                const c = coords[i];
                if (Array.isArray(c) && c.length >= 2 && Math.abs(c[0] - px) < eps && Math.abs(c[1] - py) < eps) {
                    return i;
                }
            }
            return null;
        };

        if (feature.geometry.type === 'LineString') {
            return matchCoord(feature.geometry.coordinates);
        }

        if (feature.geometry.type === 'Polygon') {
            const outerRing = feature.geometry.coordinates[0];
            if (!Array.isArray(outerRing) || outerRing.length < 2) return null;

            const hasClosingDup =
                outerRing[0][0] === outerRing[outerRing.length - 1][0] &&
                outerRing[0][1] === outerRing[outerRing.length - 1][1];
            return matchCoord(outerRing, hasClosingDup ? outerRing.length - 1 : outerRing.length);
        }

        return null;
    }

    private syncSelectedVertexForInspector(feature?: GeoJSON.Feature | null): void {
        const target = feature ?? (this.selectedFeatureId ? this.draw.get(this.selectedFeatureId) : null);
        if (!target || !this.selectedFeatureId) {
            this.panelManager?.inspectorPanel.setSelectedVertex(null);
            return;
        }

        const vertexIdx = this.getSelectedSingleVertexIndex(target);
        this.panelManager?.inspectorPanel.setSelectedVertex(vertexIdx, target);
    }

    private updateSelectedVertexOverride(vertexIndex: number, patch: Partial<VertexOverrideEntry>): void {
        if (!this.selectedFeatureId) return;
        const feature = this.draw.get(this.selectedFeatureId);
        if (!feature) return;

        const currentOverrides: Record<string, VertexOverrideEntry> = {
            ...((feature.properties?.vertexOverrides as Record<string, VertexOverrideEntry>) || {}),
        };

        const existing: VertexOverrideEntry = { ...(currentOverrides[String(vertexIndex)] || {}) };

        if ('smooth' in patch) {
            if (typeof patch.smooth === 'boolean') {
                existing.smooth = patch.smooth;
            } else {
                delete existing.smooth;
            }
        }

        if ('widthMeters' in patch) {
            if (typeof patch.widthMeters === 'number' && !Number.isNaN(patch.widthMeters)) {
                existing.widthMeters = patch.widthMeters;
            } else {
                delete existing.widthMeters;
            }
        }

        if (Object.keys(existing).length === 0) {
            delete currentOverrides[String(vertexIndex)];
        } else {
            currentOverrides[String(vertexIndex)] = existing;
        }

        const nextOverrides = Object.keys(currentOverrides).length > 0 ? currentOverrides : undefined;
        this.draw.setFeatureProperty(this.selectedFeatureId, 'vertexOverrides', nextOverrides);

        const updated = this.draw.get(this.selectedFeatureId);
        if (updated) {
            this.panelManager.inspectorPanel.open(updated);
            this.panelManager.inspectorPanel.setSelectedVertex(vertexIndex, updated);
        }

        this.recordHistory('Update vertex override');
        this.handleGeometryChange();
        this.scheduleAutoSave();
    }

    private clearSelectedVertexOverrides(vertexIndex: number): void {
        if (!this.selectedFeatureId) return;
        const feature = this.draw.get(this.selectedFeatureId);
        if (!feature) return;

        const currentOverrides: Record<string, VertexOverrideEntry> = {
            ...((feature.properties?.vertexOverrides as Record<string, VertexOverrideEntry>) || {}),
        };
        delete currentOverrides[String(vertexIndex)];

        const nextOverrides = Object.keys(currentOverrides).length > 0 ? currentOverrides : undefined;
        this.draw.setFeatureProperty(this.selectedFeatureId, 'vertexOverrides', nextOverrides);

        const updated = this.draw.get(this.selectedFeatureId);
        if (updated) {
            this.panelManager.inspectorPanel.open(updated);
            this.panelManager.inspectorPanel.setSelectedVertex(vertexIndex, updated);
        }

        this.recordHistory('Reset vertex overrides');
        this.handleGeometryChange();
        this.scheduleAutoSave();
    }
}

export default RoadEditor;
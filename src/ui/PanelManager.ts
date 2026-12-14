import { LANE_TYPES, MARKING_TYPES, type LineInfrastructureType, type PolygonInfrastructureType, type PointInfrastructureType } from '../config/infrastructure';
import { LineCreationPanel } from './LineCreationPanel';
import { PolyCreationPanel } from './PolyCreationPanel';
import { SettingsPanel } from './SettingsPanel';
import { InspectorPanel, type VertexOverrideEntry } from './InspectorPanel';
import { PointCreationPanel } from './PointCreationPanel';
import { OpacityControl } from './OpacityControl';
import type { LineTypeOverride, PointTypeOverride, PolygonTypeOverride } from "../config/UserDefaults";

export interface PanelManagerOptions {
    onStartDrawingLine: (type: LineInfrastructureType, color: string, widthMeters: number, isDouble: boolean, smooth: boolean) => void;
    onStartDrawingPolygon: (type: PolygonInfrastructureType, color: string, smooth: boolean) => void;
    onStartDrawingPoint: (type: PointInfrastructureType, color: string, widthMeters: number, rotation: number) => void;
    onTogglePolygonSmoothing: (enabled: boolean) => void;
    onUpdateFeatureProperty: (key: string, value: any) => void;
    onDeleteFeature: () => void;
    onCloseInspector: () => void;
    onGlobalOpacityChange: (opacity: number) => void;
    closeEverything: () => void;
    onMoveFeatureOrder: (direction: 'up' | 'down') => void;
    onToggleLabels: (enabled: boolean) => void;
    onUpdateVertexOverride?: (vertexIndex: number, patch: Partial<VertexOverrideEntry>) => void;
    onClearVertexOverrides?: (vertexIndex: number) => void;
    getLineTypeDefaults?: (type: LineInfrastructureType) => Required<LineTypeOverride>;
    getPolygonTypeDefaults?: (type: PolygonInfrastructureType) => Required<PolygonTypeOverride>;
    getPointTypeDefaults?: (type: PointInfrastructureType) => Required<PointTypeOverride>;
}

export class PanelManager {
    public lineCreationPanel: LineCreationPanel;
    public markingCreationPanel: LineCreationPanel;
    public polyCreationPanel: PolyCreationPanel;
    public settingsPanel: SettingsPanel;
    public inspectorPanel: InspectorPanel;
    public pointCreationPanel: PointCreationPanel;
    public opacityControl: OpacityControl;

    constructor(options: PanelManagerOptions) {
        this.options = options;

        const menuButtonIds = [
            'btn-new-line',
            'btn-new-markings',
            'btn-new-poly',
            'btn-new-single-point',
            'btn-new-sticker',
        ];

        menuButtonIds.forEach((id) => {
            document.getElementById(id)?.addEventListener('click', (e) => {
                const isAlreadyOpen = this.activeMenuKey === id;

                options.closeEverything();

                if (isAlreadyOpen) {
                    e.stopImmediatePropagation();
                    return;
                }

                this.activeMenuKey = id;
            });
        });

        this.opacityControl = new OpacityControl({
            onChange: (opacity) => options.onGlobalOpacityChange(opacity),
        });

        const btnSettings = document.getElementById('btn-settings');
        btnSettings?.addEventListener('click', () => {
            this.toggleMenu('settings', () => this.settingsPanel.toggle());
        });

        this.settingsPanel = new SettingsPanel({
            onClose: () => this.settingsPanel.close(),
            onToggleLabels: (enabled) => options.onToggleLabels(enabled),
        });

        this.lineCreationPanel = new LineCreationPanel({
            title: 'Create Lane',
            allowedTypes: LANE_TYPES,
            triggerButtonId: 'btn-new-line',
            getTypeDefaults: options.getLineTypeDefaults,
            onConfirm: (config) => options.onStartDrawingLine(config.infrastructureType, config.color, config.widthMeters, config.isDouble, config.smooth),
        });

        this.markingCreationPanel = new LineCreationPanel({
            title: 'Create Markings',
            allowedTypes: MARKING_TYPES,
            triggerButtonId: 'btn-new-markings',
            getTypeDefaults: options.getLineTypeDefaults,
            onConfirm: (config) => options.onStartDrawingLine(config.infrastructureType, config.color, config.widthMeters, config.isDouble, config.smooth),
        });

        this.polyCreationPanel = new PolyCreationPanel({
            getTypeDefaults: options.getPolygonTypeDefaults,
            onConfirm: (config) => options.onStartDrawingPolygon(config.infrastructureType, config.color, config.smooth),
        });

        this.inspectorPanel = new InspectorPanel({
            onUpdateProperty: (key, value) => options.onUpdateFeatureProperty(key, value),
            onDelete: () => options.onDeleteFeature(),
            onClose: () => options.onCloseInspector(),
            onMoveFeatureOrder: (direction) => options.onMoveFeatureOrder(direction),
            onUpdateVertexOverride: (vertexIndex, patch) => options.onUpdateVertexOverride?.(vertexIndex, patch),
            onClearVertexOverrides: (vertexIndex) => options.onClearVertexOverrides?.(vertexIndex),
        });

        this.pointCreationPanel = new PointCreationPanel({
            getTypeDefaults: options.getPointTypeDefaults,
            onConfirm: (config) => options.onStartDrawingPoint(config.infrastructureType, config.color, config.widthMeters, config.rotation),
        });
    }

    private options: PanelManagerOptions;
    private activeMenuKey: string | null = null;

    private toggleMenu(menuKey: string, openFn: () => void): void {
        const isAlreadyOpen = this.activeMenuKey === menuKey;

        this.options.closeEverything();

        if (!isAlreadyOpen) {
            openFn();
            this.activeMenuKey = menuKey;
        }
    }

    public closeAll(): void {
        this.inspectorPanel.close();
        this.polyCreationPanel.close();
        this.lineCreationPanel.close();
        this.markingCreationPanel.close();
        this.settingsPanel.close();
        this.pointCreationPanel.close();
        this.activeMenuKey = null;
    }

    public confirmOpenPanel(): boolean {
        if (this.lineCreationPanel && this.lineCreationPanel.isOpen()) {
            this.lineCreationPanel.confirm();
            return true;
        }
        if (this.markingCreationPanel && this.markingCreationPanel.isOpen()) {
            this.markingCreationPanel.confirm();
            return true;
        }
        if (this.polyCreationPanel && this.polyCreationPanel.isOpen()) {
            this.polyCreationPanel.confirm();
            return true;
        }
        if (this.pointCreationPanel && this.pointCreationPanel.isOpen()) {
            this.pointCreationPanel.confirm();
            return true;
        }
        return false;
    }
}
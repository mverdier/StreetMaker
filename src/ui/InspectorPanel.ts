import {
    LANE_TYPES,
    type LineInfrastructureType,
    MARKING_TYPES,
    POINT_INFRASTRUCTURE_SPECS,
    type PointInfrastructureType,
    type PolygonInfrastructureType,
} from '../config/infrastructure';
import {
    LINE_INFRASTRUCTURE_SPECS,
    POLYGON_INFRASTRUCTURE_SPECS,
    HEX_COLOR_REGEX,
} from '../config/infrastructure';
import { findOrCreateWidthInput, type WidthInput } from './WidthInput';

export interface VertexOverrideEntry {
    widthMeters?: number;
    smooth?: boolean;
}

export interface InspectorPanelCallbacks {
    onUpdateProperty: (key: string, value: any) => void;
    onDelete: () => void;
    onClose: () => void;
    onMoveFeatureOrder: (direction: 'up' | 'down') => void;
    onUpdateVertexOverride?: (vertexIndex: number, patch: Partial<VertexOverrideEntry>) => void;
    onClearVertexOverrides?: (vertexIndex: number) => void;
}

export class InspectorPanel {
    private panelEl: HTMLElement | null;
    private labelId: HTMLElement | null;
    private inputType: HTMLSelectElement | null;
    private inputWidth: HTMLInputElement | null;
    private widthInput: WidthInput | null;
    private inputColorPicker: HTMLInputElement | null;
    private inputColorHex: HTMLInputElement | null;
    private inputDouble: HTMLInputElement | null;
    private currentGeometryType: string = 'LineString';
    private widthContainer: HTMLElement | null;
    private doubleContainer: HTMLElement | null;
    private colorContainer: HTMLElement | null;
    private inputSmooth: HTMLInputElement | null;
    private smoothContainer: HTMLElement | null;
    private inputRotation: HTMLInputElement | null;
    private rotationValueEl: HTMLElement | null;
    private rotationContainer: HTMLElement | null;

    private vertexSectionEl: HTMLElement | null;
    private vertexIndexEl: HTMLElement | null;
    private vertexSmoothInput: HTMLInputElement | null;
    private vertexWidthRow: HTMLElement | null;
    private vertexWidthInput: WidthInput | null;
    private vertexInputWidth: HTMLInputElement | null;
    private vertexClearBtn: HTMLButtonElement | null;

    private selectedVertexIndex: number | null = null;
    private currentFeature: GeoJSON.Feature | null = null;
    private callbacks: InspectorPanelCallbacks;

    constructor(callbacks: InspectorPanelCallbacks) {
        this.callbacks = callbacks;

        this.panelEl = document.getElementById('inspector-panel');
        this.labelId = document.getElementById('inspector-feature-id');
        this.inputType = document.getElementById('inspector-type') as HTMLSelectElement;
        this.inputWidth = document.getElementById('inspector-width') as HTMLInputElement;
        this.widthInput = this.inputWidth ? findOrCreateWidthInput(this.inputWidth) : null;
        this.inputColorPicker = document.getElementById('inspector-color-picker') as HTMLInputElement;
        this.inputColorHex = document.getElementById('inspector-color-hex') as HTMLInputElement;
        this.inputDouble = document.getElementById('inspector-double') as HTMLInputElement;
        this.inputSmooth = document.getElementById('inspector-smooth') as HTMLInputElement;
        this.inputRotation = document.getElementById('inspector-rotation') as HTMLInputElement;
        this.rotationValueEl = document.getElementById('inspector-rotation-val');

        this.widthContainer = this.inputWidth?.closest('.inspector-row, div') || this.inputWidth?.parentElement || null;
        this.doubleContainer = this.inputDouble?.closest('.inspector-row, div') || this.inputDouble?.parentElement || null;
        this.rotationContainer = this.inputRotation?.closest('.inspector-row, div') || this.inputRotation?.parentElement || null;
        this.colorContainer = document.getElementById('inspector-color-row');
        this.smoothContainer = document.getElementById('inspector-smooth-row');

        this.vertexSectionEl = document.getElementById('inspector-vertex-section');
        this.vertexIndexEl = document.getElementById('inspector-vertex-index');
        this.vertexSmoothInput = document.getElementById('inspector-vertex-smooth') as HTMLInputElement | null;
        this.vertexWidthRow = document.getElementById('inspector-vertex-width-row');
        this.vertexInputWidth = document.getElementById('inspector-vertex-width') as HTMLInputElement | null;
        this.vertexWidthInput = this.vertexInputWidth ? findOrCreateWidthInput(this.vertexInputWidth) : null;
        this.vertexClearBtn = document.getElementById('inspector-vertex-clear-btn') as HTMLButtonElement | null;

        this.isolateEvents();
        this.bindEvents(callbacks);
        this.bindVertexEvents();
    }

    private isolateEvents(): void {
        if (!this.panelEl) return;
        ['keydown', 'keyup', 'keypress'].forEach((eventType) => {
            this.panelEl?.addEventListener(eventType, (e) => e.stopPropagation());
        });
    }

    private updateFieldVisibility(currentGeometryType: string, lineType?: string): void {
        if (currentGeometryType === 'Polygon') {
            if (this.widthContainer) this.widthContainer.style.display = 'none';
            if (this.doubleContainer) this.doubleContainer.style.display = 'none';
            if (this.rotationContainer) this.rotationContainer.style.display = 'none';
            if (this.colorContainer) this.colorContainer.style.display = '';
            if (this.smoothContainer) this.smoothContainer.style.display = '';
        } else if (currentGeometryType === 'LineString') {
            if (this.widthContainer) this.widthContainer.style.display = '';
            if (this.rotationContainer) this.rotationContainer.style.display = 'none';
            if (this.doubleContainer) {
                this.doubleContainer.style.display = MARKING_TYPES.includes(lineType as LineInfrastructureType) || lineType == 'sidewalk' ? 'none' : '';
            }
            if (this.colorContainer) this.colorContainer.style.display = '';
            if (this.smoothContainer) this.smoothContainer.style.display = '';
        } else if (currentGeometryType === 'Point') {
            if (this.rotationContainer) this.rotationContainer.style.display = '';
            if (this.widthContainer) this.widthContainer.style.display = '';
            if (this.doubleContainer) this.doubleContainer.style.display = 'none';
            if (this.colorContainer) this.colorContainer.style.display = 'none';
            if (this.smoothContainer) this.smoothContainer.style.display = 'none';
        }
    }

    public open(feature: GeoJSON.Feature): void {
        this.currentFeature = feature;
        const props = feature.properties || {};
        const id = feature.id ? feature.id.toString() : '';
        this.currentGeometryType = feature.geometry.type;
        const isPolygon = this.currentGeometryType === 'Polygon';
        const isLine = this.currentGeometryType === 'LineString';

        if (this.labelId) this.labelId.textContent = `#${id.slice(0, 8)}`;

        const type = props.infrastructureType || (isPolygon ? 'sidewalk' : 'bicycle_path');
        const isMarking = MARKING_TYPES.includes(type as LineInfrastructureType);

        if (this.inputType) {
            this.inputType.innerHTML = '';
            if (isPolygon) {
                Object.keys(POLYGON_INFRASTRUCTURE_SPECS).forEach((key) => {
                    const opt = document.createElement('option');
                    opt.value = key;
                    opt.textContent = this.formatEnumLabel(key);
                    this.inputType?.appendChild(opt);
                });
            } else if (isLine) {
                const allowedLineTypes = isMarking ? MARKING_TYPES : LANE_TYPES;
                allowedLineTypes.forEach((key) => {
                    const opt = document.createElement('option');
                    opt.value = key;
                    opt.textContent = this.formatEnumLabel(key);
                    this.inputType?.appendChild(opt);
                });
            } else { // Point
                Object.keys(POINT_INFRASTRUCTURE_SPECS).forEach((key) => {
                    const opt = document.createElement('option');
                    opt.value = key;
                    opt.textContent = this.formatEnumLabel(key);
                    this.inputType?.appendChild(opt);
                });
            }
        }

        const isSmooth = props.smooth || false;
        if (this.inputSmooth) this.inputSmooth.checked = isSmooth;

        if (this.inputType) this.inputType.value = type;

        const color = props.color || (isPolygon ? POLYGON_INFRASTRUCTURE_SPECS.sidewalk.color : LINE_INFRASTRUCTURE_SPECS[type as LineInfrastructureType]?.color || LINE_INFRASTRUCTURE_SPECS.bicycle_path.color);
        if (this.inputColorPicker) this.inputColorPicker.value = color;
        if (this.inputColorHex) this.inputColorHex.value = color;

        const rotation = props.rotation ?? 0;
        if (this.inputRotation) this.inputRotation.value = rotation.toString();

        this.updateFieldVisibility(this.currentGeometryType, type);

        const isPoint = this.currentGeometryType === 'Point';
        if (this.rotationContainer) {
            this.rotationContainer.style.display = isPoint ? '' : 'none';
        }

        if (isPoint) {
            const rotation = props.rotation ?? 0;
            if (this.inputRotation) this.inputRotation.value = rotation.toString();
            if (this.rotationValueEl) this.rotationValueEl.textContent = rotation.toString();
            const width = props.widthMeters || 1.5;
            this.widthInput?.setWidthMeters(width);
        }

        if (isLine) {
            const width = props.widthMeters || LINE_INFRASTRUCTURE_SPECS[type as LineInfrastructureType]?.widthMeters || LINE_INFRASTRUCTURE_SPECS.bicycle_path.widthMeters;
            const isDouble = props.isDouble || false;
            this.widthInput?.setWidthMeters(width);
            if (this.inputDouble) this.inputDouble.checked = isDouble;
        }

        this.syncVertexSection();

        if (this.panelEl) this.panelEl.style.display = 'block';
    }

    public close(): void {
        this.currentFeature = null;
        this.clearSelectedVertex();
        this.syncVertexSection();
        if (this.panelEl) this.panelEl.style.display = 'none';
    }

    public setSelectedVertex(vertexIndex: number | null, feature?: GeoJSON.Feature | null): void {
        if (feature) {
            this.currentFeature = feature;
        }

        if (
            vertexIndex === null ||
            vertexIndex < 0 ||
            !this.currentFeature ||
            (this.currentFeature.geometry.type !== 'LineString' &&
                this.currentFeature.geometry.type !== 'Polygon')
        ) {
            this.selectedVertexIndex = null;
        } else {
            this.selectedVertexIndex = vertexIndex;
        }

        this.syncVertexSection();
    }

    public clearSelectedVertex(): void {
        this.selectedVertexIndex = null;
        this.syncVertexSection();
    }

    private syncVertexSection(): void {
        if (!this.vertexSectionEl) return;

        const canEditVertex =
            this.selectedVertexIndex !== null &&
            this.currentFeature !== null &&
            (this.currentFeature.geometry.type === 'LineString' ||
                this.currentFeature.geometry.type === 'Polygon');

        if (!canEditVertex) {
            this.vertexSectionEl.style.display = 'none';
            return;
        }

        const idx = this.selectedVertexIndex!;
        const geomType = this.currentFeature!.geometry.type;
        const props = this.currentFeature!.properties || {};
        const overridesMap = (props.vertexOverrides || {}) as Record<string | number, VertexOverrideEntry>;
        const entry = overridesMap[idx] ?? overridesMap[String(idx)] ?? {};

        this.vertexSectionEl.style.display = '';
        if (this.vertexIndexEl) {
            this.vertexIndexEl.textContent = `${idx + 1} (index ${idx})`;
        }

        if (this.vertexSmoothInput) {
            const defaultSmooth = Boolean(props.smooth ?? false);
            this.vertexSmoothInput.checked =
                typeof entry.smooth === 'boolean' ? entry.smooth : defaultSmooth;
        }

        if (this.vertexWidthRow) {
            this.vertexWidthRow.style.display = geomType === 'LineString' ? '' : 'none';
        }
        if (geomType === 'LineString' && this.vertexWidthInput) {
            const fallbackWidth =
                typeof props.widthMeters === 'number'
                    ? props.widthMeters
                    : LINE_INFRASTRUCTURE_SPECS[props.infrastructureType as LineInfrastructureType]?.widthMeters ??
                    LINE_INFRASTRUCTURE_SPECS.bicycle_path.widthMeters;
            const widthOverride = entry.widthMeters;
            const hasWidthOverride = typeof widthOverride === 'number' && !Number.isNaN(widthOverride);
            const nextWidthMeters = hasWidthOverride ? widthOverride : fallbackWidth;

            if (document.activeElement !== this.vertexInputWidth) {
                this.vertexWidthInput.setWidthMeters(nextWidthMeters);
            }
        }
    }

    private bindVertexEvents(): void {
        this.vertexSmoothInput?.addEventListener('change', () => {
            if (this.selectedVertexIndex === null || !this.vertexSmoothInput) return;
            this.callbacks.onUpdateVertexOverride?.(this.selectedVertexIndex, {
                smooth: this.vertexSmoothInput.checked,
            });
        });

        this.vertexInputWidth?.addEventListener('input', () => {
            if (this.selectedVertexIndex === null || !this.vertexInputWidth) return;
            const raw = this.vertexInputWidth.value.trim();
            if (raw === '' || raw.endsWith('.')) return;

            const val = this.vertexWidthInput?.readWidthMeters();
            if (val === null) return;

            this.callbacks.onUpdateVertexOverride?.(this.selectedVertexIndex, {
                widthMeters: val,
            });
        });

        this.vertexClearBtn?.addEventListener('click', () => {
            if (this.selectedVertexIndex === null) return;
            this.callbacks.onClearVertexOverrides?.(this.selectedVertexIndex);
        });
    }

    private bindEvents(callbacks: InspectorPanelCallbacks): void {
        const btnDelete = document.getElementById('inspector-btn-delete');
        const btnClose = document.getElementById('inspector-btn-close');
        const btnMoveUp = document.getElementById('btn-move-up');
        const btnMoveDown = document.getElementById('btn-move-down');

        btnMoveUp?.addEventListener('click', () => {
            console.log('[InspectorPanel] Move Up clicked');
            callbacks.onMoveFeatureOrder('up');
        });

        btnMoveDown?.addEventListener('click', () => {
            console.log('[InspectorPanel] Move Down clicked');
            callbacks.onMoveFeatureOrder('down');
        });

        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.panelEl && this.panelEl.style.display !== 'none') {
                callbacks.onClose();
            }
        });

        this.inputRotation?.addEventListener('input', () => {
            if (!this.inputRotation || this.currentGeometryType !== 'Point') return;
            const rotation = parseFloat(this.inputRotation.value) || 0;

            if (this.rotationValueEl) {
                this.rotationValueEl.textContent = rotation.toString();
            }

            callbacks.onUpdateProperty('rotation', rotation);
        });

        this.inputSmooth?.addEventListener('change', () => {
            if (!this.inputSmooth) return;
            callbacks.onUpdateProperty('smooth', this.inputSmooth.checked);
        });

        this.inputType?.addEventListener('change', () => {
            if (!this.inputType) return;
            const newType = this.inputType.value;

            const isPolygon = this.currentGeometryType === 'Polygon';
            const isLine = this.currentGeometryType === 'LineString';
            this.updateFieldVisibility(this.currentGeometryType, newType);

            if (isPolygon) {
                const spec = POLYGON_INFRASTRUCTURE_SPECS[newType as PolygonInfrastructureType];
                if (spec) {
                    if (this.inputColorHex) this.inputColorHex.value = spec.color;
                    if (this.inputColorPicker) this.inputColorPicker.value = spec.color;

                    callbacks.onUpdateProperty('infrastructureType', newType);
                    callbacks.onUpdateProperty('color', spec.color);
                }
            } else if (isLine) {
                const spec = LINE_INFRASTRUCTURE_SPECS[newType as LineInfrastructureType];
                if (spec) {
                    this.widthInput?.setWidthMeters(spec.widthMeters);
                    if (this.inputColorHex) this.inputColorHex.value = spec.color;
                    if (this.inputColorPicker) this.inputColorPicker.value = spec.color;
                    if (this.inputDouble) this.inputDouble.checked = spec.isDouble;

                    callbacks.onUpdateProperty('infrastructureType', newType);
                    callbacks.onUpdateProperty('widthMeters', spec.widthMeters);
                    callbacks.onUpdateProperty('color', spec.color);
                    callbacks.onUpdateProperty('isDouble', spec.isDouble);
                }
            } else { //Point
                const spec = POINT_INFRASTRUCTURE_SPECS[newType as PointInfrastructureType];
                if (spec) {
                    if (this.inputColorHex) this.inputColorHex.value = spec.color;
                    if (this.inputColorPicker) this.inputColorPicker.value = spec.color;

                    callbacks.onUpdateProperty('infrastructureType', newType);
                    callbacks.onUpdateProperty('color', spec.color);
                }
            }
        });

        this.inputWidth?.addEventListener('input', () => {
            if (!this.inputWidth || this.currentGeometryType === 'Polygon') return;
            const rawValue = this.inputWidth.value.trim();
            if (rawValue === '' || rawValue.endsWith('.')) return;

            const widthMeters = this.widthInput?.readWidthMeters();
            if (widthMeters) {
                callbacks.onUpdateProperty('widthMeters', widthMeters);
            }
        });

        this.inputColorPicker?.addEventListener('input', () => {
            if (!this.inputColorPicker || !this.inputColorHex) return;
            this.inputColorHex.value = this.inputColorPicker.value;
            if (HEX_COLOR_REGEX.test(this.inputColorPicker.value)) {
                callbacks.onUpdateProperty('color', this.inputColorPicker.value);
            }
        });

        this.inputColorHex?.addEventListener('input', () => {
            if (!this.inputColorHex || !this.inputColorPicker) return;
            let hex = this.inputColorHex.value.trim();
            if (!hex.startsWith('#')) hex = '#' + hex;

            if (HEX_COLOR_REGEX.test(hex)) {
                this.inputColorPicker.value = hex;
                callbacks.onUpdateProperty('color', hex);
            }
        });

        this.inputDouble?.addEventListener('input', () => {
            if (this.currentGeometryType === 'Polygon') return;
            if (this.widthInput && this.inputDouble) {
                const widthMetersBeforeToggle = this.widthInput.readWidthMeters();
                if (widthMetersBeforeToggle !== null) {
                    const widthMetersAfterToggle = this.inputDouble.checked
                        ? widthMetersBeforeToggle * 2
                        : widthMetersBeforeToggle / 2;
                    this.widthInput.setWidthMeters(widthMetersAfterToggle);
                    callbacks.onUpdateProperty('widthMeters', widthMetersAfterToggle);
                }
            }

            if (!this.inputDouble) return;
            callbacks.onUpdateProperty('isDouble', this.inputDouble.checked);
        });

        btnDelete?.addEventListener('click', () => callbacks.onDelete());
        btnClose?.addEventListener('click', () => callbacks.onClose());
    }

    private formatEnumLabel(key: string): string {
        return key
            .split('_')
            .filter(Boolean)
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' ');
    }
}
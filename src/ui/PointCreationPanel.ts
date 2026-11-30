import {
    SINGLE_POINT_TYPES,
    POINT_INFRASTRUCTURE_SPECS,
    POINT_THEMES,
    POINT_TYPE_THEMES,
    type PointInfrastructureType,
    type PointTheme,
} from '../config/infrastructure';
import type { PointTypeOverride } from '../config/UserDefaults';
import { createPointPreviewElement, applyPreviewRotation } from './PointPreview';

export interface PointCreationPanelCallbacks {
    getTypeDefaults?: (type: PointInfrastructureType) => Required<PointTypeOverride>;
    onConfirm: (config: {
        infrastructureType: PointInfrastructureType;
        color: string;
        widthMeters: number;
        rotation: number;
    }) => void;
}

interface PointConfigState {
    infrastructureType: PointInfrastructureType;
    color: string;
    widthMeters: number;
    rotation: number;
}

export class PointCreationPanel {
    private panelEl: HTMLElement | null;
    private themeSelect: HTMLSelectElement | null;
    private gridEl: HTMLElement | null;
    private inputWidth: HTMLInputElement | null;
    private inputRotation: HTMLInputElement | null;
    private rotationValEl: HTMLElement | null;
    private callbacks: PointCreationPanelCallbacks;
    private getTypeDefaults?: (type: PointInfrastructureType) => Required<PointTypeOverride>;

    private tileElements = new Map<PointInfrastructureType, HTMLButtonElement>();
    private previewElements = new Map<PointInfrastructureType, HTMLElement>();
    private selectedTheme: 'all' | PointTheme = 'all';

    private activeConfig: PointConfigState = {
        infrastructureType: 'arrow_forward',
        color: POINT_INFRASTRUCTURE_SPECS.arrow_forward.color,
        widthMeters: POINT_INFRASTRUCTURE_SPECS.arrow_forward.widthMeters,
        rotation: POINT_INFRASTRUCTURE_SPECS.arrow_forward.rotation ?? 0,
    };

    constructor(callbacks: PointCreationPanelCallbacks) {
        this.panelEl = document.getElementById('single-point-creation-panel');
        this.themeSelect = document.getElementById('single-point-panel-theme') as HTMLSelectElement | null;
        this.gridEl = document.getElementById('single-point-icon-grid');
        this.inputWidth = document.getElementById('single-point-panel-width') as HTMLInputElement | null;
        this.inputRotation = document.getElementById('single-point-panel-rotation') as HTMLInputElement | null;
        this.rotationValEl = document.getElementById('single-point-panel-rotation-val');
        this.callbacks = callbacks;
        this.getTypeDefaults = callbacks.getTypeDefaults;

        this.populateThemeOptions();
        this.buildGridTiles();
        this.loadTypeConfig(this.activeConfig.infrastructureType);
        this.isolateEvents();
        this.bindEvents(callbacks);
    }

    private formatTypeLabel(type: PointInfrastructureType): string {
        return type
            .split('_')
            .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
            .join(' ');
    }

    private populateThemeOptions(): void {
        if (!this.themeSelect) return;
        this.themeSelect.innerHTML = '<option value="all">All</option>';
        for (const theme of POINT_THEMES) {
            const opt = document.createElement('option');
            opt.value = theme.id;
            opt.textContent = theme.label;
            this.themeSelect.appendChild(opt);
        }
        this.themeSelect.value = this.selectedTheme;
    }

    private buildGridTiles(): void {
        if (!this.gridEl) return;
        this.gridEl.innerHTML = '';
        this.tileElements.clear();
        this.previewElements.clear();

        for (const type of SINGLE_POINT_TYPES) {
            const tile = document.createElement('button');
            tile.type = 'button';
            tile.className = 'point-icon-tile';
            tile.dataset.pointType = type;
            tile.setAttribute('role', 'option');

            const labelText = this.formatTypeLabel(type);
            tile.title = labelText;

            const previewWrap = document.createElement('div');
            previewWrap.className = 'point-tile-preview-wrap';

            const previewEl = createPointPreviewElement(type);
            previewWrap.appendChild(previewEl);

            const labelEl = document.createElement('span');
            labelEl.className = 'point-tile-label';
            labelEl.textContent = labelText;

            tile.appendChild(previewWrap);
            tile.appendChild(labelEl);

            tile.addEventListener('click', () => {
                this.selectType(type);
            });

            this.gridEl.appendChild(tile);
            this.tileElements.set(type, tile);
            this.previewElements.set(type, previewEl);
        }

        this.applyThemeFilter();
    }

    private applyThemeFilter(): void {
        for (const [type, tile] of this.tileElements.entries()) {
            const matches =
                this.selectedTheme === 'all' || POINT_TYPE_THEMES[type] === this.selectedTheme;
            tile.style.display = matches ? 'flex' : 'none';
        }
    }

    private selectType(type: PointInfrastructureType): void {
        this.loadTypeConfig(type);
        this.syncUI();
    }

    private loadTypeConfig(type: PointInfrastructureType): void {
        const spec = POINT_INFRASTRUCTURE_SPECS[type];
        const defaults = this.getTypeDefaults
            ? this.getTypeDefaults(type)
            : {
                color: spec.color,
                widthMeters: spec.widthMeters,
                rotation: spec.rotation ?? 0,
            };

        this.activeConfig = {
            infrastructureType: type,
            color: defaults.color ?? spec.color,
            widthMeters: defaults.widthMeters ?? spec.widthMeters,
            rotation: defaults.rotation ?? spec.rotation ?? 0,
        };
    }

    private syncUI(): void {
        for (const [type, tile] of this.tileElements.entries()) {
            const isSelected = type === this.activeConfig.infrastructureType;
            tile.classList.toggle('is-selected', isSelected);
            tile.setAttribute('aria-selected', String(isSelected));
        }

        const activeTile = this.tileElements.get(this.activeConfig.infrastructureType);
        activeTile?.scrollIntoView({ block: 'nearest' });

        if (this.inputWidth) {
            this.inputWidth.value = this.activeConfig.widthMeters.toString();
        }

        const rot = Math.min(360, Math.max(0, Math.round(this.activeConfig.rotation)));
        this.activeConfig.rotation = rot;

        if (this.inputRotation) {
            this.inputRotation.value = rot.toString();
        }
        if (this.rotationValEl) {
            this.rotationValEl.textContent = rot.toString();
        }

        for (const previewEl of this.previewElements.values()) {
            applyPreviewRotation(previewEl, rot);
        }
    }

    private readCurrentFormConfig(): PointConfigState {
        const spec = POINT_INFRASTRUCTURE_SPECS[this.activeConfig.infrastructureType];
        const parsedWidth = this.inputWidth ? parseFloat(this.inputWidth.value) : NaN;
        const widthMeters =
            Number.isFinite(parsedWidth) && parsedWidth > 0 ? parsedWidth : spec.widthMeters;

        const parsedRot = this.inputRotation ? parseInt(this.inputRotation.value, 10) : NaN;
        const rotation = Number.isFinite(parsedRot)
            ? Math.min(360, Math.max(0, parsedRot))
            : this.activeConfig.rotation;

        this.activeConfig = {
            ...this.activeConfig,
            widthMeters,
            rotation,
        };

        return { ...this.activeConfig };
    }

    private isolateEvents(): void {
        if (!this.panelEl) return;
        ['keydown', 'keyup', 'keypress'].forEach((eventType) => {
            this.panelEl?.addEventListener(eventType, (e) => e.stopPropagation());
        });
    }

    private bindEvents(callbacks: PointCreationPanelCallbacks): void {
        const btnNewPoint = document.getElementById('btn-new-single-point');
        const btnCancel = document.getElementById('single-point-panel-btn-cancel');
        const btnConfirm = document.getElementById('single-point-panel-btn-confirm');

        btnNewPoint?.addEventListener('click', () => {
            if (!this.panelEl) return;
            const isVisible = this.panelEl.style.display === 'block';
            if (isVisible) {
                this.panelEl.style.display = 'none';
            } else {
                this.syncUI();
                this.panelEl.style.display = 'block';
            }
        });

        this.themeSelect?.addEventListener('change', () => {
            this.selectedTheme = (this.themeSelect?.value as 'all' | PointTheme) || 'all';
            this.applyThemeFilter();
        });

        this.inputWidth?.addEventListener('input', () => {
            const parsed = parseFloat(this.inputWidth?.value || '');
            if (Number.isFinite(parsed) && parsed > 0) {
                this.activeConfig.widthMeters = parsed;
            }
        });

        this.inputRotation?.addEventListener('input', () => {
            const parsed = parseInt(this.inputRotation?.value || '0', 10);
            const rot = Number.isFinite(parsed) ? Math.min(360, Math.max(0, parsed)) : 0;
            this.activeConfig.rotation = rot;
            if (this.rotationValEl) {
                this.rotationValEl.textContent = rot.toString();
            }
            for (const previewEl of this.previewElements.values()) {
                applyPreviewRotation(previewEl, rot);
            }
        });

        btnCancel?.addEventListener('click', () => {
            if (this.panelEl) this.panelEl.style.display = 'none';
        });

        btnConfirm?.addEventListener('click', () => {
            const config = this.readCurrentFormConfig();
            callbacks.onConfirm(config);
            if (this.panelEl) this.panelEl.style.display = 'none';
        });
    }

    public close(): void {
        if (this.panelEl) this.panelEl.style.display = 'none';
    }

    public isOpen(): boolean {
        return this.panelEl ? this.panelEl.style.display === 'block' : false;
    }

    public confirm(): void {
        const config = this.readCurrentFormConfig();
        this.callbacks.onConfirm(config);
        if (this.panelEl) this.panelEl.style.display = 'none';
    }
}
import type { PointInfrastructureType } from '../config/infrastructure';
import { POINT_SVG_PATHS } from '../utils/IconGenerator';

const NEEDS_BACKGROUND_TYPES = new Set<PointInfrastructureType>([
    'arrow_left',
    'arrow_forward',
    'arrow_right',
    'bicycle_logo',
    'speed_bump_marking',
    'pedestrian_marking',
]);

function createBusLabelCanvas(): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    ctx.clearRect(0, 0, 64, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 18px "Open Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BUS', 32, 33);

    return canvas;
}

export function createPointPreviewElement(type: PointInfrastructureType): HTMLElement {
    const el = document.createElement('div');
    el.className = 'point-tile-preview';

    if (NEEDS_BACKGROUND_TYPES.has(type) || type == 'bus_label') {
        el.classList.add('point-tile-preview-background');
    }

    const svgPath = POINT_SVG_PATHS[type];
    if (svgPath) {
        const img = document.createElement('img');
        img.src = svgPath;
        img.alt = '';
        img.draggable = false;
        img.style.display = 'block';
        img.style.maxWidth = NEEDS_BACKGROUND_TYPES.has(type) ? '28px' : '40px';
        img.style.maxHeight = NEEDS_BACKGROUND_TYPES.has(type) ? '28px' : '40px';
        img.style.width = 'auto';
        img.style.height = 'auto';
        el.appendChild(img);
        return el;
    }

    const canvas = createBusLabelCanvas();
    canvas.style.display = 'block';
    canvas.style.width = '40px';
    canvas.style.height = '40px';
    el.appendChild(canvas);
    return el;
}

export function applyPreviewRotation(previewEl: HTMLElement | null, rotationDeg: number): void {
    if (!previewEl) return;
    const normalized = ((rotationDeg % 360) + 360) % 360;
    previewEl.style.transform = `rotate(${normalized}deg)`;
}
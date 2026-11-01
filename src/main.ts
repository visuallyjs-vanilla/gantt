import '@visuallyjs/browser-ui/css/visuallyjs.css';
import './gantt.css';
import { newInstance, registerParser, registerExporter, PlainArrowOverlay } from '@visuallyjs/browser-ui';
import { Gantt } from './gantt/gantt';
import { GanttParser } from './gantt/parser';
import { GanttExporter } from './gantt/exporter';
import { GANTT, BAR_HEIGHT, STEP_WIDTH, TYPE_TASK, TYPE_TASK_GROUP, TYPE_MILESTONE } from './gantt/constants';
import { createRenderOptions } from './gantt/render-options';
import modelOptions from './gantt/model-options';
import { subtaskDataset } from './gantt/data-generator';
const root = document.body;
root.innerHTML = '<div class="vjs-gantt-main" style="height:100vh"><div id="controls" class="vjs-gantt-controls"></div><div class="vjs-gantt-body"><div class="vjs-gantt-task-labels-container"><div id="labels" class="vjs-gantt-task-labels"></div></div><div class="vjs-gantt-body-content"><div class="vjs-gantt-timeline-container"><div id="headers" class="vjs-gantt-timeline"></div></div><div id="canvas" class="vjs-gantt-canvas" style="position:relative;min-height:500px"></div></div></div></div>';
registerParser(GANTT, GanttParser);
registerExporter(GANTT, GanttExporter);
const model = newInstance(modelOptions);
let surface: ReturnType<typeof model.render>;
const gantt = new Gantt({ labels: null }, model, () => surface);
const nodeTemplate = (type: string) => type === TYPE_TASK ? `<div class="vjs-gantt-task" data-vjs-target="true" style="width:{{size}}px;height:${BAR_HEIGHT}px;background-color:{{color}}" data-vjs-y-resize="false"><div class="vjs-gantt-progress-value">{{progress}}</div><div class="vjs-gantt-progress-gauge" style="width:{{progress}}%"></div><div class="vjs-gantt-connect" data-vjs-source="true">+</div></div>` : type === TYPE_TASK_GROUP ? `<div class="vjs-gantt-task-group" data-vjs-target="true" style="width:{{size}}px;height:${BAR_HEIGHT}px;background-color:{{color}}" data-vjs-resizable="false" data-vjs-not-draggable="true"></div>` : `<div class="vjs-gantt-milestone" data-vjs-target="true" style="width:${BAR_HEIGHT}px;height:${BAR_HEIGHT}px" data-vjs-y-resize="false" data-vjs-x-resize="false"><div class="vjs-gantt-milestone-body" style="background-color:{{color}}"></div><div class="vjs-gantt-connect" data-vjs-source="true">+</div></div>`;
const view = { nodes: Object.fromEntries([TYPE_TASK, TYPE_TASK_GROUP, TYPE_MILESTONE].map(type => [type, { template: nodeTemplate(type), events: { tap: p => model.setSelection(p.obj) } }])), edges: { default: { overlays: [{ type: PlainArrowOverlay.type, options: { location: 1, width: 8, length: 8 } }], events: { tap: p => gantt.maybeDeleteDependency(p.obj) } } } };
surface = model.render(document.querySelector<HTMLElement>('#canvas')!, { ...createRenderOptions(gantt), view } as any);
for (const [title, action] of [
    ['New Task', () => gantt.addNewTask()], ['New Task Group', () => gantt.addNewTaskGroup()], ['New Milestone', () => gantt.addNewMilestone()], ['Export to Console', () => gantt.exportToConsole()], ['Undo', () => model.undo()], ['Redo', () => model.redo()], ['Zoom In', () => gantt.zoomIn()], ['Zoom Out', () => gantt.zoomOut()]
] as const) {
    const button = document.createElement('button');
    button.textContent = title;
    button.title = title;
    button.addEventListener('click', action);
    document.querySelector('#controls')!.append(button);
}
const stripes = document.createElement('div');
stripes.className = 'vjs-gantt-day-stripes';
const now = document.createElement('div');
now.className = 'vjs-gantt-right-now';
surface.fixElement(stripes, { x: 0, y: 0 }, { top: true }, 'days', false);
surface.fixElement(now, { x: 0, y: 0 }, { top: true }, 'now', false);
function paint() {
    const zoom = gantt.getZoom();
    const labels = document.querySelector<HTMLElement>('#labels')!, headers = document.querySelector<HTMLElement>('#headers')!;
    labels.replaceChildren();
    headers.replaceChildren();
    const spacer = document.createElement('div');
    spacer.style.cssText = `height:${gantt.headerSize}px;background:white;position:sticky;top:0`;
    labels.append(spacer);
    for (const entry of gantt.labels) {
        const row = document.createElement('div');
        row.className = 'vjs-gantt-task-label';
        row.dataset.vjsType = entry.type;
        row.style.height = gantt.rowHeight * zoom + 'px';
        row.style.marginLeft = entry.indent + 'rem';
        if (entry.type === TYPE_TASK_GROUP) {
            const toggle = document.createElement('button');
            toggle.className = 'vjs-gantt-task-group-toggle';
            toggle.textContent = entry.collapsed ? '+' : '−';
            toggle.onclick = () => gantt.toggleCollapse(entry.id);
            row.append(toggle);
        }
        row.append(document.createTextNode(entry.name));
        const actions = document.createElement('div');
        actions.className = 'vjs-gantt-task-label-controls';
        for (const [clazz, title, action] of [['edit', 'Edit', () => gantt.editTask(entry.id)], ['delete', '×', () => gantt.removeTask(entry.id)]] as const) {
            const button = document.createElement('button');
            button.className = 'vjs-gantt-task-label-' + clazz;
            button.textContent = title;
            button.onclick = action;
            actions.append(button);
        }
        row.append(actions);
        labels.append(row);
    }
    headers.style.width = gantt.dayRange * STEP_WIDTH + 'px';
    for (const header of gantt.headers) {
        const row = document.createElement('div');
        row.className = 'vjs-gantt-timeline-row vjs-gantt-timeline-' + header.id;
        for (const value of header.values) {
            const cell = document.createElement('div');
            cell.className = 'vjs-gantt-timeline-entry';
            cell.style.flexBasis = value.size * zoom + 'px';
            cell.style.height = gantt.rowHeight + 'px';
            if (value.type === 'day') {
                const day = document.createElement('span');
                day.textContent = (value as any).day;
                cell.append(day);
                const name = document.createElement('span');
                name.className = 'vjs-gantt-day-name';
                name.textContent = value.label;
                cell.append(name);
            }
            else
                cell.textContent = value.label;
            row.append(cell);
        }
        headers.append(row);
    }
    stripes.replaceChildren();
    for (const day of gantt.days) {
        const stripe = document.createElement('div');
        stripe.className = day.clazz;
        stripe.style.flexBasis = day.size + 'px';
        stripe.style.height = day.height + 'px';
        stripes.append(stripe);
    }
    now.style.left = gantt.rightNow + 'px';
    now.style.height = model.getNodes().length * gantt.rowHeight + 'px';
}
gantt.bind('update', paint);
surface.bind('zoom', paint);
gantt.load(subtaskDataset());

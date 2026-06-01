import './style.css'
import {
    registerParser, registerExporter,
    registerDecorator,
    newInstance,
    APPEND_TO_CURRENT, EVENT_NODE_REMOVED,
    EVENT_NODE_UPDATED, VERTEX_UPDATE_REASON_MOVED, RandomColorGenerator,
    createSurface,
    ControlsComponent
} from "@visuallyjs/browser-ui"
import type {
    Node,
    NodeRemovedParams,
    VertexUpdatedParams,
    BrowserElement
} from "@visuallyjs/browser-ui"

import {GanttParser} from "./parser"
import {
    BAR_HEIGHT,
    GANTT,
    ONE_DAY_IN_MILLISECONDS,
    ROW_HEIGHT,
    STEP_WIDTH,
    TYPE_TASK,
    TYPE_TASK_GROUP,
    TYPE_MILESTONE
} from "./constants"
import {GanttExporter} from "./exporter"
import {GanttDecorator} from "./decorator"

import {millisecondsToDays, pixelsToMilliseconds, today} from "./util"
import {subtaskDataset} from "./data-generator"
import {generateView} from "./view"
import { createRenderOptions } from "./render-options"
import modelOptions from "./model-options.ts";
import type {Gantt, InternalTask, ParsedTask, TaskEntry} from "./defs"
import {GanttInspector} from "./inspector";

registerParser(GANTT, GanttParser)
registerExporter(GANTT, GanttExporter)
registerDecorator(GANTT, GanttDecorator)

const model = newInstance(modelOptions)
const colorGenerator = new RandomColorGenerator()
const minValue = { current: today() }
const maxValue = { current: -today() }
const entries: Array<TaskEntry> = []
const entryMap: Map<string, TaskEntry> = new Map()

function exportToConsole() {
    console.log(JSON.stringify(model.exportData({type:GANTT, parameters:{gantt}}), null, 2))
}

function _taskMoved(p:VertexUpdatedParams) {
    const startMillis = minValue.current + pixelsToMilliseconds(p.vertex.data['left'])
    const endMillis = startMillis + pixelsToMilliseconds(p.vertex.data['size'])
    const dayRange = millisecondsToDays(endMillis - startMillis)

    minValue.current = Math.min(startMillis, minValue.current)
    maxValue.current = Math.max(endMillis, maxValue.current)

    model.updateNode(p.vertex, {
        start:startMillis,
        end:endMillis,
        dayRange
    })
    _recalc(p.vertex)
    surface.relayout()
}

function _recalculateTaskDuration(taskGroupId:string) {
    const entry = entryMap.get(taskGroupId)!,
        node = entry.node,
        subtasks = entry.subtasks

    let start = node.data['type'] === TYPE_TASK_GROUP ? Infinity : node.data['start']
    let end = node.data['type'] === TYPE_TASK_GROUP ? -Infinity : node.data['end']

    if (subtasks && subtasks.length > 0) {
        subtasks.forEach(st => {
            const std = _recalculateTaskDuration(st.id)
            start = Math.min(start, std.start)
            end = Math.max(end, std.end)
        })
    }
    return {start, end}
}

function _recalc(vertex:Node) {
    let taskGroupId = vertex.data['parent']
    while (taskGroupId != null) {
        const {start, end} = _recalculateTaskDuration(taskGroupId)
        const dayRange = Math.floor((end - start) / ONE_DAY_IN_MILLISECONDS)
        model.updateNode(taskGroupId, {
            start,
            end,
            dayRange,
            left:((start - minValue.current) / ONE_DAY_IN_MILLISECONDS) * STEP_WIDTH,
            size:dayRange * STEP_WIDTH
        })

        const taskGroup = model.getNode(taskGroupId)!
        taskGroupId = taskGroup.data['parent']
    }
    _computeExtents()
}

function _computeExtents() {
    let _min = minValue.current, _max = maxValue.current
    const _one = function(entry:TaskEntry) {
        _min = Math.min(_min, entry.node.data['start'])
        _max = Math.max(_max, entry.node.data['end'])
        entry.subtasks.forEach(_one)
    }
    entries.forEach(_one)
    minValue.current = _min
    maxValue.current = _max
}

function _nodeRemoved(n:Node) {
    const entry = entryMap.get(n.id)
    if(entry != null) {
        if (entry.node.data['parent'] != null) {
            const parentEntry = entryMap.get(entry.node.data['parent'])
            if (parentEntry) {
                parentEntry.subtasks = parentEntry.subtasks.filter(st => st.id !== n.id)
            }
        }
        const idx = entries.findIndex(e => e.id === n.id)
        if (idx !== -1) entries.splice(idx, 1)
        entryMap.delete(n.id)
    }
}

function addTask(data:ParsedTask) {
    if (data.parent != null && entryMap.get(data.parent) == null) {
        throw `Cannot add subtask ${data.name} to parent ${data.parent}; parent does not exist`
    }

    const dayRange = Math.floor((data.end - data.start) / ONE_DAY_IN_MILLISECONDS)
    const t:InternalTask = Object.assign(data as any, {
        dayRange,
        left:((data.start - minValue.current) / ONE_DAY_IN_MILLISECONDS) * STEP_WIDTH,
        size:dayRange * STEP_WIDTH
    })

    const vertex = model.addNode(t)
    const newEntry:TaskEntry = {node:vertex, subtasks:[], id:vertex.id}
    entryMap.set(vertex.id, newEntry)
    if (vertex.data['parent'] != null) {
        entryMap.get(vertex.data['parent'])!.subtasks.push(newEntry)
    } else {
        entries.push(newEntry)
    }
}

function removeTask(taskId:string, noNeedToConfirm?:boolean) {
    const entry = entryMap.get(taskId)
    if(entry != null) {
        const confirmationMessage = entry.node.type === TYPE_TASK ?
            `Delete task ${entry.node.data['name']} ?` :
            entry.node.type === TYPE_TASK_GROUP ?
                `Delete task group ${entry.node.data['name']} ? Group and all subtasks will be deleted!` :
                `Delete milestone ${entry.node.data['name']} ?`

        if (noNeedToConfirm || confirm(confirmationMessage)) {
            const tasks:Array<Node> = [], groups:Array<Node> = []
            const _one = (entry:TaskEntry) => {
                if (entry.node.type === TYPE_TASK || entry.node.type === TYPE_MILESTONE) {
                    tasks.unshift(entry.node)
                } else {
                    groups.unshift(entry.node)
                }
                entry.subtasks.forEach(st => _one(st))
            }
            _one(entry)
            model.transaction(() => {
                tasks.forEach(t => model.removeNode(t))
                groups.forEach(t => model.removeNode(t))
            })
            _relayoutTasks()
        }
    }
}

function _relayoutTasks() {
    let y = 0
    model.transaction(() => {
        const _one = (entry: TaskEntry) => {
            model.updateNode(entry.id, {
                top: y + ((gantt.rowHeight - gantt.barHeight) / 2)
            })
            y += gantt.rowHeight
            entry.subtasks.forEach(_one)
        }
        entries.forEach(_one)
    }, APPEND_TO_CURRENT)
    surface.relayout()
}

const gantt:Gantt = {
    assignColor:() => colorGenerator.generate(),
    barHeight: BAR_HEIGHT,
    minValue,
    maxValue,
    rowHeight: ROW_HEIGHT,
    addTask,
    entries: entries,
    entryMap: entryMap,
    showDays: true,
    showWeekOfYear: true,
    showMonthNames: true,
    showQuarter: true,
    showDayName: true,
    showDayNumber: true,
    dayNameFormat: "short",
    exportToConsole,
    model: model,
    relayoutTasks:_relayoutTasks
}

const viewOptions = generateView(removeTask)
const renderOptions = createRenderOptions(gantt, minValue, _recalc)

const surface = createSurface(document.querySelector<HTMLDivElement>('.vjs-gantt-canvas')!, {
    model,
    view: viewOptions,
    render: renderOptions
})

model.bind<NodeRemovedParams>(EVENT_NODE_REMOVED, (p) => {
    _nodeRemoved(p.node)
})

model.bind<VertexUpdatedParams>(EVENT_NODE_UPDATED, (p) => {
    if(p.reason === VERTEX_UPDATE_REASON_MOVED) {
        _taskMoved(p)
    }
})

// attach inspector
new GanttInspector(surface, document.querySelector<HTMLDivElement>('.vjs-gantt-inspector')!)

// add controls
new ControlsComponent(document.querySelector<BrowserElement>(".vjs-gantt-controls")!, surface)

function load(data:any) {
    entries.length = 0
    entryMap.clear()
    minValue.current = today()
    maxValue.current = today()

    model.load({
        data,
        type: GANTT,
        onload: () => {
            _computeExtents()
        },
        parameters: {
            gantt
        }
    })
}

load(subtaskDataset())

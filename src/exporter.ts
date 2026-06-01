import type {Edge, VisuallyJsModel} from "@visuallyjs/browser-ui"
import type {GanttExporterParameters, SerializedTask, TaskEntry} from "./defs"
import {TYPE_MILESTONE} from "./constants"

/**
 * Find the upstream dependencies for this task, if any
 * @param entry
 */
function getDependencies(model:VisuallyJsModel, entry:TaskEntry):Array<string> {

    return model.getAllEdgesFor(entry.node, (e:Edge) => e.target === entry.node).map(e => e.source.id)
}

export function GanttExporter(model:VisuallyJsModel, parameters: GanttExporterParameters) {

    const out:Array<SerializedTask> = []

    const gantt = parameters.gantt

    const _one = (entry:TaskEntry, parent?:TaskEntry) => {
        const t:SerializedTask = {
            id:entry.node.id,
            name:entry.node.data.name,
            color:entry.node.data.color,
            parent:parent == null ? null : parent.node.id,
            dependency:getDependencies(model, entry),
            progress:entry.node.data.progress == null ? 0 : entry.node.data.progress,
            type:entry.node.type,
            milestone:entry.node.type === TYPE_MILESTONE,
            start:entry.node.data.start,
            end:entry.node.data.end
        }

        out.push(t)

        entry.subtasks.forEach(st => {
            _one(st, entry)
        })
    }

    gantt.entries.forEach(e => {
        _one(e, undefined)
    })

    return out

}

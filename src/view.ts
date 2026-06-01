import {
    EVENT_TAP,
    PlainArrowOverlay
} from "@visuallyjs/browser-ui"
import type {
    NodeEventCallbackPayload,
    EdgeEventCallbackPayload,
    SurfaceOptions
} from "@visuallyjs/browser-ui"

import {TYPE_MILESTONE, TYPE_TASK, TYPE_TASK_GROUP, BAR_HEIGHT} from "./constants"

/**
 * Generates the view for the canvas - maps node types to templates, sets up tap to select for nodes,
 * and configures edges.
 * @param removeTask
 */
export function generateView(removeTask:(id:string)=> void):SurfaceOptions["view"] {

    (window as any).removeTask = removeTask

    return {
        nodes:{
            selectable:{
                events:{
                    [EVENT_TAP]:(p:NodeEventCallbackPayload<any>) => {
                        p.model.setSelection(p.obj)
                    }
                }
            },
            [TYPE_TASK]:{
                template:`<div class="vjs-gantt-task" data-vjs-target="true" data-vjs-y-resize="false" style="left:{{left}}px;width:{{size}}px;height:${BAR_HEIGHT}px;background-color:{{color}}">
                            <div class="vjs-gantt-progress-value">{{progress}}</div>
                            <div class="vjs-gantt-progress-gauge" style="width:{{progress}}%"/>
                            <div class="vjs-gantt-delete" onclick="removeTask('{{id}}')">×</div>
                            <div class="vjs-gantt-connect" data-vjs-source="true">+</div>
                        </div>`,
                parent:"selectable"
            },
            [TYPE_TASK_GROUP]:{
                template:`<div class="vjs-gantt-task-group" data-vjs-target="true" data-vjs-y-resize="false" style="left:{{left}}px;width:{{size}}px;height:${BAR_HEIGHT}px">
                            <div class="vjs-gantt-progress-gauge" style="width:{{progress}}%"/>
                            <div class="vjs-gantt-delete" onclick="removeTask('{{id}}')">×</div>
                            <div class="vjs-gantt-connect" data-vjs-source="true">+</div>
                        </div>`,
                parent:"selectable"
            },
            [TYPE_MILESTONE]:{
                template:`<div class="vjs-gantt-milestone" data-vjs-target="true" data-vjs-y-resize="false" style="left:{{left}}px;height:${BAR_HEIGHT}px">
                            <div class="vjs-gantt-delete" onclick="removeTask('{{id}}')">×</div>
                            <div class="vjs-gantt-connect" data-vjs-source="true">+</div>
                        </div>`,
                parent:"selectable"
            }
        },
        edges:{
            default:{
                overlays:[
                {
                    type:PlainArrowOverlay.type,
                    options:{
                        location:1,
                        width:8,
                        length:8
                    }
                }
            ],
                events:{
                [EVENT_TAP]:(e:EdgeEventCallbackPayload) => {
                    if (confirm(`Delete dependency?`)) {
                        e.model.removeEdge(e.obj)
                    }
                }
            }
        }
    }
}

}

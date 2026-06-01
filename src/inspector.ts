import {
    Base,
    isNode,
    VanillaInspector,
    Surface
} from "@visuallyjs/browser-ui"

import {TYPE_TASK, TYPE_TASK_GROUP} from "./constants"

const TMPL_TASK_INSPECTOR = "tmplTaskInspector"
const TMPL_TASK_GROUP_INSPECTOR = "tmplTaskGroupInspector"

const inspectorTemplates = {
    [TMPL_TASK_INSPECTOR] : `
            <div class="vjs-gantt-inspector">
                <div class="vjs-inspector-section">
                    <div>Name</div>
                    <input type="text" vjs-att="name" vjs-focus/>
                </div>
                <div class="vjs-inspector-section">
                    <div>Progress</div>
                    <div style="display:flex;align-items:center">
                        <input type="range" vjs-att="progress" min="0" max="100"/>
                        <div class="vjs-gantt-progress-value-label">{{progress}}</div>
                    </div>
                </div>
            </div>`,
    [TMPL_TASK_GROUP_INSPECTOR] : `
            <div class="vjs-gantt-inspector">
                <div class="vjs-inspector-section">
                    <div>Name</div>
                    <input type="text" vjs-att="name" vjs-focus/>
                </div>
            </div>`
}

export class GanttInspector extends VanillaInspector {

    constructor(surface:Surface, container:HTMLElement) {
        super({
            ui:surface,
            container,
            templateResolver:(obj:Base) => {
                if (isNode(obj)) {
                    if (obj.type === TYPE_TASK) {
                        return inspectorTemplates[TMPL_TASK_INSPECTOR]
                    } else if (obj.type === TYPE_TASK_GROUP) {
                        return inspectorTemplates[TMPL_TASK_GROUP_INSPECTOR]
                    }
                }
                return ""
            },
            afterUpdate:() => {
                surface.relayout()
            }
        })
    }
}

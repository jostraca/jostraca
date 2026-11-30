"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Project = void 0;
const jostraca_1 = require("../jostraca");
const Project = (0, jostraca_1.cmp)(function Project(props, children) {
    const node = props.ctx$.node;
    node.kind = 'project';
    node.name = props.name;
    node.folder = props.folder;
    // cmp() asks the parent's filter before it defines a child, so this
    // gates the direct children only.
    const filter = props.ctx$.opts?.cmp?.Project?.filter;
    if (null != filter) {
        node.filter = (call) => filter(call);
    }
    (0, jostraca_1.each)(children, { call: true, args: props });
});
exports.Project = Project;
//# sourceMappingURL=Project.js.map
import QtQuick

// One T3 Code thread, as sent by scripts/t3/t3-sidebar-bridge.mjs. Kept stable per id so
// delegates survive updates.
QtObject {
    required property var data

    readonly property bool isGroup: false
    readonly property string threadId: data.id
    // "local", or the remote's URL from sidebar.t3.remotes
    readonly property string machine: data.machine ?? "local"
    readonly property string projectId: data.projectId ?? ""
    readonly property string title: data.title ?? ""
    // approval | input | action | request | preparing | working | waiting | limited | failed | ready
    readonly property string status: data.status ?? "ready"
    // Finished since it was last opened.
    readonly property bool unseen: data.unseen ?? false
    // pinned | active | working | snoozed | settled
    readonly property string section: data.section ?? "active"
    // Ascending string order within a section, from the bridge.
    readonly property string sortKey: data.sortKey ?? ""
    // null, or { id, name, icon }; groups are joined across machines by id
    readonly property var group: data.group ?? null
    // ms since the epoch
    readonly property real activityAt: data.activityAt ?? 0
    readonly property real snoozedUntil: data.snoozedUntil ?? 0
    readonly property bool needsAttention: ["approval", "input", "action", "request"].includes(status)
}

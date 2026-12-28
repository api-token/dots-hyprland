import QtQuick
import qs.modules.common

// A T3 Code thread group as one section shows it; a group can have members in several sections.
// Made by services/T3.qml, and kept stable per section and group id so delegates survive updates.
QtObject {
    id: root
    required property string section
    required property string groupId
    property string name: ""
    // null, or { kind: "lucide" | "emoji" | "monogram", name | emoji | text, color }
    property var icon: null
    property var members: [] // T3Thread, in order
    property bool partial: false // Settled lists only some of its threads

    readonly property bool isGroup: true

    // As in T3, Snoozed and Settled groups start collapsed, and the saved keys are the groups
    // toggled away from how they start. Pinned and Active share a key, so pinning keeps the state.
    readonly property bool startsCollapsed: section === "snoozed" || section === "settled"
    readonly property string toggleKey: startsCollapsed ? `${section}:${groupId}` : groupId
    readonly property bool collapsed: Persistent.states.sidebar.t3.toggledGroups.includes(toggleKey) !== startsCollapsed

    function toggle() {
        const toggled = Array.from(Persistent.states.sidebar.t3.toggledGroups);
        const i = toggled.indexOf(toggleKey);
        if (i >= 0) toggled.splice(i, 1);
        else toggled.push(toggleKey);
        // Groups that no longer exist stay saved, so cap the list.
        Persistent.states.sidebar.t3.toggledGroups = toggled.slice(-200);
    }

    // The member whose status is most urgent, or null when none has one to show.
    readonly property var headline: {
        const rank = { "input": 0, "approval": 1, "action": 2, "request": 2, "limited": 2, "failed": 3, "preparing": 4, "working": 4, "waiting": 5 };
        let best = null, bestRank = 99;
        for (const t of members) {
            const r = t.status === "ready" ? (t.unseen ? 6 : 99) : (rank[t.status] ?? 99);
            if (r < bestRank) {
                best = t;
                bestRank = r;
            }
        }
        return best;
    }
}

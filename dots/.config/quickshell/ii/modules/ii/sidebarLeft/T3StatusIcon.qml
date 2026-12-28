import qs.services
import qs.services.t3
import qs.modules.common
import qs.modules.common.widgets
import QtQuick

// The status of a T3 thread, as an icon plus a label for the caller to show.
MaterialSymbol {
    id: root
    property T3Thread thread
    readonly property string status: thread?.status ?? "ready"
    readonly property bool unseen: thread?.unseen ?? false
    readonly property string label: info[2]

    readonly property var info: ({
            "approval": ["front_hand", Appearance.colors.colPrimary, Translation.tr("Needs approval")],
            "input": ["help", Appearance.colors.colPrimary, Translation.tr("Needs input")],
            "action": ["touch_app", Appearance.colors.colPrimary, Translation.tr("Needs you")],
            "request": ["mark_chat_unread", Appearance.colors.colPrimary, Translation.tr("Guest message")],
            "preparing": ["progress_activity", Appearance.colors.colOnLayer1, Translation.tr("Setting up")],
            "working": ["progress_activity", Appearance.colors.colOnLayer1, Translation.tr("Working")],
            "waiting": ["hourglass_top", Appearance.colors.colSubtext, Translation.tr("Waiting")],
            "limited": ["timer_off", Appearance.colors.colError, Translation.tr("Usage limit")],
            "failed": ["error", Appearance.colors.colError, Translation.tr("Failed")],
            "ready": root.unseen ? ["check_circle", Appearance.colors.colPrimary, Translation.tr("Done")] : ["chat_bubble", Appearance.colors.colSubtext, ""]
        })[root.status] ?? ["chat_bubble", Appearance.colors.colSubtext, ""]

    text: info[0]
    color: info[1]
    fill: root.unseen || (root.thread?.needsAttention ?? false) ? 1 : 0
    iconSize: Appearance.font.pixelSize.larger

    RotationAnimator on rotation {
        running: root.visible && (root.status === "working" || root.status === "preparing")
        from: 0
        to: 360
        duration: 1200
        loops: Animation.Infinite
        onRunningChanged: if (!running) root.rotation = 0
    }
}

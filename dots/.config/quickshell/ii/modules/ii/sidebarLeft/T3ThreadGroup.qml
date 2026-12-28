import qs.services
import qs.services.t3
import qs.modules.common
import qs.modules.common.functions
import qs.modules.common.widgets
import QtQuick
import QtQuick.Layouts
import Quickshell

// A T3 thread group: a heading that folds the group's threads, on the group's color.
Rectangle {
    id: root
    required property T3Group group
    signal opened

    // Snoozed groups whose threads all wake together show the time on the heading.
    readonly property real sharedWake: {
        const wakes = root.group.members.map(t => t.snoozedUntil);
        return wakes.length > 0 && wakes.every(w => w === wakes[0]) ? wakes[0] : 0;
    }

    implicitHeight: column.implicitHeight
    radius: Appearance.rounding.small
    color: ColorUtils.transparentize(groupIcon.hasTint ? groupIcon.tint : Appearance.colors.colOnLayer1, groupIcon.hasTint ? 0.9 : 0.96)

    ColumnLayout {
        id: column
        anchors {
            left: parent.left
            right: parent.right
        }
        spacing: 2

        RippleButton {
            Layout.fillWidth: true
            implicitHeight: 34
            horizontalPadding: 12
            buttonRadius: root.radius
            colBackgroundHover: Appearance.colors.colLayer1Hover
            colRipple: Appearance.colors.colLayer1Active
            onClicked: root.group.toggle()

            contentItem: RowLayout {
                anchors {
                    fill: parent
                    leftMargin: 12
                    rightMargin: 12
                }
                spacing: 10

                T3GroupIcon {
                    id: groupIcon
                    icon: root.group.icon
                }
                StyledText {
                    Layout.fillWidth: true
                    text: root.group.name
                    textFormat: Text.PlainText
                    elide: Text.ElideRight
                    font.weight: Font.Medium
                    color: Appearance.colors.colOnLayer1
                }
                StyledText {
                    visible: root.sharedWake > 0
                    text: Qt.formatDateTime(new Date(root.sharedWake), "ddd d MMM")
                    font.pixelSize: Appearance.font.pixelSize.smaller
                    color: Appearance.colors.colSubtext
                }
                T3StatusIcon {
                    // The rows show their own status while the group is open.
                    visible: root.group.collapsed && root.group.headline !== null
                    thread: root.group.headline
                    iconSize: Appearance.font.pixelSize.normal
                }
                StyledText {
                    text: root.group.members.length + (root.group.partial ? "+" : "")
                    font.pixelSize: Appearance.font.pixelSize.smaller
                    color: Appearance.colors.colSubtext
                }
                MaterialSymbol {
                    text: root.group.collapsed ? "expand_more" : "expand_less"
                    iconSize: Appearance.font.pixelSize.larger
                    color: Appearance.colors.colSubtext
                }
            }
        }

        Repeater {
            model: ScriptModel {
                values: root.group.collapsed ? [] : root.group.members
            }
            delegate: T3ThreadRow {
                required property var modelData
                thread: modelData
                Layout.fillWidth: true
                onOpened: root.opened()
            }
        }
    }
}

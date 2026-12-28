import qs.services
import qs.services.t3
import qs.modules.common
import qs.modules.common.widgets
import QtQuick
import QtQuick.Layouts

RippleButton {
    id: root
    required property T3Thread thread
    signal opened

    implicitHeight: row.implicitHeight + 16
    horizontalPadding: 12
    buttonRadius: Appearance.rounding.small
    colBackgroundHover: Appearance.colors.colLayer1Hover
    colRipple: Appearance.colors.colLayer1Active

    onClicked: {
        T3.openThread(root.thread);
        root.opened();
    }

    function relativeTime(ms) {
        if (!ms) return "";
        const mins = Math.floor((T3.now - ms) / 60000);
        if (mins < 1) return Translation.tr("now");
        if (mins < 60) return `${mins}m`;
        if (mins < 1440) return `${Math.floor(mins / 60)}h`;
        return `${Math.floor(mins / 1440)}d`;
    }

    contentItem: RowLayout {
        id: row
        anchors {
            fill: parent
            leftMargin: root.horizontalPadding
            rightMargin: root.horizontalPadding
            topMargin: 8
            bottomMargin: 8
        }
        spacing: 10

        T3StatusIcon {
            id: statusIcon
            Layout.alignment: Qt.AlignTop
            Layout.topMargin: 1
            thread: root.thread
        }

        ColumnLayout {
            Layout.fillWidth: true
            spacing: 0
            StyledText {
                Layout.fillWidth: true
                text: root.thread.title || Translation.tr("Untitled thread")
                textFormat: Text.PlainText
                elide: Text.ElideRight
                color: Appearance.colors.colOnLayer1
            }
            StyledText {
                Layout.fillWidth: true
                text: [T3.machineLabel(root.thread.machine), T3.projectName(root.thread.machine, root.thread.projectId), statusIcon.label].filter(s => s).join(" · ")
                textFormat: Text.PlainText
                elide: Text.ElideRight
                font.pixelSize: Appearance.font.pixelSize.smaller
                color: Appearance.colors.colSubtext
            }
        }

        StyledText {
            Layout.alignment: Qt.AlignTop
            text: root.relativeTime(root.thread.activityAt)
            font.pixelSize: Appearance.font.pixelSize.smaller
            color: Appearance.colors.colSubtext
        }
    }
}

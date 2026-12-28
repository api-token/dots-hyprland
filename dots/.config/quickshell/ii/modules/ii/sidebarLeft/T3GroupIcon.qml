import qs.modules.common
import qs.modules.common.widgets
import QtQuick

// The icon a T3 thread group was given: an emoji, a monogram, or a Lucide icon.
Item {
    id: root
    property var icon: null // T3Group.icon
    readonly property color tint: {
        const shades = colors[root.icon?.color];
        return shades ? shades[Appearance.m3colors.darkmode ? 1 : 0] : Appearance.colors.colSubtext;
    }
    // False for no icon or an emoji, which have no color.
    readonly property bool hasTint: root.icon?.color in colors

    // T3's icon colors: Tailwind 600 on light, 400 on dark.
    readonly property var colors: ({
            "gray": ["#4b5563", "#9ca3af"], "red": ["#dc2626", "#f87171"], "orange": ["#ea580c", "#fb923c"],
            "amber": ["#d97706", "#fbbf24"], "yellow": ["#ca8a04", "#facc15"], "lime": ["#65a30d", "#a3e635"],
            "green": ["#16a34a", "#4ade80"], "emerald": ["#059669", "#34d399"], "teal": ["#0d9488", "#2dd4bf"],
            "cyan": ["#0891b2", "#22d3ee"], "sky": ["#0284c7", "#38bdf8"], "blue": ["#2563eb", "#60a5fa"],
            "indigo": ["#4f46e5", "#818cf8"], "violet": ["#7c3aed", "#a78bfa"], "purple": ["#9333ea", "#c084fc"],
            "fuchsia": ["#c026d3", "#e879f9"], "pink": ["#db2777", "#f472b6"], "rose": ["#e11d48", "#fb7185"]
        })

    // The shell has no Lucide font, so common names map to Material Symbols; others get a folder.
    readonly property var symbols: ({
            "activity": "monitoring", "bell": "notifications", "blocks": "widgets", "book": "book", "book-open": "menu_book",
            "bot": "smart_toy", "box": "deployed_code", "brain": "neurology", "bug": "bug_report", "calendar": "calendar_month",
            "chart-line": "show_chart", "clipboard-list": "assignment", "cloud": "cloud", "code": "code", "cog": "settings",
            "cpu": "memory", "credit-card": "credit_card", "database": "database", "factory": "factory", "file-text": "description",
            "flask-conical": "science", "gauge": "speed", "git-branch": "account_tree", "git-pull-request": "merge", "globe": "language",
            "hammer": "construction", "key": "key", "layers": "layers", "layout-dashboard": "dashboard", "layout-template": "web",
            "lightbulb": "lightbulb", "lock": "lock", "mail": "mail", "message-square": "chat", "microscope": "biotech",
            "monitor": "desktop_windows", "network": "lan", "package": "package_2", "paintbrush": "brush", "palette": "palette",
            "panel-left": "left_panel_open", "refresh-cw": "sync", "rocket": "rocket_launch", "ruler": "straighten", "scan": "document_scanner",
            "search": "search", "server": "dns", "settings": "settings", "shield": "shield", "smartphone": "smartphone",
            "sparkles": "auto_awesome", "target": "target", "telescope": "travel_explore", "terminal": "terminal", "test-tube": "science",
            "truck": "local_shipping", "users": "group", "workflow": "account_tree", "wrench": "build", "zap": "bolt"
        })

    implicitWidth: 18
    implicitHeight: 18

    MaterialSymbol {
        anchors.centerIn: parent
        visible: root.icon?.kind !== "emoji" && root.icon?.kind !== "monogram"
        text: root.symbols[root.icon?.name] ?? "folder"
        iconSize: Appearance.font.pixelSize.larger
        color: root.tint
    }
    StyledText {
        anchors.centerIn: parent
        visible: root.icon?.kind === "emoji" || root.icon?.kind === "monogram"
        text: root.icon?.emoji ?? root.icon?.text ?? ""
        textFormat: Text.PlainText
        font.pixelSize: root.icon?.kind === "emoji" ? Appearance.font.pixelSize.normal : Appearance.font.pixelSize.smallest
        font.weight: Font.Bold
        color: root.tint
    }
}

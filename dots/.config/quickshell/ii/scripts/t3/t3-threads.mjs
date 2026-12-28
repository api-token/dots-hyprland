// T3's thread-list rules: which threads its sidebar lists, in which section and in what order.
// Used by t3-sidebar-bridge.mjs; see docs/quickshell/t3-sidebar.md.
//
// Follows t3code/packages/client-runtime/src/state/ (threadStatus, threadSettled, threadShell,
// threadList, threadInbox, threadSort and threadGroups .ts), with T3's Working shelf on. The
// functions here keep T3's names where they match, to make later updates easier to compare.

const ms = (iso) => (iso ? Date.parse(iso) || 0 : 0);
const ACTIVE = ["preparing", "queued", "starting", "running", "waiting"];

// Subagents, side chats and workflow steps show inside their parent, not in the list.
const isListed = (t) =>
    !t.deletedAt &&
    !t.archivedAt &&
    t.lineage?.relationshipToParent !== "subagent" &&
    t.lineage?.sideChat !== true &&
    t.lineage?.workflowStep !== true;

// --- Requests ---------------------------------------------------------------------------------

const needsUserAction = (t) => (t.pendingBackgroundTasks ?? []).some((b) => b.needsUserAction === true);

function requestOf(t) {
    const kind = t.pendingRuntimeRequest?.kind;
    if (!kind || kind === "auth_refresh") return null;
    return kind === "user_input" ? "input" : "approval";
}

const isLive = (t) => (t.activityRunStatus !== undefined ? t.activityRunStatus !== null : ACTIVE.includes(t.status));

function requestOutlivesRun(t) {
    const r = t.pendingRuntimeRequest;
    return !!r && (r.userOnly === true || (r.kind !== "user_input" && (t.runningSubagentCount ?? 0) > 0));
}

// The server wakes an idle parent to answer its child's question; until then nobody needs the user.
function wakeIsPending(parent, askedAt) {
    if (parent.status === "queued") return true;
    if (ms(parent.latestRunRequestedAt) >= askedAt) return false;
    return !(["interrupted", "cancelled"].includes(parent.status) && ms(parent.latestRunCompletedAt) >= askedAt);
}

// What subagents and side chats ask the user, by the id of each thread above them.
// "action" is input only the user can give, so a running parent doesn't answer it.
function childRequests(threads) {
    const RANK = { input: 0, action: 1, approval: 2 };
    const requests = new Map();
    const flag = (id, request) => {
        if (!(RANK[requests.get(id)] >= RANK[request])) requests.set(id, request);
    };
    for (const child of threads.values()) {
        let parentId = child.lineage?.parentThreadId;
        if (!parentId || child.deletedAt) continue;
        const sideChat = child.lineage.sideChat === true;
        // A provider's own subagents ask on their parent already.
        if (!sideChat && (child.lineage.relationshipToParent !== "subagent" || child.creationSource === "provider")) continue;
        let request = sideChat || isLive(child) || requestOutlivesRun(child) ? requestOf(child) : null;
        if (needsUserAction(child)) request ??= "action";
        if (!request) continue;
        if (sideChat) {
            flag(parentId, request);
            continue;
        }
        if (request === "input" && (child.pendingRuntimeRequest.userOnly === true || needsUserAction(child))) request = "action";
        const parent = threads.get(parentId);
        if (request === "input" && parent && wakeIsPending(parent, ms(child.pendingRuntimeRequest.createdAt))) continue;
        const seen = new Set([child.id]);
        while (parentId && !seen.has(parentId)) {
            seen.add(parentId);
            const above = threads.get(parentId);
            // A running parent answers its child's questions itself.
            if (request === "input" && (!above || isLive(above))) break;
            flag(parentId, request);
            const nested = above?.lineage?.relationshipToParent === "subagent" || above?.lineage?.sideChat === true;
            parentId = nested ? above.lineage.parentThreadId : null;
        }
    }
    return requests;
}

// --- Status -----------------------------------------------------------------------------------

const unseenDenial = (t) =>
    t.latestRunPermissionDenied === true && !(t.latestRunCompletedAt && ms(t.lastVisitedAt) >= ms(t.latestRunCompletedAt));

// Work the agent left running and waits on. Commands and monitors count only when marked awaited.
const parked = (t) =>
    t.status !== "failed" &&
    !unseenDenial(t) &&
    (t.pendingBackgroundTasks ?? []).some((b) => b.awaited === true || !["command", "monitor"].includes(b.kind));

function status(t, childRequest) {
    const own = requestOf(t);
    if (own === "approval" || childRequest === "approval") return "approval";
    if (own === "input" || childRequest) return "input";
    if (needsUserAction(t)) return "action";
    if ((t.pendingGuestMessageCount ?? 0) > 0) return "request";
    if (parked(t)) return "waiting";
    // Without a run or activity there is nothing to report.
    const run = t.latestRunId === null && t.activityRunStatus == null ? null : (t.activityRunStatus ?? t.status);
    if (run === "idle" || (run === "running" && t.blockedOnThreadWait)) return "waiting";
    if (run === "preparing") return "preparing";
    if (ACTIVE.includes(run)) return "working";
    if (run === "failed") {
        if (t.lastErrorClass === "usage_limit") return "limited";
        // A failure the user has opened since reads as done with.
        return ms(t.lastVisitedAt) && ms(t.lastVisitedAt) >= ms(t.latestRunCompletedAt) ? "ready" : "failed";
    }
    return unseenDenial(t) ? "action" : "ready";
}

// Finished since the user last opened it.
function unseen(t) {
    if (!t.lastVisitedAt || (t.latestRunId !== null && ["interrupted", "cancelled"].includes(t.status))) return false;
    // A scheduled run that said nothing has no result; the one before it may.
    const doneAt = t.latestRunQuiet === true ? t.lastResultAt : t.latestRunId !== null && t.latestRunCompletedAt;
    return ms(doneAt) > ms(t.lastVisitedAt);
}

// --- Section ----------------------------------------------------------------------------------

// Only a request for the user or a fresh failure ends a snooze early.
function snoozed(t, childRequest, now) {
    if (!(ms(t.snoozedUntil) > now)) return false;
    const since = ms(t.snoozedAt);
    const kind = t.pendingRuntimeRequest?.kind;
    if ((kind && kind !== "user_input") || childRequest || (t.pendingGuestMessageCount ?? 0) > 0) return false;
    const asked = Math.max(
        kind ? ms(t.pendingRuntimeRequest.createdAt) || Infinity : 0,
        ...(t.pendingBackgroundTasks ?? []).map((b) => (b.needsUserAction ? ms(b.needsUserActionAt) || Infinity : 0)),
    );
    const failed = t.status === "failed" && t.latestRunId !== null ? ms(t.latestRunCompletedAt) : 0;
    return asked <= since && failed <= since;
}

const isSettled = (t) => (t.settledOverride === undefined ? !!t.settledAt : t.settledOverride === "settled");

function section(t, st, childRequest, now) {
    if (snoozed(t, childRequest, now)) return "snoozed";
    if (isSettled(t)) return "settled";
    if (t.pinnedAt) return "pinned";
    // A group stays in place while its members work, so its threads never move to Working.
    if (t.group || !["preparing", "working", "waiting"].includes(st)) return "active";
    const planReady =
        t.interactionMode === "plan" && t.hasActionableProposedPlan && !ACTIVE.includes(t.status) && t.activeRunId !== t.latestRunId;
    return planReady ? "active" : "working";
}

// --- Order ------------------------------------------------------------------------------------
// Every section sorts by ascending `sortKey` string.

const KEY_MAX = 26 ** 10 - 1;
// T3's activeOrderKeyAt: later times sort first, and all of them before a plain dragged key.
function newestFirst(time) {
    let value = KEY_MAX - Math.min(Math.max(time, 0), KEY_MAX);
    let key = "";
    for (let i = 0; i < 10; i++) {
        key = String.fromCharCode(97 + (value % 26)) + key;
        value = Math.floor(value / 26);
    }
    return `0${key}n`;
}
const oldestFirst = (time) => String(time).padStart(15, "0");

const activityAt = (t) =>
    Math.max(ms(t.latestUserMessageAt), ms(t.latestRunRequestedAt), ms(t.latestRunStartedAt), ms(t.latestRunCompletedAt)) ||
    ms(t.updatedAt);

const returnedAt = (t) => Math.max(ms(t.latestRunRequestedAt), ms(t.latestRunCompletedAt));
const sentAt = (t) => ms(t.latestUserAuthoredMessageAt === undefined ? t.latestRunRequestedAt : t.latestUserAuthoredMessageAt);
const anchorAt = (t) => Math.max(ms(t.createdAt), ms(t.unsettledAt));

// Where the user dragged the thread, unless it has returned to the list since.
function arrangedKey(t, since) {
    const orderedAt = ms(t.activeOrderAt);
    if (!t.activeOrderKey || !orderedAt || since > orderedAt) return null;
    const top = newestFirst(orderedAt + 60_000);
    return t.activeOrderKey < top ? top : t.activeOrderKey;
}

// Keys that hold a group at its first member's place (T3's groupMemberKeys). A member with no key
// of its own lists below the members created, and moved, before it. Rows are { t, id }, oldest first.
function groupMemberKeys(members, ownKey, firstKey, ownKeyAt) {
    const formedAt = members.length > 1 ? ms(members[1].t.createdAt) : Infinity;
    const own = members.map((m, i) => ownKey(m.t, i === 0 ? formedAt : undefined));
    const held = members.flatMap((m, i) => (own[i] === null ? [] : [{ key: own[i], at: ownKeyAt(m.t) }]));
    const place = own[0] ?? firstKey(members[0].t, formedAt);
    let floor = place;
    if (own[0] !== null) for (const h of held) if (h.key < floor) floor = h.key;
    return members.map((m, i) => {
        const key = i === 0 ? place : own[i];
        if (key !== null) return key;
        let base = floor;
        for (const h of held) if (h.at < ms(m.t.createdAt) && (base === null || h.key > base)) base = h.key;
        floor = base === null ? null : `${base}n`;
        return floor;
    });
}

function byGroup(rows) {
    const groups = new Map();
    for (const row of rows) {
        if (!row.t.group) continue;
        const members = groups.get(row.t.group.id);
        if (members) members.push(row);
        else groups.set(row.t.group.id, [row]);
    }
    for (const members of groups.values())
        members.sort((a, b) => ms(a.t.createdAt) - ms(b.t.createdAt) || (a.t.id < b.t.id ? -1 : 1));
    return groups;
}

function setSortKeys(rows, groups) {
    for (const row of rows) {
        const { t } = row;
        if (row.section === "active") {
            // A thread goes to the top when it returns from Working.
            const since = Math.max(anchorAt(t), returnedAt(t));
            row.sortKey = arrangedKey(t, since) ?? newestFirst(since);
        } else if (row.section === "working") row.sortKey = newestFirst(Math.max(ms(t.createdAt), sentAt(t)));
        else if (row.section === "snoozed") row.sortKey = oldestFirst(ms(t.snoozedUntil));
        else if (row.section === "settled") row.sortKey = newestFirst(ms(t.settledAt) || activityAt(t));
        // Pins without a key list after the keyed ones ("~" sorts last), newest first.
        else row.sortKey = t.pinOrderKey ?? `~${newestFirst(ms(t.createdAt))}`;
    }
    for (const members of groups.values()) {
        // Active: settled and snoozed members still hold the group's place.
        if (members.some((m) => m.section === "active")) {
            // The first member's place is its last return before the group formed, so later runs don't move it.
            const placedAt = (t, formedAt) =>
                Math.max(anchorAt(t), formedAt === undefined ? 0 : returnedAt(t) > formedAt ? formedAt : returnedAt(t));
            const keys = groupMemberKeys(
                members,
                (t, formedAt) => arrangedKey(t, placedAt(t, formedAt)),
                (t, formedAt) => newestFirst(placedAt(t, formedAt)),
                (t) => ms(t.activeOrderAt) || -Infinity,
            );
            members.forEach((m, i) => m.section === "active" && (m.sortKey = keys[i]));
        }
        const pinned = members.filter((m) => m.section === "pinned");
        if (pinned.length > 0) {
            const own = (t) => t.pinOrderKey ?? null;
            const keys = groupMemberKeys(pinned, own, own, () => -Infinity);
            // Keyless members sit together at the oldest one's place, oldest first.
            const oldest = pinned.find((_, i) => keys[i] === null);
            pinned.forEach((m, i) => {
                m.sortKey = keys[i] ?? `~${newestFirst(ms(oldest.t.createdAt))}${m.t.group.id}${oldestFirst(ms(m.t.createdAt))}`;
            });
        }
    }
}

// --- All machines -----------------------------------------------------------------------------

// Lays out every machine's threads together, since a group can span machines.
// `machines` holds { key, environmentId, threads: Map<id, raw thread> }.
// Returns Map<machine key, Map<id, thread>> with the fields the sidebar shows.
export function layoutThreads(machines, now = Date.now()) {
    let rows = [];
    for (const m of machines) {
        const requests = childRequests(m.threads);
        for (const t of m.threads.values())
            if (isListed(t)) rows.push({ t, machine: m.key, ref: `${m.environmentId}:${t.id}`, request: requests.get(t.id) });
    }

    // A thread moved to another machine leaves a copy behind; list only where it continues.
    const listed = new Set(rows.map((r) => r.ref));
    const copies = new Set();
    for (const { t, ref } of rows) {
        if (t.movedFrom) copies.add(`${t.movedFrom.environmentId}:${t.movedFrom.threadId}`);
        if (t.handoff?.state === "departed" && listed.has(`${t.handoff.environmentId}:${t.handoff.threadId}`)) copies.add(ref);
    }
    rows = rows.filter((r) => !copies.has(r.ref));

    for (const r of rows) {
        r.status = status(r.t, r.request);
        r.section = section(r.t, r.status, r.request, now);
    }
    const groups = byGroup(rows);
    // One pinned member keeps the whole group in Pinned; parked members stay parked.
    for (const members of groups.values())
        if (members.some((m) => m.section === "pinned"))
            for (const m of members) if (m.section === "active") m.section = "pinned";
    setSortKeys(rows, groups);

    const result = new Map(machines.map((m) => [m.key, new Map()]));
    for (const { t, machine, status, section, sortKey } of rows) {
        // Members that joined from an older client can lack the icon.
        const icon = t.group && (groups.get(t.group.id).find((m) => m.t.group.icon)?.t.group.icon ?? null);
        const time = section === "settled" ? ms(t.settledAt) || activityAt(t) : activityAt(t);
        result.get(machine).set(t.id, {
            id: t.id,
            projectId: t.projectId,
            title: t.title ?? "",
            status,
            unseen: unseen(t),
            section,
            sortKey,
            group: t.group ? { id: t.group.id, name: t.group.name, icon } : null,
            activityAt: time,
            snoozedUntil: section === "snoozed" ? ms(t.snoozedUntil) : 0,
        });
    }
    return result;
}

const STEPS = [
    ["core", "核心启动"],
    ["interceptor", "拦截器加载"],
    ["subframe", "存在子域"],
    ["page", "页面初始化"],
    ["uidPage", "从页面获取 UID"],
    ["uidApi", "通过 API 获取 UID"],
    ["data", "获取表情数据"]
];

const ICONS = {
    success: "✓",
    warning: "!",
    failure: "!",
    skipped: "–",
    pending: "…"
};

const currentStatuses = {};

const render = (statuses) => {
    Object.assign(currentStatuses, statuses);
    const list = document.getElementById("status-list");
    list.replaceChildren();

    for (const [key, label] of STEPS) {
        if (key === "subframe" && !location.href.includes("live.bilibili.com")) continue;
        if (key === "subframe" && (!currentStatuses.subframe || currentStatuses.subframe.state === "hidden")) continue;
        if (["uidPage", "uidApi", "data"].includes(key) && !currentStatuses[key]) continue;
        if (key === "uidApi" && currentStatuses.uidPage?.state === "success") continue;
        const status = currentStatuses[key] || { state: "pending" };
        const item = document.createElement("li");
        const icon = document.createElement("span");
        icon.className = `icon ${status.state}`;
        icon.textContent = ICONS[status.state] || ICONS.pending;

        const text = document.createElement("span");
        text.textContent = label;
        if (status.detail) {
            const detail = document.createElement("div");
            detail.className = "detail";
            detail.textContent = status.detail;
            text.appendChild(detail);
        }

        item.append(icon, text);
        list.appendChild(item);
    }
};

chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
    if (chrome.runtime.lastError || !tab?.id) {
        render({ core: { state: "failure", detail: "无法识别当前标签页" } });
        return;
    }

    const tabId = tab.id;
    chrome.runtime.onMessage.addListener((message, sender) => {
        if (sender.tab?.id !== tabId || message.type !== "emoji-enhancer:status") return;
        if (sender.frameId === 0) render(message.statuses);
        else if (message.statuses.subframe) render({ subframe: message.statuses.subframe });
    });

    chrome.tabs.sendMessage(tabId, { type: "emoji-enhancer:get-status" }, { frameId: 0 }, (response) => {
        if (chrome.runtime.lastError || !response) {
            render({ core: { state: "failure", detail: "当前页面未连接扩展脚本，请刷新页面后重试" } });
            return;
        }
        render(response.statuses);
    });
});

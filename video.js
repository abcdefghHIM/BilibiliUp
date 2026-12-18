function loadScript(url) {
    return new Promise((resolve, reject) => {
        if (!url) {
            reject(new Error('loadScript: url is empty'));
            return;
        }

        const parent = document.head || document.documentElement;
        if (!parent) {
            reject(new Error('loadScript: document not ready'));
            return;
        }

        const s = document.createElement('script');
        s.src = url;
        s.async = false;

        const cleanup = () => {
            s.onload = null;
            s.onerror = null;
            s.remove();
        };

        s.onload = () => {
            cleanup();
            resolve();
        };

        s.onerror = () => {
            cleanup();
            reject(new Error(`Failed to load script: ${url}`));
        };

        parent.appendChild(s);
    });
}

const statuses = {};
const isExtensionContextValid = () => {
    try {
        return Boolean(chrome.runtime?.id);
    } catch {
        return false;
    }
};
const reportStatus = (step, state, detail = "") => {
    statuses[step] = { state, detail };
    try {
        if (!isExtensionContextValid()) return;
        chrome.runtime.sendMessage({ type: "emoji-enhancer:status", statuses }, () => void chrome.runtime.lastError);
    } catch (err) {
        if (isExtensionContextValid()) console.error("[EmojiEnhancer] 状态上报失败", err);
    }
};

try {
    if (isExtensionContextValid()) {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (message.type === "emoji-enhancer:get-status") sendResponse({ statuses: { ...statuses } });
        });
    }
} catch (err) {
    if (isExtensionContextValid()) console.error("[EmojiEnhancer] 状态监听器注册失败", err);
}
window.addEventListener("message", (event) => {
    if (event.source === window && event.data?.type === "emoji-enhancer:status") {
        reportStatus(event.data.step, event.data.state, event.data.detail);
    }
});

(async () => {
    try {
        if (!chrome?.runtime?.getURL) {
            throw new Error('Not in Chrome extension context');
        }

        await loadScript(chrome.runtime.getURL('core.js'));
        reportStatus("core", "success");
        await loadScript(chrome.runtime.getURL('video_script.js'));
    } catch (e) {
        reportStatus("core", "failure", e.message);
        console.error(e);
    }
})();

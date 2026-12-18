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

const statuses = {
    core: { state: "pending" },
    interceptor: { state: "pending" },
    uidPage: { state: "pending" },
    uidApi: { state: "pending" },
    data: { state: "pending" }
};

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
        chrome.runtime.sendMessage({ type: "emoji-enhancer:status", statuses }, () => {
            void chrome.runtime.lastError;
        });
    } catch (err) {
        if (isExtensionContextValid()) console.error("[EmojiEnhancer] 状态上报失败", err);
    }
};

const reportSubframeStatus = (frameUrls) => {
    if (frameUrls.length === 0) {
        statuses.subframe = { state: "hidden" };
    } else {
        statuses.subframe = {
            state: "warning",
            detail: `检测到 ${frameUrls.length} 个直播子 frame；暂不处理子 frame 数据`
        };
    }
    reportStatus("subframe", statuses.subframe.state, statuses.subframe.detail);
};

if (window !== window.top) {
    if (/^\/(?:blanc\/)?\d+\/?$/.test(window.location.pathname)) {
        reportStatus("subframe", "warning", `检测到直播子 frame：${window.location.href}`);
    }
} else {
    const detectSubframes = () => {
        const frames = Array.from(document.querySelectorAll("iframe, frame"));
        const liveFrameUrls = frames
            .map((frame) => {
                try {
                    return frame.contentWindow?.location.href || frame.src;
                } catch {
                    return frame.src;
                }
            })
            .filter((url) => {
                try {
                    const parsedUrl = new URL(url, window.location.href);
                    return parsedUrl.hostname === "live.bilibili.com" &&
                        /^\/(?:blanc\/)?\d+\/?$/.test(parsedUrl.pathname);
                } catch {
                    return false;
                }
            });
        reportSubframeStatus(liveFrameUrls);
        return liveFrameUrls.length > 0;
    };

    if (!detectSubframes()) {
        const observer = new MutationObserver(() => {
            detectSubframes();
        });
        observer.observe(document.documentElement, { childList: true, subtree: true });
        document.addEventListener("load", detectSubframes, true);
    }
}

try {
    if (isExtensionContextValid()) {
        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            if (message.type === "emoji-enhancer:get-status") {
                sendResponse({ statuses: { ...statuses } });
                return true;
            }
        });
    }
} catch (err) {
    if (isExtensionContextValid()) console.error("[EmojiEnhancer] 状态监听器注册失败", err);
}

window.addEventListener("message", (event) => {
    if (event.source !== window || event.data?.type !== "emoji-enhancer:status") return;
    reportStatus(event.data.step, event.data.state, event.data.detail);
});

(async () => {
    if (window !== window.top) return;

    try {
        if (!chrome?.runtime?.getURL) {
            throw new Error('Not in Chrome extension context');
        }

        await loadScript(chrome.runtime.getURL('core.js'));
        reportStatus("core", "success");
        await loadScript(chrome.runtime.getURL('live_script.js'));
    } catch (e) {
        reportStatus("core", "failure", e.message);
        console.error(e);
    }
})();

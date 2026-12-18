(async function () {
    const reportStatus = (step, state, detail = "") => {
        window.postMessage({ type: "emoji-enhancer:status", step, state, detail }, "*");
    };
    const core = window.EmojiEnhancerCore;
    try {
        if (!core) throw new Error("核心模块未加载");
        core.setupInterceptor();
        reportStatus("interceptor", "success");
    }
    catch (err) {
        reportStatus("interceptor", "failure", err.message);
        console.error(err);
        return;
    }

    const host = window.location.hostname;
    let mid;

    if (host === 'space.bilibili.com') {
        mid = window.location.pathname.split('/')[1];
    } else if (host === 'www.bilibili.com' && window.location.pathname.startsWith('/opus/')) {
        mid = window.__INITIAL_STATE__?.detail?.basic?.uid;
    }

    if (!mid) {
        reportStatus("page", "warning", "当前页面未找到用户 ID");
        return;
    }
    reportStatus("page", "success", String(mid));
    const loaded = await core.loadAndCache(mid, core.baseBuildData);
    reportStatus("data", loaded ? "success" : "failure", loaded ? `${loaded.rawEmojis.length} 个表情` : "表情数据加载失败");
})();
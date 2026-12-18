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
        console.error("[EmojiEnhancer] 直播页初始化通用拦截器失败", err);
        return;
    }

    //直播间单独走一个拦截器
    const EMOTE_API_PATH = "api.live.bilibili.com/xlive/web-ucenter/v2/emoticon/GetEmoticons";

    const setupInterceptor = () => {
        if (typeof XMLHttpRequest !== 'function') {
            console.error("[EmojiEnhancer] XMLHttpRequest 不可用，无法安装直播表情拦截器");
            return;
        }

        const originalOpen = XMLHttpRequest.prototype.open;
        const originalSend = XMLHttpRequest.prototype.send;

        XMLHttpRequest.prototype.open = function (method, url) {
            this.__emoteUrl = typeof url === 'string' ? url : String(url);
            return originalOpen.apply(this, arguments);
        };

        XMLHttpRequest.prototype.send = function (...args) {
            const xhr = this;
            const url = xhr.__emoteUrl;

            if (!url || !url.includes(EMOTE_API_PATH)) {
                return originalSend.apply(this, args);
            }

            const originalOnReadyStateChange = xhr.onreadystatechange;
            xhr.onreadystatechange = function () {
                if (xhr.readyState === 4) {
                    try {
                        if (!window.preloadEmoji) return;
                        const json = JSON.parse(xhr.responseText);
                        const insertIndex = Math.min(3, json.data.data.length);
                        json.data.data.splice(insertIndex, 0, window.preloadEmoji);
                        const modifiedText = JSON.stringify(json);
                        Object.defineProperty(xhr, 'responseText', {
                            get: () => modifiedText
                        });
                    } catch (e) {
                        console.error("[EmojiEnhancer] 直播间表情包响应解析或注入失败", e);
                    }
                }
                if (typeof originalOnReadyStateChange === 'function') {
                    return originalOnReadyStateChange.apply(xhr, arguments);
                }
            };

            return originalSend.apply(this, args);
        };
        return true;
    };

    let isSuccess = false;

    //     const patchWebpack = () => {
    //         if (!self.webpackChunklive_room) return;

    //         const oldPush = self.webpackChunklive_room.push;

    //         self.webpackChunklive_room.push = function (chunk) {
    //             const modules = chunk[1];
    //             for (const id in modules) {
    //                 if (!modules.hasOwnProperty(id)) continue;

    //                 const originalModule = modules[id];
    //                 const source = originalModule.toString();

    //                 const match = source.match(/this\.emoticonsList\s*=\s*([a-zA-Z0-9_$]+)\.data\s*\|\|\s*\[\]/);
    //                 if (match) {
    //                     const objName = match[1];
    //                     modules[id] = function (t, e, r) {
    //                         let source = originalModule.toString();
    //                         const targetStr = match[0];

    //                         const injectLogic = `(function (data) {
    //     if (window.preloadEmoji) {
    //         try {
    //             const protoPkg = data[0];
    //             const myPkg = Object.assign(Object.create(Object.getPrototypeOf(protoPkg)), protoPkg);

    //             myPkg.current_cover = window.preloadEmoji.current_cover;
    //             myPkg.pkg_descript = "充电表情";
    //             myPkg.pkg_id = 1;
    //             myPkg.pkg_name = "充电表情";
    //             myPkg.pkg_perm = 1;
    //             myPkg.pkg_type = 5;
    //             myPkg.recently_used_emoticons = [];

    //             const protoEmoji = myPkg.emoticons[0];

    //             myPkg.emoticons = [];

    //             for (const emoji of window.preloadEmoji.emoticons) {
    //                 const myEmoji = Object.assign(Object.create(Object.getPrototypeOf(protoEmoji)), protoEmoji);
    //                 myEmoji.bulge_display = 1;
    //                 myEmoji.descript = emoji.descript;
    //                 myEmoji.emoji = emoji.emoji;
    //                 myEmoji.emoticon_id = emoji.emoticon_id;
    //                 myEmoji.emoticon_unique = emoji.emoticon_unique;
    //                 myEmoji.emoticon_value_type = emoji.emoticon_value_type;
    //                 myEmoji.height = emoji.height;
    //                 myEmoji.identity = emoji.identity;
    //                 myEmoji.in_player_area = emoji.in_player_area;
    //                 myEmoji.is_dynamic = emoji.is_dynamic;
    //                 myEmoji.perm = emoji.perm;
    //                 myEmoji.url = emoji.url;
    //                 myEmoji.width = emoji.width;
    //                 myPkg.emoticons.push(myEmoji);
    //             }

    //             data.splice(Math.min(data.length, 3), 0, myPkg);
    //         }
    //         catch (err) {

    //         }

    //     }
    // })(${objName}.data),`;

    //                         source = source.replace(targetStr, injectLogic + targetStr);

    //                         return new Function('t', 'e', 'r', `(${source})(t, e, r)`)(t, e, r);
    //                     };

    //                     isSuccess = true;
    //                 }
    //             }
    //             return oldPush.apply(this, arguments);
    //         };
    //     };

    //     patchWebpack();

    // 没替换成功，走网络拦截器
    if (!isSuccess) {
        // console.warn("未能成功替换webpack模块，尝试使用XHR拦截器");
        if (!setupInterceptor()) {
            reportStatus("interceptor", "failure", "XMLHttpRequest 拦截器未能安装");
            return;
        }
        reportStatus("interceptor", "success");
    }

    const buildLiveData = (emos, mid, perm) => {
        if (!Array.isArray(emos) || emos.length === 0) return null;

        return {
            current_cover: emos[0].icon,
            pkg_descript: "充电表情",
            pkg_name: "充电表情",
            pkg_perm: 1,
            pkg_type: 5,
            pkg_id: 1,
            unlock_identity: 0,
            unlock_need_gift: 0,
            top_show: {
                top_left: {
                    image: "",
                    text: ""
                },
                top_right: {
                    image: "",
                    text: ""
                }
            },
            emoticons: emos.map(item => ({
                bulge_display: 1,
                descript: item.name,
                emoji: item.name,
                emoticon_unique: `upower_[UPOWER_${mid}_${item.name}]`,
                emoticon_value_type: 1,
                identity: 99,
                in_player_area: 1,
                perm: perm,
                url: item.icon,
                is_dynamic: 0,
                width: 162,
                height: 162,
                unlock_need_gift: 0,
                unlock_need_level: 0,
                unlock_show_color: "",
                unlock_show_image: "",
                unlock_show_text: "",
                emoticon_id: item.id
            })),

            recently_used_emoticons: []
        };
    };

    let mid;
    try {
        mid = window.top.__NEPTUNE_IS_MY_WAIFU__?.roomInfoRes?.data?.room_info?.uid;
    } catch (err) {
        console.error("[EmojiEnhancer] 无法读取顶层直播间用户信息", err);
    }

    if (mid) {
        reportStatus("uidPage", "success", String(mid));
        reportStatus("uidApi", "skipped", "页面已提供 UID");
    } else {
        reportStatus("uidPage", "warning", "首次从页面获取 UID 失败，正在尝试 API 回退");
        reportStatus("uidApi", "pending", "准备通过房间号查询");
        let roomId;
        try {
            roomId = window.top.location.pathname.match(/^\/(\d+)/)?.[1];
        } catch (err) {
            console.error("[EmojiEnhancer] 无法读取顶层直播间路径", err);
            reportStatus("uidApi", "failure", err.message);
            return;
        }

        if (!roomId) {
            console.error("[EmojiEnhancer] 顶层页面路径中没有有效直播间号", window.top.location.href);
            reportStatus("uidApi", "failure", "顶层页面路径中没有有效直播间号");
            return;
        }

        try {
            const response = await core.originalFetch.call(window,
                `https://api.live.bilibili.com/room/v1/Room/get_info?room_id=${encodeURIComponent(roomId)}`,
                { method: "GET", credentials: "include" }
            );
            const result = await response.json();
            if (!response.ok || result?.code !== 0 || !result?.data?.uid) {
                console.error("[EmojiEnhancer] 查询直播间用户信息失败", {
                    status: response.status,
                    roomId,
                    result
                });
                reportStatus("uidApi", "failure", "房间信息接口未返回有效 UID");
                return;
            }
            mid = result.data.uid;
            reportStatus("uidApi", "success", String(mid));
        } catch (err) {
            console.error("[EmojiEnhancer] 请求直播间用户信息失败", { roomId, err });
            reportStatus("uidApi", "failure", err.message);
            return;
        }
    }

    const loaded = await core.loadAndCache(mid, (emos, mid, locked) => {
        window.preloadEmoji = buildLiveData(emos, mid, locked ? 0 : 1);
        return core.baseBuildData(emos, mid);
    });
    reportStatus("data", loaded ? "success" : "failure", loaded ? `${loaded.rawEmojis.length} 个表情` : "表情数据加载失败，详情见控制台");
})();
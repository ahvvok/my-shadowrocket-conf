const typeOf = (o) => Object.prototype.toString.call(o).toLowerCase().slice(8, -1)
const toBodyCustomizer = (...bodyCustomizers) => bodyCustomizers.reverse().reduce((bodyCustomizer, factory) => factory(bodyCustomizer), () => ({}))
const jsonBody = (response, by) => by(JSON.parse(new TextDecoder("utf-8").decode(response.body ?? {})))
const jsonHeaders = (response) => {
  const ignore = [
    "etag",
    "content-md5",
    "content-length",
    "content-encoding",
  ]
  const entries = Object.entries(response.headers).filter(([key]) => {
    return !ignore.includes(key.toLowerCase())
  })
  return Object.fromEntries(entries)
}

// 开屏广告
const splashJsonBodyCustomizer = (next) => (request, response) => {
  const allows = [
    "app.bilibili.com/x/v2/splash/show",
    "app.bilibili.com/x/v2/splash/list",
    "app.bilibili.com/x/v2/splash/brand/list",
    "app.bilibili.com/x/v2/splash/event/list2",

    "app.biliapi.net/x/v2/splash/show",
    "app.biliapi.net/x/v2/splash/list",
    "app.biliapi.net/x/v2/splash/brand/list",
    "app.biliapi.net/x/v2/splash/event/list2",
  ]
  const allowed = allows.some(((allow) => request.url?.includes(allow)))
  if (!allowed) {
    return next(request, response)
  }

  try {
    const removal = ["account", "event_list", "preload", "show"]
    return {
      body: jsonBody(response, (body) => {
        if (typeOf(body) === "object") {
          removal.forEach(item => {
            delete body.data[item]
          })
        }
        return JSON.stringify(body)
      }),
      headers: jsonHeaders(response)
    }
  } catch (ex) {
    console.log("[ERROR]", request.url, ex.message)
    return {}
  }
}

// 移除主界面的 Tab 相关组件
const tabJsonBodyCustomizer = (next) => (request, response) => {
  const allows = [
    "app.bilibili.com/x/resource/show/tab",
    "app.biliapi.net/x/resource/show/tab",
  ]
  const allowed = allows.some(((allow) => request.url?.includes(allow)))
  if (!allowed) {
    return next(request, response)
  }

  try {
    // just keep 直播、推荐、热门、追番、影视、消息、首页、关注、会员购、我的
    const keep = [39, 40, 41, 3502, 3503, 3510, 177, 179, 3609, 181]
    return {
      body: jsonBody(response, (body) => {
        if (Object.hasOwn(body.data, "tab")) {
          body.data.tab = body.data.tab
            .filter((it) => keep.includes(it.id))
            .map((it, at) => ({...it, pos: at + 1}))
        }

        if (Object.hasOwn(body.data, "top")) {
          body.data.top = body.data.top
            .filter((it) => keep.includes(it.id))
            .map((it, at) => ({...it, pos: at + 1}))
        }

        if (Object.hasOwn(body.data, "bottom")) {
          body.data.bottom = body.data.bottom
            .filter((it) => keep.includes(it.id))
            .map((it, at) => ({...it, pos: at + 1}))
        }
        return JSON.stringify(body)
      }),
      headers: jsonHeaders(response)
    }
  } catch (ex) {
    console.log("[ERROR]", request.url, ex.message)
    return {}
  }
}

// 推荐页
const recommendJsonBodyCustomizer = (next) => (request, response) => {
  const allows = [
    "app.bilibili.com/x/v2/feed/index",
    "app.biliapi.net/x/v2/feed/index",
  ]
  const allowed = allows.some(((allow) => request.url?.includes(allow)))
  if (!allowed) {
    return next(request, response)
  }

  try {
    return {
      body: jsonBody(response, (body) => {
        if (Object.hasOwn(body.data, "items")) {
          body.data.items = body.data.items.filter((it) => {
            return !Object.hasOwn(it, "ad_info");
          })
        }
        return JSON.stringify(body)
      }),
      headers: jsonHeaders(response)
    }
  } catch (ex) {
    console.log("[ERROR]", request.url, ex.message)
    return {}
  }
}

// 播放页
const playViewJsonBodyCustomizer = (next) => (request, response) => {
  const allows = [
    "app.bilibili.com/pgc/page/bangumi",
    "app.biliapi.net/pgc/page/bangumi",

    "app.bilibili.com/pgc/page/cinema/tab",
    "app.biliapi.net/pgc/page/cinema/tab",
  ]
  const allowed = allows.some(((allow) => request.url?.includes(allow)))
  if (!allowed) {
    return next(request, response)
  }

  try {
    return {
      body: jsonBody(response, (body) => {
        if (Object.hasOwn(body.result, "modules")) {
          body.result.modules.forEach(i => {
            if (i.style.startsWith("banner")) {
              i.items = i.items.filter(j => j.link.includes("play"));
            } else if (i.style.startsWith("function")) {
              i.items = i.items.filter(j => j.blink.startsWith("bilibili"));
            } else if ([241, 1283, 1284, 1441].includes(i.module_id)) {
              i.items = [];
            } else if (i.style.startsWith("tip")) {
              i.items = [];
            }
          });
        }
        return JSON.stringify(body)
      }),
      headers: jsonHeaders(response)
    }
  } catch (ex) {
    console.log("[ERROR]", request.url, ex.message)
  }
}

const playViewMaterialsBodyCustomizer = (next) => (request, response) => {
  const allows = [
    "app.bilibili.com/x/vip/ads/materials",
    "app.biliapi.net/x/vip/ads/materials",
  ]
  const allowed = allows.some(((allow) => request.url?.includes(allow)))
  if (!allowed) {
    return next(request, response)
  }

  try {
    return {
      body: JSON.stringify({ code: -404, message: "-404", ttl: 1, data: null }),
      headers: jsonHeaders(response)
    }
  } catch (ex) {
    console.log("[ERROR]", request.url, ex.message)
    return {}
  }
}

// 个人页面
const mineJsonBodyCustomizer = (next) => (request, response) => {
  const allows = [
    "app.bilibili.com/x/v2/account/mine",
    "app.biliapi.net/x/v2/account/mine",
  ]
  const allowed = allows.some(((allow) => request.url?.includes(allow)))
  if (!allowed) {
    return next(request, response)
  }

  try {
    return {
      body: jsonBody(response, (body) => {
        if (Object.hasOwn(body.data, "sections_v2")) {
          const omitted = [
            "bilibili://uper/user_center/archive_selection", // 创作中心
            "bilibili://smallapp/compose/recentvisit", // 在用小程序
            "https://m.bilibili.com/cheese/home", // 我的课程
            "bilibili://user_center/free_traffic", // 看视频免流量
            "bilibili://game_center/user", // 游戏中心
            "https://live.bilibili.com/p/html/live-app-center/", // 我的直播
            "https://cm.bilibili.com/offline-fly-h5", // 必火推广
            "https://www.bilibili.com/blackboard/", // 能量加油站, 社区中心
            "https://mall.bilibili.com/neul-next/circle/index.html", // 工坊
            "bilibili://uper/homevc", // 创作中心
            "https://love.bilibili.com/h5/", // 哔哩哔哩公益
          ]
          body.data.sections_v2 = body.data.sections_v2
            .filter((it) => {
              // 尝试去除创作中心
              return !omitted.some((o) => it.button?.url?.startsWith(o))
            })
            .map((it) => {
              if (Object.hasOwn(it, "items")) {
                return {
                  ...it,
                  items: it.items.filter((item) => {
                    return !omitted.some((o) => item.uri?.toLowerCase()?.startsWith(o))
                  })
                }
              }
              return it
            })
        }
        return JSON.stringify(body)
      }),
      headers: jsonHeaders(response)
    }
  } catch (ex) {
    console.log("[ERROR MINE]", ex.message)
    return {}
  }
}

const peakJsonBodyCustomizer = (next) => (request, response) => {
  const allows = [
    "app.bilibili.com/x/resource/peak/download",
    "app.biliapi.net/x/resource/peak/download",
  ]
  const allowed = allows.some(((allow) => request.url?.includes(allow)))
  if (!allowed) {
    return next(request, response)
  }

  try {
    return {
      body: jsonBody(response, (body) => {
        return JSON.stringify({
          ...body,
          data: {
            ver: body.data.ver,
            resource: []
          }
        })
      }),
      headers: jsonHeaders(response)
    }
  } catch (ex) {
    console.log("[ERROR]", request.url, ex.message)
    return {}
  }
}

const trackerJsonBodyCustomizer = (next) => (request, response) => {
  const allows = [
    "app.bilibili.com/x/pd-proxy/tracker",
    "app.biliapi.net/x/pd-proxy/tracker",
  ]
  const allowed = allows.some(((allow) => request.url?.includes(allow)))
  if (!allowed) {
    return next(request, response)
  }

  try {
    return {
      body: jsonBody(response, (body) => {
        return JSON.stringify({ ...body, data: {} })
      }),
      headers: jsonHeaders(response)
    }
  } catch (ex) {
    console.log("[ERROR]", request.url, ex.message)
    return {}
  }
}

const jsonBodyCustomizer = (next) => (request, response) => {
  const [, type] = Object.entries(response.headers).find(([key]) => {
    return key.toLowerCase() === "content-type"
  }) || []
  if (!type?.startsWith("application/json")) {
    return next(request, response)
  }

  const bodyCustomizer = toBodyCustomizer(
    splashJsonBodyCustomizer,
    tabJsonBodyCustomizer,
    recommendJsonBodyCustomizer,
    playViewJsonBodyCustomizer,
    playViewMaterialsBodyCustomizer,
    mineJsonBodyCustomizer,
    peakJsonBodyCustomizer,
    trackerJsonBodyCustomizer,
  )
  return bodyCustomizer(request, response)
}

const grpcBodyCustomizer = (next) => (request, response) => {
  const [, type] = Object.entries(response.headers)
    .find(([key]) => {
      return key.toLowerCase() === "content-type"
    }) || []
  if (!type?.startsWith("application/grpc")) {
    return next(request, response)
  }

  const bodyCustomizer = toBodyCustomizer()
  return bodyCustomizer(request, response)
}

$done(toBodyCustomizer(jsonBodyCustomizer, grpcBodyCustomizer)($request, $response))

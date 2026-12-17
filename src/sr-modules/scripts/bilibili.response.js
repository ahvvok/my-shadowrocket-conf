import { TextDecoder } from "fastestsmallesttextencoderdecoder"

const toBodyCustomizer = (...bodyCustomizers) => bodyCustomizers.reverse().reduce((bodyCustomizer, factory) => factory(bodyCustomizer), () => ({}))

const splashJsonBodyCustomizer = (next) => (request, response) => {
  const allows = [
    "https://app.bilibili.com/x/v2/splash/show",
    "https://app.bilibili.com/x/v2/splash/list",
    "https://app.bilibili.com/x/v2/splash/event"
  ]
  const allowed = allows.some(((allow) => request.url?.startsWith(allow)))
  if (!allowed) {
    return next(request, response)
  }

  try {
    const decoded = new TextDecoder().decode(response.body)
    const body = JSON.parse(decoded)

    if (Object.hasOwn(body.data, "keep_ids")) {
      body.data.keep_ids = []
    }

    if (Object.hasOwn(body.data, "list")) {
      body.data.list = body.data.list.filter((it) => {
        return !Boolean(it?.is_ad)
      })
    }

    if (Object.hasOwn(body.data, "show")) {
      body.data.show = []
    }

    if (Object.hasOwn(body.data, "event_list")) {
      body.data.event_list = []
    }
    return {body: JSON.stringify(body)}
  } catch (ex) {
    console.log("[ERROR SPLASH]", ex.message)
    return {}
  }
}

const adgJsonBodyCustomizer = (next) => (request, response) => {
  const allows = [
    "https://app.bilibili.com/x/v2/feed/index"
  ]
  const allowed = allows.some(((allow) => request.url?.startsWith(allow)))
  if (!allowed) {
    return next(request, response)
  }

  try {
    const decoded = new TextDecoder().decode(response.body)
    const body = JSON.parse(decoded)

    // handle items data
    if (Object.hasOwn(body.data, "items")) {
      body.data.items = body.data.items.filter((it) => {
        return !Object.hasOwn(it, "ad_info");
      })
    }
    return {body: JSON.stringify(body)}
  } catch (ex) {
    console.log("[ERROR ADG]", ex.message)
    return {}
  }
}

const mineJsonBodyCustomizer = (next) => (request, response) => {
  const allows = [
    "https://app.bilibili.com/x/v2/account/mine"
  ]
  const allowed = allows.some(((allow) => request.url?.startsWith(allow)))
  if (!allowed) {
    return next(request, response)
  }

  try {
    const decoded = new TextDecoder().decode(response.body)
    const body = JSON.parse(decoded)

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
    return {body: JSON.stringify(body)}
  } catch (ex) {
    console.log("[ERROR MINE]", ex.message)
    return {}
  }
}

const othersJsonBodyCustomizer = (next) => (request, response) => {
  const allows = [
    "https://api.bilibili.com/x/pd-proxy/tracker",
    "https://app.bilibili.com/x/resource/peak/download"
  ]
  const allowed = allows.some(((allow) => request.url?.startsWith(allow)))
  if (!allowed) {
    return next(request, response)
  }

  try {
    const decoded = new TextDecoder().decode(response.body)
    const body = JSON.parse(decoded)

    // handle resource data
    if (Object.hasOwn(body.data, "resource")) {
      body.data = {
        ver: body.data.ver,
        resource: []
      }
    } else if (Object.hasOwn(body, "data")) {
      // handle tracker data
      body.data = {}
    }

    return {body: JSON.stringify(body)}
  } catch (ex) {
    console.log("[ERROR OTHERS]", ex.message)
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
    adgJsonBodyCustomizer,
    mineJsonBodyCustomizer,
    othersJsonBodyCustomizer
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

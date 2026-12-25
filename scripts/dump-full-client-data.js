/**
 * 在 MilkyWayIdle 游戏页面（已登录）的 DevTools 控制台里整段粘贴运行，
 * 会把当前客户端的整份游戏数据（init_client_data 里的各类 DetailMap）导出成
 * client-data.json 下载到本地。
 *
 * 之后把下载到的文件放到 scripts/data/client-data.json，
 * 再执行 npm run sync:game-data 即可重建 public/data/data.json。
 *
 * 说明：
 * - localStorage.initClientData 是 LZString(UTF-16) 压缩的整份 init_client_data，
 *   页面里没有暴露 LZString，所以这里内联了一份解压实现（与 dump-client-data.js 相同）。
 * - 只导出数据表（键名以 Map / Table / List 结尾）与版本信息，角色、行情、聊天等
 *   个人数据一律不导出。
 * - 脚本只读取 localStorage，不修改任何游戏数据。
 */
(function () {
  var f = String.fromCharCode

  function decompress(length, resetValue, getNextValue) {
    var dictionary = []
    var enlargeIn = 4
    var dictSize = 4
    var numBits = 3
    var entry = ""
    var result = []
    var w
    var bits
    var resb
    var maxpower
    var power
    var c
    var data = { val: getNextValue(0), position: resetValue, index: 1 }
    for (var i = 0; i < 3; i += 1) dictionary[i] = i
    bits = 0
    maxpower = Math.pow(2, 2)
    power = 1
    while (power !== maxpower) {
      resb = data.val & data.position
      data.position >>= 1
      if (data.position === 0) {
        data.position = resetValue
        data.val = getNextValue(data.index++)
      }
      bits |= (resb > 0 ? 1 : 0) * power
      power <<= 1
    }
    var next = bits
    if (next === 0) {
      bits = 0
      maxpower = Math.pow(2, 8)
      power = 1
      while (power !== maxpower) {
        resb = data.val & data.position
        data.position >>= 1
        if (data.position === 0) {
          data.position = resetValue
          data.val = getNextValue(data.index++)
        }
        bits |= (resb > 0 ? 1 : 0) * power
        power <<= 1
      }
      c = f(bits)
    }
    else if (next === 1) {
      bits = 0
      maxpower = Math.pow(2, 16)
      power = 1
      while (power !== maxpower) {
        resb = data.val & data.position
        data.position >>= 1
        if (data.position === 0) {
          data.position = resetValue
          data.val = getNextValue(data.index++)
        }
        bits |= (resb > 0 ? 1 : 0) * power
        power <<= 1
      }
      c = f(bits)
    }
    else {
      return ""
    }
    dictionary[3] = c
    w = c
    result.push(c)
    for (;;) {
      if (data.index > length) return ""
      bits = 0
      maxpower = Math.pow(2, numBits)
      power = 1
      while (power !== maxpower) {
        resb = data.val & data.position
        data.position >>= 1
        if (data.position === 0) {
          data.position = resetValue
          data.val = getNextValue(data.index++)
        }
        bits |= (resb > 0 ? 1 : 0) * power
        power <<= 1
      }
      c = bits
      if (c === 0) {
        bits = 0
        maxpower = Math.pow(2, 8)
        power = 1
        while (power !== maxpower) {
          resb = data.val & data.position
          data.position >>= 1
          if (data.position === 0) {
            data.position = resetValue
            data.val = getNextValue(data.index++)
          }
          bits |= (resb > 0 ? 1 : 0) * power
          power <<= 1
        }
        dictionary[dictSize++] = f(bits)
        c = dictSize - 1
        enlargeIn--
      }
      else if (c === 1) {
        bits = 0
        maxpower = Math.pow(2, 16)
        power = 1
        while (power !== maxpower) {
          resb = data.val & data.position
          data.position >>= 1
          if (data.position === 0) {
            data.position = resetValue
            data.val = getNextValue(data.index++)
          }
          bits |= (resb > 0 ? 1 : 0) * power
          power <<= 1
        }
        dictionary[dictSize++] = f(bits)
        c = dictSize - 1
        enlargeIn--
      }
      else if (c === 2) {
        return result.join("")
      }
      if (enlargeIn === 0) {
        enlargeIn = Math.pow(2, numBits)
        numBits++
      }
      if (dictionary[c] !== undefined) {
        entry = dictionary[c]
      }
      else if (c === dictSize) {
        entry = w + w.charAt(0)
      }
      else {
        return null
      }
      result.push(entry)
      dictionary[dictSize++] = w + entry.charAt(0)
      enlargeIn--
      w = entry
      if (enlargeIn === 0) {
        enlargeIn = Math.pow(2, numBits)
        numBits++
      }
    }
  }

  function lzDecompress(input) {
    return decompress(input.length, 16384, function (index) {
      return input.charCodeAt(index) - 32
    })
  }

  var raw = localStorage.getItem("initClientData")
  if (!raw) {
    console.error("没有找到 initClientData，请确认已登录并进入游戏页面")
    return
  }
  var source = JSON.parse(lzDecompress(raw))
  if (!source || !source.itemDetailMap) {
    console.error("initClientData 结构异常，未包含 itemDetailMap")
    return
  }

  var DATA_KEY_PATTERN = /(Map|Table|List)$/
  var META_KEYS = ["type", "gameVersion", "versionTimestamp", "currentTimestamp"]
  var payload = {}
  var kept = []
  for (var key in source) {
    if (META_KEYS.indexOf(key) !== -1 || DATA_KEY_PATTERN.test(key)) {
      payload[key] = source[key]
      kept.push(key)
    }
  }
  payload.type = payload.type || "init_client_data"

  var url = URL.createObjectURL(new Blob([JSON.stringify(payload)], { type: "application/json" }))
  var link = document.createElement("a")
  link.href = url
  link.download = "client-data.json"
  link.click()
  setTimeout(function () {
    URL.revokeObjectURL(url)
  }, 1000)
  console.log(
    "已导出 " + kept.length + " 张数据表，" +
    Object.keys(payload.itemDetailMap).length + " 个物品，" +
    Object.keys(payload.actionDetailMap || {}).length + " 个动作，" +
    "版本 " + payload.gameVersion
  )
  console.log("保留的键：" + kept.join(", "))
})()

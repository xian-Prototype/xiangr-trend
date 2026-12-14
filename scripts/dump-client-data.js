/**
 * 在 MilkyWayIdle 游戏页面（已登录）的 DevTools 控制台里整段粘贴运行，
 * 会把当前客户端的物品表导出成 client-items.json 下载到本地。
 *
 * 之后把下载到的文件放到 scripts/data/client-items.json，
 * 再执行 pnpm sync:data 即可重建 public/data/items.json。
 *
 * 说明：localStorage.initClientData 是 LZString(UTF-16) 压缩的整份 init_client_data，
 * 页面里没有暴露 LZString，所以这里内联了一份解压实现。脚本只读取，不修改任何游戏数据。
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
  var data = JSON.parse(lzDecompress(raw))
  var items = {}
  var details = data.itemDetailMap || {}
  for (var hrid in details) {
    var detail = details[hrid]
    if (!detail || !detail.name) continue
    items[hrid.replace("/items/", "")] = [detail.name, detail.itemLevel ?? 0, detail.isTradable ? 1 : 0]
  }
  var payload = {
    version: data.gameVersion,
    versionTimestamp: data.versionTimestamp,
    items: items
  }
  var url = URL.createObjectURL(new Blob([JSON.stringify(payload)], { type: "application/json" }))
  var link = document.createElement("a")
  link.href = url
  link.download = "client-items.json"
  link.click()
  setTimeout(function () {
    URL.revokeObjectURL(url)
  }, 1000)
  console.log("已导出 " + Object.keys(items).length + " 个物品，版本 " + payload.version)
})()

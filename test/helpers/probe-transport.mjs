// 仅替换网络传输，供真实插件执行诊断；不访问用户代理或公网。
export const probes = { proxy: 200, direct: 200, calls: [], cancellations: [] }
export class Agent {
  channel = 'direct'
  async close() {}
}
export class ProxyAgent extends Agent {
  channel = 'proxy'
}

function statusFor(channel, method) {
  const configured = probes[channel]
  if (configured instanceof Error) return configured
  if (configured && typeof configured === 'object') {
    const value = configured[method] ?? configured.default
    if (value === undefined) throw new Error(`no fake response for ${channel} ${method}`)
    return value
  }
  return configured
}

export async function fetch(url, { method, dispatcher }) {
  const channel = dispatcher.channel
  probes.calls.push({ channel, method, url: String(url) })
  const result = statusFor(channel, method)
  if (result instanceof Error) throw result
  return {
    status: result,
    body: {
      async cancel() {
        probes.cancellations.push({ channel, method })
      },
    },
  }
}

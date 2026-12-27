import { useMemory } from "./useMemory"

/**
 * 带「还原默认值」能力的参数状态。
 * 参数照旧落在 localStorage，reset 会用默认值深拷贝覆盖当前参数。
 */
export function useToolParams<T extends Record<string, any>>(key: string, defaults: T) {
  const params = useMemory(key, defaults) as Ref<T>

  function reset() {
    params.value = JSON.parse(JSON.stringify(defaults)) as T
  }

  return { params, reset }
}

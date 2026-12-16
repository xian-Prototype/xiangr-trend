interface PaginationData {
  total?: number
  currentPage?: number
  pageSizes?: number[]
  pageSize?: number
  layout?: string
}

/** 默认的分页参数 */
const DEFAULT_PAGINATION_DATA = {
  total: 0,
  currentPage: 1,
  pageSizes: [10, 20, 50],
  pageSize: 20,
  layout: "total, sizes, prev, pager, next, jumper"
}

/** 分页 Composable（与旧站逻辑一致） */
export function usePagination(initPaginationData: PaginationData = {}, memoryKey?: string) {
  const loadSavedPageSize = () => {
    if (!memoryKey) return null
    try {
      const saved = localStorage.getItem(memoryKey)
      return saved ? Number.parseInt(saved, 10) : null
    } catch (e) {
      console.error("读取本地存储失败:", e)
      return null
    }
  }

  const initialData = {
    ...DEFAULT_PAGINATION_DATA,
    ...initPaginationData,
    pageSize: loadSavedPageSize() || initPaginationData.pageSize || DEFAULT_PAGINATION_DATA.pageSize
  }

  const paginationData = reactive(initialData)

  watch(
    () => paginationData.pageSize,
    (newSize) => {
      if (!memoryKey) return
      try {
        localStorage.setItem(memoryKey, String(newSize))
      } catch (e) {
        console.error("保存到本地存储失败:", e)
      }
    },
    { immediate: true }
  )

  const handleCurrentChange = (value: number) => {
    paginationData.currentPage = value
  }
  const handleSizeChange = (value: number) => {
    paginationData.pageSize = value
  }

  return { paginationData, handleCurrentChange, handleSizeChange }
}

import { useEffect, useRef } from 'react'

/** What is open, newest last */
const open: { current: () => void }[] = []
let timer: ReturnType<typeof setTimeout>
let leaving = false

// While anything is open there is one extra step in the browser's history for
// Back to use up. Waiting a moment lets one thing close as the next one opens.
function settle() {
  clearTimeout(timer)
  timer = setTimeout(() => {
    if (leaving) return
    const extraStep = Boolean(history.state?.overlay)
    if (open.length > 0 && !extraStep) history.pushState({ ...history.state, overlay: true }, '')
    if (open.length === 0 && extraStep) { leaving = true; history.back() }
  })
}

function onPop() {
  if (leaving) leaving = false // our own step back, not the person's
  else open.at(-1)?.current()
  settle()
}

/** Makes the phone's Back button close this, rather than leave the album */
export function useBack(isOpen: boolean, close: () => void) {
  const latest = useRef(close)
  latest.current = close

  useEffect(() => {
    if (!isOpen) return
    window.addEventListener('popstate', onPop) // the same function, so it is only added once
    open.push(latest)
    settle()
    return () => {
      open.splice(open.indexOf(latest), 1)
      settle()
    }
  }, [isOpen])
}

export function startWorldClock(clocks) {
  const template = document.querySelector('#clock-face')
  const displays = [...clocks].map(element => {
    const dial = template.content.firstElementChild.cloneNode(true)
    element.parentElement.prepend(dial)
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: element.dataset.clock, hourCycle: 'h23',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
    })
    return {element, dial, formatter}
  })
  if (!displays.length) return

  let timer
  function update() {
    clearTimeout(timer)
    if (document.hidden) return
    const now = new Date()
    const instant = now.toISOString()
    for (const {element, dial, formatter} of displays) {
      const parts = Object.fromEntries(formatter.formatToParts(now).map(part => [part.type, part.value]))
      const seconds = Number(parts.second)
      const minutes = Number(parts.minute) + seconds / 60
      const hours = Number(parts.hour) % 12 + minutes / 60
      dial.style.setProperty('--hour-angle', hours * 30 + 'deg')
      dial.style.setProperty('--minute-angle', minutes * 6 + 'deg')
      dial.style.setProperty('--second-angle', seconds * 6 + 'deg')
      element.textContent = [parts.hour, parts.minute, parts.second].join(':')
      element.dateTime = instant
    }
    timer = setTimeout(update, 1000 - now.getTime() % 1000)
  }
  document.addEventListener('visibilitychange', update)
  update()
}

window.__ModuleLoader__.load({
  id: 'dsh-movable-composer',
  factory(require) {
    'use strict'

    const React = require('react')
    const { Tooltip } = require('@deepseek-ai/dsh-client-ui-primitives/client')
    const h = React.createElement

    const NS = 'movable-composer'
    const STORAGE_KEY = 'dsh.movable-composer.state.v1'
    const STYLE_ID = 'dsh-movable-composer/style'
    const FLOAT_ATTR = 'data-dsh-mc-float'
    const SEAT_ATTR = 'data-dsh-mc-float-seat'
    const OWNER_ATTR = 'data-dsh-mc-owner'
    const GRIP_ATTR = 'data-dsh-mc-grip'
    const MARGIN = 8
    const MIN_WIDTH = 160
    const DRAG_THRESHOLD = 3
    const NUDGE = 16
    const NUDGE_LARGE = 64

    const LOCALES = {
      zh: {
        'aria.docked': '移动输入框（当前已停靠）',
        'aria.floating': '移动输入框（悬浮中，方向键可移动）',
        'aria.dragging': '正在移动输入框',
        'tip.docked': '拖动输入框到任意位置 · 点击开启自由移动',
        'tip.floating': '拖动继续移动 · 方向键微调 · 点击恢复停靠',
        'tip.dragging': '松开以放置输入框 · Esc 取消',
      },
      en: {
        'aria.docked': 'Move composer (docked)',
        'aria.floating': 'Move composer (floating; arrow keys move it)',
        'aria.dragging': 'Moving composer',
        'tip.docked': 'Drag the composer anywhere · Click to float it',
        'tip.floating': 'Drag to move · Arrow keys to nudge · Click to dock',
        'tip.dragging': 'Release to drop · Esc to cancel',
      },
    }

    const STYLE_TEXT = `
${`[${SEAT_ATTR}] { will-change: auto !important; }`}
[${FLOAT_ATTR}] {
  position: fixed !important;
  left: var(--dsh-mc-x, 8px) !important;
  top: var(--dsh-mc-y, 8px) !important;
  width: var(--dsh-mc-w, 640px) !important;
  max-width: calc(100vw - 16px) !important;
  margin: 0 !important;
  box-sizing: border-box !important;
  z-index: 70 !important;
  -webkit-app-region: no-drag !important;
}
[${FLOAT_ATTR}] [data-composer-card] {
  box-shadow:
    0 0 0 1px color-mix(in srgb, var(--dsw-alias-state-business-primary) 42%, transparent),
    var(--dsw-elevation-soft),
    0 20px 52px rgba(0, 0, 0, 0.28) !important;
}
[${GRIP_ATTR}] {
  display: none;
  place-items: center;
  flex: none;
  width: 32px;
  height: 32px;
  margin: 0;
  padding: 0;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--dsw-alias-label-secondary);
  cursor: grab;
  opacity: 0.72;
  touch-action: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-app-region: no-drag;
  transition: background-color 150ms ease, color 150ms ease, opacity 150ms ease, box-shadow 150ms ease;
}
[${OWNER_ATTR}] [${GRIP_ATTR}] {
  display: inline-grid;
}
[${GRIP_ATTR}]:hover {
  opacity: 1;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-interactive-bg-hover-solid);
}
[${GRIP_ATTR}]:active {
  cursor: grabbing;
}
[${GRIP_ATTR}]:focus-visible {
  opacity: 1;
  outline: none;
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 0 0 2px var(--dsw-alias-state-business-primary);
}
[${GRIP_ATTR}][data-floating="true"] {
  opacity: 1;
  color: var(--dsw-alias-state-business-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 14%, transparent);
}
[${GRIP_ATTR}][data-floating="true"]:hover {
  color: var(--dsw-alias-state-business-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 22%, transparent);
}
[${GRIP_ATTR}][data-dragging="true"] {
  cursor: grabbing;
  opacity: 1;
  color: var(--dsw-alias-state-business-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 20%, transparent);
}
`

    // ---------------------------------------------------------------------
    // State: one small external store shared by the grip and the controller.
    // ---------------------------------------------------------------------

    const DEFAULT_STATE = Object.freeze({ floating: false, x: 0, y: 0, width: 0 })

    function finite(value) {
      return typeof value === 'number' && Number.isFinite(value)
    }

    function loadState() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY)
        if (!raw) return DEFAULT_STATE
        const data = JSON.parse(raw)
        if (!data || data.v !== 1 || typeof data.floating !== 'boolean') return DEFAULT_STATE
        if (!data.floating) return DEFAULT_STATE
        if (!finite(data.x) || !finite(data.y) || !finite(data.width) || data.width <= 0) {
          return DEFAULT_STATE
        }
        return { floating: true, x: data.x, y: data.y, width: data.width }
      } catch (_error) {
        return DEFAULT_STATE
      }
    }

    function persistState(value) {
      try {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ v: 1, floating: !!value.floating, x: value.x, y: value.y, width: value.width }),
        )
      } catch (_error) {
        // A read-only or full localStorage must not break moving the composer.
      }
    }

    let state = loadState()
    const listeners = new Set()

    function getSnapshot() {
      return state
    }

    function subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }

    function setState(patch) {
      const next = Object.assign({}, state, patch)
      if (
        next.floating === state.floating &&
        next.x === state.x &&
        next.y === state.y &&
        next.width === state.width
      ) {
        return
      }
      state = next
      persistState(state)
      for (const listener of Array.from(listeners)) {
        try {
          listener()
        } catch (_error) {
          // One faulty subscriber must not prevent the others from updating.
        }
      }
      if (started) sync()
    }

    // ---------------------------------------------------------------------
    // DOM controller. All geometry is in CSS pixels and kept inside an 8px
    // viewport margin. The surface is the InputBar root (the card's parent),
    // never the seat: in hero phase the seat also contains the headline.
    // ---------------------------------------------------------------------

    let started = false
    let target = null
    let styleElement = null
    let mutationObserver = null
    let resizeObserver = null
    let rafId = 0
    let dragContext = null

    // DSH can mount a second composer at the same time (for example in a
    // side panel). Only the controller's target gets OWNER_ATTR; CSS hides
    // every other grip, so a dormant grip can never move another composer.

    function clamp(value, min, max) {
      return Math.min(Math.max(value, min), Math.max(min, max))
    }

    function cssPx(value) {
      return Math.round(value * 100) / 100 + 'px'
    }

    function isUsable(element) {
      if (!element || !element.isConnected) return false
      const rect = element.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return false
      const style = window.getComputedStyle(element)
      return style.visibility !== 'hidden' && style.display !== 'none'
    }

    function findTarget() {
      if (target && target.isConnected && target.querySelector('[data-composer-card]') && isUsable(target)) {
        return target
      }
      const cards = document.querySelectorAll('[data-composer-card]')
      for (const card of Array.from(cards)) {
        const surface = card.parentElement
        if (surface && isUsable(surface)) return surface
      }
      return null
    }

    function cleanupTarget() {
      if (resizeObserver) resizeObserver.disconnect()
      if (!target) return
      target.removeAttribute(OWNER_ATTR)
      target.removeAttribute(FLOAT_ATTR)
      target.style.removeProperty('--dsh-mc-x')
      target.style.removeProperty('--dsh-mc-y')
      target.style.removeProperty('--dsh-mc-w')
      const seat = target.closest('[data-composer-seat]')
      if (seat) seat.removeAttribute(SEAT_ATTR)
    }

    function undockDom() {
      if (!target) return
      if (target.hasAttribute(FLOAT_ATTR)) target.removeAttribute(FLOAT_ATTR)
      target.style.removeProperty('--dsh-mc-x')
      target.style.removeProperty('--dsh-mc-y')
      target.style.removeProperty('--dsh-mc-w')
      const seat = target.closest('[data-composer-seat]')
      if (seat && seat.hasAttribute(SEAT_ATTR)) seat.removeAttribute(SEAT_ATTR)
      if (resizeObserver) resizeObserver.disconnect()
    }

    function applyFloating() {
      if (!target) return
      const viewportWidth = Math.max(1, window.innerWidth)
      const viewportHeight = Math.max(1, window.innerHeight)
      const maxWidth = Math.max(60, viewportWidth - MARGIN * 2)
      const wantedWidth = finite(state.width) && state.width > 0 ? state.width : maxWidth
      const width = Math.round(clamp(wantedWidth, Math.min(MIN_WIDTH, maxWidth), maxWidth))
      const x = Math.round(clamp(state.x, MARGIN, viewportWidth - MARGIN - width))
      const provisionalY = Math.round(Math.max(MARGIN, finite(state.y) ? state.y : MARGIN))

      target.style.setProperty('--dsh-mc-w', width + 'px')
      target.style.setProperty('--dsh-mc-x', x + 'px')
      target.style.setProperty('--dsh-mc-y', provisionalY + 'px')

      const seat = target.closest('[data-composer-seat]')
      if (seat) seat.setAttribute(SEAT_ATTR, '')
      target.setAttribute(FLOAT_ATTR, '')

      // Height depends on width and on the active draft. Measure after the
      // surface has been detached from the flow, then clamp both axes again.
      const rect = target.getBoundingClientRect()
      const y = Math.round(clamp(state.y, MARGIN, viewportHeight - MARGIN - rect.height))
      target.style.setProperty('--dsh-mc-y', y + 'px')
      target.style.setProperty('--dsh-mc-x', x + 'px')
    }

    function sync() {
      if (!started) return
      const found = findTarget()
      if (found !== target) {
        cleanupTarget()
        target = found
        if (target) target.setAttribute(OWNER_ATTR, '')
      }
      if (!target) return
      if (resizeObserver) {
        resizeObserver.disconnect()
        if (state.floating) {
          try {
            resizeObserver.observe(target, { box: 'border-box' })
          } catch (_error) {
            resizeObserver.observe(target)
          }
        }
      }
      if (state.floating) applyFloating()
      else undockDom()
    }

    function scheduleSync() {
      if (!started || dragContext || rafId) return
      rafId = window.requestAnimationFrame(() => {
        rafId = 0
        if (started && !dragContext) sync()
      })
    }

    function ensureTarget(surface) {
      if (!surface) return false
      if (target !== surface) {
        cleanupTarget()
        target = surface
        if (target) target.setAttribute(OWNER_ATTR, '')
        if (started) sync()
      }
      return true
    }

    function measureDocked(surface) {
      const card = surface.querySelector('[data-composer-card]')
      if (!card) return null
      const cardRect = card.getBoundingClientRect()
      const surfaceRect = surface.getBoundingClientRect()
      const computed = window.getComputedStyle(surface)
      const padLeft = parseFloat(computed.paddingLeft) || 0
      const padRight = parseFloat(computed.paddingRight) || 0
      const viewportWidth = Math.max(1, window.innerWidth)
      const viewportHeight = Math.max(1, window.innerHeight)
      const maxWidth = Math.max(60, viewportWidth - MARGIN * 2)
      const width = Math.round(clamp(cardRect.width + padLeft + padRight, Math.min(MIN_WIDTH, maxWidth), maxWidth))
      const x = Math.round(clamp(cardRect.left - padLeft, MARGIN, viewportWidth - MARGIN - width))
      const y = Math.round(clamp(surfaceRect.top, MARGIN, viewportHeight - MARGIN - surfaceRect.height))
      return { x, y, width, height: surfaceRect.height }
    }

    function toggle(surface) {
      if (!started || dragContext) return
      if (!ensureTarget(surface)) return
      if (state.floating) {
        setState({ floating: false })
      } else {
        const measured = measureDocked(surface)
        if (!measured) return
        setState({ floating: true, x: measured.x, y: measured.y, width: measured.width })
      }
    }

    function dock() {
      if (!started || dragContext || !state.floating) return
      setState({ floating: false })
    }

    function nudge(dx, dy) {
      if (!started || dragContext || !state.floating || !target) return
      const rect = target.getBoundingClientRect()
      const viewportWidth = Math.max(1, window.innerWidth)
      const viewportHeight = Math.max(1, window.innerHeight)
      const width = Math.round(rect.width)
      const height = Math.round(rect.height)
      const x = Math.round(clamp(Math.round(rect.left) + dx, MARGIN, viewportWidth - MARGIN - width))
      const y = Math.round(clamp(Math.round(rect.top) + dy, MARGIN, viewportHeight - MARGIN - height))
      setState({ x, y, width })
    }

    function beginDrag(surface, pointerId, clientX, clientY) {
      if (!started || dragContext) return null
      if (!ensureTarget(surface)) return null
      let start
      if (state.floating) {
        const rect = surface.getBoundingClientRect()
        start = {
          x: Math.round(rect.left),
          y: Math.round(rect.top),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        }
      } else {
        start = measureDocked(surface)
      }
      if (!start) return null
      dragContext = {
        pointerId,
        surface,
        startX: clientX,
        startY: clientY,
        wasFloating: state.floating,
        activated: state.floating,
        moved: false,
        start,
        base: null,
        rect: start,
      }
      return dragContext
    }

    function dragMove(drag, dx, dy) {
      if (!drag || dragContext !== drag) return
      const surface = drag.surface

      if (!drag.activated) {
        drag.activated = true
        // Detach at the visual docked position first. The threshold has
        // already been crossed, so this never changes layout on a plain tap.
        setState({ floating: true, x: drag.start.x, y: drag.start.y, width: drag.start.width })
      }
      if (!drag.base) {
        const initial = surface.getBoundingClientRect()
        drag.base = { x: Math.round(initial.left), y: Math.round(initial.top) }
      }

      const rect = surface.getBoundingClientRect()
      const viewportWidth = Math.max(1, window.innerWidth)
      const viewportHeight = Math.max(1, window.innerHeight)
      const width = Math.round(rect.width)
      const height = Math.round(rect.height)
      const x = Math.round(clamp(drag.base.x + dx, MARGIN, viewportWidth - MARGIN - width))
      const y = Math.round(clamp(drag.base.y + dy, MARGIN, viewportHeight - MARGIN - height))
      surface.style.setProperty('--dsh-mc-x', x + 'px')
      surface.style.setProperty('--dsh-mc-y', y + 'px')
      drag.rect = { x, y, width, height }
    }

    function endDrag(drag, cancelled) {
      if (!drag || dragContext !== drag) return
      dragContext = null
      if (!drag.moved) return
      if (cancelled) {
        if (!drag.wasFloating) {
          setState({ floating: false })
        } else {
          setState({ x: drag.start.x, y: drag.start.y, width: drag.start.width })
          // If the restored numbers equal the persisted ones setState is a
          // no-op, so repaint explicitly to undo the live drag transforms.
          if (started) sync()
        }
        return
      }
      setState({ floating: true, x: drag.rect.x, y: drag.rect.y, width: drag.rect.width })
      if (started) sync()
    }

    function start() {
      if (started) return
      started = true
      styleElement = document.createElement('style')
      styleElement.id = STYLE_ID
      styleElement.textContent = STYLE_TEXT
      document.head.appendChild(styleElement)

      mutationObserver = new MutationObserver(scheduleSync)
      if (document.body) {
        mutationObserver.observe(document.body, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['class', 'hidden', 'data-content-phase', 'data-conversation-variant', 'aria-hidden'],
        })
      }
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(() => {
          if (!started || !state.floating || dragContext || !target) return
          applyFloating()
        })
      }
      window.addEventListener('resize', scheduleSync)
      sync()
    }

    function stop() {
      if (!started) return
      started = false
      dragContext = null
      if (rafId) {
        window.cancelAnimationFrame(rafId)
        rafId = 0
      }
      window.removeEventListener('resize', scheduleSync)
      if (mutationObserver) mutationObserver.disconnect()
      mutationObserver = null
      if (resizeObserver) resizeObserver.disconnect()
      resizeObserver = null
      cleanupTarget()
      target = null
      if (styleElement) styleElement.remove()
      styleElement = null
    }

    // ---------------------------------------------------------------------
    // Grip UI
    // ---------------------------------------------------------------------

    function GripIcon() {
      const dots = [
        [5.25, 4.5],
        [10.75, 4.5],
        [5.25, 8],
        [10.75, 8],
        [5.25, 11.5],
        [10.75, 11.5],
      ]
      return h(
        'svg',
        {
          width: 16,
          height: 16,
          viewBox: '0 0 16 16',
          fill: 'currentColor',
          'aria-hidden': true,
          focusable: 'false',
        },
        dots.map(([cx, cy], index) => h('circle', { key: index, cx, cy, r: 1.3 })),
      )
    }

    function surfaceForButton(button) {
      const card = button && button.closest('[data-composer-card]')
      return card ? card.parentElement : null
    }

    function ComposerGrip(props) {
      const t = typeof props.t === 'function' ? props.t : (key) => key
      const snapshot = React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
      const floating = !!snapshot.floating
      const [dragging, setDragging] = React.useState(false)
      const dragRef = React.useRef(null)
      const removeKeyListenerRef = React.useRef(null)
      const buttonRef = React.useRef(null)

      React.useEffect(
        () => () => {
          // The composer can disappear while a drag is in flight (for example
          // when the session changes). Never leave the controller stuck in a
          // drag that no pointer will ever finish.
          const drag = dragRef.current
          if (!drag) return
          dragRef.current = null
          removeDragKeyListener()
          endDrag(drag, true)
          releaseCapture(buttonRef.current, drag.pointerId)
        },
        [],
      )

      function removeDragKeyListener() {
        const remove = removeKeyListenerRef.current
        if (remove) {
          removeKeyListenerRef.current = null
          remove()
        }
      }

      function releaseCapture(button, pointerId) {
        try {
          if (button && button.hasPointerCapture && button.hasPointerCapture(pointerId)) {
            button.releasePointerCapture(pointerId)
          }
        } catch (_error) {
          // The pointer may already be gone; nothing else to clean up.
        }
      }

      function finishDrag(drag, cancelled) {
        dragRef.current = null
        removeDragKeyListener()
        endDrag(drag, cancelled)
        setDragging(false)
        releaseCapture(buttonRef.current, drag.pointerId)
      }

      function onPointerDown(event) {
        if (event.button !== 0 || event.isPrimary === false || dragRef.current) return
        const surface = surfaceForButton(event.currentTarget)
        if (!surface) return
        const drag = beginDrag(surface, event.pointerId, event.clientX, event.clientY)
        if (!drag) return

        event.preventDefault()
        event.stopPropagation()
        dragRef.current = drag

        // A pointerdown preventDefault suppresses the browser's default focus
        // move, so move focus here. Without it, the arrow-key fine-tuning the
        // tooltip promises would still be routed to the editor after a drag.
        try {
          event.currentTarget.focus({ preventScroll: true })
        } catch (_error) {
          // Focus is an enhancement; dragging works without it.
        }

        const onKey = (keyEvent) => {
          if (keyEvent.key !== 'Escape' || keyEvent.altKey || keyEvent.ctrlKey || keyEvent.metaKey) return
          const current = dragRef.current
          if (!current) return
          keyEvent.preventDefault()
          keyEvent.stopPropagation()
          finishDrag(current, true)
        }
        window.addEventListener('keydown', onKey, true)
        removeKeyListenerRef.current = () => window.removeEventListener('keydown', onKey, true)
        try {
          event.currentTarget.setPointerCapture(event.pointerId)
        } catch (_error) {
          // Capture is an enhancement; drags still work inside the button.
        }
      }

      function onPointerMove(event) {
        const drag = dragRef.current
        if (!drag || drag.pointerId !== event.pointerId) return
        const dx = event.clientX - drag.startX
        const dy = event.clientY - drag.startY
        if (!drag.moved) {
          if (Math.sqrt(dx * dx + dy * dy) < DRAG_THRESHOLD) return
          drag.moved = true
          setDragging(true)
        }
        event.preventDefault()
        dragMove(drag, dx, dy)
      }

      function onPointerUp(event) {
        const drag = dragRef.current
        if (!drag || drag.pointerId !== event.pointerId) return
        const wasMoved = drag.moved
        const surface = drag.surface
        dragRef.current = null
        removeDragKeyListener()
        endDrag(drag, false)
        setDragging(false)
        releaseCapture(buttonRef.current, drag.pointerId)
        // A click is synthesized after pointerup. We already handled both the
        // tap and the drop here; onClick ignores pointer-generated clicks.
        if (!wasMoved) toggle(surface)
        event.preventDefault()
        event.stopPropagation()
      }

      function onPointerCancel(event) {
        const drag = dragRef.current
        if (!drag || drag.pointerId !== event.pointerId) return
        finishDrag(drag, true)
      }

      function onLostPointerCapture(event) {
        const drag = dragRef.current
        if (!drag || drag.pointerId !== event.pointerId) return
        finishDrag(drag, true)
      }

      function onClick(event) {
        event.stopPropagation()
        // Pointer taps and drops are finished in onPointerUp. In particular,
        // this keeps a click synthesized after an Esc-cancelled drag from
        // toggling the composer later. Keyboard/AT activation has detail 0.
        if (event.detail > 0) return
        if (dragRef.current) return
        const surface = surfaceForButton(event.currentTarget)
        if (surface) toggle(surface)
      }

      function onKeyDown(event) {
        if (event.ctrlKey || event.metaKey || event.altKey) return
        if (!floating) return
        if (event.key === 'Escape' || event.key === 'Home') {
          event.preventDefault()
          event.stopPropagation()
          dock()
          return
        }
        const step = event.shiftKey ? NUDGE_LARGE : NUDGE
        let dx = 0
        let dy = 0
        if (event.key === 'ArrowLeft') dx = -step
        else if (event.key === 'ArrowRight') dx = step
        else if (event.key === 'ArrowUp') dy = -step
        else if (event.key === 'ArrowDown') dy = step
        else return
        event.preventDefault()
        event.stopPropagation()
        nudge(dx, dy)
      }

      let label
      if (dragging) label = t('tip.dragging')
      else if (floating) label = t('tip.floating')
      else label = t('tip.docked')

      let ariaLabel
      if (dragging) ariaLabel = t('aria.dragging')
      else if (floating) ariaLabel = t('aria.floating')
      else ariaLabel = t('aria.docked')

      return h(
        Tooltip,
        { label, side: 'top', delayMs: 450, portal: true },
        h(
          'button',
          {
            ref: buttonRef,
            type: 'button',
            'aria-label': ariaLabel,
            'aria-pressed': floating,
            'data-dsh-mc-grip': '',
            'data-floating': floating ? 'true' : 'false',
            'data-dragging': dragging ? 'true' : 'false',
            onPointerDown,
            onPointerMove,
            onPointerUp,
            onPointerCancel,
            onLostPointerCapture,
            onClick,
            onKeyDown,
            onDragStart: (event) => event.preventDefault(),
          },
          h(GripIcon),
        ),
      )
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, LOCALES))
        ctx.effect(() => {
          start()
          return () => stop()
        })
        ctx.slots.inject('conversation.input.left', () =>
          ctx.slots.register(
            {
              name: 'conversation.input.left',
              id: 'movable-composer',
              order: 50,
              locale: NS,
            },
            ComposerGrip,
          ),
        )
      },
    }
  },
})

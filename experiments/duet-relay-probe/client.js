window.__ModuleLoader__.load({
  id: '@local/duet-relay-probe',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const PANEL = 'duet-relay-probe'
    const SEAT = 'duet-relay-probe.session'
    const PREFIX = 'duet-relay-probe-'
    function Icon() { return h('span', { 'aria-hidden': true }, '◇') }
    // Keep the stock Session view mounted: it binds draft persistence and shows
    // the synthetic tool result, which is essential for inspecting this probe.
    function ProbeViews({ renderSlot }) { return renderSlot('conversation.session', {}) }
    const slots = { views: ProbeViews }
    function Body({ renderFactorySlot }) {
      return renderFactorySlot('conversation.content', { variant: 'embedded', phase: 'active', hero: false }, { slots })
    }
    function Page({ renderSlot, SessionProvider }) {
      const [reference, setReference] = React.useState(null)
      const [error, setError] = React.useState('')
      const [busy, setBusy] = React.useState(false)
      const held = React.useRef(null)
      const opening = React.useRef(false)
      const alive = React.useRef(true)
      React.useEffect(() => { alive.current = true; return () => { alive.current = false; held.current?.release(); held.current = null } }, [])
      async function open() {
        if (busy || held.current || opening.current) return
        opening.current = true
        setBusy(true); setError('')
        let ref
        try {
          const requested = PREFIX + crypto.randomUUID()
          const actual = await Page.ctx.sessions.create({ sessionId: requested })
          if (actual !== requested) throw new Error('DSH returned another session; refusing to attach probe')
          ref = Page.ctx.sessions.retain(actual, { source: 'duetRelayProbe' })
          await ref.ready
          if (!alive.current) { ref.release(); return }
          held.current = ref
          setReference(ref)
        } catch (e) {
          ref?.release()
          if (alive.current) setError(String(e?.message ?? e))
        } finally { opening.current = false; if (alive.current) setBusy(false) }
      }
      return h('section', { style: { display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, color: 'var(--dsw-alias-label-primary)' } },
        h('div', { style: { padding: 20 } }, h('strong', null, 'Duet relay probe'),
          h('p', null, 'Experimental only. Messages are not delivered to Duet and are saved in a test session.'),
          reference ? h('code', null, reference.sessionId) : h('button', { type: 'button', onClick: open, disabled: busy }, busy ? 'Opening…' : 'Create test session'),
          error ? h('p', { role: 'alert' }, error) : null),
        reference ? h('div', { style: { flex: 1, minHeight: 0 } }, h(SessionProvider, { session: reference }, renderSlot(SEAT, {}))) : null)
    }
    return {
      inject: ['slots', 'sessions'],
      apply(ctx) {
        Page.ctx = ctx
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id: PANEL, order: 999, label: 'Duet relay probe' }, Icon))
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL, children: { [SEAT]: { kind: 'single', scope: 'session' } } }, Page))
        ctx.slots.inject(SEAT, () => ctx.slots.register({ name: SEAT }, Body))
      },
    }
  },
})

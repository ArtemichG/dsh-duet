/**
 * dsh-duet Web Client: the Duet sidebar entry, the project chat page, and the
 * thread column beside it.
 *
 * The page renders the durable chat layer only. Agent sessions, their tool
 * calls, and their streaming text never reach this surface: an agent's words
 * appear here only after a communication tool commits a message.
 */

window.__ModuleLoader__.load({
  id: 'dsh-duet',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'dsh-duet'

    const locales = {
      en: {
        meta: {
          title: 'Duet',
          description: 'A permanent project with a Coordinator chat and worker threads, running on native DeepSeek Harness agent sessions behind a separate durable chat layer.',
          detail: 'docs/DETAIL.md',
        },
        panel: 'Duet',
        'page.title': 'Duet',
        'page.subtitle': 'Project chat with the coordinator',
        'page.threadSubtitle': 'Thread with a worker',
        'threads.title': 'Threads',
        'threads.count': '{count}',
        'threads.empty': 'No threads yet. Ask the coordinator to start work.',
        'threads.open': 'Open',
        'threads.resolved': 'Resolved',
        'threads.back': 'Back to threads',
        'threads.showPanel': 'Show threads',
        'threads.hidePanel': 'Hide threads',
        'threads.resize': 'Resize thread panel',
        'threads.sortHint': 'Sort threads: {sort}',
        'threads.sortActivity': 'Last activity',
        'threads.sortCreated': 'Date created',
        'threads.sortTitle': 'Title',
        'threads.progressDone': '{started} of {total} steps done',
        'threads.progressDoing': '{started} of {total} steps started, {doing} in progress',
        'header.more': 'More actions',
        'header.copyFolder': 'Copy project folder',
        'header.refresh': 'Refresh chat',
        'thread.rootLabel': 'Thread started from this message',
        'chat.noReplies': 'No replies yet. The worker will answer here.',
        'status.working': 'Working',
        'status.starting': 'Starting',
        'status.idle': 'Ready',
        'status.offline': 'Offline',
        'composer.project': 'Ask the coordinator…',
        'composer.thread': 'Message this thread…',
        'composer.send': 'Send',
        'composer.queue': 'Queue',
        'composer.queueHint': 'Will queue for the next turn',
        'composer.stop': 'Stop',
        'composer.actions': 'Composer actions',
        'composer.dropImages': 'Drop images to attach',
        'composer.model': 'Model',
        'composer.effort': 'Reasoning effort',
        'composer.autoEffort': 'Auto',
        'composer.back': 'Back',
        'composer.modelsLoading': 'Loading models…',
        'composer.modelsFailed': 'Models could not load: {message}',
        'composer.modelsEmpty': 'No models available',
        'composer.permission': 'Permissions',
        'composer.permissionsLoading': 'Loading permission modes…',
        'composer.permissionsFailed': 'Permission modes could not load: {message}',
        'composer.plan': 'Plan',
        'composer.planHint': 'Plan before executing',
        'composer.selectFailed': 'Could not change the setting: {message}',
        'context.used': 'Context used',
        'context.aria': '{percent}% of context used',
        'context.system': 'System',
        'context.tools': 'Tools',
        'context.messages': 'Messages',
        'composer.paste': 'Paste from clipboard',
        'composer.copyFolder': 'Copy the project folder path',
        'composer.clear': 'Clear the draft',
        'composer.copied': 'Copied',
        'composer.folderHint': 'Duet workspace: {folder}',
        'composer.modelHint': 'New Duet agents use the default DSH model ({model}). Change it in DSH settings.',
        'composer.modelDefault': 'DSH default',
        'composer.attach': 'Attach an image',
        'composer.removeAttachment': 'Remove the image',
        'composer.imagesUnavailable': 'Image attachments start working after a DSH restart: the running server has not loaded image support yet.',
        'composer.imageTypeUnsupported': 'Attach PNG, JPEG, WebP, or GIF images: {name} is not one.',
        'composer.imageTooLarge': 'The image {name} is larger than {limit}.',
        'composer.tooManyImages': 'At most {count} images per message.',
        'message.attachmentAlt': 'Attached image',
        'chat.empty': 'No messages yet.',
        'chat.emptyProject': 'No messages yet. Ask the coordinator to start work.',
        'chat.loading': 'Loading Duet…',
        'chat.failed': 'Duet could not load.',
        'chat.retry': 'Retry',
        'chat.sendFailed': 'The message was not sent: {message}',
        'chat.stopFailed': 'The agent was not stopped: {message}',
        'chat.loadFailed': 'The chat could not load: {message}',
        'message.edited': 'edited',
        'message.you': 'You',
        'message.coordinator': 'Coordinator',
        'message.worker': 'Worker',
        'message.system': 'System',
        'message.fromCoordinator': 'From coordinator',
        'message.viewCoordinator': 'View coordinator',
        'message.collapseCoordinator': 'Collapse the coordinator instruction',
        'message.expandCoordinator': 'Expand the coordinator instruction',
        'decision.title': 'Decision needed',
        'decision.choose': 'Choose an option to reply.',
        'progress.title': 'Progress',
        'folder.label': 'Project folder',
      },
      ru: {
        meta: {
          title: 'Duet',
          description: 'Постоянный проект с чатом координатора и рабочими тредами на нативных агентных сессиях DeepSeek Harness и отдельном постоянном слое чатов.',
          detail: 'docs/DETAIL.md',
        },
        panel: 'Duet',
        'page.title': 'Duet',
        'page.subtitle': 'Чат проекта с координатором',
        'page.threadSubtitle': 'Тред с воркером',
        'threads.title': 'Треды',
        'threads.count': '{count}',
        'threads.empty': 'Тредов пока нет. Попросите координатора начать работу.',
        'threads.open': 'Открыт',
        'threads.resolved': 'Закрыт',
        'threads.back': 'К списку тредов',
        'threads.showPanel': 'Показать треды',
        'threads.hidePanel': 'Скрыть треды',
        'threads.resize': 'Изменить ширину панели тредов',
        'threads.sortHint': 'Сортировка тредов: {sort}',
        'threads.sortActivity': 'По последней активности',
        'threads.sortCreated': 'По дате создания',
        'threads.sortTitle': 'По названию',
        'threads.progressDone': 'Готово {started} из {total} шагов',
        'threads.progressDoing': 'Начато {started} из {total} шагов, {doing} в работе',
        'header.more': 'Другие действия',
        'header.copyFolder': 'Скопировать папку проекта',
        'header.refresh': 'Обновить чат',
        'thread.rootLabel': 'Тред начат с этого сообщения',
        'chat.noReplies': 'Ответов пока нет. Воркер ответит здесь.',
        'status.working': 'Работает',
        'status.starting': 'Запускается',
        'status.idle': 'Готов',
        'status.offline': 'Офлайн',
        'composer.project': 'Напишите координатору…',
        'composer.thread': 'Напишите в тред…',
        'composer.send': 'Отправить',
        'composer.queue': 'В очередь',
        'composer.queueHint': 'Уйдёт в очередь до конца хода',
        'composer.stop': 'Остановить',
        'composer.actions': 'Действия композера',
        'composer.dropImages': 'Отпустите, чтобы прикрепить изображения',
        'composer.model': 'Модель',
        'composer.effort': 'Усилие',
        'composer.autoEffort': 'Авто',
        'composer.back': 'Назад',
        'composer.modelsLoading': 'Загружаю модели…',
        'composer.modelsFailed': 'Не удалось загрузить модели: {message}',
        'composer.modelsEmpty': 'Нет доступных моделей',
        'composer.permission': 'Разрешения',
        'composer.permissionsLoading': 'Загружаю режимы разрешений…',
        'composer.permissionsFailed': 'Не удалось загрузить режимы разрешений: {message}',
        'composer.plan': 'План',
        'composer.planHint': 'Сначала план, потом выполнение',
        'composer.selectFailed': 'Не удалось изменить настройку: {message}',
        'context.used': 'Использовано контекста',
        'context.aria': 'Использовано {percent}% контекста',
        'context.system': 'Система',
        'context.tools': 'Инструменты',
        'context.messages': 'Сообщения',
        'composer.paste': 'Вставить из буфера',
        'composer.copyFolder': 'Скопировать путь папки проекта',
        'composer.clear': 'Очистить черновик',
        'composer.copied': 'Скопировано',
        'composer.folderHint': 'Папка Duet: {folder}',
        'composer.modelHint': 'Новые агенты Duet используют модель DSH по умолчанию ({model}). Изменить её можно в настройках DSH.',
        'composer.modelDefault': 'Модель DSH',
        'composer.attach': 'Прикрепить изображение',
        'composer.removeAttachment': 'Убрать изображение',
        'composer.imagesUnavailable': 'Вложения включатся после перезапуска DSH: запущенный сервер ещё не загрузил поддержку изображений.',
        'composer.imageTypeUnsupported': 'Прикрепить можно PNG, JPEG, WebP или GIF: {name} не подходит.',
        'composer.imageTooLarge': 'Изображение {name} больше {limit}.',
        'composer.tooManyImages': 'Не больше {count} изображений в сообщении.',
        'message.attachmentAlt': 'Прикреплённое изображение',
        'chat.empty': 'Сообщений пока нет.',
        'chat.emptyProject': 'Сообщений пока нет. Попросите координатора начать работу.',
        'chat.loading': 'Загружаю Duet…',
        'chat.failed': 'Не удалось загрузить Duet.',
        'chat.retry': 'Повторить',
        'chat.sendFailed': 'Сообщение не отправлено: {message}',
        'chat.stopFailed': 'Не удалось остановить агента: {message}',
        'chat.loadFailed': 'Не удалось загрузить чат: {message}',
        'message.edited': 'изменено',
        'message.you': 'Вы',
        'message.coordinator': 'Координатор',
        'message.worker': 'Воркер',
        'message.system': 'Система',
        'message.fromCoordinator': 'От координатора',
        'message.viewCoordinator': 'Открыть координатора',
        'message.collapseCoordinator': 'Свернуть инструкцию координатора',
        'message.expandCoordinator': 'Развернуть инструкцию координатора',
        'decision.title': 'Нужно решение',
        'decision.choose': 'Выберите вариант, чтобы ответить.',
        'progress.title': 'Прогресс',
        'folder.label': 'Папка проекта',
      },
    }

    const POLL_MS = 2000

    // The thread column is a real, resizable column. The width preference is
    // kept even when the column is collapsed or the window narrows; rendering
    // clamps it to the live frame so the chat always keeps a readable centre.
    const THREADS_DEFAULT_WIDTH = 320
    const THREADS_MIN_WIDTH = 240
    const THREADS_MAX_WIDTH = 640
    const THREADS_CENTER_MIN = 480

    // Thread ordering preferences. Activity keeps the historical behaviour
    // (newest published message first); resolved threads always form the last
    // group regardless of the chosen order.
    const THREAD_SORTS = ['activity', 'created', 'title']
    const THREAD_SORT_DEFAULT = 'activity'

    // ------------------------------------------------------------------ icons

    function DuetIcon(props) {
      const size = props.size ?? 16
      return h('svg', {
        viewBox: '0 0 32 32', width: size, height: size, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinejoin: 'round',
      },
      h('rect', { x: 3, y: 5, width: 16, height: 18, rx: 5 }),
      h('rect', { x: 13, y: 9, width: 16, height: 18, rx: 5 }))
    }

    function ChevronLeft() {
      return h('svg', {
        viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round',
      }, h('path', { d: 'M10 3.5 5.5 8 10 12.5' }))
    }

    /** The disclosure chevron of the coordinator-note block. */
    function ChevronDown() {
      return h('svg', {
        viewBox: '0 0 16 16', width: 11, height: 11, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
      }, h('path', { d: 'M3.5 6 8 10.5 12.5 6' }))
    }

    // The host's right-sidebar opener is the left sidebar's collapse glyph
    // mirrored; this is the same panel frame with the pane on the trailing
    // edge, so the button reads as the way in and out of the Duet thread
    // column while staying recognisably the chat header's sidebar control.
    function PanelIcon() {
      return h('svg', {
        viewBox: '0 0 16 16', width: 15, height: 15, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round',
      },
      h('rect', { x: 2, y: 3.25, width: 12, height: 9.5, rx: 2 }),
      h('path', { d: 'M9.75 3.5v9' }))
    }

    function MoreIcon() {
      return h('svg', {
        viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true,
        fill: 'currentColor',
      },
      h('circle', { cx: 3.2, cy: 8, r: 1.15 }),
      h('circle', { cx: 8, cy: 8, r: 1.15 }),
      h('circle', { cx: 12.8, cy: 8, r: 1.15 }))
    }

    function SortIcon() {
      return h('svg', {
        viewBox: '0 0 16 16', width: 14, height: 14, 'aria-hidden': true,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round',
      },
      h('path', { d: 'M4.5 2.5v10M2.5 10.5l2 2 2-2' }),
      h('path', { d: 'M8.5 4h5M8.5 8h4M8.5 12h2.5' }))
    }

    // ---------------------------------------------------------------- helpers

    function formatTime(value) {
      try {
        return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      } catch {
        return ''
      }
    }

    function shortTime(value) {
      try {
        return new Date(value).toLocaleDateString([], { month: 'short', day: 'numeric' })
      } catch {
        return ''
      }
    }

    function formatBytes(bytes) {
      const value = Number(bytes) || 0
      if (value < 1024) return `${value} B`
      if (value < 1024 * 1024) return `${(value / 1024).toFixed(0)} KB`
      return `${(value / (1024 * 1024)).toFixed(1)} MB`
    }

    /** Clipboard write shared by the header menu and the folder chip. */
    function copyText(text) {
      if (typeof navigator === 'undefined' || navigator.clipboard === undefined
        || typeof navigator.clipboard.writeText !== 'function') {
        return Promise.reject(new Error('Clipboard is unavailable'))
      }
      return navigator.clipboard.writeText(String(text))
    }

    /** Release the object URLs of local image previews before dropping them. */
    function releasePreviews(list) {
      if (!Array.isArray(list)) return
      for (const item of list) {
        if (typeof item?.previewUrl === 'string' && item.previewUrl !== ''
          && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
          URL.revokeObjectURL(item.previewUrl)
        }
      }
    }

    /** The thread column starts open; only an explicit collapse is remembered. */
    function readThreadsPreference() {
      try {
        return typeof localStorage === 'undefined' || localStorage.getItem('dsh-duet.threads') !== 'closed'
      } catch {
        return true
      }
    }

    function writeThreadsPreference(open) {
      try {
        if (typeof localStorage !== 'undefined') localStorage.setItem('dsh-duet.threads', open ? 'open' : 'closed')
      } catch {
        /* storage may be unavailable in a restricted frame */
      }
    }

    /** Clamp one width preference into [240, 640] (or a lower frame cap). */
    function clampThreadsWidth(value, maxWidth = THREADS_MAX_WIDTH) {
      const number = Number(value)
      if (!Number.isFinite(number)) return THREADS_DEFAULT_WIDTH
      const upper = Number.isFinite(maxWidth) && maxWidth > 0
        ? Math.max(THREADS_MIN_WIDTH, maxWidth)
        : THREADS_MAX_WIDTH
      return Math.round(Math.min(upper, Math.max(THREADS_MIN_WIDTH, number)))
    }

    /**
     * The widest thread column that still leaves the chat a readable centre.
     * A zero/unknown frame falls back to the absolute preference ceiling; the
     * mounted page measures its own box and clamps immediately afterwards.
     */
    function maxThreadsWidthFor(frameWidth) {
      const width = Number(frameWidth)
      if (!Number.isFinite(width) || width <= 0) return THREADS_MAX_WIDTH
      return Math.max(THREADS_MIN_WIDTH, Math.min(THREADS_MAX_WIDTH, Math.floor(width - THREADS_CENTER_MIN)))
    }

    function readThreadsWidth() {
      try {
        if (typeof localStorage === 'undefined') return THREADS_DEFAULT_WIDTH
        const raw = localStorage.getItem('dsh-duet.threads-width')
        return raw === null ? THREADS_DEFAULT_WIDTH : clampThreadsWidth(raw)
      } catch {
        return THREADS_DEFAULT_WIDTH
      }
    }

    function writeThreadsWidth(value) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('dsh-duet.threads-width', String(clampThreadsWidth(value)))
        }
      } catch {
        /* storage may be unavailable in a restricted frame */
      }
    }

    /**
     * The host keeps the selected main panel in memory only. A client hot-swap
     * removes this plugin's `main` entry and the layout drops the selection to
     * the Conversation; a page reload starts the same way. Remember the panel
     * so the plugin can put itself back before the host restores a Session.
     */
    function readLastPanel() {
      try {
        if (typeof localStorage === 'undefined') return null
        return localStorage.getItem('dsh-duet.panel')
      } catch {
        return null
      }
    }

    function writeLastPanel(value) {
      try {
        if (typeof localStorage === 'undefined') return
        localStorage.setItem('dsh-duet.panel', value === null || value === undefined || value === '' ? 'conversation' : String(value))
      } catch {
        /* storage may be unavailable in a restricted frame */
      }
    }

    /** The worker thread open in the side column; '' means the thread list. */
    function readOpenThread() {
      try {
        if (typeof localStorage === 'undefined') return ''
        return localStorage.getItem('dsh-duet.thread') ?? ''
      } catch {
        return ''
      }
    }

    function writeOpenThread(chatId) {
      try {
        if (typeof localStorage === 'undefined') return
        if (chatId === null || chatId === undefined || chatId === '') localStorage.removeItem('dsh-duet.thread')
        else localStorage.setItem('dsh-duet.thread', String(chatId))
      } catch {
        /* storage may be unavailable in a restricted frame */
      }
    }

    /**
     * Resolve the remembered thread against the current snapshot. A stale id
     * (the thread was removed while the page was away) restores nothing.
     */
    function savedThreadChat(snapshot, saved) {
      const value = String(saved ?? '')
      if (value === '') return ''
      const entries = Array.isArray(snapshot?.threads) ? snapshot.threads : []
      const known = entries.find(entry => entry.chatId === value || entry.id === value) ?? null
      return known?.chatId ?? ''
    }

    function normalThreadSort(value) {
      return THREAD_SORTS.includes(value) ? value : THREAD_SORT_DEFAULT
    }

    function readThreadSort() {
      try {
        if (typeof localStorage === 'undefined') return THREAD_SORT_DEFAULT
        return normalThreadSort(localStorage.getItem('dsh-duet.threads-sort'))
      } catch {
        return THREAD_SORT_DEFAULT
      }
    }

    function writeThreadSort(value) {
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('dsh-duet.threads-sort', normalThreadSort(value))
        }
      } catch {
        /* storage may be unavailable in a restricted frame */
      }
    }

    /** Drafts are kept per chat, like the host Session drafts. */
    function draftStorageKey(chatId) {
      return `dsh-duet.draft:${chatId}`
    }

    function readDraft(chatId) {
      try {
        if (typeof localStorage === 'undefined' || chatId === '') return ''
        const raw = localStorage.getItem(draftStorageKey(chatId))
        return typeof raw === 'string' ? raw : ''
      } catch {
        return ''
      }
    }

    function writeDraft(chatId, value) {
      try {
        if (typeof localStorage === 'undefined' || chatId === '') return
        const text = typeof value === 'string' ? value : ''
        if (text === '') localStorage.removeItem(draftStorageKey(chatId))
        else localStorage.setItem(draftStorageKey(chatId), text)
      } catch {
        /* storage may be unavailable in a restricted frame */
      }
    }

    function formatTokens(value) {
      const number = Number(value)
      if (!Number.isFinite(number)) return '—'
      try {
        return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(number)
      } catch {
        return String(Math.round(number))
      }
    }

    /**
     * Order one group of threads. The resolved group is separated by the
     * caller, so this only compares entries inside one group; ties fall back
     * to the newest creation time and then to the stable chat id.
     */
    function sortThreads(list, sort) {
      const entries = Array.isArray(list) ? [...list] : []
      const order = normalThreadSort(sort)
      const created = thread => Number(thread?.createdAt ?? 0) || 0
      const lastActivity = thread => Number(thread?.lastMessageAt ?? thread?.createdAt ?? 0) || 0
      const title = thread => String(thread?.title ?? '')
      return entries.sort((left, right) => {
        if (order === 'title') {
          const delta = title(left).localeCompare(title(right), undefined, { sensitivity: 'base' })
          if (delta !== 0) return delta
        } else if (order === 'created') {
          const delta = created(right) - created(left)
          if (delta !== 0) return delta
        } else {
          const delta = lastActivity(right) - lastActivity(left)
          if (delta !== 0) return delta
        }
        const fallback = created(right) - created(left)
        if (fallback !== 0) return fallback
        return String(left?.chatId ?? '').localeCompare(String(right?.chatId ?? ''))
      })
    }

    /**
     * A thread is addressable by its durable thread id (thr_…) or by the chat
     * id the page route speaks (chat_…). Rows and chips pass the chat id, while
     * a stale card may still carry the thread id; both resolve here.
     */
    function threadChatIdOf(value) {
      const text = String(value ?? '')
      if (text === '') return ''
      if (text.startsWith('chat_')) return text
      return `chat_${text.replace(/^thr_/, '')}`
    }

    function senderLabel(message, t, personName) {
      if (message.sender === 'human') return personName || t('message.you')
      if (message.sender === 'coordinator') return t('message.coordinator')
      if (message.sender === 'worker') return t('message.worker')
      return t('message.system')
    }

    function senderInitial(message) {
      if (message.sender === 'human') return 'Y'
      if (message.sender === 'coordinator') return 'C'
      if (message.sender === 'worker') return 'W'
      return 'S'
    }

    function parseChecklist(text) {
      return String(text ?? '').split('\n').map(line => line.trim()).filter(Boolean).map(line => {
        const clean = line.replace(/^[-*]\s*/, '')
        const marker = clean.match(/^\[(.)\]\s*(.*)$/)
        if (marker !== null) {
          const mark = marker[1].toLowerCase()
          const status = mark === 'x' || mark === '✓' ? 'done' : mark === '>' || mark === '~' || mark === '*' || mark === '◐' ? 'doing' : 'todo'
          return { status, label: marker[2] }
        }
        // The original checklist prompt used bare glyphs instead of brackets;
        // keep reading them so an old card never collapses into one todo line.
        const glyph = clean.match(/^([✓✔✱✳◐▶○□])\s*(.*)$/)
        if (glyph === null) return { status: 'todo', label: clean }
        const mark = glyph[1]
        const status = mark === '✓' || mark === '✔' ? 'done' : mark === '○' || mark === '□' ? 'todo' : 'doing'
        return { status, label: glyph[2] }
      })
    }

    function checklistCounts(text) {
      const items = parseChecklist(text)
      const done = items.filter(item => item.status === 'done').length
      const doing = items.filter(item => item.status === 'doing').length
      // A started step is progress too: the person watching the thread should
      // see the counter move when the worker begins a step, not only when the
      // last `[x]` lands.
      return { done, doing, started: done + doing, total: items.length }
    }

    // ------------------------------------------------------------ rich text

    // Inline Markdown: code spans, strong/emphasis, strikethrough, links, and
    // bare URLs. Everything becomes React elements; message text is never
    // interpreted as HTML.
    const INLINE = /(`[^`\n]+`|\*\*[^*\n]+\*\*|__[^_\n]+__|~~[^~\n]+~~|\*[^*\n]+\*|_[^_\n]+_|\[[^\]]+\]\([^)\s]+\)|https?:\/\/[^\s<>"'`]*[^\s<>"'`.,;:!?)])/g

    function renderInline(text, keyPrefix, onOpenThread) {
      const parts = String(text).split(INLINE)
      const nodes = []
      parts.forEach((part, index) => {
        if (part.length === 0) return
        const lines = part.split('\n')
        lines.forEach((line, lineIndex) => {
          const key = `${keyPrefix}:${index}:${lineIndex}`
          if (lineIndex > 0) nodes.push(h('br', { key: `${key}:br` }))
          if (line.length === 0) return
          nodes.push(renderInlineToken(line, key, onOpenThread))
        })
      })
      return nodes
    }

    function renderInlineToken(part, key, onOpenThread) {
      const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
      if (link !== null) {
        const target = link[2]
        if (target.startsWith('#thread/')) {
          const threadId = target.slice('#thread/'.length)
          return h('button', {
            key, type: 'button', style: linkButtonStyle, title: link[1],
            onClick: () => onOpenThread(threadId),
          }, link[1])
        }
        if (/^https?:\/\//.test(target)) {
          return h('a', { key, href: target, target: '_blank', rel: 'noreferrer', style: linkStyle }, link[1])
        }
        return h('span', { key }, link[1])
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return h('code', { key, style: codeStyle }, part.slice(1, -1))
      }
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return h('strong', { key }, part.slice(2, -2))
      }
      if (part.startsWith('__') && part.endsWith('__') && part.length > 4) {
        return h('strong', { key }, part.slice(2, -2))
      }
      if (part.startsWith('~~') && part.endsWith('~~') && part.length > 4) {
        return h('del', { key, style: strikeStyle }, part.slice(2, -2))
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return h('em', { key }, part.slice(1, -1))
      }
      if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
        return h('em', { key }, part.slice(1, -1))
      }
      if (/^https?:\/\//.test(part)) {
        return h('a', { key, href: part, target: '_blank', rel: 'noreferrer', style: linkStyle }, part)
      }
      return h(React.Fragment, { key }, part)
    }

    // Block-level Markdown: fenced code, headings, rules, quotes, nested lists
    // with task boxes, and paragraphs. The parser is small on purpose: it
    // covers the syntax agents actually write and stays free of raw HTML.
    const FENCE = /^\s*(`{3,}|~{3,})\s*([\w#+.-]*)\s*$/
    const HEADING = /^(#{1,6})\s+(.*)$/
    const RULE = /^\s*([-*_])(?:\s*\1){2,}\s*$/
    const QUOTE = /^\s*>\s?/
    const LIST_ITEM = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/

    function isBlockStart(line) {
      return FENCE.test(line) || HEADING.test(line) || RULE.test(line) || QUOTE.test(line) || LIST_ITEM.test(line)
    }

    function parseList(lines, start) {
      const first = lines[start].match(LIST_ITEM)
      const indent = first[1].length
      const ordered = /^\d/.test(first[2])
      const items = []
      let index = start
      while (index < lines.length) {
        const match = lines[index].match(LIST_ITEM)
        if (match === null) break
        const depth = match[1].length
        if (depth < indent) break
        if (depth > indent) {
          const nested = parseList(lines, index)
          if (items.length > 0) items[items.length - 1].sublist = nested.block
          index = nested.next
          continue
        }
        if (ordered !== /^\d/.test(match[2])) break
        const item = { text: match[3], sublist: null }
        items.push(item)
        index += 1
        while (index < lines.length && lines[index].trim() !== '' && !LIST_ITEM.test(lines[index]) && /^\s{2,}\S/.test(lines[index])) {
          item.text += '\n' + lines[index].trim()
          index += 1
        }
      }
      return { block: { type: 'list', ordered, items }, next: index }
    }

    function parseBlocks(text) {
      const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n')
      const blocks = []
      let index = 0
      while (index < lines.length) {
        const line = lines[index]
        if (line.trim() === '') {
          index += 1
          continue
        }
        const fence = line.match(FENCE)
        if (fence !== null) {
          const marker = fence[1][0]
          const closing = new RegExp(`^\\s*${marker}{3,}\\s*$`)
          const code = []
          index += 1
          while (index < lines.length && !closing.test(lines[index])) {
            code.push(lines[index])
            index += 1
          }
          if (index < lines.length) index += 1
          blocks.push({ type: 'code', lang: fence[2], text: code.join('\n') })
          continue
        }
        const heading = line.match(HEADING)
        if (heading !== null) {
          blocks.push({ type: 'heading', level: heading[1].length, text: heading[2] })
          index += 1
          continue
        }
        if (RULE.test(line)) {
          blocks.push({ type: 'rule' })
          index += 1
          continue
        }
        if (QUOTE.test(line)) {
          const quote = []
          while (index < lines.length && QUOTE.test(lines[index])) {
            quote.push(lines[index].replace(QUOTE, ''))
            index += 1
          }
          blocks.push({ type: 'quote', text: quote.join('\n') })
          continue
        }
        if (LIST_ITEM.test(line)) {
          const list = parseList(lines, index)
          blocks.push(list.block)
          index = list.next
          continue
        }
        const paragraph = []
        while (index < lines.length && lines[index].trim() !== '' && !isBlockStart(lines[index])) {
          paragraph.push(lines[index])
          index += 1
        }
        blocks.push({ type: 'paragraph', text: paragraph.join('\n') })
      }
      return blocks
    }

    function renderList(block, keyPrefix, onOpenThread) {
      const Tag = block.ordered ? 'ol' : 'ul'
      return h(Tag, { key: keyPrefix, style: block.ordered ? orderedListStyle : bulletListStyle },
        block.items.map((item, index) => {
          const key = `${keyPrefix}:${index}`
          const task = item.text.match(/^\[( |x|X)\]\s+([\s\S]*)$/)
          const body = task === null ? item.text : task[2]
          return h('li', { key, style: listItemStyle },
            task === null ? null : h('input', {
              key: `${key}:box`, type: 'checkbox', checked: /x/i.test(task[1]), readOnly: true, tabIndex: -1,
              style: taskBoxStyle,
            }),
            h(React.Fragment, { key: `${key}:text` }, renderInline(body, key, onOpenThread)),
            item.sublist === null ? null : renderList(item.sublist, `${key}:sub`, onOpenThread))
        }))
    }

    function renderBlock(block, key, onOpenThread) {
      if (block.type === 'code') {
        return h('pre', { key, style: codeBlockStyle },
          h('code', { style: block.lang === '' ? undefined : codeBlockLangStyle, 'data-lang': block.lang === '' ? undefined : block.lang },
            block.text))
      }
      if (block.type === 'heading') {
        const level = Math.min(6, Math.max(1, block.level))
        return h(`h${level}`, { key, style: headingStyle(level) }, renderInline(block.text, key, onOpenThread))
      }
      if (block.type === 'rule') return h('hr', { key, style: ruleStyle })
      if (block.type === 'quote') {
        return h('blockquote', { key, style: quoteStyle }, renderInline(block.text, key, onOpenThread))
      }
      if (block.type === 'list') return renderList(block, key, onOpenThread)
      return h('div', { key, style: paragraphStyle }, renderInline(block.text, key, onOpenThread))
    }

    function RichText({ text, onOpenThread }) {
      const blocks = parseBlocks(text)
      return h('div', { style: richStyle }, blocks.map((block, index) => renderBlock(block, `b${index}`, onOpenThread)))
    }

    // ------------------------------------------------------------- fragments

    function StatusDot({ status }) {
      const color = status === 'working'
        ? 'var(--dsw-alias-state-warn-primary)'
        : status === 'starting'
          ? 'var(--dsw-alias-state-business-primary)'
          : status === 'offline'
            ? 'var(--dsw-alias-state-idle-primary)'
            : 'var(--dsw-alias-state-success-primary)'
      return h('span', {
        className: status === 'working' || status === 'starting' ? 'dsh-duet-pulse' : undefined,
        style: { width: 7, height: 7, borderRadius: '50%', background: color, flex: '0 0 auto' },
        'aria-hidden': true,
      })
    }

    // Menu actions are deliberately limited to what the durable chat layer
    // can really do. There is no session menu behind a Duet title (rename,
    // archive, model, permissions), so the title stays plain text and the
    // header offers only actions the page itself performs.
    function HeaderMenu({ open, t, folder, onCopyFolder, onRefresh, onClose }) {
      if (!open) return null
      const canCopy = typeof folder === 'string' && folder !== ''
      return h('div', { className: 'dsh-duet-header-menu', role: 'menu' },
        h('button', {
          type: 'button',
          role: 'menuitem',
          className: 'dsh-duet-header-menuitem',
          disabled: !canCopy,
          onClick: () => { onClose(); if (canCopy) onCopyFolder() },
        }, t('header.copyFolder')),
        h('button', {
          type: 'button',
          role: 'menuitem',
          className: 'dsh-duet-header-menuitem',
          onClick: () => { onClose(); onRefresh() },
        }, t('header.refresh')))
    }

    /**
     * The project/thread titlebar. It mirrors the conversation header: one
     * 50px row that owns the window drag, a title cluster on the leading edge,
     * a compact actions cluster and the thread-sidebar toggle on the trailing
     * edge. The toggle is the Duet counterpart of the chat header's
     * right-sidebar opener.
     */
    function PageHeader({
      t, chat, isThread, status, threadsOpen, folder,
      onBack, onToggleThreads, onCopyFolder, onRefresh,
    }) {
      const [menuOpen, setMenuOpen] = React.useState(false)
      const [note, setNote] = React.useState('')
      const menuRef = React.useRef(null)

      React.useEffect(() => {
        if (!menuOpen) return undefined
        const outside = event => {
          if (menuRef.current !== null && menuRef.current.contains(event.target)) return
          setMenuOpen(false)
        }
        const key = event => {
          if (event.key === 'Escape') setMenuOpen(false)
        }
        document.addEventListener('pointerdown', outside, true)
        document.addEventListener('keydown', key)
        return () => {
          document.removeEventListener('pointerdown', outside, true)
          document.removeEventListener('keydown', key)
        }
      }, [menuOpen])

      React.useEffect(() => {
        if (note === '') return undefined
        const timer = setTimeout(() => setNote(''), 1800)
        return () => clearTimeout(timer)
      }, [note])

      const copyFolder = () => {
        if (typeof onCopyFolder !== 'function') return
        Promise.resolve(onCopyFolder())
          .then(() => setNote(t('composer.copied')))
          .catch(() => {})
      }

      const statusLabel = status === 'working'
        ? t('status.working')
        : status === 'starting'
          ? t('status.starting')
          : status === 'offline'
            ? t('status.offline')
            : ''
      const toggleLabel = threadsOpen ? t('threads.hidePanel') : t('threads.showPanel')

      return h('header', { className: 'dsh-duet-header', 'data-window-drag': '' },
        h('div', { className: 'dsh-duet-header-leading' },
          isThread
            ? h('button', {
              type: 'button',
              className: 'dsh-duet-header-back',
              title: t('threads.back'),
              'aria-label': t('threads.back'),
              onClick: onBack,
            }, h(ChevronLeft))
            : h('span', { className: 'dsh-duet-header-icon' }, h(DuetIcon, { size: 15 })),
          h('span', {
            className: 'dsh-duet-header-title',
            title: chat?.title ?? t('page.title'),
          }, chat?.title ?? t('page.title')),
          statusLabel === ''
            ? null
            : h('span', { className: 'dsh-duet-header-status' }, h(StatusDot, { status }), statusLabel),
          note === ''
            ? null
            : h('span', { className: 'dsh-duet-header-note', role: 'status' }, note)),
        h('div', { className: 'dsh-duet-header-actions' },
          h('div', { className: 'dsh-duet-header-menuwrap', ref: menuRef },
            h('button', {
              type: 'button',
              className: 'dsh-duet-header-button',
              title: t('header.more'),
              'aria-label': t('header.more'),
              'aria-haspopup': 'menu',
              'aria-expanded': menuOpen ? 'true' : 'false',
              onClick: () => setMenuOpen(value => !value),
            }, h(MoreIcon)),
            h(HeaderMenu, {
              open: menuOpen,
              t,
              folder,
              onCopyFolder: copyFolder,
              onRefresh,
              onClose: () => setMenuOpen(false),
            })),
          h('button', {
            type: 'button',
            className: 'dsh-duet-header-button dsh-duet-header-toggle',
            title: toggleLabel,
            'aria-label': toggleLabel,
            'aria-pressed': threadsOpen ? 'true' : 'false',
            'data-threads-toggle': '',
            onClick: onToggleThreads,
          }, h(PanelIcon))))
    }

    function Avatar({ message }) {
      return h('span', { style: avatarStyle(message.sender), 'aria-hidden': true }, senderInitial(message))
    }

    function ThreadRow({ thread, active, t, onOpen }) {
      const counts = checklistCounts(thread.progress)
      const preview = thread.lastMessage === null
        ? ''
        : `${thread.lastMessage.sender === 'human' ? t('message.you') : thread.lastMessage.sender === 'worker' ? t('message.worker') : t('message.coordinator')}: ${thread.lastMessage.content}`
      return h('button', {
        type: 'button',
        onClick: () => onOpen(thread.chatId),
        style: rowStyle(active),
        'aria-current': active ? 'true' : undefined,
        'data-thread-chat': thread.chatId,
      },
      h('span', { style: { display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 } },
        h(StatusDot, { status: thread.agent?.status ?? 'idle' }),
        h('span', { style: rowTitleStyle }, thread.title),
        counts.total > 0
          ? h('span', {
            style: countChipStyle,
            title: counts.doing > 0
              ? t('threads.progressDoing', { started: counts.started, total: counts.total, doing: counts.doing })
              : t('threads.progressDone', { started: counts.started, total: counts.total }),
            'data-thread-progress': `${counts.done}/${counts.total}`,
            'data-thread-progress-doing': counts.doing > 0 ? String(counts.doing) : undefined,
          }, counts.doing > 0 ? `◐ ${counts.started}/${counts.total}` : `${counts.done}/${counts.total}`)
          : null),
      preview ? h('span', { style: rowPreviewStyle }, preview) : null,
      h('span', { style: rowMetaStyle },
        thread.status === 'resolved' ? h('span', { style: resolvedChipStyle }, t('threads.resolved')) : null,
        h('span', null, thread.lastMessageAt ? formatTime(thread.lastMessageAt) : shortTime(thread.createdAt))))
    }

    /** The compact sort menu anchored to the thread column's header. */
    function ThreadSortMenu({ open, sort, t, onSelect, onClose }) {
      if (!open) return null
      const options = [
        ['activity', 'threads.sortActivity'],
        ['created', 'threads.sortCreated'],
        ['title', 'threads.sortTitle'],
      ]
      return h('div', { className: 'dsh-duet-sort-menu', role: 'menu' },
        options.map(([value, key]) => {
          const selected = sort === value
          return h('button', {
            key: value,
            type: 'button',
            role: 'menuitemradio',
            'aria-checked': selected ? 'true' : 'false',
            className: 'dsh-duet-sort-item',
            onClick: () => {
              if (typeof onClose === 'function') onClose()
              if (typeof onSelect === 'function') onSelect(value)
            },
          },
          h('span', null, t(key)),
          h('span', { className: 'dsh-duet-sort-check', 'aria-hidden': true }, selected ? '✓' : ''))
        }))
    }

    // The thread column lists worker threads only: the project chat itself is
    // the page the column sits beside, never a row in its own list.
    function ThreadSidebar({ threads, activeChat, t, onOpen, sort = 'activity', onSort }) {
      const [menuOpen, setMenuOpen] = React.useState(false)
      const menuRef = React.useRef(null)

      React.useEffect(() => {
        if (!menuOpen) return undefined
        const outside = event => {
          if (menuRef.current !== null && menuRef.current.contains(event.target)) return
          setMenuOpen(false)
        }
        const key = event => {
          if (event.key === 'Escape') setMenuOpen(false)
        }
        document.addEventListener('pointerdown', outside, true)
        document.addEventListener('keydown', key)
        return () => {
          document.removeEventListener('pointerdown', outside, true)
          document.removeEventListener('keydown', key)
        }
      }, [menuOpen])

      const list = Array.isArray(threads) ? threads : []
      const order = normalThreadSort(sort)
      const activeThreads = sortThreads(list.filter(entry => entry.status !== 'resolved'), order)
      const resolvedThreads = sortThreads(list.filter(entry => entry.status === 'resolved'), order)
      const currentLabel = t(order === 'created'
        ? 'threads.sortCreated'
        : order === 'title' ? 'threads.sortTitle' : 'threads.sortActivity')
      const sortHint = t('threads.sortHint', { sort: currentLabel })

      return h('aside', { style: sideColumnStyle, className: 'dsh-duet-side', 'aria-label': t('threads.title') },
        h('div', { className: 'dsh-duet-side-head' },
          h('span', { className: 'dsh-duet-side-title' }, t('threads.title')),
          h('div', { className: 'dsh-duet-side-tools' },
            h('span', { className: 'dsh-duet-side-count' }, t('threads.count', { count: String(list.length) })),
            h('div', { className: 'dsh-duet-sort-wrap', ref: menuRef },
              h('button', {
                type: 'button',
                className: 'dsh-duet-sort-button',
                title: sortHint,
                'aria-label': sortHint,
                'aria-haspopup': 'menu',
                'aria-expanded': menuOpen ? 'true' : 'false',
                'data-threads-sort': '',
                onClick: () => setMenuOpen(value => !value),
              }, h(SortIcon)),
              h(ThreadSortMenu, {
                open: menuOpen,
                sort: order,
                t,
                onSelect: value => {
                  if (typeof onSort === 'function') onSort(value)
                },
                onClose: () => setMenuOpen(false),
              })))),
        h('div', { className: 'dsh-duet-side-list' },
          list.length === 0
            ? h('div', { style: sideEmptyStyle }, t('threads.empty'))
            : [
              ...activeThreads.map(entry => h(ThreadRow, {
                key: entry.chatId, thread: entry, active: entry.chatId === activeChat, t, onOpen,
              })),
              resolvedThreads.length > 0
                ? h('div', { key: 'resolved-label', style: sideGroupStyle }, t('threads.resolved'))
                : null,
              ...resolvedThreads.map(entry => h(ThreadRow, {
                key: entry.chatId, thread: entry, active: entry.chatId === activeChat, t, onOpen,
              })),
            ]))
    }

    /**
     * Merge the thread's visible line with the coordinator's internal
     * instructions. The person's root message opens the line; replies and
     * notes then follow their stored `seq`, so a directive appears exactly
     * where it interrupted the conversation. Neighbouring directives become
     * one note block and share its header.
     */
    function buildThreadTimeline(messages, notes) {
      const roots = []
      const items = []
      for (const message of Array.isArray(messages) ? messages : []) {
        if (message === null || message === undefined) continue
        if (message.threadRoot === true) roots.push({ type: 'message', message })
        else items.push({ type: 'message', message })
      }
      for (const note of Array.isArray(notes) ? notes : []) {
        // Only traffic from the coordinator to the worker is a visible note.
        // The worker's own directives to the coordinator stay internal.
        if (note === null || note === undefined) continue
        if (note.sender !== 'coordinator' || note.kind !== 'directive') continue
        items.push({ type: 'note', note })
      }
      const seqOf = entry => {
        const value = Number(entry.message?.seq ?? entry.note?.seq)
        if (Number.isFinite(value)) return value
        const fallback = Number(entry.message?.createdAt ?? entry.note?.createdAt ?? 0)
        return Number.isFinite(fallback) ? fallback : 0
      }
      items.sort((left, right) => seqOf(left) - seqOf(right))
      const rows = [...roots]
      for (const item of items) {
        if (item.type === 'note') {
          const last = rows[rows.length - 1]
          if (last?.type === 'notes') last.notes.push(item.note)
          else rows.push({ type: 'notes', notes: [item.note] })
        } else {
          rows.push(item)
        }
      }
      return rows
    }

    /**
     * The coordinator's instructions to this thread's worker. This is
     * agent-to-agent traffic that the person can now read: a muted, collapsible
     * block with a left rule and an explicit "From coordinator" label, never a
     * person bubble and never a worker reply. A burst of directives shares one
     * header, and the link returns to the coordinator's project chat.
     */
    function CoordinatorNotes({ notes, t, expanded = true, onToggle, onViewCoordinator }) {
      const list = Array.isArray(notes) ? notes.filter(note => note !== null && note !== undefined) : []
      if (list.length === 0) return null
      return h('div', {
        className: 'dsh-duet-message dsh-duet-message--coordinator-note',
        'data-duet-message': '',
        'data-sender': 'coordinator',
        'data-coordinator-note': '',
        'data-coordinator-notes': String(list.length),
        'data-expanded': expanded ? 'true' : 'false',
        style: coordinatorNoteStyle,
      },
      h('button', {
        type: 'button',
        className: 'dsh-duet-coordinator-note-head',
        'data-coordinator-note-head': '',
        'aria-expanded': expanded ? 'true' : 'false',
        title: expanded ? t('message.collapseCoordinator') : t('message.expandCoordinator'),
        onClick: event => {
          if (event !== undefined && event !== null) {
            event.preventDefault?.()
            event.stopPropagation?.()
          }
          if (typeof onToggle === 'function') onToggle()
        },
        style: coordinatorNoteHeadStyle,
      },
      h('span', {
        style: {
          display: 'inline-flex', flex: '0 0 auto',
          transform: expanded ? 'rotate(0deg)' : 'rotate(-90deg)',
          transition: 'transform .12s ease',
        },
      }, h(ChevronDown)),
      h('span', null, t('message.fromCoordinator'))),
      expanded
        ? list.map((note, index) => h('div', {
          key: note.id ?? `coordinator-note-${index}`,
          'data-coordinator-note-text': '',
          style: { marginTop: index === 0 ? 7 : 6 },
        }, h(RichText, { text: note.content })))
        : null,
      expanded
        ? h('button', {
          type: 'button',
          className: 'dsh-duet-coordinator-note-link',
          'data-view-coordinator': '',
          onClick: event => {
            if (event !== undefined && event !== null) {
              event.preventDefault?.()
              event.stopPropagation?.()
            }
            if (typeof onViewCoordinator === 'function') onViewCoordinator()
          },
          style: coordinatorNoteLinkStyle,
        }, t('message.viewCoordinator'))
        : null)
    }

    /**
     * The thread column in conversation mode. A thread opens beside the
     * project chat instead of replacing it: this aside replaces the list with
     * one thread's header, transcript, progress and composer, and its back
     * control returns to the list. It keeps the same aside shell as the list,
     * so the splitter, the collapsed state and the stacked narrow layout keep
     * working without a second panel frame.
     */
    function ThreadViewPanel({
      t, thread, page, personName, draft, attachments, sending, busy, canStop, stopping,
      banner, onBack, onChange, onSend, onStop, onChoose, onOpenThread, onViewCoordinator,
      onAddFiles, onRemoveAttachment, folder, model, scrollRef, onScroll,
      settings, capabilities, call, onSelectModel, onSelectPermission, onTogglePlan, nativeComposer,
    }) {
      const messages = Array.isArray(page?.messages) ? page.messages : []
      const notes = Array.isArray(page?.coordinatorNotes) ? page.coordinatorNotes : []
      const timeline = buildThreadTimeline(messages, notes)
      const [collapsedGroups, setCollapsedGroups] = React.useState({})
      const groupKey = row => `notes-${row.notes[0]?.id ?? 'first'}`
      const status = page?.agent?.status ?? thread?.agent?.status ?? 'idle'
      const statusLabel = status === 'working'
        ? t('status.working')
        : status === 'starting'
          ? t('status.starting')
          : status === 'offline'
            ? t('status.offline')
            : ''
      const title = page?.chat?.title ?? thread?.title ?? t('threads.title')
      const progress = page?.chat?.progress ?? thread?.progress ?? ''

      return h('aside', {
        className: 'dsh-duet-side dsh-duet-thread-view',
        style: sideColumnStyle,
        'aria-label': title,
        'data-thread-panel': '',
        'data-thread-chat': page?.chat?.id ?? thread?.chatId ?? '',
      },
      h('div', { className: 'dsh-duet-side-head dsh-duet-thread-head' },
        h('button', {
          type: 'button',
          className: 'dsh-duet-thread-back',
          title: t('threads.back'),
          'aria-label': t('threads.back'),
          'data-thread-back': '',
          onClick: onBack,
        }, h(ChevronLeft)),
        h(StatusDot, { status }),
        h('span', { className: 'dsh-duet-thread-title', title }, title),
        statusLabel === ''
          ? null
          : h('span', { className: 'dsh-duet-thread-status' }, statusLabel)),
      h('div', { className: 'dsh-duet-thread-body' },
        h('div', {
          className: 'dsh-duet-thread-transcript',
          ref: scrollRef,
          onScroll,
        },
        timeline.length === 0
          ? h('div', { style: emptyStateStyle }, t('chat.empty'))
          : timeline.map((row, index) => {
            if (row.type === 'notes') {
              const key = groupKey(row)
              return h(CoordinatorNotes, {
                key,
                notes: row.notes,
                t,
                expanded: collapsedGroups[key] !== true,
                onToggle: () => setCollapsedGroups(previous => ({ ...previous, [key]: previous[key] !== true })),
                onViewCoordinator,
              })
            }
            const previousRow = index > 0 ? timeline[index - 1] : undefined
            return h(MessageItem, {
              key: row.message.id,
              message: row.message,
              previous: previousRow?.type === 'message' ? previousRow.message : undefined,
              t,
              personName,
              onOpenThread,
              onChoose,
              disabled: sending,
            })
          }),
        messages.length === 1
          ? h('div', { className: 'dsh-duet-thread-hint' }, t('chat.noReplies'))
          : null,
        status === 'working' || status === 'starting'
          ? h('div', { className: 'dsh-duet-thread-working' },
            h('span', { className: 'dsh-duet-pulse', style: { width: 7, height: 7, borderRadius: '50%', background: 'var(--dsw-alias-state-warn-primary)' } }),
            t('status.working'))
          : null),
        banner === '' ? null : h('div', { style: { ...bannerStyle, margin: '0 10px 8px' } }, banner),
        h(ProgressCard, { progress, t, compact: true, limit: 4 }),
        nativeComposer))
    }

    /**
     * The splitter on the chat/thread-column boundary. It mirrors the host's
     * resize handles: a transparent 10px strip with col-resize, pointer capture
     * for the whole gesture, no visible pill at rest and a theme-token line on
     * hover/focus/drag. The preference lives in the page; this component only
     * reports clamped widths and commits the final value.
     */
    function ThreadSplitter({ t, width, min, max, onResize, onCommit, onReset }) {
      const drag = React.useRef(null)
      const latest = React.useRef(width)
      const [dragging, setDragging] = React.useState(false)

      const clamp = value => Math.round(Math.min(max, Math.max(min, value)))
      const apply = value => {
        const next = clamp(value)
        latest.current = next
        if (typeof onResize === 'function') onResize(next)
        return next
      }
      const finish = event => {
        const current = drag.current
        if (current === null) return
        if (event !== undefined && event.pointerId !== undefined && event.pointerId !== current.id) return
        drag.current = null
        setDragging(false)
        if (typeof event?.currentTarget?.hasPointerCapture === 'function'
          && event.currentTarget.hasPointerCapture(current.id)
          && typeof event.currentTarget.releasePointerCapture === 'function') {
          event.currentTarget.releasePointerCapture(current.id)
        }
        if (typeof onCommit === 'function') onCommit(latest.current)
      }

      return h('div', {
        className: 'dsh-duet-splitter',
        role: 'separator',
        'aria-orientation': 'vertical',
        'aria-label': t('threads.resize'),
        'aria-valuemin': min,
        'aria-valuemax': max,
        'aria-valuenow': width,
        'data-dragging': dragging ? '' : undefined,
        tabIndex: 0,
        style: { right: width },
        onPointerDown: event => {
          if (event.button !== 0) return
          event.preventDefault()
          drag.current = { id: event.pointerId, x: event.clientX, width }
          latest.current = width
          setDragging(true)
          if (typeof event.currentTarget.setPointerCapture === 'function') {
            event.currentTarget.setPointerCapture(event.pointerId)
          }
        },
        onPointerMove: event => {
          const current = drag.current
          if (current === null || event.pointerId !== current.id) return
          apply(current.width + (current.x - event.clientX))
        },
        onPointerUp: finish,
        onPointerCancel: finish,
        onLostPointerCapture: finish,
        onDoubleClick: event => {
          event.preventDefault()
          if (typeof onReset === 'function') onReset()
        },
        onKeyDown: event => {
          const step = event.shiftKey === true ? 48 : 16
          let next = null
          if (event.key === 'ArrowLeft') next = width + step
          else if (event.key === 'ArrowRight') next = width - step
          else if (event.key === 'Home') next = min
          else if (event.key === 'End') next = max
          if (next === null) return
          event.preventDefault()
          const applied = apply(next)
          if (typeof onCommit === 'function') onCommit(applied)
        },
      })
    }

    function ThreadCard({ message, t, onOpen }) {
      const metadata = message.metadata ?? {}
      return h('div', { style: threadCardStyle },
        h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 } },
          h('span', { style: cardGlyphStyle }, '↗'),
          h('span', { style: { fontWeight: 600, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, metadata.title || 'Thread')),
        message.content
          ? h('div', { style: { marginTop: 6, color: 'var(--dsw-alias-label-secondary)' } }, message.content)
          : null,
        h('button', {
          type: 'button',
          style: { ...ghostButtonStyle, marginTop: 8 },
          onClick: () => onOpen(metadata.chatId),
        }, t('threads.open')))
    }

    function ThreadChips({ threads, t, onOpen }) {
      return h('div', { style: chipsRowStyle },
        threads.map(thread => h('button', {
          key: thread.chatId,
          type: 'button',
          style: threadChipStyle,
          title: thread.title,
          onClick: () => onOpen(thread.chatId),
        },
        h('span', { style: { color: 'var(--dsw-alias-label-tertiary)' } }, '↳'),
        h(StatusDot, { status: thread.agent?.status ?? 'idle' }),
        h('span', { style: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, thread.title),
        thread.replies > 0
          ? h('span', { style: { color: 'var(--dsw-alias-label-tertiary)' } }, String(thread.replies))
          : null)))
    }

    // A durable image reference (or the local preview of one still being sent)
    // addressed by the page route. The route verifies the stored bytes.
    function attachmentUrl(ref) {
      if (ref !== null && typeof ref === 'object' && typeof ref.previewUrl === 'string' && ref.previewUrl !== '') {
        return ref.previewUrl
      }
      const id = ref !== null && typeof ref === 'object' ? ref.attachmentId : undefined
      return typeof id === 'string' && id !== '' ? `api/dsh-duet?attachment=${encodeURIComponent(id)}` : ''
    }

    function MessageAttachments({ attachments, t }) {
      const list = Array.isArray(attachments)
        ? attachments.filter(ref => attachmentUrl(ref) !== '')
        : []
      if (list.length === 0) return null
      return h('div', { className: 'dsh-duet-message-attachments' },
        list.map((ref, index) => h('a', {
          key: typeof ref.attachmentId === 'string' ? ref.attachmentId : `image-${index}`,
          href: attachmentUrl(ref),
          target: '_blank',
          rel: 'noreferrer',
          className: 'dsh-duet-message-attachment',
        }, h('img', {
          src: attachmentUrl(ref),
          alt: typeof ref.name === 'string' && ref.name !== '' ? ref.name : t('message.attachmentAlt'),
          className: 'dsh-duet-message-image',
          loading: 'lazy',
        }))))
    }

    function DecisionCard({ message, t, onChoose, disabled }) {
      const options = Array.isArray(message.metadata?.options) ? message.metadata.options : []
      return h('div', { style: decisionStyle },
        h('div', { style: decisionHeadStyle }, t('decision.title')),
        h('div', { style: { margin: '2px 0 10px' } }, message.content),
        options.map((option, index) => h('button', {
          key: index,
          type: 'button',
          disabled,
          style: { ...decisionOptionStyle, ...(index === 0 ? decisionPrimaryStyle : {}) },
          onClick: () => onChoose(message, option.label),
        }, option.label)),
        h('div', { style: { marginTop: 8, fontSize: 11, color: 'var(--dsw-alias-label-tertiary)' } }, t('decision.choose')))
    }

    function MessageItem({ message, previous, t, personName, onOpenThread, onChoose, disabled, threads }) {
      const isRoot = message.threadRoot === true
      const grouped = !isRoot && previous !== undefined
        && previous.sender === message.sender
        && !previous.kind?.match(/thread|decision/)
        && message.createdAt - previous.createdAt < 5 * 60 * 1000
      const isSystem = message.sender === 'system'
      if (isSystem) {
        return h('div', {
          className: 'dsh-duet-message dsh-duet-message--system',
          'data-duet-message': '',
          'data-sender': 'system',
          style: systemRowStyle,
        }, message.content)
      }
      if (message.kind === 'thread') {
        return h('div', {
          className: 'dsh-duet-message dsh-duet-message--thread',
          'data-duet-message': '',
          'data-sender': message.sender,
          style: { padding: '6px 0 16px 40px' },
        },
        grouped ? null : h(AuthorLine, { message, t, personName }),
        h(ThreadCard, { message, t, onOpen: onOpenThread }))
      }
      if (message.kind === 'decision') {
        return h('div', {
          className: 'dsh-duet-message dsh-duet-message--decision',
          'data-duet-message': '',
          'data-sender': message.sender,
          style: { padding: '6px 0 16px 40px' },
        },
        h(AuthorLine, { message, t, personName }),
        h(DecisionCard, { message, t, onChoose, disabled }))
      }
      const attachments = Array.isArray(message.metadata?.attachments) && message.metadata.attachments.length > 0
        ? h(MessageAttachments, { attachments: message.metadata.attachments, t })
        : null
      const reactions = Array.isArray(message.reactions) && message.reactions.length > 0
        ? h('div', { className: 'dsh-duet-message-reactions', style: { display: 'flex', gap: 4, marginTop: 4, flexWrap: 'wrap' } },
          message.reactions.map((reaction, index) => h('span', { key: index, style: reactionChipStyle }, reaction.emoji)))
        : null
      // The person's message is the reference chat's speech bubble: trailing
      // edge, no avatar and no byline, the body, its Markdown blocks and its
      // images inside the soft 16px surface, and the thread chips below it.
      if (message.sender === 'human') {
        return h('div', {
          className: `dsh-duet-message dsh-duet-message--human${isRoot ? ' dsh-duet-message--root' : ''}${grouped ? ' dsh-duet-message--grouped' : ''}`,
          'data-duet-message': '',
          'data-sender': 'human',
        },
        isRoot ? h('div', { className: 'dsh-duet-root-label', style: rootLabelStyle }, t('thread.rootLabel')) : null,
        h('div', {
          className: 'dsh-duet-message-bubble',
          'data-duet-bubble': '',
          'data-message-bubble': '',
          title: formatTime(message.createdAt),
        },
        h(RichText, { text: message.content, onOpenThread }),
        attachments,
        message.editedAt
          ? h('span', { className: 'dsh-duet-message-edited', style: { display: 'block', marginTop: 6, fontSize: 11, color: 'var(--dsw-alias-label-tertiary)' } }, t('message.edited'))
          : null),
        reactions,
        Array.isArray(threads) && threads.length > 0
          ? h(ThreadChips, { threads, t, onOpen: onOpenThread })
          : null)
      }
      return h('div', {
        className: 'dsh-duet-message dsh-duet-message--agent',
        'data-duet-message': '',
        'data-sender': message.sender,
        style: isRoot ? threadRootRowStyle : messageRowStyle,
      },
      grouped ? h('span', { style: { width: 28, flex: '0 0 auto' } }) : h(Avatar, { message }),
      h('div', { style: { minWidth: 0, flex: 1 } },
        isRoot ? h('div', { style: rootLabelStyle }, t('thread.rootLabel')) : null,
        grouped ? null : h(AuthorLine, { message, t, personName }),
        h(RichText, { text: message.content, onOpenThread }),
        attachments,
        message.editedAt
          ? h('span', { style: { marginLeft: 6, fontSize: 11, color: 'var(--dsw-alias-label-tertiary)' } }, t('message.edited'))
          : null,
        reactions,
        Array.isArray(threads) && threads.length > 0
          ? h(ThreadChips, { threads, t, onOpen: onOpenThread })
          : null))
    }

    function AuthorLine({ message, t, personName }) {
      return h('div', { style: authorLineStyle },
        h('span', { style: { fontWeight: 600 } }, senderLabel(message, t, personName)),
        h('span', { style: { color: 'var(--dsw-alias-label-tertiary)' } }, formatTime(message.createdAt)))
    }

    function ProgressCard({ progress, t, compact = false, limit = 8 }) {
      const items = parseChecklist(progress)
      if (items.length === 0) return null
      const counts = checklistCounts(progress)
      const current = items.findIndex(item => item.status === 'doing')
      // The compact card sits above the composer and shows only a few rows.
      // Scroll the window so the live step stays visible instead of freezing
      // on the finished ones while the counter moves on.
      const offset = current >= limit ? Math.max(0, Math.min(current - 1, items.length - limit)) : 0
      const rows = items.slice(offset, offset + limit)
      const progressTitle = counts.doing > 0
        ? t('threads.progressDoing', { started: counts.started, total: counts.total, doing: counts.doing })
        : t('threads.progressDone', { started: counts.started, total: counts.total })
      return h('div', {
        'data-duet-progress': '',
        'data-progress-done': String(counts.done),
        'data-progress-doing': String(counts.doing),
        'data-progress-total': String(counts.total),
        style: compact
          ? { ...progressStyle, margin: '0 10px 8px', padding: '8px 10px' }
          : progressStyle,
      },
        h('div', { style: progressHeadStyle },
          t('progress.title'),
          h('span', {
            style: { color: 'var(--dsw-alias-label-tertiary)', fontWeight: 500 },
            title: progressTitle,
          }, counts.doing > 0 ? `◐ ${counts.started}/${counts.total}` : `${counts.done}/${counts.total}`)),
        rows.map((item, index) => {
          const step = offset + index
          return h('div', {
            key: step,
            style: progressRowStyle,
            'data-progress-step': String(step),
            'data-progress-status': item.status,
            'aria-current': step === current ? 'step' : undefined,
          },
          h('span', {
            style: {
              color: item.status === 'done'
                ? 'var(--dsw-alias-state-success-primary)'
                : item.status === 'doing'
                  ? 'var(--dsw-alias-state-warn-primary)'
                  : 'var(--dsw-alias-label-tertiary)',
              fontWeight: item.status === 'doing' ? 600 : undefined,
            },
          }, item.status === 'done' ? '✓' : item.status === 'doing' ? '◐' : '○'),
          h('span', {
            style: item.status === 'done'
              ? { color: 'var(--dsw-alias-label-tertiary)', textDecoration: 'line-through' }
              : item.status === 'doing' ? { fontWeight: 600 } : undefined,
          }, item.label))
        }))
    }

    /** The host model selector's directory: provider groups, then efforts. */
    function ModelMenu({
      t, catalog, loading, error, selection, step, pending, onPick, onStep, onBack,
    }) {
      if (loading) return h('div', { className: 'dsh-duet-composer-menunote' }, t('composer.modelsLoading'))
      if (error !== '') {
        return h('div', { className: 'dsh-duet-composer-menunote' }, t('composer.modelsFailed', { message: error }))
      }
      if (catalog === null || catalog === undefined) return null
      const groups = Array.isArray(catalog.groups) ? catalog.groups : []

      if (step === 'efforts' && pending !== null && pending !== undefined) {
        const efforts = Array.isArray(pending.efforts) ? pending.efforts : []
        const currentProvider = selection?.provider ?? ''
        const currentModel = selection?.model ?? ''
        const autoSelected = currentProvider === pending.provider && currentModel === pending.model
          && (selection?.reasoningEffort === null || selection?.reasoningEffort === undefined)
        return h('div', { className: 'dsh-duet-composer-menu dsh-duet-composer-menu-right dsh-duet-model-menu', role: 'menu' },
          h('button', {
            type: 'button', role: 'menuitem', className: 'dsh-duet-composer-menuitem dsh-duet-model-back',
            onClick: onBack,
          }, `‹ ${t('composer.back')}`),
          h('div', { className: 'dsh-duet-composer-menunote' }, pending.name),
          h('button', {
            type: 'button', role: 'menuitemradio', 'aria-checked': autoSelected ? 'true' : 'false',
            className: 'dsh-duet-composer-menuitem dsh-duet-model-item',
            onClick: () => onPick({ provider: pending.provider, model: pending.model }),
          },
          h('span', { className: 'dsh-duet-model-name' }, t('composer.autoEffort')),
          h('span', { className: 'dsh-duet-model-mark' }, autoSelected ? '✓' : '')),
          efforts.map(effort => {
            const selected = currentProvider === pending.provider && currentModel === pending.model
              && selection?.reasoningEffort === effort.id
            return h('button', {
              key: effort.id, type: 'button', role: 'menuitemradio', 'aria-checked': selected ? 'true' : 'false',
              className: 'dsh-duet-composer-menuitem dsh-duet-model-item',
              title: effort.description,
              onClick: () => onPick({ provider: pending.provider, model: pending.model, reasoningEffort: effort.id }),
            },
            h('span', { className: 'dsh-duet-model-name' }, effort.name),
            h('span', { className: 'dsh-duet-model-mark' }, selected ? '✓' : ''))
          }))
      }

      if (groups.length === 0) {
        return h('div', { className: 'dsh-duet-composer-menunote' }, t('composer.modelsEmpty'))
      }
      return h('div', { className: 'dsh-duet-composer-menu dsh-duet-composer-menu-right dsh-duet-model-menu', role: 'menu' },
        groups.map(group => h('div', { key: group.id, className: 'dsh-duet-model-group' },
          h('div', { className: 'dsh-duet-model-provider' }, group.name ?? group.id),
          (Array.isArray(group.models) ? group.models : []).map(model => {
            const current = selection?.provider === group.id && selection?.model === model.id
            const efforts = Array.isArray(model.reasoning?.efforts) ? model.reasoning.efforts : []
            return h('button', {
              key: model.id,
              type: 'button',
              role: 'menuitemradio',
              'aria-checked': current ? 'true' : 'false',
              className: 'dsh-duet-composer-menuitem dsh-duet-model-item',
              title: model.description,
              onClick: () => {
                if (efforts.length > 0) {
                  onStep({
                    provider: group.id,
                    model: model.id,
                    name: model.name ?? model.id,
                    efforts,
                  })
                } else {
                  onPick({ provider: group.id, model: model.id })
                }
              },
            },
            h('span', { className: 'dsh-duet-model-name' }, model.name ?? model.id),
            h('span', { className: 'dsh-duet-model-mark' }, current ? '✓' : efforts.length > 0 ? '›' : ''))
          }))))
    }

    /** The host permission selector's catalog. */
    function PermissionMenu({ t, catalog, loading, error, current, onPick }) {
      if (loading) return h('div', { className: 'dsh-duet-composer-menunote' }, t('composer.permissionsLoading'))
      if (error !== '') {
        return h('div', { className: 'dsh-duet-composer-menunote' }, t('composer.permissionsFailed', { message: error }))
      }
      const options = Array.isArray(catalog?.options) ? catalog.options : []
      if (options.length === 0) return null
      return h('div', { className: 'dsh-duet-composer-menu dsh-duet-permission-menu', role: 'menu' },
        options.map(option => h('button', {
          key: option.value,
          type: 'button',
          role: 'menuitemradio',
          'aria-checked': current === option.value ? 'true' : 'false',
          className: 'dsh-duet-composer-menuitem dsh-duet-permission-item',
          onClick: () => onPick(option.value),
        },
        h('span', { className: 'dsh-duet-permission-copy' },
          h('span', { className: 'dsh-duet-permission-name' }, option.name ?? option.value),
          option.description === undefined || option.description === ''
            ? null
            : h('span', { className: 'dsh-duet-permission-desc' }, option.description)),
        h('span', { className: 'dsh-duet-model-mark' }, current === option.value ? '✓' : ''))))
    }

    /** The host context-occupancy ring and breakdown panel. */
    function ContextMeter({ t, context }) {
      const [open, setOpen] = React.useState(false)
      const rootRef = React.useRef(null)
      React.useEffect(() => {
        if (!open) return undefined
        const outside = event => {
          if (rootRef.current !== null && rootRef.current.contains(event.target)) return
          setOpen(false)
        }
        const key = event => {
          if (event.key === 'Escape') setOpen(false)
        }
        document.addEventListener('pointerdown', outside, true)
        document.addEventListener('keydown', key)
        return () => {
          document.removeEventListener('pointerdown', outside, true)
          document.removeEventListener('keydown', key)
        }
      }, [open])

      const pressure = context?.pressure ?? null
      const used = Number(pressure?.projectedTokens ?? pressure?.pressureTokens)
      const windowSize = Number(pressure?.contextWindow)
      if (!Number.isFinite(used) || !Number.isFinite(windowSize) || windowSize <= 0) return null
      const percent = Math.max(0, Math.min(100, Math.round(used / windowSize * 100)))
      const breakdown = context?.breakdown ?? null
      const radius = 5.5
      const circumference = 2 * Math.PI * radius
      const rows = breakdown === null || breakdown === undefined
        ? []
        : [
          [t('context.system'), breakdown.systemTokens],
          [t('context.tools'), breakdown.toolsTokens],
          [t('context.messages'), breakdown.messageTokens],
        ]

      return h('div', { className: 'dsh-duet-context', ref: rootRef, 'data-duet-context': '' },
        h('button', {
          type: 'button',
          className: 'dsh-duet-context-trigger',
          'data-duet-context-trigger': '',
          title: t('context.aria', { percent }),
          'aria-label': t('context.aria', { percent }),
          'aria-haspopup': 'dialog',
          'aria-expanded': open ? 'true' : 'false',
          onClick: () => setOpen(value => !value),
        },
        h('svg', { viewBox: '0 0 14 14', width: 14, height: 14, 'aria-hidden': true },
          h('circle', {
            cx: 7, cy: 7, r: radius, fill: 'none',
            stroke: 'var(--dsw-alias-border-l2)', strokeWidth: 2,
          }),
          h('circle', {
            cx: 7, cy: 7, r: radius, fill: 'none',
            stroke: 'var(--dsw-alias-state-business-primary)', strokeWidth: 2,
            strokeDasharray: `${circumference * percent / 100} ${circumference}`,
            transform: 'rotate(-90 7 7)',
          })),
        h('span', null, `${percent}%`)),
        open
          ? h('div', { className: 'dsh-duet-context-panel', role: 'dialog', 'aria-label': t('context.used') },
            h('div', { className: 'dsh-duet-context-head' },
              h('span', { className: 'dsh-duet-context-percent' }, `${percent}%`),
              h('span', { className: 'dsh-duet-context-figures' }, `${formatTokens(used)} / ${formatTokens(windowSize)}`)),
            rows.length === 0
              ? null
              : h('div', { className: 'dsh-duet-context-rows' },
                rows.map(([label, value]) => h('div', { key: label, className: 'dsh-duet-context-row' },
                  h('span', null, label),
                  h('span', null, `~${formatTokens(value)}`)))))
          : null)
    }

    // The Claude-style composer of dsh-claude-desktop-theme. The theme is a CSS
    // layer over the host InputBar, so there is no component to import; what it
    // does publish is its design system: the --ccd-* geometry and colour tokens
    // on html[data-dsh-ccd-style]. Every size, colour, radius and the send glyph
    // below reads those tokens, with DSH-token fallbacks for an unthemed profile.
    // The surface and the in-place send arrow are the theme's own geometry; the
    // draft is a plain textarea and submission stays on the durable chat route.
    // ------------------------------------------------------- shared composer
    // The bar itself lives in the dsh-composer package: one component and one
    // stable DOM/CSS contract shared with the DSH Session composer. This
    // adapter owns the durable chat: the draft, image intake, the POST to
    // /api/dsh-duet, and the Duet-only tool row (+ menu, folder chip, model
    // chip). If the package is not installed, a minimal guard composer keeps
    // the page usable; it is not a second implementation of the visual bar.
    const sharedComposer = (() => {
      try {
        return require('dsh-composer')
      } catch {
        return null
      }
    })()

    function ComposerFallback({ t, value, onChange, onSend, disabled, sending, placeholder }) {
      const canSend = !disabled && !sending && value.trim() !== ''
      return h('div', { className: 'dsh-duet-composer-fallback' },
        h('textarea', {
          className: 'dsh-duet-composer-fallback-input',
          value,
          rows: 1,
          placeholder,
          'aria-label': placeholder,
          disabled,
          onChange: event => onChange(event.target.value),
          onKeyDown: event => {
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
            event.preventDefault()
            if (canSend) onSend()
          },
        }),
        h('button', {
          type: 'button',
          className: 'dsh-duet-composer-fallback-send',
          disabled: !canSend,
          onClick: onSend,
          'aria-label': t('composer.send'),
        }, '\u2192'))
    }

    function Composer({
      t, value, onChange, onSend, disabled, sending, placeholder, variant = 'project',
      folder, model, attachments = [], onAddFiles, onRemoveAttachment,
      busy = false, canStop = false, stopping = false, onStop,
      settings = null, capabilities = null, call,
      onSelectModel, onSelectPermission, onTogglePlan,
    }) {
      const editorRef = React.useRef(null)
      const fileRef = React.useRef(null)
      const surfaceRef = React.useRef(null)
      const menuRoots = React.useRef({})
      const [menu, setMenu] = React.useState('')
      const [hint, setHint] = React.useState('')
      const [settingNote, setSettingNote] = React.useState('')
      const [settingPending, setSettingPending] = React.useState('')
      const [dropping, setDropping] = React.useState(false)
      const [modelCatalog, setModelCatalog] = React.useState(null)
      const [modelLoading, setModelLoading] = React.useState(false)
      const [modelError, setModelError] = React.useState('')
      const [modelStep, setModelStep] = React.useState('models')
      const [pendingModel, setPendingModel] = React.useState(null)
      const [permissionCatalog, setPermissionCatalog] = React.useState(null)
      const [permissionLoading, setPermissionLoading] = React.useState(false)
      const [permissionError, setPermissionError] = React.useState('')
      const modelFetched = React.useRef(false)
      const permissionFetched = React.useRef(false)

      React.useEffect(() => {
        if (menu === '') return undefined
        const close = event => {
          const roots = Object.values(menuRoots.current)
          if (roots.some(root => root !== null && root !== undefined && root.contains(event.target))) return
          setMenu('')
        }
        document.addEventListener('pointerdown', close, true)
        return () => document.removeEventListener('pointerdown', close, true)
      }, [menu])

      React.useEffect(() => {
        if (hint === '') return undefined
        const timer = setTimeout(() => setHint(''), 2200)
        return () => clearTimeout(timer)
      }, [hint])

      React.useEffect(() => {
        if (settingNote === '') return undefined
        const timer = setTimeout(() => setSettingNote(''), 4000)
        return () => clearTimeout(timer)
      }, [settingNote])

      // Image drag-and-drop over the composer card. The shared surface exposes
      // its node, so this attaches native listeners without changing the
      // package; the page's intake validates types and limits exactly like a
      // paste or a pick.
      React.useEffect(() => {
        const node = surfaceRef.current
        if (node === null || node === undefined || typeof onAddFiles !== 'function') return undefined
        const over = event => {
          event.preventDefault()
          if (event.dataTransfer !== null && event.dataTransfer !== undefined) event.dataTransfer.dropEffect = 'copy'
          setDropping(true)
        }
        const leave = event => {
          if (event.relatedTarget !== null && event.relatedTarget !== undefined && node.contains(event.relatedTarget)) return
          setDropping(false)
        }
        const drop = event => {
          event.preventDefault()
          setDropping(false)
          const files = Array.from(event.dataTransfer?.files ?? [])
          if (files.length > 0) onAddFiles(files)
        }
        node.addEventListener('dragover', over)
        node.addEventListener('dragleave', leave)
        node.addEventListener('drop', drop)
        return () => {
          node.removeEventListener('dragover', over)
          node.removeEventListener('dragleave', leave)
          node.removeEventListener('drop', drop)
        }
      }, [onAddFiles])

      // Load the catalogs once the Host advertises the controls, so the row
      // shows display names instead of raw ids before the first menu open.
      React.useEffect(() => {
        if (capabilities?.model !== true || modelFetched.current || typeof call !== 'function') return
        modelFetched.current = true
        setModelLoading(true)
        Promise.resolve(call({ action: 'model-catalog' }))
          .then(result => setModelCatalog(result?.catalog ?? null))
          .catch(error => setModelError(error instanceof Error ? error.message : String(error)))
          .finally(() => setModelLoading(false))
      }, [capabilities?.model, call])

      React.useEffect(() => {
        if (capabilities?.permission !== true || permissionFetched.current || typeof call !== 'function') return
        permissionFetched.current = true
        setPermissionLoading(true)
        Promise.resolve(call({ action: 'permission-catalog' }))
          .then(result => setPermissionCatalog(result?.catalog ?? null))
          .catch(error => setPermissionError(error instanceof Error ? error.message : String(error)))
          .finally(() => setPermissionLoading(false))
      }, [capabilities?.permission, call])

      if (sharedComposer === null) {
        return ComposerFallback({ t, value, onChange, onSend, disabled, sending, placeholder })
      }

      const insert = text => {
        const editor = editorRef.current
        if (editor !== null && editor !== undefined && typeof editor.insertText === 'function') {
          setHint('')
          editor.insertText(text)
          return
        }
        const next = value + text
        setHint('')
        onChange(next)
      }

      const copyFolder = () => {
        setMenu('')
        if (typeof folder !== 'string' || folder === '') return
        copyText(folder).then(() => setHint(t('composer.copied'))).catch(() => {})
      }

      const pasteClipboard = () => {
        setMenu('')
        if (typeof navigator === 'undefined' || navigator.clipboard === undefined
          || typeof navigator.clipboard.readText !== 'function') {
          editorRef.current?.focus?.()
          return
        }
        navigator.clipboard.readText().then(text => {
          if (typeof text === 'string' && text !== '') insert(text)
        }).catch(() => {
          editorRef.current?.focus?.()
        })
      }

      const pickFiles = () => {
        setMenu('')
        const node = fileRef.current
        if (node !== null && node !== undefined && typeof node.click === 'function') node.click()
      }

      const errorText = error => error instanceof Error ? error.message : String(error)
      const effectiveModel = settings?.model ?? model ?? null
      const modelCapability = capabilities?.model === true && typeof onSelectModel === 'function'
      const permissionCapability = capabilities?.permission === true && typeof onSelectPermission === 'function'
      const planCapability = capabilities?.plan === true && typeof onTogglePlan === 'function'
      const contextCapability = capabilities?.context === true

      const openModelMenu = () => {
        if (menu === 'model') {
          setMenu('')
          return
        }
        setMenu('model')
        setModelError('')
        setModelStep('models')
        setPendingModel(null)
        if (modelCatalog !== null || modelLoading || typeof call !== 'function') return
        modelFetched.current = true
        setModelLoading(true)
        Promise.resolve(call({ action: 'model-catalog' }))
          .then(result => setModelCatalog(result?.catalog ?? null))
          .catch(error => setModelError(errorText(error)))
          .finally(() => setModelLoading(false))
      }

      const openPermissionMenu = () => {
        if (menu === 'permission') {
          setMenu('')
          return
        }
        setMenu('permission')
        setPermissionError('')
        if (permissionCatalog !== null || permissionLoading || typeof call !== 'function') return
        permissionFetched.current = true
        setPermissionLoading(true)
        Promise.resolve(call({ action: 'permission-catalog' }))
          .then(result => setPermissionCatalog(result?.catalog ?? null))
          .catch(error => setPermissionError(errorText(error)))
          .finally(() => setPermissionLoading(false))
      }

      const applySetting = (kind, run) => {
        if (typeof run !== 'function') return
        setSettingPending(kind)
        setSettingNote('')
        Promise.resolve()
          .then(run)
          .then(() => {
            setMenu('')
            setModelStep('models')
            setPendingModel(null)
          })
          .catch(error => setSettingNote(t('composer.selectFailed', { message: errorText(error) })))
          .finally(() => setSettingPending(''))
      }

      const folderName = typeof folder === 'string' && folder !== ''
        ? folder.replace(/[/\\]+$/, '').split(/[/\\]/).pop() ?? ''
        : ''
      const modelEntry = (() => {
        if (effectiveModel === null || typeof effectiveModel !== 'object') return null
        const groups = Array.isArray(modelCatalog?.groups) ? modelCatalog.groups : []
        for (const group of groups) {
          const found = (Array.isArray(group.models) ? group.models : []).find(item => item.id === effectiveModel.model)
          if (found !== undefined && group.id === effectiveModel.provider) return { group, model: found }
        }
        return null
      })()
      const modelName = effectiveModel === null || effectiveModel === undefined || effectiveModel.model === null || effectiveModel.model === undefined || effectiveModel.model === ''
        ? t('composer.modelDefault')
        : (modelEntry?.model?.name ?? String(effectiveModel.model))
      const effort = effectiveModel === null || effectiveModel === undefined || effectiveModel.reasoningEffort === null || effectiveModel.reasoningEffort === undefined
        ? ''
        : String(effectiveModel.reasoningEffort)
      const modelHint = t('composer.modelHint', { model: modelName })
      const permissionLabel = (() => {
        const current = settings?.permission
        if (current === null || current === undefined || current === '') return t('composer.permission')
        const option = (Array.isArray(permissionCatalog?.options) ? permissionCatalog.options : [])
          .find(item => item.value === current)
        return option?.name ?? String(current)
      })()
      const planActive = settings?.plan?.active === true
      const planPending = settings?.plan?.pending === true || settingPending === 'plan'

      const actionsMenu = menu === 'actions'
        ? h('div', { className: 'dsh-duet-composer-menu', role: 'menu' },
          onAddFiles === undefined
            ? null
            : h('button', {
              type: 'button', role: 'menuitem', className: 'dsh-duet-composer-menuitem',
              onClick: pickFiles,
            }, t('composer.attach')),
          h('button', {
            type: 'button', role: 'menuitem', className: 'dsh-duet-composer-menuitem',
            onClick: pasteClipboard,
          }, t('composer.paste')),
          folderName === ''
            ? null
            : h('button', {
              type: 'button', role: 'menuitem', className: 'dsh-duet-composer-menuitem',
              onClick: copyFolder,
            }, t('composer.copyFolder')),
          value.trim() === '' && attachments.length === 0
            ? null
            : h('button', {
              type: 'button', role: 'menuitem', className: 'dsh-duet-composer-menuitem',
              onClick: () => {
                setMenu('')
                onChange('')
                for (const item of attachments) onRemoveAttachment?.(item.id)
              },
            }, t('composer.clear')))
        : null

      const leading = h('div', { className: 'dsh-duet-composer-leading' },
        h('div', {
          className: 'dsh-duet-composer-control',
          ref: node => { menuRoots.current.actions = node },
        },
        h('button', {
          type: 'button',
          className: 'dsh-duet-composer-action',
          'aria-label': t('composer.actions'),
          'aria-haspopup': 'menu',
          'aria-expanded': menu === 'actions' ? 'true' : 'false',
          title: t('composer.actions'),
          onClick: () => setMenu(menu === 'actions' ? '' : 'actions'),
        }, '+'),
        actionsMenu),
        folderName === ''
          ? null
          : h('button', {
            type: 'button',
            className: 'dsh-duet-composer-folder',
            title: t('composer.folderHint', { folder }),
            onClick: copyFolder,
          }, folderName),
        permissionCapability
          ? h('div', {
            className: 'dsh-duet-composer-control',
            ref: node => { menuRoots.current.permission = node },
          },
          h('button', {
            type: 'button',
            className: 'dsh-duet-composer-chip dsh-duet-composer-permission',
            title: t('composer.permission'),
            'aria-label': t('composer.permission'),
            'aria-haspopup': 'menu',
            'aria-expanded': menu === 'permission' ? 'true' : 'false',
            'data-composer-permission': '',
            disabled: settingPending === 'permission',
            onClick: openPermissionMenu,
          },
          h('span', { className: 'dsh-duet-chip-label' }, permissionLabel),
          h('span', { className: 'dsh-duet-model-caret', 'aria-hidden': true }, '▾')),
          menu === 'permission'
            ? h(PermissionMenu, {
              t,
              catalog: permissionCatalog,
              loading: permissionLoading,
              error: permissionError,
              current: settings?.permission ?? null,
              onPick: value => applySetting('permission', () => onSelectPermission?.(value)),
            })
            : null)
          : null,
        planCapability
          ? h('button', {
            type: 'button',
            className: 'dsh-duet-composer-chip dsh-duet-composer-plan',
            title: t('composer.planHint'),
            'aria-label': t('composer.plan'),
            'aria-pressed': planActive ? 'true' : 'false',
            'data-composer-plan': '',
            'data-plan-active': planActive ? '' : undefined,
            'data-plan-pending': planPending ? '' : undefined,
            disabled: settingPending === 'plan',
            onClick: () => applySetting('plan', () => onTogglePlan?.(!planActive)),
          }, t('composer.plan'))
          : null)

      const trailing = modelCapability
        ? h('div', {
          className: 'dsh-duet-composer-control dsh-duet-composer-control-end',
          ref: node => { menuRoots.current.model = node },
        },
        h('button', {
          type: 'button',
          className: 'dsh-duet-composer-model dsh-duet-composer-model-button',
          title: t('composer.model'),
          'aria-label': t('composer.model'),
          'aria-haspopup': 'menu',
          'aria-expanded': menu === 'model' ? 'true' : 'false',
          'data-composer-model': '',
          disabled: settingPending === 'model',
          onClick: openModelMenu,
        },
        h('span', { className: 'dsh-duet-composer-model-name' }, modelName),
        effort === '' ? null : h('span', { className: 'dsh-duet-composer-model-effort' }, effort),
        h('span', { className: 'dsh-duet-model-caret', 'aria-hidden': true }, '▾')),
        menu === 'model'
          ? h(ModelMenu, {
            t,
            catalog: modelCatalog,
            loading: modelLoading,
            error: modelError,
            selection: effectiveModel,
            step: modelStep,
            pending: pendingModel,
            onPick: selection => applySetting('model', () => onSelectModel?.(selection)),
            onStep: model => {
              setPendingModel(model)
              setModelStep('efforts')
            },
            onBack: () => {
              setModelStep('models')
              setPendingModel(null)
            },
          })
          : null)
        // Without Host support the chip stays the read-only report it was:
        // no clickable control with nowhere to write.
        : h('span', {
          className: 'dsh-duet-composer-model',
          title: modelHint,
        },
        h('span', { className: 'dsh-duet-composer-model-name' }, modelName),
        effort === '' ? null : h('span', { className: 'dsh-duet-composer-model-effort' }, effort))

      // The primary action follows the chat composer: an empty draft on a
      // working agent is Stop; a draft keeps Send, so a message can queue
      // while the agent is busy.
      const empty = value.trim() === '' && attachments.length === 0
      const queueing = busy === true && empty === false && sending !== true
      const stopMode = busy && canStop && empty && !sending
      const primary = stopMode
        ? {
          kind: 'stop',
          label: t('composer.stop'),
          onClick: onStop,
          disabled: stopping || typeof onStop !== 'function',
        }
        : undefined
      const rowHint = settingNote !== ''
        ? settingNote
        : dropping
          ? t('composer.dropImages')
          : hint !== ''
            ? hint
            : queueing ? t('composer.queueHint') : undefined
      const dock = contextCapability
        ? h(ContextMeter, { t, context: settings?.context ?? null })
        : undefined

      return sharedComposer.ComposerSurface({
        variant,
        className: dropping ? 'dsh-duet-composer dsh-duet-composer--dropping' : 'dsh-duet-composer',
        value,
        onChange,
        onSubmit: () => {
          if (!sending) onSend()
        },
        disabled,
        sending,
        primary,
        placeholder,
        sendLabel: queueing ? t('composer.queue') : t('composer.send'),
        removeAttachmentLabel: t('composer.removeAttachment'),
        attachments,
        onRemoveAttachment,
        onAddFiles,
        onPasteUnavailable: () => setHint(t('composer.imagesUnavailable')),
        fileAccept: 'image/png,image/jpeg,image/webp,image/gif',
        editorRef,
        fileInputRef: fileRef,
        surfaceRef,
        leading,
        trailing,
        dock,
        hint: rowHint,
      })
    }

    // ------------------------------------------------------------------ page

    function NativeComposerView({ renderSlot }) { return renderSlot('conversation.session', {}) }
    const NATIVE_COMPOSER_SLOTS = { views: NativeComposerView }
    function NativeComposerBody({ renderFactorySlot }) {
      return renderFactorySlot('conversation.content', { variant: 'embedded', phase: 'active', hero: false }, { slots: NATIVE_COMPOSER_SLOTS })
    }
    function NativeComposer({ chatId, call, sessions, SessionProvider, renderSlot, seat }) {
      const [reference, setReference] = React.useState(null)
      const [error, setError] = React.useState('')
      React.useEffect(() => {
        if (!chatId) return undefined
        let live = true
        let ref
        setReference(null); setError('')
        ;(async () => {
          const info = await call({ action: 'composer-session', chatId })
          const known = sessions.list.getSnapshot().byId[info.sessionId]
          if (!known) {
            const created = await sessions.create({ sessionId: info.sessionId, cwd: info.cwd })
            if (created !== info.sessionId) throw new Error('DSH returned a different composer session')
          }
          if (!live) return
          ref = sessions.retain(info.sessionId, { source: 'duetComposer' })
          await ref.ready
          if (live) setReference(ref)
        })().catch(e => { if (live) setError(String(e?.message ?? e)) })
        return () => { live = false; ref?.release() }
      }, [chatId, call, sessions])
      if (error) return h('div', { role: 'alert', style: { padding: 12 } }, `Duet composer: ${error}`)
      if (!reference) return h('div', { style: { padding: 12 } }, 'Подключение поля ввода…')
      return h('div', { className: 'dsh-duet-native-composer' }, h(SessionProvider, { session: reference }, renderSlot(seat, {})))
    }

    function DuetPage(props) {
      const t = typeof props.t === 'function' ? props.t : key => key
      const [snapshot, setSnapshot] = React.useState(null)
      // activeChat is the project chat in the main column. A worker thread
      // never replaces it: openThreadChat names the thread shown in the right
      // column, and each side owns its own page, draft, files and busy state.
      const [activeChat, setActiveChat] = React.useState('')
      const [page, setPage] = React.useState(null)
      const [draft, setDraft] = React.useState('')
      const [attachments, setAttachments] = React.useState([])
      const [sending, setSending] = React.useState(false)
      const [stopping, setStopping] = React.useState(false)
      const [openThreadChat, setOpenThreadChat] = React.useState('')
      const [threadViewOpen, setThreadViewOpen] = React.useState(false)
      const [threadPage, setThreadPage] = React.useState(null)
      const [threadDraft, setThreadDraft] = React.useState('')
      const [threadAttachments, setThreadAttachments] = React.useState([])
      const [threadSending, setThreadSending] = React.useState(false)
      const [threadStopping, setThreadStopping] = React.useState(false)
      const [threadBanner, setThreadBanner] = React.useState('')
      const [threadsOpen, setThreadsOpen] = React.useState(() => readThreadsPreference())
      const [threadsWidth, setThreadsWidth] = React.useState(() => readThreadsWidth())
      const [threadsSort, setThreadsSort] = React.useState(() => readThreadSort())
      const [rootNode, setRootNode] = React.useState(null)
      const [frameWidth, setFrameWidth] = React.useState(0)
      const [fatal, setFatal] = React.useState('')
      const [banner, setBanner] = React.useState('')
      const activeRef = React.useRef(activeChat)
      const pageRef = React.useRef(null)
      const attachmentsRef = React.useRef(attachments)
      const openThreadRef = React.useRef('')
      const threadViewRef = React.useRef(false)
      const threadPageRef = React.useRef(null)
      const threadAttachmentsRef = React.useRef(threadAttachments)
      const threadDraftRef = React.useRef(threadDraft)
      const scrollRef = React.useRef(null)
      const threadScrollRef = React.useRef(null)
      const pinnedRef = React.useRef(true)
      const threadPinnedRef = React.useRef(true)
      const pollRef = React.useRef(0)
      const restoredThreadRef = React.useRef(false)

      activeRef.current = activeChat
      pageRef.current = page
      attachmentsRef.current = attachments
      openThreadRef.current = openThreadChat
      threadViewRef.current = threadViewOpen
      threadPageRef.current = threadPage
      threadAttachmentsRef.current = threadAttachments
      threadDraftRef.current = threadDraft

      const call = React.useCallback(async payload => {
        const response = await fetch('api/dsh-duet', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        })
        const body = await response.json().catch(() => null)
        if (!response.ok || body === null) {
          throw new Error(body?.error ?? `HTTP ${response.status}`)
        }
        return body
      }, [])

      const loadSnapshot = React.useCallback(async () => {
        const next = await call({ action: 'state' })
        setSnapshot(next)
        setFatal('')
        if (activeRef.current === '' && next.mainChatId) {
          activeRef.current = next.mainChatId
          setActiveChat(next.mainChatId)
          setDraft(readDraft(next.mainChatId))
        }
        return next
      }, [call])

      const loadChat = React.useCallback(async chatId => {
        if (!chatId) return
        const next = await call({ action: 'chat', chatId })
        if (activeRef.current === chatId) setPage(next)
      }, [call])

      // The thread column loads its own page by the same route. The guard keeps
      // a slow response for a closed or replaced thread from overwriting the
      // page of whichever thread is open now.
      const loadThreadChat = React.useCallback(async chatId => {
        if (!chatId) return
        const next = await call({ action: 'chat', chatId })
        if (openThreadRef.current === chatId) setThreadPage(next)
      }, [call])

      const clearAttachments = React.useCallback(() => {
        setAttachments(previous => {
          releasePreviews(previous)
          return []
        })
      }, [])

      const clearThreadAttachments = React.useCallback(() => {
        setThreadAttachments(previous => {
          releasePreviews(previous)
          return []
        })
      }, [])

      // Drafts survive closing the thread and reloads, exactly like the host's
      // per-Session drafts. Attachments stay browser-owned and are not saved.
      React.useEffect(() => {
        if (activeChat === '') return undefined
        writeDraft(activeChat, draft)
        return undefined
      }, [activeChat, draft])

      React.useEffect(() => {
        if (openThreadChat === '') return undefined
        writeDraft(openThreadChat, threadDraft)
        return undefined
      }, [openThreadChat, threadDraft])

      const closeThread = React.useCallback(() => {
        writeDraft(openThreadRef.current, threadDraftRef.current)
        openThreadRef.current = ''
        threadViewRef.current = false
        writeOpenThread('')
        setOpenThreadChat('')
        setThreadViewOpen(false)
        setThreadPage(null)
        setThreadDraft('')
        setThreadBanner('')
        setThreadSending(false)
        setThreadStopping(false)
        clearThreadAttachments()
      }, [clearThreadAttachments])

      // Back from a thread keeps its selection, so the list shows which
      // thread was open; it only drops the page and the unsent draft.
      const backToThreadList = React.useCallback(() => {
        writeDraft(openThreadRef.current, threadDraftRef.current)
        threadViewRef.current = false
        writeOpenThread('')
        setThreadViewOpen(false)
        setThreadPage(null)
        setThreadDraft('')
        setThreadBanner('')
        setThreadSending(false)
        setThreadStopping(false)
        clearThreadAttachments()
      }, [clearThreadAttachments])

      React.useEffect(() => {
        let cancelled = false
        const tick = async () => {
          const version = ++pollRef.current
          try {
            await loadSnapshot()
            if (cancelled || version !== pollRef.current) return
            const chatId = activeRef.current
            if (chatId) {
              try {
                await loadChat(chatId)
              } catch (error) {
                const message = error instanceof Error ? error.message : String(error)
                if (/Chat not found/.test(message)) {
                  const fallback = activeRef.current === chatId ? '' : activeRef.current
                  if (fallback !== '') openChat(fallback)
                  else {
                    activeRef.current = ''
                    setActiveChat('')
                  }
                } else {
                  throw error
                }
              }
            }
            const threadId = openThreadRef.current
            if (threadViewRef.current && threadId !== '' && threadId !== activeRef.current) {
              try {
                await loadThreadChat(threadId)
              } catch (error) {
                const message = error instanceof Error ? error.message : String(error)
                if (/Chat not found/.test(message)) closeThread()
                else if (!cancelled && version === pollRef.current) {
                  setThreadBanner(t('chat.loadFailed', { message }))
                }
              }
            }
          } catch (error) {
            if (!cancelled && version === pollRef.current) {
              setFatal(prev => prev || (error instanceof Error ? error.message : String(error)))
            }
          }
        }
        void tick()
        const timer = setInterval(() => {
          if (document.visibilityState === 'hidden') return
          void tick()
        }, POLL_MS)
        return () => {
          cancelled = true
          clearInterval(timer)
        }
      }, [loadSnapshot, loadChat, loadThreadChat, closeThread, t])

      // Measure the page's own box: the thread width is clamped against it so
      // the chat keeps THREADS_CENTER_MIN px when the host sidebar or the
      // window changes size. The preference itself is never rewritten here.
      React.useEffect(() => {
        if (rootNode === null) return undefined
        const measure = () => {
          const width = rootNode.clientWidth
          if (width > 0) setFrameWidth(width)
        }
        measure()
        if (typeof ResizeObserver === 'function') {
          const observer = new ResizeObserver(measure)
          observer.observe(rootNode)
          return () => observer.disconnect()
        }
        if (typeof window === 'undefined') return undefined
        window.addEventListener('resize', measure)
        return () => window.removeEventListener('resize', measure)
      }, [rootNode])

      const removeAttachment = React.useCallback(id => {
        setAttachments(previous => {
          const target = previous.find(item => item.id === id)
          if (target !== undefined) releasePreviews([target])
          return previous.filter(item => item.id !== id)
        })
      }, [])

      const removeThreadAttachment = React.useCallback(id => {
        setThreadAttachments(previous => {
          const target = previous.find(item => item.id === id)
          if (target !== undefined) releasePreviews([target])
          return previous.filter(item => item.id !== id)
        })
      }, [])

      // Read picked or pasted images into data URLs. The bytes travel with the
      // send request, so the composer needs no upload round-trip and nothing
      // is stored before the person commits the message. The project and the
      // thread composer pass their own list and error channel, so one intake
      // serves both without sharing a draft.
      const readImages = React.useCallback((files, { current, setList, setError }) => {
        const list = Array.from(files ?? [])
        if (list.length === 0) return
        const policy = snapshot?.limits ?? null
        if (policy === null) {
          setError(t('composer.imagesUnavailable'))
          return
        }
        const mediaTypes = Array.isArray(policy.mediaTypes) && policy.mediaTypes.length > 0
          ? policy.mediaTypes
          : ['image/png', 'image/jpeg', 'image/webp', 'image/gif']
        const maxCount = Number(policy.maxImagesPerMessage) > 0 ? Number(policy.maxImagesPerMessage) : 4
        const maxBytes = Number(policy.maxImageBytes) > 0 ? Number(policy.maxImageBytes) : 10 * 1024 * 1024
        const accepted = []
        let problem = ''
        for (const file of list) {
          const name = typeof file?.name === 'string' && file.name !== '' ? file.name : 'image'
          if (typeof file?.type !== 'string' || !mediaTypes.includes(file.type)) {
            if (problem === '') problem = t('composer.imageTypeUnsupported', { name })
            continue
          }
          if (Number(file.size) > maxBytes) {
            if (problem === '') problem = t('composer.imageTooLarge', { name, limit: formatBytes(maxBytes) })
            continue
          }
          if (current + accepted.length >= maxCount) {
            if (problem === '') problem = t('composer.tooManyImages', { count: maxCount })
            break
          }
          accepted.push(file)
        }
        if (problem !== '') setError(problem)
        if (typeof FileReader !== 'function') return
        for (const file of accepted) {
          const reader = new FileReader()
          reader.onload = () => {
            const dataUrl = typeof reader.result === 'string' ? reader.result : ''
            const comma = dataUrl.indexOf(',')
            const data = comma >= 0 ? dataUrl.slice(comma + 1) : ''
            if (data === '') return
            const previewUrl = typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
              ? URL.createObjectURL(file)
              : ''
            const attachment = {
              id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
              name: typeof file.name === 'string' && file.name !== '' ? file.name : 'image',
              mediaType: file.type,
              bytes: file.size,
              data,
              previewUrl,
            }
            setList(previous => previous.length >= maxCount ? previous : [...previous, attachment])
          }
          reader.readAsDataURL(file)
        }
      }, [snapshot, t])

      const addFiles = React.useCallback(files => {
        readImages(files, {
          current: attachmentsRef.current.length,
          setList: setAttachments,
          setError: setBanner,
        })
      }, [readImages])

      const addThreadFiles = React.useCallback(files => {
        readImages(files, {
          current: threadAttachmentsRef.current.length,
          setList: setThreadAttachments,
          setError: setThreadBanner,
        })
      }, [readImages])

      const openChat = React.useCallback(chatId => {
        activeRef.current = chatId
        setActiveChat(chatId)
        setPage(null)
        setBanner('')
        clearAttachments()
        pinnedRef.current = true
        void loadChat(chatId).catch(error => setBanner(t('chat.loadFailed', { message: error instanceof Error ? error.message : String(error) })))
      }, [clearAttachments, loadChat, t])

      // Opening a thread never changes the main chat: it selects the thread
      // column's conversation and expands the column if it was collapsed. The
      // list accepts both a chat id and a thread id, so rows, chips and cards
      // can call this one action.
      const openThreadInPanel = React.useCallback((threadId, options = {}) => {
        const value = String(threadId ?? '')
        if (value === '') return
        const known = snapshot?.threads?.find(entry => entry.id === value || entry.chatId === value) ?? null
        const target = known?.chatId ?? threadChatIdOf(value)
        if (target === '' || target === activeRef.current) return
        if (options.reveal !== false) {
          setThreadsOpen(previous => {
            if (!previous) writeThreadsPreference(true)
            return true
          })
        }
        writeOpenThread(target)
        const loadIntoPanel = () => {
          void loadThreadChat(target).catch(error => {
            if (openThreadRef.current !== target) return
            const message = error instanceof Error ? error.message : String(error)
            if (/Chat not found/.test(message)) {
              closeThread()
              setBanner(t('chat.loadFailed', { message }))
            } else {
              setThreadBanner(t('chat.loadFailed', { message }))
            }
          })
        }
        threadViewRef.current = true
        setThreadViewOpen(true)
        threadPinnedRef.current = true
        if (openThreadRef.current === target) {
          if (threadPageRef.current === null) loadIntoPanel()
          return
        }
        writeDraft(openThreadRef.current, threadDraftRef.current)
        openThreadRef.current = target
        setOpenThreadChat(target)
        setThreadPage(null)
        setThreadDraft(readDraft(target))
        setThreadBanner('')
        setThreadSending(false)
        setThreadStopping(false)
        clearThreadAttachments()
        loadIntoPanel()
      }, [snapshot, closeThread, clearThreadAttachments, loadThreadChat, t])

      // A reload or a plugin hot-swap remounts the page. Reopen the thread the
      // person had in the side column once the first snapshot names it; a stale
      // id is dropped instead of pinning the page to a dead chat. `reveal` is
      // false so a collapsed thread column stays collapsed.
      React.useEffect(() => {
        if (restoredThreadRef.current || snapshot === null) return
        restoredThreadRef.current = true
        const saved = readOpenThread()
        if (saved === '') return
        const chatId = savedThreadChat(snapshot, saved)
        if (chatId === '') {
          writeOpenThread('')
          return
        }
        openThreadInPanel(chatId, { reveal: false })
      }, [snapshot, openThreadInPanel])

      React.useEffect(() => {
        const node = scrollRef.current
        if (node === null) return
        if (pinnedRef.current) node.scrollTop = node.scrollHeight
      }, [page?.messages?.length, page?.chat?.id])

      React.useEffect(() => {
        const node = threadScrollRef.current
        if (node === null) return
        if (threadPinnedRef.current) node.scrollTop = node.scrollHeight
      }, [threadPage?.messages?.length, threadPage?.coordinatorNotes?.length, threadPage?.chat?.id])

      /**
       * One send path for both composers: optimistic local echo, POST, reload
       * of the target page, and a draft restored only when the target is still
       * the one on screen. The caller supplies the page, its pinned ref and its
       * state setters, so a thread message can never land in the project chat.
       */
      const submitMessage = React.useCallback(async ({
        chatId, text, pending, previous, setPage: applyPage, pinned,
        clearPending, resetDraft, restoreDraft, setBusy, setError, reload, isCurrent,
      }) => {
        if ((text.length === 0 && pending.length === 0) || chatId === '') return
        const current = typeof isCurrent === 'function' ? isCurrent : () => true
        setBusy(true)
        setError('')
        resetDraft()
        if (previous !== null) {
          applyPage({
            ...previous,
            messages: [...previous.messages, {
              id: `local_${Date.now()}`,
              chatId,
              sender: 'human',
              author: snapshot?.personName ?? 'You',
              content: text,
              kind: 'message',
              metadata: pending.length === 0 ? {} : {
                attachments: pending.map(item => ({
                  attachmentId: item.id,
                  mediaType: item.mediaType,
                  bytes: item.bytes,
                  name: item.name,
                  previewUrl: item.previewUrl,
                })),
              },
              createdAt: Date.now(),
              editedAt: null,
              reactions: [],
            }],
          })
          pinned.current = true
        }
        try {
          await call({
            action: 'send',
            chatId,
            content: text,
            attachments: pending.map(item => ({ mediaType: item.mediaType, data: item.data, name: item.name })),
          })
          if (current()) {
            await reload()
            clearPending()
          }
        } catch (error) {
          if (current()) {
            restoreDraft(text)
            setError(t('chat.sendFailed', { message: error instanceof Error ? error.message : String(error) }))
          }
        } finally {
          if (current()) setBusy(false)
        }
      }, [call, snapshot, t])

      const send = React.useCallback(() => {
        const text = draft.trim()
        const chatId = activeRef.current
        const pending = attachmentsRef.current
        if ((text.length === 0 && pending.length === 0) || chatId === '') return
        return submitMessage({
          chatId,
          text,
          pending,
          previous: pageRef.current,
          setPage,
          pinned: pinnedRef,
          clearPending: clearAttachments,
          resetDraft: () => setDraft(''),
          restoreDraft: setDraft,
          setBusy: setSending,
          setError: setBanner,
          reload: () => loadChat(chatId),
        })
      }, [draft, submitMessage, clearAttachments, loadChat])

      const sendThread = React.useCallback(() => {
        const text = threadDraft.trim()
        const chatId = openThreadRef.current
        const pending = threadAttachmentsRef.current
        if ((text.length === 0 && pending.length === 0) || chatId === '') return
        return submitMessage({
          chatId,
          text,
          pending,
          previous: threadPageRef.current,
          setPage: setThreadPage,
          pinned: threadPinnedRef,
          clearPending: clearThreadAttachments,
          resetDraft: () => setThreadDraft(''),
          restoreDraft: setThreadDraft,
          setBusy: setThreadSending,
          setError: setThreadBanner,
          reload: () => loadThreadChat(chatId),
          isCurrent: () => openThreadRef.current === chatId,
        })
      }, [threadDraft, submitMessage, clearThreadAttachments, loadThreadChat])

      const choose = React.useCallback(async (message, option) => {
        const chatId = activeRef.current
        setSending(true)
        setBanner('')
        try {
          await call({ action: 'decision', chatId, messageId: message.id, option })
          await loadChat(chatId)
        } catch (error) {
          setBanner(t('chat.sendFailed', { message: error instanceof Error ? error.message : String(error) }))
        } finally {
          setSending(false)
        }
      }, [call, loadChat, t])

      const chooseThread = React.useCallback(async (message, option) => {
        const chatId = openThreadRef.current
        if (chatId === '') return
        setThreadSending(true)
        setThreadBanner('')
        try {
          await call({ action: 'decision', chatId, messageId: message.id, option })
          if (openThreadRef.current === chatId) await loadThreadChat(chatId)
        } catch (error) {
          if (openThreadRef.current === chatId) {
            setThreadBanner(t('chat.sendFailed', { message: error instanceof Error ? error.message : String(error) }))
          }
        } finally {
          if (openThreadRef.current === chatId) setThreadSending(false)
        }
      }, [call, loadThreadChat, t])

      const toggleThreads = React.useCallback(() => {
        setThreadsOpen(previous => {
          const next = !previous
          writeThreadsPreference(next)
          return next
        })
      }, [])

      // Persist only on gesture end: the width is written once the pointer is
      // released (or a keyboard step finishes), never on every pointermove.
      const commitThreadsWidth = React.useCallback(width => {
        setThreadsWidth(width)
        writeThreadsWidth(width)
      }, [])

      const resetThreadsWidth = React.useCallback(() => {
        setThreadsWidth(THREADS_DEFAULT_WIDTH)
        writeThreadsWidth(THREADS_DEFAULT_WIDTH)
      }, [])

      const changeThreadsSort = React.useCallback(value => {
        const next = normalThreadSort(value)
        setThreadsSort(next)
        writeThreadSort(next)
      }, [])

      const copyFolder = React.useCallback(() => {
        const folder = snapshot?.folder ?? ''
        return folder === '' ? Promise.resolve() : copyText(folder)
      }, [snapshot])

      const refresh = React.useCallback(() => {
        setBanner('')
        setThreadBanner('')
        void loadSnapshot()
          .then(async next => {
            const chatId = activeRef.current === '' ? next?.mainChatId ?? '' : activeRef.current
            if (chatId !== '') await loadChat(chatId)
            const threadId = openThreadRef.current
            if (threadViewRef.current && threadId !== '') {
              try {
                await loadThreadChat(threadId)
              } catch (error) {
                setThreadBanner(t('chat.loadFailed', { message: error instanceof Error ? error.message : String(error) }))
              }
            }
          })
          .catch(error => setBanner(t('chat.loadFailed', { message: error instanceof Error ? error.message : String(error) })))
      }, [loadSnapshot, loadChat, loadThreadChat, t])

      // "View coordinator" jumps back to the project chat, which is the main
      // column of this same page. Selecting the Duet panel keeps the jump
      // correct if the frame was showing another main panel; the scroll and
      // focus leave the latest line in view for reading or answering.
      const viewCoordinator = React.useCallback(() => {
        const layout = props.layout
        if (layout !== undefined && layout !== null && typeof layout.selectPanel === 'function') {
          try {
            layout.selectPanel('duet')
          } catch {
            /* the frame may not accept a panel switch right now */
          }
        }
        const node = scrollRef.current
        if (node === null) return
        pinnedRef.current = true
        node.scrollTop = node.scrollHeight
        if (typeof node.focus === 'function') {
          try {
            node.focus({ preventScroll: true })
          } catch {
            node.focus()
          }
        }
      }, [props.layout])

      // Stop is a real agent cancellation (keepInbox), not a local spinner:
      // the active turn ends and a wake batch already queued in the agent's
      // inbox stays there for the next turn instead of being lost.
      const stop = React.useCallback(async () => {
        const chatId = activeRef.current
        if (chatId === '' || stopping) return
        setStopping(true)
        setBanner('')
        try {
          await call({ action: 'stop', chatId })
          await loadSnapshot().catch(() => {})
          await loadChat(chatId)
        } catch (error) {
          setBanner(t('chat.stopFailed', { message: error instanceof Error ? error.message : String(error) }))
        } finally {
          setStopping(false)
        }
      }, [call, loadSnapshot, loadChat, t, stopping])

      const stopThread = React.useCallback(async () => {
        const chatId = openThreadRef.current
        if (chatId === '' || threadStopping) return
        setThreadStopping(true)
        setThreadBanner('')
        try {
          await call({ action: 'stop', chatId })
          await loadSnapshot().catch(() => {})
          if (openThreadRef.current === chatId) await loadThreadChat(chatId)
        } catch (error) {
          if (openThreadRef.current === chatId) {
            setThreadBanner(t('chat.stopFailed', { message: error instanceof Error ? error.message : String(error) }))
          }
        } finally {
          setThreadStopping(false)
        }
      }, [call, loadSnapshot, loadThreadChat, t, threadStopping])

      // The settings actions answer with the effective view, so the control
      // can update in place without waiting for the next two-second poll.
      const applySettingsResult = React.useCallback((chatId, result) => {
        if (result === null || result === undefined || result.settings === undefined) return
        if (activeRef.current === chatId) {
          setPage(previous => previous === null ? previous : { ...previous, settings: result.settings })
        }
        if (openThreadRef.current === chatId) {
          setThreadPage(previous => previous === null ? previous : { ...previous, settings: result.settings })
        }
      }, [])

      const setModelFor = React.useCallback(async (chatId, selection) => {
        const result = await call({ action: 'set-model', chatId, selection })
        applySettingsResult(chatId, result)
      }, [call, applySettingsResult])

      const setPermissionFor = React.useCallback(async (chatId, permission) => {
        const result = await call({ action: 'set-permission', chatId, permission })
        applySettingsResult(chatId, result)
      }, [call, applySettingsResult])

      const setPlanFor = React.useCallback(async (chatId, plan) => {
        const result = await call({ action: 'set-plan', chatId, plan })
        applySettingsResult(chatId, result)
      }, [call, applySettingsResult])

      const mainChatId = snapshot?.mainChatId ?? ''
      const threads = snapshot?.threads ?? []
      const threadsByParent = new Map()
      for (const entry of threads) {
        if (!entry.parentMessageId) continue
        const list = threadsByParent.get(entry.parentMessageId)
        if (list === undefined) threadsByParent.set(entry.parentMessageId, [entry])
        else list.push(entry)
      }
      const mainChat = page?.chat ?? {
        id: mainChatId, kind: 'project', title: t('page.title'), status: 'open', progress: '',
      }
      const agentStatus = page?.agent?.status ?? snapshot?.agents?.[mainChatId]?.status ?? 'idle'
      const agentBusy = agentStatus === 'working' || agentStatus === 'starting'
      // Stop targets an active turn; a starting chat has no live turn to
      // cancel yet, so the button waits for the working state.
      const canStop = snapshot?.capabilities?.stop === true && agentStatus === 'working'
      const openThread = openThreadChat === ''
        ? null
        : threads.find(entry => entry.chatId === openThreadChat) ?? null
      const threadAgentStatus = threadPage?.agent?.status ?? openThread?.agent?.status ?? 'idle'
      const threadAgentBusy = threadAgentStatus === 'working' || threadAgentStatus === 'starting'
      const threadCanStop = snapshot?.capabilities?.stop === true && threadAgentStatus === 'working'
      const maxThreadsWidth = maxThreadsWidthFor(frameWidth)
      const effectiveThreadsWidth = clampThreadsWidth(threadsWidth, maxThreadsWidth)
      const messages = page?.messages ?? []

      if (fatal !== '' && snapshot === null) {
        return h('section', { style: rootStyle },
          h('div', { style: emptyStateStyle },
            h('div', { style: { fontWeight: 600, marginBottom: 6 } }, t('chat.failed')),
            h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-tertiary)', marginBottom: 12 } }, fatal),
            h('button', { type: 'button', style: primaryButtonStyle, onClick: () => { setFatal(''); void loadSnapshot().catch(() => {}) } }, t('chat.retry'))))
      }

      if (snapshot === null) {
        return h('section', { style: rootStyle }, h('div', { style: emptyStateStyle }, t('chat.loading')))
      }

      return h('section', {
        ref: setRootNode,
        style: threadsOpen
          ? { ...rootStyle, gridTemplateColumns: `minmax(0, 1fr) ${effectiveThreadsWidth}px` }
          : rootStyle,
        className: 'dsh-duet-root',
        'data-threads': threadsOpen ? 'open' : 'closed',
        'data-thread-view': threadViewOpen ? 'open' : 'closed',
      },
        h('div', { style: mainColumnStyle },
          h(PageHeader, {
            t,
            chat: mainChat,
            isThread: false,
            status: agentStatus,
            threadsOpen,
            folder: snapshot.folder,
            onToggleThreads: toggleThreads,
            onCopyFolder: copyFolder,
            onRefresh: refresh,
          }),
          h('div', {
            ref: scrollRef,
            className: 'dsh-duet-transcript',
            style: transcriptStyle,
            tabIndex: -1,
            onScroll: event => {
              const node = event.currentTarget
              pinnedRef.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80
            },
          },
          messages.length === 0
            ? h('div', { style: emptyStateStyle }, t('chat.emptyProject'))
            : messages.map((message, index) => h(MessageItem, {
              key: message.id,
              message,
              previous: index > 0 ? messages[index - 1] : undefined,
              t,
              personName: snapshot.personName,
              onOpenThread: openThreadInPanel,
              onChoose: choose,
              disabled: sending,
              threads: message.sender === 'human' ? threadsByParent.get(message.id) : undefined,
            })),
          agentStatus === 'working' || agentStatus === 'starting'
            ? h('div', { style: workingStyle },
              h('span', { className: 'dsh-duet-pulse', style: { width: 7, height: 7, borderRadius: '50%', background: 'var(--dsw-alias-state-warn-primary)' } }),
              t('status.working'))
            : null),
          banner === '' ? null : h('div', { style: bannerStyle }, banner),
          h(NativeComposer, { chatId: activeChat, call, sessions: props.sessions, SessionProvider: props.SessionProvider, renderSlot: props.renderSlot, seat: 'duet.composer.project' })), 
        threadsOpen
          ? h(ThreadSplitter, {
            t,
            width: effectiveThreadsWidth,
            min: THREADS_MIN_WIDTH,
            max: maxThreadsWidth,
            onResize: setThreadsWidth,
            onCommit: commitThreadsWidth,
            onReset: resetThreadsWidth,
          })
          : null,
        threadsOpen
          ? threadViewOpen && openThreadChat !== ''
            ? h(ThreadViewPanel, {
              key: openThreadChat,
              t,
              thread: openThread,
              page: threadPage,
              nativeComposer: h(NativeComposer, { chatId: openThreadChat, call, sessions: props.sessions, SessionProvider: props.SessionProvider, renderSlot: props.renderSlot, seat: 'duet.composer.thread' }),
              personName: snapshot.personName,
              draft: threadDraft,
              attachments: threadAttachments,
              sending: threadSending,
              busy: threadAgentBusy,
              canStop: threadCanStop,
              stopping: threadStopping,
              banner: threadBanner,
              onBack: backToThreadList,
              onChange: setThreadDraft,
              onSend: sendThread,
              onStop: stopThread,
              onChoose: chooseThread,
              onOpenThread: openThreadInPanel,
              onViewCoordinator: viewCoordinator,
              onAddFiles: addThreadFiles,
              onRemoveAttachment: removeThreadAttachment,
              folder: snapshot.folder,
              model: snapshot.model ?? null,
              settings: threadPage?.settings ?? null,
              capabilities: snapshot.capabilities ?? null,
              call,
              onSelectModel: selection => setModelFor(openThreadChat, selection),
              onSelectPermission: permission => setPermissionFor(openThreadChat, permission),
              onTogglePlan: plan => setPlanFor(openThreadChat, plan),
              scrollRef: threadScrollRef,
              onScroll: event => {
                const node = event.currentTarget
                threadPinnedRef.current = node.scrollHeight - node.scrollTop - node.clientHeight < 80
              },
            })
            : h(ThreadSidebar, {
              threads,
              activeChat: openThreadChat,
              t,
              onOpen: openThreadInPanel,
              sort: threadsSort,
              onSort: changeThreadsSort,
            })
          : null)
    }

    // ----------------------------------------------------------------- styles

    const rootStyle = {
      position: 'relative',
      height: '100%',
      minHeight: 0,
      display: 'grid',
      gridTemplateColumns: 'minmax(0, 1fr)',
      boxSizing: 'border-box',
      background: 'var(--dsw-alias-bg-base)',
      color: 'var(--dsw-alias-label-primary)',
    }
    const mainColumnStyle = { display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }
    const transcriptStyle = { flex: 1, minHeight: 0, overflow: 'auto', padding: '18px 22px 8px', scrollbarWidth: 'thin' }
    const sideColumnStyle = {
      display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, width: '100%',
      borderLeft: '0.5px solid var(--dsw-alias-border-l3)', background: 'var(--dsw-alias-bg-base)',
    }
    const sideGroupStyle = {
      padding: '14px 10px 4px', fontSize: 11, textTransform: 'uppercase', letterSpacing: '.05em',
      color: 'var(--dsw-alias-label-tertiary)',
    }
    const sideEmptyStyle = { padding: '14px 12px', fontSize: 12, lineHeight: 1.5, color: 'var(--dsw-alias-label-tertiary)' }
    const messageRowStyle = { display: 'flex', gap: 12, padding: '6px 0 14px' }
    const authorLineStyle = { display: 'flex', alignItems: 'baseline', gap: 8, fontSize: 12, marginBottom: 3 }
    const richStyle = {
      display: 'flex', flexDirection: 'column', gap: 8,
      fontSize: 13.5, lineHeight: 1.62, overflowWrap: 'anywhere',
    }
    const paragraphStyle = { margin: 0, whiteSpace: 'pre-wrap' }
    const headingStyle = level => ({
      margin: 0, fontSize: level === 1 ? 17 : level === 2 ? 15.5 : 14,
      fontWeight: 650, lineHeight: 1.35,
    })
    const bulletListStyle = { margin: 0, paddingLeft: 22 }
    const orderedListStyle = { margin: 0, paddingLeft: 22, listStyleType: 'decimal' }
    const listItemStyle = { margin: '1px 0' }
    const taskBoxStyle = { marginRight: 6, verticalAlign: 'middle' }
    const codeBlockStyle = {
      margin: 0, padding: '10px 12px', borderRadius: 8, overflowX: 'auto', whiteSpace: 'pre',
      background: 'var(--dsw-alias-markdown-code-block, var(--dsw-alias-bg-layer-2))',
      color: 'var(--dsw-alias-label-primary)',
      fontFamily: 'var(--dsw-font-code, ui-monospace, SFMono-Regular, Menlo, monospace)',
      fontSize: 12.5, lineHeight: 1.55,
    }
    const codeBlockLangStyle = { font: 'inherit' }
    const quoteStyle = {
      margin: 0, padding: '2px 0 2px 12px', borderLeft: '3px solid var(--dsw-alias-border-l3)',
      color: 'var(--dsw-alias-label-secondary)', whiteSpace: 'pre-wrap',
    }
    const ruleStyle = { margin: '2px 0', border: 0, borderTop: '1px solid var(--dsw-alias-border-l2)' }
    const strikeStyle = { textDecoration: 'line-through' }
    const linkStyle = { color: 'var(--dsw-alias-link)', textDecoration: 'none' }
    const linkButtonStyle = {
      border: 0, background: 'transparent', padding: 0, color: 'var(--dsw-alias-link)',
      cursor: 'pointer', font: 'inherit', textDecoration: 'underline', textUnderlineOffset: 2,
    }
    const codeStyle = {
      fontFamily: 'var(--dsw-font-code, ui-monospace, SFMono-Regular, Menlo, monospace)', fontSize: 12.5,
      background: 'var(--dsw-alias-markdown-inline-code)', borderRadius: 4, padding: '1px 4px',
    }
    const avatarStyle = sender => ({
      width: 28, height: 28, borderRadius: '50%', flex: '0 0 auto', display: 'grid', placeItems: 'center',
      fontSize: 11, fontWeight: 600, marginTop: 2,
      background: sender === 'human' ? 'var(--dsw-alias-bg-layer-3)' : 'var(--dsw-alias-button-primary-dimmed)',
      color: sender === 'human' ? 'var(--dsw-alias-label-secondary)' : 'var(--dsw-alias-label-primary)',
    })
    const rowStyle = active => ({
      display: 'flex', flexDirection: 'column', gap: 3, width: '100%', textAlign: 'left',
      border: 0, borderRadius: 8, padding: '9px 10px', cursor: 'pointer', color: 'inherit',
      background: active ? 'var(--dsw-alias-interactive-bg-active)' : 'transparent',
      font: 'inherit',
    })
    const rowTitleStyle = { fontWeight: 600, fontSize: 12.5, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }
    const rowPreviewStyle = {
      fontSize: 11.5, color: 'var(--dsw-alias-label-tertiary)', overflow: 'hidden', textOverflow: 'ellipsis',
      whiteSpace: 'nowrap', paddingLeft: 14,
    }
    const rowMetaStyle = { display: 'flex', gap: 6, alignItems: 'center', paddingLeft: 14, fontSize: 10.5, color: 'var(--dsw-alias-label-tertiary)' }
    const countChipStyle = {
      fontSize: 10, padding: '1px 5px', borderRadius: 999, background: 'var(--dsw-alias-bg-layer-2)',
      color: 'var(--dsw-alias-label-tertiary)', border: '1px solid var(--dsw-alias-border-l2)',
    }
    const resolvedChipStyle = {
      fontSize: 10, padding: '0 5px', borderRadius: 999, border: '1px solid var(--dsw-alias-border-l3)',
      color: 'var(--dsw-alias-label-tertiary)',
    }
    const threadRootRowStyle = {
      display: 'flex', gap: 12, padding: '10px 12px 12px', margin: '2px 0 14px',
      background: 'var(--dsw-alias-bg-layer-1)', borderRadius: 10,
      borderLeft: '3px solid var(--dsw-alias-border-selected)',
    }
    // The coordinator's instruction is a quiet aside inside the thread: a
    // muted left rule and layer, no bubble, no avatar, and an explicit header
    // that also discloses or hides the text.
    const coordinatorNoteStyle = {
      margin: '2px 0 14px', padding: '7px 10px 8px 12px',
      borderLeft: '2px solid var(--dsw-alias-border-l2)', borderRadius: '0 8px 8px 0',
      background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-secondary)',
    }
    const coordinatorNoteHeadStyle = {
      display: 'flex', alignItems: 'center', gap: 6, boxSizing: 'border-box',
      width: '100%', margin: 0, padding: 0, border: 0, background: 'transparent',
      color: 'var(--dsw-alias-label-tertiary)', font: 'inherit', fontSize: 11.5,
      fontWeight: 600, lineHeight: '16px', textAlign: 'left', cursor: 'pointer',
    }
    const coordinatorNoteLinkStyle = {
      marginTop: 7, padding: 0, border: 0, background: 'transparent',
      color: 'var(--dsw-alias-link)', font: 'inherit', fontSize: 12,
      lineHeight: '16px', cursor: 'pointer', textDecoration: 'underline',
      textUnderlineOffset: 2,
    }
    const rootLabelStyle = {
      fontSize: 10.5, fontWeight: 600, letterSpacing: '.04em', textTransform: 'uppercase',
      color: 'var(--dsw-alias-label-tertiary)', marginBottom: 4,
    }
    const chipsRowStyle = { display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 7 }
    const threadChipStyle = {
      display: 'inline-flex', alignItems: 'center', gap: 6, maxWidth: 340, minWidth: 0,
      border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 999, padding: '3px 10px',
      background: 'var(--dsw-alias-bg-layer-1)', color: 'var(--dsw-alias-label-primary)',
      fontSize: 11.5, font: 'inherit', cursor: 'pointer',
    }
    const replyEmptyStyle = { padding: '2px 0 12px 40px', fontSize: 12, color: 'var(--dsw-alias-label-tertiary)' }
    const threadCardStyle = {
      border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 10, padding: '10px 12px',
      background: 'var(--dsw-alias-card-fill)', maxWidth: 520,
    }
    const cardGlyphStyle = {
      width: 18, height: 18, borderRadius: 5, display: 'grid', placeItems: 'center', fontSize: 11,
      background: 'var(--dsw-alias-button-primary-dimmed)', color: 'var(--dsw-alias-label-primary)', flex: '0 0 auto',
    }
    const ghostButtonStyle = {
      border: '1px solid var(--dsw-alias-border-l3)', background: 'transparent', color: 'var(--dsw-alias-label-primary)',
      borderRadius: 7, padding: '4px 9px', fontSize: 12, cursor: 'pointer', font: 'inherit',
    }
    const decisionStyle = {
      border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 10, padding: '12px 14px',
      background: 'var(--dsw-alias-card-fill)', maxWidth: 560,
    }
    const decisionHeadStyle = { fontSize: 11, fontWeight: 600, letterSpacing: '.04em', textTransform: 'uppercase', color: 'var(--dsw-alias-label-tertiary)', marginBottom: 6 }
    const decisionOptionStyle = {
      display: 'block', width: '100%', textAlign: 'left', marginBottom: 6, padding: '8px 11px', borderRadius: 8,
      border: '1px solid var(--dsw-alias-border-l3)', background: 'transparent', color: 'var(--dsw-alias-label-primary)',
      fontSize: 12.5, cursor: 'pointer', font: 'inherit',
    }
    const decisionPrimaryStyle = { borderColor: 'var(--dsw-alias-border-selected)' }
    const progressStyle = {
      margin: '0 22px 10px', padding: '10px 12px', borderRadius: 10,
      border: '1px solid var(--dsw-alias-border-l2)', background: 'var(--dsw-alias-bg-layer-1)', flex: '0 0 auto',
    }
    const progressHeadStyle = { display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 600, letterSpacing: '.04em', textTransform: 'uppercase', color: 'var(--dsw-alias-label-tertiary)', marginBottom: 6 }
    const progressRowStyle = { display: 'flex', gap: 7, fontSize: 12, lineHeight: 1.55, alignItems: 'baseline' }
    const emptyStateStyle = {
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8,
      minHeight: 220, flex: 1, color: 'var(--dsw-alias-label-tertiary)', fontSize: 13, textAlign: 'center', padding: 24,
    }
    const primaryButtonStyle = {
      border: 0, borderRadius: 8, padding: '7px 13px', background: 'var(--dsw-alias-button-primary-fill)',
      color: 'var(--dsw-alias-label-on-color)', fontSize: 12.5, cursor: 'pointer', font: 'inherit',
    }
    const workingStyle = {
      display: 'flex', alignItems: 'center', gap: 7, padding: '2px 0 12px 40px',
      fontSize: 12, color: 'var(--dsw-alias-label-tertiary)',
    }
    const bannerStyle = {
      margin: '0 22px 8px', padding: '8px 11px', borderRadius: 8, fontSize: 12,
      background: 'var(--dsw-alias-bg-layer-2)', border: '1px solid var(--dsw-alias-border-l2)',
      color: 'var(--dsw-alias-state-error-primary)', flex: '0 0 auto',
    }
    const systemRowStyle = {
      fontSize: 11.5, color: 'var(--dsw-alias-label-tertiary)', padding: '2px 0 14px 40px', whiteSpace: 'pre-wrap',
    }
    const reactionChipStyle = {
      fontSize: 11, padding: '1px 6px', borderRadius: 999, background: 'var(--dsw-alias-bg-layer-2)',
      border: '1px solid var(--dsw-alias-border-l2)',
    }

    const STYLE_TEXT = `
      .dsh-duet-pulse { animation: dsh-duet-pulse 1.4s ease-in-out infinite; }
      @keyframes dsh-duet-pulse { 0%, 100% { opacity: 1 } 50% { opacity: .35 } }

      /* The titlebar and the thread column repeat the conversation chrome's
         geometry so Duet keeps the chat's frame: one 50px row (10px inset and
         a 30px title line), a hairline rule, and the window drag over the row
         itself. The trailing corner control reaches 16px into the header's
         28px right padding, exactly like the chat header's sidebar opener.
         The frame's leading clearance keeps the title clear of the traffic
         lights / sidebar opener when the host sidebar is hidden. */
      .dsh-duet-header {
        position: relative;
        display: flex;
        flex: 0 0 auto;
        align-items: center;
        gap: 10px;
        box-sizing: border-box;
        min-height: 50px;
        padding: 10px 28px 10px max(20px, var(--dsh-frame-leading-clearance, 0px));
        border-bottom: 0.5px solid var(--dsw-alias-border-l3);
      }
      .dsh-duet-header-leading {
        display: flex; flex: 1; align-items: center; gap: 8px; min-width: 0;
      }
      .dsh-duet-header-icon {
        display: grid; place-items: center; flex: 0 0 auto;
        width: 16px; height: 16px; color: var(--dsw-alias-label-secondary);
      }
      .dsh-duet-header-title {
        min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        color: var(--dsw-alias-label-primary); font-size: 14px; font-weight: 500; line-height: 20px;
      }
      .dsh-duet-header-status {
        display: inline-flex; align-items: center; gap: 6px; flex: 0 0 auto;
        color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 18px;
      }
      .dsh-duet-header-note {
        flex: 0 0 auto; color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 18px;
      }
      .dsh-duet-header-back {
        display: grid; place-items: center; flex: 0 0 auto; box-sizing: border-box;
        width: 24px; height: 24px; padding: 0; border: 0; border-radius: 6px;
        background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer;
      }
      .dsh-duet-header-back:hover {
        background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary);
      }
      .dsh-duet-header-actions {
        display: flex; flex: none; align-items: center; gap: 2px; margin-left: 8px;
      }
      .dsh-duet-header-menuwrap { position: relative; display: flex; align-items: center; }
      .dsh-duet-header-button {
        display: grid; place-items: center; box-sizing: border-box;
        width: 28px; height: 28px; padding: 0; border: 0; border-radius: 6px;
        background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer;
      }
      .dsh-duet-header-button:is(:hover, [aria-expanded="true"]) {
        background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary);
      }
      .dsh-duet-header-toggle { margin-right: -16px; }
      .dsh-duet-header-toggle[aria-pressed="false"] { color: var(--dsw-alias-label-tertiary); }
      .dsh-duet-header-menu {
        position: absolute; top: calc(100% + 6px); right: 0; z-index: 30;
        min-width: 200px; padding: 4px; box-sizing: border-box;
        border: 1px solid var(--dsw-alias-border-l2); border-radius: 10px;
        background: var(--dsw-alias-bg-layer-2); box-shadow: var(--dsw-elevation-soft);
      }
      .dsh-duet-header-menuitem {
        display: block; box-sizing: border-box; width: 100%; padding: 7px 9px;
        border: 0; border-radius: 7px; background: transparent;
        color: var(--dsw-alias-label-primary); font: inherit; font-size: 12.5px;
        text-align: left; cursor: pointer;
      }
      .dsh-duet-header-menuitem:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
      .dsh-duet-header-menuitem:disabled { color: var(--dsw-alias-label-tertiary); cursor: default; }

      /* The thread column's header takes the titlebar's height so the two
         hairline rules meet across the column edge; the list below it owns
         the only scrollbar, like the host's right sidebar. */
      .dsh-duet-side-head {
        display: flex; align-items: center; justify-content: space-between; flex: 0 0 auto;
        box-sizing: border-box; height: 50px; padding: 0 12px;
        border-bottom: 0.5px solid var(--dsw-alias-border-l3);
      }
      .dsh-duet-side-title {
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        color: var(--dsw-alias-label-secondary); font-size: 12px; font-weight: 600;
      }
      .dsh-duet-side-count { flex: 0 0 auto; color: var(--dsw-alias-label-tertiary); font-size: 11px; }
      .dsh-duet-side-tools { display: flex; flex: none; align-items: center; gap: 4px; }
      .dsh-duet-sort-wrap { position: relative; display: flex; align-items: center; }
      .dsh-duet-sort-button {
        display: grid; place-items: center; box-sizing: border-box;
        width: 24px; height: 24px; padding: 0; border: 0; border-radius: 6px;
        background: transparent; color: var(--dsw-alias-label-tertiary); cursor: pointer;
      }
      .dsh-duet-sort-button:is(:hover, :focus-visible, [aria-expanded="true"]) {
        background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary);
      }
      .dsh-duet-sort-menu {
        position: absolute; top: calc(100% + 6px); right: 0; z-index: 30;
        min-width: 180px; padding: 4px; box-sizing: border-box;
        border: 1px solid var(--dsw-alias-border-l2); border-radius: 10px;
        background: var(--dsw-alias-bg-layer-2); box-shadow: var(--dsw-elevation-soft);
      }
      .dsh-duet-sort-item {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
        box-sizing: border-box; width: 100%; padding: 7px 9px;
        border: 0; border-radius: 7px; background: transparent;
        color: var(--dsw-alias-label-primary); font: inherit; font-size: 12.5px;
        text-align: left; cursor: pointer;
      }
      .dsh-duet-sort-item:is(:hover, :focus-visible) {
        background: var(--dsw-alias-interactive-bg-hover);
      }
      .dsh-duet-sort-item[aria-checked="true"] { font-weight: 500; }
      .dsh-duet-sort-check {
        flex: 0 0 auto; width: 12px; color: var(--dsw-alias-state-business-primary);
        font-size: 11px; line-height: 1; text-align: center;
      }
      .dsh-duet-side-list { flex: 1; min-height: 0; overflow: auto; padding: 8px 8px 16px; }

      /* The same column in conversation mode: the list is replaced by one
         thread. The header keeps the row's 50px line, a back control returns
         to the list, and the body owns the transcript plus the thread's own
         composer, so the project chat below never receives these messages. */
      .dsh-duet-thread-head { gap: 7px; padding: 0 10px; }
      .dsh-duet-thread-back {
        display: grid; place-items: center; flex: 0 0 auto; box-sizing: border-box;
        width: 24px; height: 24px; padding: 0; margin-left: -4px;
        border: 0; border-radius: 6px; background: transparent;
        color: var(--dsw-alias-label-secondary); cursor: pointer;
      }
      .dsh-duet-thread-back:is(:hover, :focus-visible) {
        background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary);
      }
      .dsh-duet-thread-title {
        flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        color: var(--dsw-alias-label-primary); font-size: 12.5px; font-weight: 600;
      }
      .dsh-duet-thread-status {
        flex: 0 0 auto; color: var(--dsw-alias-label-tertiary); font-size: 11px;
      }
      .dsh-duet-thread-body {
        display: flex; flex-direction: column; flex: 1; min-height: 0;
      }
      .dsh-duet-thread-transcript {
        flex: 1; min-height: 0; overflow: auto; padding: 10px 10px 2px;
        scrollbar-width: thin;
      }
      .dsh-duet-thread-hint {
        padding: 2px 0 10px; font-size: 12px;
        color: var(--dsw-alias-label-tertiary);
      }
      .dsh-duet-thread-working {
        display: flex; align-items: center; gap: 7px; padding: 2px 0 10px;
        font-size: 12px; color: var(--dsw-alias-label-tertiary);
      }
      /* Coordinator instructions to the thread's worker: a muted, collapsible
         aside. The header is the disclosure control, so it needs the keyboard
         ring the inline style cannot express. */
      .dsh-duet-coordinator-note-head:hover { color: var(--dsw-alias-label-secondary); }
      .dsh-duet-coordinator-note-link:hover { opacity: .8; }
      .dsh-duet-coordinator-note-head:focus-visible,
      .dsh-duet-coordinator-note-link:focus-visible {
        outline: 2px solid var(--dsw-alias-border-selected); outline-offset: 2px; border-radius: 4px;
      }
      /* The narrow thread bar keeps the real selectors but sheds the
         project-folder chip, whose path is already shown in the project bar. */
      .dsh-duet-native-composer { flex: 0 0 auto; min-width: 0; }
      .dsh-duet-native-composer [data-conversation-content] { height: auto; }
      .dsh-duet-native-composer [data-conversation-scroll] { overflow: visible; }
      /* Preserve the Session view's draft-persistence effect without showing its
         duplicate technical transcript or allocating an empty scroll region. */
      .dsh-duet-native-composer [data-slot='conversation.session'] { display: none; }
      .dsh-duet-thread-body .dsh-duet-composer-folder { display: none; }
      .dsh-duet-thread-body .dsh-duet-composer-chip { max-width: 110px; }
      .dsh-duet-thread-body .dsh-duet-composer-model { max-width: 150px; }

      /* The bar itself is the shared dsh-composer surface: one component, one
         stable [data-dsh-composer] contract, Claude geometry by default. This
         stylesheet only dresses the Duet adapter seats (the + menu, the folder
         and model chips). Their ink and hover read the theme's --ccd-* tokens,
         so the row follows the theme's palettes; the fallbacks keep it legible
         without the theme. */
      .dsh-duet-composer {
        /* The adapter's token bridge. Every visual value of the shared bar
           comes from the theme's design system with DSH fallbacks; the theme
           may restate the same --dsh-composer-* variables from its own
           stylesheet with a more specific selector, so this stays a default,
           never a competing definition. */
        --dsh-composer-width: var(--ccd-composer-width, 770px);
        --dsh-composer-radius: var(--ccd-composer-radius, 19px);
        --dsh-composer-min-height: var(--ccd-composer-min-height, 42px);
        --dsh-composer-padding-block: var(--ccd-composer-padding-block, 8px);
        --dsh-composer-padding-inline: var(--ccd-composer-padding-inline, 14px);
        --dsh-composer-bottom-extra: var(--ccd-composer-bottom-extra, 2px);
        --dsh-composer-edge-inset: var(--ccd-composer-edge-inset, 12px);
        --dsh-composer-bottom-gap: var(--ccd-composer-bottom-gap, 4px);
        --dsh-composer-send-size: var(--ccd-send-size, 24px);
        --dsh-composer-send-radius: var(--ccd-send-radius, 6px);
        --dsh-composer-send-reserve: var(--ccd-send-reserve, 30px);
        --dsh-composer-border: var(--ccd-composer-border, var(--dsw-alias-border-l2));
        --dsh-composer-fill: var(--ccd-composer-fill, var(--ccd-card, var(--dsw-alias-bg-layer-1)));
        --dsh-composer-shadow: var(--ccd-composer-shadow, var(--dsw-elevation-soft));
        --dsh-composer-focus-border: var(--ccd-composer-focus-border, var(--dsw-alias-border-l3));
        --dsh-composer-text: var(--ccd-text, var(--dsw-alias-label-primary));
        --dsh-composer-placeholder: var(--ccd-text-placeholder, var(--dsw-alias-label-caption));
        --dsh-composer-muted: var(--ccd-text-muted, var(--dsw-alias-label-tertiary));
        --dsh-composer-secondary: var(--ccd-text-secondary, var(--dsw-alias-label-secondary));
        --dsh-composer-hover: var(--ccd-hover, var(--dsw-alias-interactive-bg-hover));
        --dsh-composer-caret: var(--dsw-alias-state-business-primary);
        --dsh-composer-chip-radius: var(--ccd-chip-radius, 6px);
        --dsh-composer-font: var(--ccd-font-ui, var(--dsw-font-family));
        --dsh-composer-font-size: var(--dsh-content-font-size, 14px);
        --dsh-composer-line-height: 24px;
      }
      .dsh-duet-composer-leading {
        display: flex; align-items: center; gap: 4px; min-width: 0;
      }
      .dsh-duet-composer-control {
        position: relative; display: flex; align-items: center; min-width: 0;
      }
      .dsh-duet-composer-control-end { margin-left: auto; }
      .dsh-duet-composer-chip {
        display: inline-flex; align-items: center; gap: 4px; box-sizing: border-box;
        max-width: 180px; min-width: 0; padding: 2px 8px;
        border: 0; border-radius: var(--ccd-chip-radius, 6px);
        background: transparent; color: inherit; font: inherit;
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        cursor: pointer; transition: background-color 100ms, color 100ms;
      }
      .dsh-duet-composer-chip:is(:hover, :focus-visible) {
        background: var(--ccd-hover, var(--dsw-alias-interactive-bg-hover));
        color: var(--ccd-text, var(--dsw-alias-label-primary));
      }
      .dsh-duet-composer-chip:disabled { opacity: .55; cursor: default; }
      .dsh-duet-chip-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .dsh-duet-composer-plan[data-plan-active] {
        background: var(--dsw-alias-button-primary-dimmed);
        color: var(--dsw-alias-label-primary);
      }
      .dsh-duet-composer-plan[data-plan-pending] { opacity: .7; }
      .dsh-duet-composer-model-button {
        border: 0; background: transparent; cursor: pointer; min-width: 0;
        max-width: 260px; text-align: left;
      }
      .dsh-duet-composer-model-button:is(:hover, :focus-visible, [aria-expanded="true"]) {
        background: var(--ccd-hover, var(--dsw-alias-interactive-bg-hover));
        color: var(--ccd-text, var(--dsw-alias-label-primary));
      }
      .dsh-duet-composer-model-button:disabled { opacity: .55; cursor: default; }
      .dsh-duet-model-caret { flex: 0 0 auto; font-size: 10px; line-height: 1; color: var(--dsw-alias-label-tertiary); }
      .dsh-duet-composer--dropping .dsh-composer__surface {
        border-color: var(--dsw-alias-state-business-primary);
        box-shadow: 0 0 0 1px var(--dsw-alias-state-business-primary), var(--dsh-composer-shadow);
      }
      .dsh-duet-context {
        position: relative; display: flex; justify-content: flex-end; align-items: center;
      }
      .dsh-duet-context-trigger {
        display: inline-flex; align-items: center; gap: 4px; padding: 2px 4px;
        border: 0; border-radius: 6px; background: transparent;
        color: var(--dsw-alias-label-tertiary); font: inherit; font-size: 11px;
        line-height: 1; cursor: pointer;
      }
      .dsh-duet-context-trigger:is(:hover, :focus-visible, [aria-expanded="true"]) {
        background: var(--dsw-alias-interactive-bg-hover);
        color: var(--dsw-alias-label-primary);
      }
      .dsh-duet-context-panel {
        position: absolute; right: 0; bottom: calc(100% + 6px); z-index: 25;
        width: 240px; padding: 10px 12px; box-sizing: border-box;
        border: 1px solid var(--dsw-alias-border-l2); border-radius: 10px;
        background: var(--dsw-alias-bg-layer-2); box-shadow: var(--dsw-elevation-soft);
      }
      .dsh-duet-context-head {
        display: flex; align-items: baseline; justify-content: space-between; gap: 10px;
      }
      .dsh-duet-context-percent {
        color: var(--dsw-alias-label-primary); font-size: 13px; font-weight: 600;
      }
      .dsh-duet-context-figures { color: var(--dsw-alias-label-tertiary); font-size: 11px; }
      .dsh-duet-context-rows { display: flex; flex-direction: column; gap: 4px; margin-top: 8px; }
      .dsh-duet-context-row {
        display: flex; align-items: baseline; justify-content: space-between;
        gap: 10px; color: var(--dsw-alias-label-secondary); font-size: 11.5px;
      }
      .dsh-duet-context-row > span:last-child { color: var(--dsw-alias-label-tertiary); }
      .dsh-duet-composer-fallback {
        display: flex; align-items: flex-end; gap: 8px; padding: 8px 12px;
        border-top: 1px solid var(--dsw-alias-border-l2);
      }
      .dsh-duet-composer-fallback-input {
        flex: 1; min-height: 24px; max-height: 336px; resize: none; border: 0;
        outline: none; background: transparent; color: var(--dsw-alias-label-primary);
        font: inherit; font-size: var(--dsh-content-font-size, 14px); line-height: 24px;
      }
      .dsh-duet-composer-fallback-send {
        width: 28px; height: 28px; padding: 0; border: 0; border-radius: 6px;
        background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer;
      }
      .dsh-duet-composer-fallback-send:disabled { opacity: .4; cursor: default; }
      .dsh-duet-composer-action {
        display: grid; place-items: center; box-sizing: border-box;
        width: 24px; height: 24px; padding: 0; border: 0; border-radius: var(--ccd-chip-radius, 6px);
        background: transparent; color: inherit; font: inherit; font-size: 16px; line-height: 1;
        cursor: pointer; transition: background-color 100ms, color 100ms;
      }
      .dsh-duet-composer-action:is(:hover, [aria-expanded="true"]) {
        background: var(--ccd-hover, var(--dsw-alias-interactive-bg-hover));
        color: var(--ccd-text, var(--dsw-alias-label-primary));
      }
      .dsh-duet-composer-folder {
        display: inline-flex; align-items: center; gap: 6px; box-sizing: border-box;
        max-width: 280px; min-width: 0; padding: 2px 8px; border: 0; border-radius: var(--ccd-chip-radius, 6px);
        background: transparent; color: inherit; font: inherit; cursor: pointer;
        overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        transition: background-color 100ms, color 100ms;
      }
      .dsh-duet-composer-folder:is(:hover, :focus-visible) {
        background: var(--ccd-hover, var(--dsw-alias-interactive-bg-hover));
        color: var(--ccd-text, var(--dsw-alias-label-primary));
      }
      /* The model is a read-only report of the DSH default, so it keeps the
         selector's chip shape and tooltip but not its button affordances. */
      .dsh-duet-composer-model {
        display: inline-flex; align-items: center; gap: 6px; box-sizing: border-box;
        max-width: 280px; min-width: 0; padding: 2px 6px;
        color: inherit; font: inherit;
      }
      .dsh-duet-composer-model-name {
        min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
        color: var(--ccd-text-strong, var(--dsw-alias-label-primary)); font-weight: 500;
      }
      .dsh-duet-composer-model-effort {
        flex: 0 0 auto; color: var(--ccd-text-muted, var(--dsw-alias-label-tertiary));
      }
      .dsh-duet-composer-menu {
        position: absolute; left: 0; bottom: calc(100% + 6px); z-index: 20;
        min-width: 210px; padding: 4px; box-sizing: border-box;
        border: 1px solid var(--ccd-composer-border, var(--dsw-alias-border-l2));
        border-radius: 10px;
        background: var(--ccd-card, var(--dsw-alias-bg-layer-2));
        box-shadow: var(--ccd-composer-shadow, var(--dsw-elevation-soft));
      }
      .dsh-duet-composer-menu-right { left: auto; right: 0; }
      .dsh-duet-composer-menuitem {
        display: block; box-sizing: border-box; width: 100%; padding: 7px 9px;
        border: 0; border-radius: 7px; background: transparent;
        color: var(--ccd-text, var(--dsw-alias-label-primary));
        font: inherit; text-align: left; cursor: pointer;
      }
      .dsh-duet-composer-menuitem:hover {
        background: var(--ccd-hover, var(--dsw-alias-interactive-bg-hover));
      }
      .dsh-duet-composer-menunote {
        max-width: 280px; padding: 7px 9px;
        color: var(--ccd-text-muted, var(--dsw-alias-label-tertiary));
        font-size: 12px; line-height: 1.45;
      }
      .dsh-duet-model-menu {
        min-width: 260px; max-width: min(360px, calc(100vw - 32px));
        max-height: 380px; overflow-y: auto;
      }
      .dsh-duet-model-group { padding: 2px 0; }
      .dsh-duet-model-provider {
        padding: 5px 9px 3px; color: var(--dsw-alias-label-tertiary);
        font-size: 10.5px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase;
      }
      .dsh-duet-model-item, .dsh-duet-permission-item {
        display: flex; align-items: center; justify-content: space-between; gap: 10px;
      }
      .dsh-duet-model-name {
        min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
      }
      .dsh-duet-model-mark {
        flex: 0 0 auto; width: 12px; text-align: center;
        color: var(--dsw-alias-state-business-primary); font-size: 11px; line-height: 1;
      }
      .dsh-duet-model-back { color: var(--dsw-alias-label-secondary); font-size: 12px; }
      .dsh-duet-permission-menu { min-width: 260px; max-width: min(360px, calc(100vw - 32px)); }
      .dsh-duet-permission-copy { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
      .dsh-duet-permission-name { font-size: 12.5px; }
      .dsh-duet-permission-desc {
        color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 1.35;
      }
      .dsh-duet-message-attachments {
        display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 220px));
        gap: 8px; margin-top: 8px;
      }
      .dsh-duet-message-attachment {
        display: block; line-height: 0; overflow: hidden; border-radius: 10px;
        border: 1px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-2);
      }
      .dsh-duet-message-image {
        display: block; width: 100%; max-height: 320px; object-fit: contain;
      }
      /* The project chat keeps the reference conversation's split: the person's
         message is a soft speech bubble on the trailing edge, while coordinator
         and worker replies stay plain full-width chat rows. The bubble's corner
         and padding match the theme's own user bubble, and its surface reads
         --ccd-user-bubble (dark) / --ccd-raised (light) with the DSH token set
         as the unthemed fallback. [data-message-bubble] is the theme's public
         hook, so an installed theme may restate the same surface; this rule is
         the fallback that keeps the bubble recognizable without it. */
      .dsh-duet-message--human {
        display: flex; flex-direction: column; align-items: flex-end;
        gap: 4px; padding: 4px 0 14px; min-width: 0;
      }
      .dsh-duet-message--human.dsh-duet-message--grouped { padding-top: 2px; }
      .dsh-duet-message-bubble {
        box-sizing: border-box; min-width: 0;
        /* The reference bubble wraps at 86% of the transcript column. */
        max-width: min(calc(var(--dsh-chat-content-width, 860px) * 0.72), 86%);
        padding: 12px 16px 11px; border-radius: 16px;
        background: var(--ccd-user-bubble, var(--ccd-raised, var(--dsw-alias-bg-layer-3)));
        color: var(--ccd-text, var(--dsw-alias-label-primary));
        font-size: var(--dsh-content-font-size, 14px); line-height: 20px;
        overflow-wrap: anywhere;
      }
      .dsh-duet-message--human .dsh-duet-message-attachments { width: 100%; }
      .dsh-duet-message--human .dsh-duet-message-image { max-width: 100%; }
      @media (pointer: coarse) {
        .dsh-composer__editor { font-size: max(16px, var(--dsh-content-font-size, 14px)); }
      }

      /* The boundary strip mirrors the host's resize handles: invisible at
         rest, col-resize all along the column edge, a theme-token line only
         while hovered, focused, or dragged. Pointer capture keeps the gesture
         alive whenever the handle moves under the cursor. */
      .dsh-duet-splitter {
        position: absolute; top: 0; bottom: 0; z-index: 12;
        width: 10px; margin: 0; padding: 0; border: 0;
        background: transparent; cursor: col-resize; touch-action: none;
        transform: translateX(50%);
      }
      .dsh-duet-splitter::after {
        content: ''; position: absolute; top: 0; bottom: 0; left: 4px; width: 2px;
        border-radius: 2px; background: transparent;
        transition: background-color 120ms ease;
      }
      .dsh-duet-splitter:is(:hover, :focus-visible)::after {
        background: var(--dsw-alias-border-l3);
      }
      .dsh-duet-splitter[data-dragging]::after {
        background: var(--dsw-alias-state-business-primary);
      }
      .dsh-duet-splitter:focus-visible { outline: none; }

      @media (max-width: 820px) {
        .dsh-duet-root[data-threads="open"] {
          grid-template-columns: minmax(0, 1fr) !important;
          grid-template-rows: minmax(0, 1fr) minmax(120px, 34%);
        }
        .dsh-duet-root[data-threads="closed"] { grid-template-rows: minmax(0, 1fr); }
        .dsh-duet-side { border-left: 0 !important; border-top: 0.5px solid var(--dsw-alias-border-l3); }
        /* A thread in the stacked column needs room for its transcript and
           composer; the list keeps the smaller share of the page. */
        .dsh-duet-root[data-threads="open"][data-thread-view="open"] {
          grid-template-rows: minmax(0, 1fr) minmax(260px, 48%);
        }
        /* The column is a stacked row here; resizing its width would be a
           no-op on the layout, so the boundary strip is not offered. */
        .dsh-duet-splitter { display: none; }
      }
      @media (prefers-reduced-motion: reduce) {
        .dsh-duet-pulse { animation: none }
        .dsh-composer__surface { transition: none; }
      }
    `

    function DuetPageWithStyles(props) {
      return h(React.Fragment, null, h('style', null, STYLE_TEXT), h(DuetPage, props))
    }

    /**
     * Put the Duet panel back after a page reload or a client hot-swap. The
     * layout store is in memory only: unloading this plugin's `main` entry
     * resets the selection to the Conversation, so the remembered panel is the
     * only durable signal. Never steal the frame from another global panel.
     */
    function restoreMainPanel(ctx) {
      const layout = ctx.layout
      if (layout === undefined || layout === null) return
      const active = layout.panelInfo.getSnapshot().activePanelId
      if (active === null && readLastPanel() === 'duet') {
        try {
          layout.selectPanel('duet')
        } catch (error) {
          if (typeof ctx.logger?.warn === 'function') {
            ctx.logger.warn(`dsh-duet: could not restore the Duet panel: ${String(error)}`)
          }
        }
      }
      if (layout.panelInfo.getSnapshot().activePanelId === 'duet') writeLastPanel('duet')
    }

    return {
      inject: ['slots', 'locale', 'layout', 'sessions'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, locales), 'dsh-duet: locales')
        const t = ctx.locale.bind(NS)
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: 'duet',
          order: 12,
          locale: NS,
          label: () => t('panel'),
        }, DuetIcon))
        for (const seat of ['duet.composer.project', 'duet.composer.thread']) {
          ctx.slots.inject(seat, () => ctx.slots.register({ name: seat }, NativeComposerBody))
        }
        ctx.slots.inject('main', () => {
          const dispose = ctx.slots.register({
            name: 'main',
            key: 'duet',
            locale: NS,
            children: {
              'duet.composer.project': { kind: 'single', scope: 'session' },
              'duet.composer.thread': { kind: 'single', scope: 'session' },
            },
            inject: () => ({ t, layout: ctx.layout, sessions: ctx.sessions }),
          }, DuetPageWithStyles)
          restoreMainPanel(ctx)
          // A null while our own entry is still registered is a real move to
          // the Conversation; a null after it vanished is the host's teardown
          // reset for a hot-swap and must not erase the memory. The entry check
          // covers both call orders Cordis may use for sibling effects.
          const stop = ctx.layout.panelInfo.subscribe(() => {
            const active = ctx.layout.panelInfo.getSnapshot().activePanelId
            if (active === null && !ctx.slots.entries('main').some(entry => entry.options.key === 'duet')) return
            writeLastPanel(active ?? 'conversation')
          })
          return () => {
            stop()
            dispose()
          }
        })
      },
    }
  },
})

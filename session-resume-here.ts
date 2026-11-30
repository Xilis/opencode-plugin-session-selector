import type { Plugin } from "@opencode/plugin/tui"

export type ContextSessionResumeHere = {
  readonly location: Plugin.Context["location"]
  readonly client: { readonly session: Pick<Plugin.Context["client"]["session"], "list"> }
  readonly data: {
    readonly session: Pick<Plugin.Context["data"]["session"], "get">
    readonly location: Pick<Plugin.Context["data"]["location"], "default">
  }
  readonly ui: {
    readonly router: Pick<Plugin.Context["ui"]["router"], "current" | "navigate">
    readonly dialog: Pick<Plugin.Context["ui"]["dialog"], "select" | "alert">
    readonly toast: Pick<Plugin.Context["ui"]["toast"], "show">
    readonly format: Plugin.Context["ui"]["format"]
  }
}

export async function sessionResumeHere(context: ContextSessionResumeHere) {
  const screenCurrent = context.ui.router.current()
  const sessionOpen =
    screenCurrent.type === "session" ? context.data.session.get(screenCurrent.sessionID) : undefined
  const directorySessionOpen = sessionOpen?.location.directory
  const directorySelected = context.location?.directory
  const directoryLaunch = context.data.location.default().directory
  const directoryCurrent = directorySessionOpen ?? directorySelected ?? directoryLaunch

  context.ui.toast.show({ message: "Loading sessions…", variant: "info", duration: 2000 })

  try {
    const sessions: Awaited<ReturnType<typeof context.client.session.list>>["data"] = []
    let cursorPageNext: string | undefined
    do {
      const page = await context.client.session.list({
        directory: directoryCurrent,
        parentID: null,
        archived: false,
        order: "desc",
        limit: 100,
        ...(cursorPageNext ? { cursor: cursorPageNext } : {}),
      })
      sessions.push(...page.data)
      cursorPageNext = page.cursor.next ?? undefined
    } while (cursorPageNext)

    if (sessions.length === 0) {
      await context.ui.dialog.alert({
        title: "Resume here",
        message: `No sessions in ${context.ui.format.path(directoryCurrent)}.`,
      })
      return
    }

    const sessionIDSelected = await context.ui.dialog.select({
      title: `Sessions in ${context.ui.format.path(directoryCurrent)}`,
      placeholder: "Search session titles",
      options: sessions.map((session) => ({
        title: session.title?.trim() || `Untitled session (${session.id})`,
        value: session.id,
        description: `Updated ${new Date(session.time.updated).toLocaleString()}`,
      })),
      // Preserve the server's newest-first order instead of fuzzy-search ranking.
      search: (query, options) => {
        const textSearch = query.trim().toLowerCase()
        return options.filter((option) => option.title.toLowerCase().includes(textSearch))
      },
    })
    if (sessionIDSelected !== undefined)
      context.ui.router.navigate({ type: "session", sessionID: sessionIDSelected })
  } catch (error) {
    context.ui.toast.show({
      title: "Could not open session picker",
      message: error instanceof Error ? error.message : String(error),
      variant: "error",
      duration: 5000,
    })
  }
}

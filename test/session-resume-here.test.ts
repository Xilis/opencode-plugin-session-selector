import { expect, test } from "bun:test"
import { sessionResumeHere, type ContextSessionResumeHere } from "../session-resume-here"

type Session = NonNullable<ReturnType<ContextSessionResumeHere["data"]["session"]["get"]>>
type PageSessions = Awaited<ReturnType<ContextSessionResumeHere["client"]["session"]["list"]>>
type InputSessionList = Parameters<ContextSessionResumeHere["client"]["session"]["list"]>[0]

function sessionCreate(id: string, directory: string, title = id): Session {
  return {
    id,
    projectID: "project",
    title,
    location: { directory },
    time: { created: 1, updated: 2 },
    cost: 0,
    tokens: { input: 0, output: 0, reasoning: 0, cache: { read: 0, write: 0 } },
  }
}

function fixtureCreate() {
  const requests: InputSessionList[] = []
  const navigations: Parameters<ContextSessionResumeHere["ui"]["router"]["navigate"]>[0][] = []
  const errors: string[] = []
  const selections: string[][] = []
  const state = {
    screen: { type: "session", sessionID: "active" } as ReturnType<ContextSessionResumeHere["ui"]["router"]["current"]>,
    sessionOpen: sessionCreate("active", "/repo/worktree"),
    locationSelected: { directory: "/repo/selected" } as ContextSessionResumeHere["location"],
    pages: [{ data: [sessionCreate("one", "/repo/worktree")], cursor: {} }] as PageSessions[],
    pageFailure: undefined as number | undefined,
    selectionCancelled: false,
  }
  const context: ContextSessionResumeHere = {
    get location() { return state.locationSelected },
    data: {
      session: { get: () => state.sessionOpen },
      location: { default: () => ({ directory: "/repo/launch" }) },
    },
    client: {
      session: {
        list: async (input) => {
          requests.push(input)
          if (requests.length === state.pageFailure) throw new Error("Server unavailable")
          return state.pages[requests.length - 1]!
        },
      },
    },
    ui: {
      router: {
        current: () => state.screen,
        navigate: (destination) => { navigations.push(destination) },
      },
      dialog: {
        alert: async () => {},
        select: async (input) => {
          selections.push(input.options.map((option) => String(option.value)))
          return state.selectionCancelled ? undefined : input.options.at(-1)?.value
        },
      },
      toast: { show: (input) => { if (input.variant === "error") errors.push(input.message) } },
      format: { path: (value) => value },
    },
  }
  return { context, state, requests, navigations, errors, selections }
}

test("uses the active session directory and opens the chosen session", async () => {
  const fixture = fixtureCreate()
  await sessionResumeHere(fixture.context)
  expect(fixture.requests[0]).toMatchObject({
    directory: "/repo/worktree", parentID: null, archived: false,
  })
  expect(fixture.navigations).toEqual([{ type: "session", sessionID: "one" }])
})

test("uses the folder selected in OpenCode when no session is open", async () => {
  const fixture = fixtureCreate()
  fixture.state.screen = { type: "home" }
  await sessionResumeHere(fixture.context)
  expect(fixture.requests[0]?.directory).toBe("/repo/selected")
})

test("uses the launch folder when no session or selected folder is available", async () => {
  const fixture = fixtureCreate()
  fixture.state.screen = { type: "home" }
  fixture.state.locationSelected = undefined
  await sessionResumeHere(fixture.context)
  expect(fixture.requests[0]?.directory).toBe("/repo/launch")
})

test("fetches further pages with the same exact-directory filter", async () => {
  const fixture = fixtureCreate()
  fixture.state.pages = [
    { data: [sessionCreate("new", "/repo/worktree", "New fix")], cursor: { next: "page-two" } },
    { data: [sessionCreate("old", "/repo/worktree", "Old fix")], cursor: {} },
  ]
  await sessionResumeHere(fixture.context)
  expect(fixture.requests[1]).toEqual({ ...fixture.requests[0], cursor: "page-two" })
  expect(fixture.selections).toEqual([["new", "old"]])
  expect(fixture.navigations).toEqual([{ type: "session", sessionID: "old" }])
})

test("shows the empty directory and does not navigate", async () => {
  const fixture = fixtureCreate()
  fixture.state.pages = [{ data: [], cursor: {} }]
  await sessionResumeHere(fixture.context)
  expect(fixture.selections).toEqual([])
  expect(fixture.navigations).toEqual([])
})

test("cancelling leaves the current session unchanged", async () => {
  const fixture = fixtureCreate()
  fixture.state.selectionCancelled = true
  await sessionResumeHere(fixture.context)
  expect(fixture.navigations).toEqual([])
})

test("reports a fetch failure without opening a partial picker", async () => {
  const fixture = fixtureCreate()
  fixture.state.pages = [{
    data: [sessionCreate("one", "/repo/worktree")],
    cursor: { next: "page-two" },
  }]
  fixture.state.pageFailure = 2
  await sessionResumeHere(fixture.context)
  expect(fixture.errors).toHaveLength(1)
  expect(fixture.selections).toEqual([])
  expect(fixture.navigations).toEqual([])
})

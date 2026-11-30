import type { Plugin } from "@opencode/plugin/tui"
import { sessionResumeHere } from "./session-resume-here"

export default {
  id: "session-selector",
  setup(context) {
    context.keymap.layer(() => ({
      mode: "global",
      commands: [
        {
          id: "session-selector.resume-here",
          title: "Resume session in current directory",
          group: "Session",
          palette: true,
          slash: { name: "resume-here" },
          run: () => sessionResumeHere(context),
        },
      ],
    }))
  },
} satisfies Plugin.Definition

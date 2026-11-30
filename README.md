# OpenCode session selector

Adds `/resume-here` to OpenCode: a searchable session picker limited to the exact current directory, not sibling worktrees.
The built-in `/resume` command is unchanged.

## Install

Requires OpenCode V2. You do not need a separate Bun installation to use the plugin.
Run `npm install` or `bun install` in the plugin checkout to install dependencies.

Add the checkout's absolute path to the existing `plugins` array in `~/.config/opencode/cli.json`:

```json
{
	"plugins": ["/path/to/opencode-plugin-session-selector"]
}
```

Keep your other plugin entries and settings.

## Use

Run `/resume-here`.
The picker uses the open session's folder, then the folder selected in OpenCode, then the folder OpenCode was opened in.

Sessions appear newest-updated first.
Archived sessions and child-agent sessions are excluded.
Type to search titles, press **Enter** to open a session, or **Escape** to cancel.

## How it works

The plugin registers `/resume-here` through OpenCode's TUI plugin API.
It requests sessions with an exact-directory filter and follows pagination to load all matches.
OpenCode's selection dialog displays the results and filters titles as you type.
Selecting an entry opens that session.

## Development

The test and typecheck commands below use Bun.

```sh
bun test
bun run typecheck
```

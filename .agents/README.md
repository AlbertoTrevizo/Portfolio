# Agent skills

Project skills shared by every coding agent. `.agents/skills/` holds the files (read by Codex
and any tool that follows the `.agents/skills` convention); `.claude/skills/`, `.cursor/skills/`
and `.grok/skills/` link to them, so Claude Code, Cursor and Grok Build see the same set.

`impeccable` is the exception: upstream ships a copy per tool with that tool's paths baked in,
so each folder holds its own real copy (`.agents` = Codex variant).

## Sources (installed 2026-12-04)

| Skill(s) | Repo | Commit | Upstream path |
|---|---|---|---|
| scroll-craft | nateherkai/scroll-craft | 75d81f7 | plugins/nateherk-design/skills/scroll-craft |
| modern-web-guidance, chrome-extensions | GoogleChrome/modern-web-guidance | 9eb7c28 | skills/* |
| animate, animate-expo, animation-performance, animation-vocabulary, apple-design, ask-emil, ask-sonner, break-ui, choreograph, emil-design-eng, find-animation-opportunities, fix-layout-shift, gestures, improve-animations, learn-taste, mobile-native, pick-ui-library, prototype, remove-animations, review-animations, write-swift | emilkowalski/skills | f2a50de | skills/* |
| unslop | heydamir/unslop | 620163e | skills/unslop |
| design-taste-frontend | Leonxlnx/taste-skill | 952435f | skills/taste-skill (renamed to match its `name:`) |
| impeccable | pbakaus/impeccable | 150bd17 | .agents / .claude / .cursor / .grok `skills/impeccable` |

## Updating

Clone the repo, replace the skill folder under `.agents/skills/` with the upstream one (for
impeccable, replace all four per-tool copies). The links in the other folders keep working.
A new skill needs a link in each tool folder:

```sh
for t in claude cursor grok; do ln -s ../../.agents/skills/NAME .$t/skills/NAME; done
```

---
name: create-skill
description: |
  Scaffold new Claude Code custom skills. Generates the directory structure,
  SKILL.md frontmatter, and optional references/scripts/examples directories.
  Trigger on: "create skill", "new skill", "scaffold skill", "make a skill",
  "install skill", "set up skill", "add skill".
version: 1.0.0
---

# Create Skill

When the user asks to create or scaffold a new skill, do the following:

## 1. Gather requirements

Ask the user (if not already clear):
- **Skill name** — lowercase, hyphens, gerund form (e.g. `processing-pdfs`), max 64 chars.
- **What it triggers on** — explicit phrases the user will say to invoke it.
- **Scope** — project (`.claude/skills/`) or global (`~/.claude/skills/`). Default to project unless told otherwise.
- **Does it need** `references/`, `scripts/`, or `examples/` subdirectories?

## 2. Scaffold the directory

```
<base>/skills/<skill-name>/
├── SKILL.md
├── references/   (optional)
├── scripts/      (optional)
└── examples/     (optional)
```

## 3. Write SKILL.md

Use this template:

```markdown
---
name: <skill-name>
description: |
  <One-line summary of what the skill does.>
  Trigger on: "<phrase1>", "<phrase2>", "<phrase3>".
version: 1.0.0
---

# <Title>

<Instructions for Claude — use imperative directives like "Always...", "Never...", "When X, do Y".>

## References

<Load any files from references/ when needed for detailed docs.>
```

## 4. Verify

After writing, check:
- File is at the correct path
- YAML frontmatter is valid (no tabs, correct indentation)
- Name is lowercase-hyphenated
- Description lists explicit trigger phrases
- Body contains clear directives

## Rules
- Keep SKILL.md under 500 lines; put long-form docs in `references/`.
- Prefer shell commands over scripts when possible.
- Use `disable-model-invocation: true` in frontmatter only for slash-command-only skills (invoked with `/name`).
- Never create README or documentation files unless the user explicitly asks.

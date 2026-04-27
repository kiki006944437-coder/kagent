from .base import AgentDriver, EnvTemplate


class ClaudeDriver(AgentDriver):
    name = "claude"
    label = "Claude (Anthropic)"
    available = True

    def env_template(self) -> list[EnvTemplate]:
        return [
            EnvTemplate("ANTHROPIC_BASE_URL", "Base URL", "https://api.deepseek.com/anthropic"),
            EnvTemplate("ANTHROPIC_AUTH_TOKEN", "Auth Token", "", secret=True),
            EnvTemplate("ANTHROPIC_MODEL", "Model", "deepseek-v4-pro[1m]"),
            EnvTemplate("ANTHROPIC_DEFAULT_OPUS_MODEL", "Opus Model", "deepseek-v4-pro[1m]"),
            EnvTemplate("ANTHROPIC_DEFAULT_SONNET_MODEL", "Sonnet Model", "deepseek-v4-pro[1m]"),
            EnvTemplate("ANTHROPIC_DEFAULT_HAIKU_MODEL", "Haiku Model", "deepseek-v4-flash"),
            EnvTemplate("CLAUDE_CODE_SUBAGENT_MODEL", "Sub-agent Model", "deepseek-v4-flash"),
            EnvTemplate("CLAUDE_CODE_EFFORT_LEVEL", "Effort Level", "max"),
        ]

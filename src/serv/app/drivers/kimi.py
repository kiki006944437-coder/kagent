from .base import AgentDriver, EnvTemplate


class KimiDriver(AgentDriver):
    name = "kimi"
    label = "Kimi (Moonshot)"
    available = False

    def env_template(self) -> list[EnvTemplate]:
        return [
            EnvTemplate("KIMI_API_KEY", "API Key", "", secret=True),
            EnvTemplate("KIMI_MODEL", "Model", "moonshot-v1-auto"),
        ]

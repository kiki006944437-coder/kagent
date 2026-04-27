from .base import AgentDriver, EnvTemplate


class QwenDriver(AgentDriver):
    name = "qwen"
    label = "Qwen (Tongyi)"
    available = False

    def env_template(self) -> list[EnvTemplate]:
        return [
            EnvTemplate("QWEN_API_KEY", "API Key", "", secret=True),
            EnvTemplate("QWEN_MODEL", "Model", "qwen-max"),
        ]

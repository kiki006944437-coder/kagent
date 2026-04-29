import { Modal, Button, Tag, Steps } from "antd";
import { useNavigate } from "react-router-dom";
import { SettingOutlined, ToolOutlined, CloudServerOutlined, ApiOutlined } from "@ant-design/icons";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function WelcomeModal({ open, onClose }: Props) {
  const navigate = useNavigate();

  const steps = [
    { title: "Agent Config", desc: "Set your API credentials", icon: <SettingOutlined />, path: "/agent-config" },
    { title: "Env Variables", desc: "Configure project environment", icon: <ToolOutlined />, path: "/env" },
    { title: "Create Worker", desc: "Launch your first container", icon: <CloudServerOutlined />, path: "/workers" },
    { title: "Start Using", desc: "Open workspace and chat with Claude", icon: <ApiOutlined />, path: "/workspace" },
  ];

  return (
    <Modal title="Welcome to K-Agent" open={open} onCancel={onClose}
      footer={<Button type="primary" onClick={onClose}>Get Started</Button>}
      width={500}>
      <p style={{ color: "#666", marginBottom: 16 }}>
        Your cloud Claude workspace is ready. Follow these steps to get started:
      </p>
      <Steps
        direction="vertical" size="small" current={-1}
        items={steps.map((s) => ({
          title: <span>{s.title} — <span style={{ color: "#999", fontWeight: 400 }}>{s.desc}</span></span>,
        }))}
      />
      <div style={{ marginTop: 16, display: "flex", gap: 8, justifyContent: "center" }}>
        {steps.map((s) => (
          <Button key={s.path} size="small" icon={s.icon}
            onClick={() => { navigate(s.path); onClose(); }}>{s.title}</Button>
        ))}
      </div>
      <div style={{ textAlign: "center", marginTop: 12, fontSize: 11, color: "#bbb" }}>
        Need help? Press <Tag>?</Tag> anywhere for keyboard shortcuts and tips.
      </div>
    </Modal>
  );
}

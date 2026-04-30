import { Modal, Tabs, Space, Tag, Table } from "antd";

interface Props {
  open: boolean;
  onClose: () => void;
}

export default function HelpModal({ open, onClose }: Props) {
  const shortcuts = [
    { key: "Ctrl+1", action: "Switch to Q&A tab" },
    { key: "Ctrl+2", action: "Switch to Dev Mode tab" },
    { key: "Ctrl+3", action: "Switch to Terminal tab" },
    { key: "Ctrl+Enter", action: "Send message (Q&A/Dev)" },
    { key: "Enter", action: "New line in message" },
    { key: "Ctrl+C", action: "Interrupt (Terminal)" },
    { key: "Ctrl+L", action: "Clear terminal screen" },
    { key: "?", action: "Show this help dialog" },
  ];

  const tips = [
    "Use tmux in Terminal: Ctrl+B then D to detach, 'tmux attach' to reconnect.",
    "Terminal sessions persist even if you close the browser tab.",
    "Create multiple workers for different projects with isolated environments.",
    "Publish your skills, env groups, or agent configs to share with your team.",
    "Use @filename in Dev Mode to include file contents in your prompt.",
    "Click 📍 to pin important conversations to the top of your session list.",
    "Save reusable prompts in Snippets — accessible from the sidebar.",
    "Share conversations via the share button for team collaboration.",
    "Worker quotas are configured by admin in Settings.",
  ];

  return (
    <Modal title="Help & Shortcuts" open={open} onCancel={onClose} footer={null} width={560}>
      <Tabs items={[
        {
          key: "shortcuts",
          label: "Keyboard Shortcuts",
          children: (
            <Table
              dataSource={shortcuts} rowKey="key" size="small" pagination={false}
              columns={[
                { title: "Key", dataIndex: "key", render: (k: string) => <Tag>{k}</Tag> },
                { title: "Action", dataIndex: "action" },
              ]}
            />
          ),
        },
        {
          key: "tips",
          label: "Tips & Tricks",
          children: (
            <ul style={{ paddingLeft: 20, lineHeight: 2 }}>
              {tips.map((tip, i) => <li key={i} style={{ fontSize: 13 }}>{tip}</li>)}
            </ul>
          ),
        },
        {
          key: "about",
          label: "About",
          children: (
            <div style={{ fontSize: 13, lineHeight: 1.8 }}>
              <p><strong>K-Agent v0.9.2</strong></p>
              <p>Multi-tenant cloud agent platform — use Claude in your browser with isolated Docker containers.</p>
              <p><strong>Quick Start:</strong></p>
              <ol style={{ paddingLeft: 20 }}>
                <li>Configure <strong>Agent Config</strong> with your API credentials</li>
                <li>Set up <strong>Env</strong> variables for your project</li>
                <li>Create a <strong>Worker</strong> to launch your container</li>
                <li>Open <strong>Workspace</strong> to start using Claude</li>
              </ol>
              <Space style={{ marginTop: 8 }}>
                <Tag color="green">Q&A</Tag>
                <Tag color="blue">Dev Mode</Tag>
                <Tag color="purple">Terminal</Tag>
              </Space>
            </div>
          ),
        },
      ]} />
    </Modal>
  );
}

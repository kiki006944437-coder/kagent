import { Tabs } from "antd";
import { FileTextOutlined, CodeOutlined } from "@ant-design/icons";

function DocumentMode() {
  return (
    <div style={{ padding: 24, textAlign: "center", color: "#999" }}>
      <FileTextOutlined style={{ fontSize: 48 }} />
      <p style={{ marginTop: 16 }}>Document mode coming in P6</p>
    </div>
  );
}

function ShellMode() {
  return (
    <div style={{ padding: 24, textAlign: "center", color: "#999" }}>
      <CodeOutlined style={{ fontSize: 48 }} />
      <p style={{ marginTop: 16 }}>Shell mode coming in P7</p>
    </div>
  );
}

export default function WorkspacePage() {
  return (
    <Tabs
      defaultActiveKey="document"
      items={[
        { key: "document", label: <span><FileTextOutlined /> Document Mode</span>, children: <DocumentMode /> },
        { key: "shell", label: <span><CodeOutlined /> Shell Mode</span>, children: <ShellMode /> },
      ]}
    />
  );
}

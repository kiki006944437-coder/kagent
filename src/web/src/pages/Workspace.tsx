import { Tabs } from "antd";
import { FileTextOutlined, CodeOutlined } from "@ant-design/icons";
import DocumentMode from "../components/DocumentMode";
import ShellTerminal from "../components/ShellTerminal";

export default function WorkspacePage() {
  return (
    <Tabs
      defaultActiveKey="document"
      items={[
        { key: "document", label: <span><FileTextOutlined /> Document Mode</span>, children: <DocumentMode /> },
        { key: "shell", label: <span><CodeOutlined /> Shell Mode</span>, children: <ShellTerminal /> },
      ]}
    />
  );
}

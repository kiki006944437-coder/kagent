import { Button, Result, Space } from "antd";
import { useNavigate } from "react-router-dom";

export default function NotFound() {
  const navigate = useNavigate();
  return (
    <Result
      status="404"
      title="Page Not Found"
      subTitle="The page you're looking for doesn't exist or has been moved."
      extra={
        <Space direction="vertical" size={12}>
          <Space>
            <Button type="primary" onClick={() => navigate("/")}>Dashboard</Button>
            <Button onClick={() => navigate("/workers")}>Workers</Button>
            <Button onClick={() => navigate("/workspace")}>Workspace</Button>
          </Space>
          <div style={{ fontSize: 12, color: "#999" }}>
            K-Agent v0.1.5 · <a href="/agent-config">Agent Config</a> · <a href="/env">Env</a> · <a href="/skills">Skills</a>
          </div>
        </Space>
      }
    />
  );
}

import { useEffect, useState } from "react";
import { Button, Table, Tag, Space, Modal, Input, Select, message, Popconfirm, Tabs } from "antd";
import { PlusOutlined, DeleteOutlined, ReloadOutlined, CheckCircleOutlined } from "@ant-design/icons";
import api from "../api/client";

interface RepoAuthItem { id: string; name: string; auth_type: string; has_ssh_key: boolean; has_http_token: boolean; http_username: string | null; }
interface RepoItem { id: string; name: string; url: string; branch: string; auth_id: string | null; status: string; status_msg: string | null; clone_depth: number; }

const statusColors: Record<string, string> = { ok: "green", readonly: "orange", unverified: "default", error: "red" };

export default function RepoPage() {
  const [auths, setAuths] = useState<RepoAuthItem[]>([]);
  const [repos, setRepos] = useState<RepoItem[]>([]);
  const [authOpen, setAuthOpen] = useState(false);
  const [repoOpen, setRepoOpen] = useState(false);
  const [authType, setAuthType] = useState<"ssh" | "http_token">("ssh");
  const [authName, setAuthName] = useState("");
  const [sshKey, setSshKey] = useState("");
  const [httpToken, setHttpToken] = useState("");
  const [httpUser, setHttpUser] = useState("");
  const [repoName, setRepoName] = useState("");
  const [repoUrl, setRepoUrl] = useState("");
  const [repoBranch, setRepoBranch] = useState("main");
  const [repoAuthId, setRepoAuthId] = useState<string | null>(null);
  const [repoDepth, setRepoDepth] = useState(1);
  const [verifying, setVerifying] = useState<string | null>(null);

  async function fetchAll() {
    try {
      const [aRes, rRes] = await Promise.all([
        api.get("/repo/auth"), api.get("/repo/list"),
      ]);
      setAuths(aRes.data.data?.auths || []);
      setRepos(rRes.data.data?.repos || []);
    } catch { /* ignore */ }
  }

  useEffect(() => { fetchAll(); }, []);

  async function handleCreateAuth() {
    try {
      await api.post("/repo/auth", {
        name: authName, auth_type: authType,
        ssh_private_key: authType === "ssh" ? sshKey : null,
        http_token: authType === "http_token" ? httpToken : null,
        http_username: authType === "http_token" ? httpUser : null,
      });
      message.success("Credential created");
      setAuthOpen(false); resetAuthForm(); fetchAll();
    } catch (e: any) { message.error(e.response?.data?.detail || "Failed"); }
  }

  async function handleCreateRepo() {
    try {
      await api.post("/repo/create", {
        name: repoName, url: repoUrl, branch: repoBranch,
        auth_id: repoAuthId || undefined, clone_depth: repoDepth,
      });
      message.success("Repo added");
      setRepoOpen(false); resetRepoForm(); fetchAll();
    } catch (e: any) { message.error(e.response?.data?.detail || "Failed"); }
  }

  async function handleVerify(repoId: string) {
    setVerifying(repoId);
    try {
      const { data } = await api.post(`/repo/${repoId}/verify`);
      const d = data.data;
      message.info(`Verification: ${d.status} — ${d.message.slice(0, 100)}`);
      fetchAll();
    } catch (e: any) { message.error(e.response?.data?.detail || "Verify failed"); }
    finally { setVerifying(null); }
  }

  async function handleDeleteAuth(id: string) {
    try { await api.delete(`/repo/auth/${id}`); message.success("Deleted"); fetchAll(); }
    catch { message.error("Failed"); }
  }

  async function handleDeleteRepo(id: string) {
    try { await api.delete(`/repo/${id}`); message.success("Deleted"); fetchAll(); }
    catch { message.error("Failed"); }
  }

  function resetAuthForm() { setAuthName(""); setSshKey(""); setHttpToken(""); setHttpUser(""); setAuthType("ssh"); }
  function resetRepoForm() { setRepoName(""); setRepoUrl(""); setRepoBranch("main"); setRepoAuthId(null); setRepoDepth(1); }

  return (
    <div>
      <Tabs items={[
        {
          key: "repos", label: "Repositories",
          children: (
            <>
              <Space style={{ marginBottom: 16 }}>
                <Button type="primary" icon={<PlusOutlined />} onClick={() => setRepoOpen(true)}>Add Repo</Button>
                <Button icon={<ReloadOutlined />} onClick={fetchAll}>Refresh</Button>
              </Space>
              <Table dataSource={repos} rowKey="id" size="small"
                columns={[
                  { title: "Name", dataIndex: "name" },
                  { title: "URL", dataIndex: "url", render: (u: string) => <code style={{ fontSize: 11 }}>{u}</code> },
                  { title: "Branch", dataIndex: "branch" },
                  { title: "Status", dataIndex: "status", render: (s: string, r: RepoItem) => (
                    <Tag color={statusColors[s]}>{s}{r.status_msg ? ` — ${r.status_msg.slice(0, 50)}` : ""}</Tag>
                  )},
                  { title: "Actions", key: "act", render: (_: unknown, r: RepoItem) => (
                    <Space size="small">
                      <Button size="small" icon={<CheckCircleOutlined />} loading={verifying === r.id}
                        onClick={() => handleVerify(r.id)}>Verify</Button>
                      <Popconfirm title="Delete?" onConfirm={() => handleDeleteRepo(r.id)}>
                        <Button size="small" danger icon={<DeleteOutlined />} />
                      </Popconfirm>
                    </Space>
                  )},
                ]} />
            </>
          ),
        },
        {
          key: "auths", label: "Credentials",
          children: (
            <>
              <Space style={{ marginBottom: 16 }}>
                <Button type="primary" icon={<PlusOutlined />} onClick={() => setAuthOpen(true)}>Add Credential</Button>
                <Button icon={<ReloadOutlined />} onClick={fetchAll}>Refresh</Button>
              </Space>
              <Table dataSource={auths} rowKey="id" size="small"
                columns={[
                  { title: "Name", dataIndex: "name" },
                  { title: "Type", dataIndex: "auth_type", render: (t: string) => <Tag>{t}</Tag> },
                  { title: "Details", key: "details", render: (_: unknown, a: RepoAuthItem) => (
                    <span style={{ fontSize: 11, color: "#999" }}>
                      {a.auth_type === "ssh" ? `SSH Key: ${a.has_ssh_key ? "✓" : "✗"}` : `HTTP: ${a.http_username || "token"} ${a.has_http_token ? "✓" : "✗"}`}
                    </span>
                  )},
                  { title: "", key: "del", render: (_: unknown, a: RepoAuthItem) => (
                    <Popconfirm title="Delete?" onConfirm={() => handleDeleteAuth(a.id)}>
                      <Button size="small" danger icon={<DeleteOutlined />} />
                    </Popconfirm>
                  )},
                ]} />
            </>
          ),
        },
      ]} />

      {/* Create Auth Modal */}
      <Modal title="Add Credential" open={authOpen} onCancel={() => setAuthOpen(false)} onOk={handleCreateAuth}>
        <Space direction="vertical" style={{ width: "100%" }} size={12}>
          <div><label>Name</label><Input value={authName} onChange={(e) => setAuthName(e.target.value)} placeholder="e.g. github-key" /></div>
          <div><label>Type</label><Select value={authType} onChange={setAuthType} options={[{ value: "ssh", label: "SSH Key" }, { value: "http_token", label: "HTTP Token" }]} style={{ width: "100%" }} /></div>
          {authType === "ssh" ? (
            <div><label>SSH Private Key</label><Input.TextArea rows={6} value={sshKey} onChange={(e) => setSshKey(e.target.value)} placeholder="-----BEGIN OPENSSH PRIVATE KEY-----" /></div>
          ) : (
            <>
              <div><label>Username (optional)</label><Input value={httpUser} onChange={(e) => setHttpUser(e.target.value)} placeholder="oauth2 or username" /></div>
              <div><label>Token</label><Input.Password value={httpToken} onChange={(e) => setHttpToken(e.target.value)} placeholder="ghp_... or x-access-token" /></div>
            </>
          )}
        </Space>
      </Modal>

      {/* Create Repo Modal */}
      <Modal title="Add Repository" open={repoOpen} onCancel={() => setRepoOpen(false)} onOk={handleCreateRepo}>
        <Space direction="vertical" style={{ width: "100%" }} size={12}>
          <div><label>Name</label><Input value={repoName} onChange={(e) => setRepoName(e.target.value)} placeholder="e.g. my-project" /></div>
          <div><label>Git URL</label><Input value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} placeholder="git@github.com:user/repo.git or https://..." /></div>
          <div><label>Branch</label><Input value={repoBranch} onChange={(e) => setRepoBranch(e.target.value)} placeholder="main" /></div>
          <div><label>Credential</label>
            <Select allowClear value={repoAuthId} onChange={setRepoAuthId} style={{ width: "100%" }} placeholder="None (public repo)"
              options={auths.map((a) => ({ value: a.id, label: `${a.name} (${a.auth_type})` }))} />
          </div>
          <div><label>Clone Depth</label><Input type="number" value={repoDepth} onChange={(e) => setRepoDepth(Number(e.target.value))} min={1} max={100} /></div>
          <div style={{ fontSize: 11, color: "#999" }}>After saving, click "Verify" to test clone and push access.</div>
        </Space>
      </Modal>
    </div>
  );
}

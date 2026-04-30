import { useEffect, useState, useRef } from "react";
import { Button, Table, Tag, Space, message, Popconfirm, Card, Tooltip, Input, Modal } from "antd";
import { PlusOutlined, DeleteOutlined, ReloadOutlined, UploadOutlined, InboxOutlined, CloudUploadOutlined } from "@ant-design/icons";
import api from "../api/client";

interface Skill {
  id: string; name: string; sha256: string; description: string | null;
  file_count: number; created_at: string | null;
}
interface SkillGroup {
  id: string; name: string; description: string | null;
  skill_ids: string[]; created_at: string | null;
}

export default function SkillsPage() {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [groups, setGroups] = useState<SkillGroup[]>([]);
  const [activeGroup, setActiveGroup] = useState("default");
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [newGroupOpen, setNewGroupOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishTitle, setPublishTitle] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function fetchAll() {
    setLoading(true);
    try {
      const [sRes, gRes] = await Promise.all([
        api.get("/skills/list"),
        api.get("/skills/groups"),
      ]);
      setSkills(sRes.data.data?.skills || []);
      setGroups(gRes.data.data?.groups || []);
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }

  useEffect(() => { fetchAll(); }, []);

  async function handleUpload(file: File) {
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      await api.post("/skills/upload", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      message.success(`Uploaded: ${file.name}`);
      fetchAll();
      if (fileRef.current) fileRef.current.value = "";
    } catch (e: any) {
      message.error(e.response?.data?.detail || "Upload failed");
    } finally { setUploading(false); }
  }

  async function handleDelete(id: string) {
    try {
      await api.delete(`/skills/${id}`);
      message.success("Deleted");
      fetchAll();
    } catch { message.error("Delete failed"); }
  }

  const currentGroup = groups.find((g) => g.name === activeGroup);
  const groupSkills = skills.filter((s) => currentGroup?.skill_ids?.includes(s.id));

  async function handleAddToGroup(skillId: string) {
    const ids = [...(currentGroup?.skill_ids || []), skillId];
    try {
      await api.post("/skills/groups", { name: activeGroup, skill_ids: ids });
      message.success("Added to group");
      fetchAll();
    } catch { message.error("Failed"); }
  }

  async function handleRemoveFromGroup(skillId: string) {
    const ids = (currentGroup?.skill_ids || []).filter((id) => id !== skillId);
    try {
      await api.post("/skills/groups", { name: activeGroup, skill_ids: ids });
      message.success("Removed from group");
      fetchAll();
    } catch { message.error("Failed"); }
  }

  async function handleNewGroup() {
    setNewGroupName("");
    setNewGroupOpen(true);
  }

  async function handleCreateGroup() {
    const name = newGroupName.trim();
    if (!name) return;
    try {
      await api.post("/skills/groups", { name, skill_ids: [] });
      setActiveGroup(name);
      setNewGroupOpen(false);
      fetchAll();
    } catch (e: any) { message.error(e.response?.data?.detail || "Failed"); }
  }

  async function handleDeleteGroup(name: string) {
    try {
      await api.delete(`/skills/groups/${name}`);
      setActiveGroup("default");
      fetchAll();
    } catch (e: any) { message.error(e.response?.data?.detail || "Failed"); }
  }

  async function handlePublish() {
    setPublishTitle(activeGroup);
    setPublishOpen(true);
  }

  async function handlePublishConfirm() {
    try {
      const { data } = await api.post("/ext/publish", {
        item_type: "skill", name: activeGroup,
        title: publishTitle || activeGroup,
        description: `Skill group: ${activeGroup}`,
      });
      message.success(data.data?.message || "Published to Extensions");
      setPublishOpen(false);
    } catch (e: any) { message.error(e.response?.data?.detail || "Failed"); }
  }

  return (
    <div>
      {/* Top: Upload + Group tabs */}
      <Card size="small" style={{ marginBottom: 16 }}>
        <Space style={{ width: "100%", justifyContent: "space-between" }}>
          <Space>
            <input type="file" ref={fileRef} hidden
              accept=".tar.gz,.tgz,.zip,.md"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUpload(f); }} />
            <Button type="primary" icon={<UploadOutlined />} loading={uploading}
              onClick={() => fileRef.current?.click()}>
              Upload Skill
            </Button>
            <span style={{ fontSize: 11, color: "#999" }}>
              Supports .tar.gz, .zip, .md (max 50MB)
            </span>
          </Space>
          <Space>
            <Button icon={<CloudUploadOutlined />} onClick={handlePublish} title="Publish to Extensions">Publish</Button>
            <Button icon={<ReloadOutlined />} onClick={fetchAll}>Refresh</Button>
            <Button icon={<PlusOutlined />} onClick={handleNewGroup}>New Group</Button>
          </Space>
        </Space>
      </Card>

      {/* Group selector */}
      <Space style={{ marginBottom: 12 }} wrap>
        <span style={{ fontWeight: 600, fontSize: 13 }}>Groups:</span>
        {groups.map((g) => (
          <Tag
            key={g.name}
            color={g.name === activeGroup ? "blue" : "default"}
            style={{ cursor: "pointer" }}
            onClick={() => setActiveGroup(g.name)}
            closable={g.name !== "default"}
            onClose={() => handleDeleteGroup(g.name)}
          >
            {g.name} ({g.skill_ids.length})
          </Tag>
        ))}
      </Space>

      {/* Group skills */}
      <Card
        title={`Skills in "${activeGroup}"`}
        extra={<span style={{ fontSize: 12, color: "#999" }}>{groupSkills.length} skills</span>}
      >
        {groupSkills.length === 0 ? (
          <div style={{ textAlign: "center", padding: 24, color: "#999" }}>
            <InboxOutlined style={{ fontSize: 32 }} />
            <p>No skills in this group. Upload skills and add them below.</p>
          </div>
        ) : (
          <Table
            dataSource={groupSkills} rowKey="id" size="small" pagination={false} loading={loading}
            columns={[
              { title: "Name", dataIndex: "name", key: "name" },
              { title: "Files", dataIndex: "file_count", key: "files" },
              { title: "SHA256", dataIndex: "sha256", key: "hash", render: (h: string) => <code style={{ fontSize: 10 }}>{h.slice(0, 12)}...</code> },
              {
                title: "", key: "remove",
                render: (_: unknown, record: Skill) => (
                  <Button size="small" danger onClick={() => handleRemoveFromGroup(record.id)}>Remove</Button>
                ),
              },
            ]}
          />
        )}
      </Card>

      {/* All skills (available to add) */}
      <Card title="All Uploaded Skills" style={{ marginTop: 16 }}
        extra={<span style={{ fontSize: 12, color: "#999" }}>{skills.length} total</span>}>
        <Table
          dataSource={skills} rowKey="id" size="small" loading={loading}
          columns={[
            { title: "Name", dataIndex: "name", key: "name" },
            { title: "Files", dataIndex: "file_count", key: "files" },
            { title: "Uploaded", dataIndex: "created_at", key: "created",
              render: (d: string) => d ? new Date(d).toLocaleDateString() : "-" },
            {
              title: "", key: "actions",
              render: (_: unknown, record: Skill) => (
                <Space size="small">
                  {!currentGroup?.skill_ids?.includes(record.id) && (
                    <Button size="small" onClick={() => handleAddToGroup(record.id)}>Add to Group</Button>
                  )}
                  <Popconfirm title="Delete?" onConfirm={() => handleDelete(record.id)}>
                    <Button size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </Card>

      {/* Skills Hub links */}
      <Modal title="New Skill Group" open={newGroupOpen} onCancel={() => setNewGroupOpen(false)} onOk={handleCreateGroup}>
        <Input placeholder="Group name" value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)} onPressEnter={handleCreateGroup} />
      </Modal>
      <Modal title="Publish to Extensions" open={publishOpen} onCancel={() => setPublishOpen(false)} onOk={handlePublishConfirm}>
        <Input placeholder="Publication title" value={publishTitle} onChange={(e) => setPublishTitle(e.target.value)} onPressEnter={handlePublishConfirm} />
      </Modal>
      <Card size="small" style={{ marginTop: 16 }} title="Skills Hub">
        <Space wrap>
          <a href="https://openskills.io" target="_blank" rel="noopener">openskills.io</a>
          <span style={{ color: "#ccc" }}>|</span>
          <a href="https://github.com/topics/claude-code-skills" target="_blank" rel="noopener">GitHub: claude-code-skills</a>
          <span style={{ color: "#ccc" }}>|</span>
          <a href="https://platform.openai.com/docs/guides/prompt-engineering" target="_blank" rel="noopener">Prompt Engineering Guide</a>
          <span style={{ color: "#ccc" }}>|</span>
          <Tooltip title="Install from URL: openskills install <url>">
            <Tag color="blue" style={{ cursor: "help" }}>openskills install</Tag>
          </Tooltip>
        </Space>
      </Card>
    </div>
  );
}

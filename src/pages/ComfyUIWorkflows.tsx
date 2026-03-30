import React, { useState, useEffect } from 'react';
import { Table, Button, Input, Select, Modal, Form, message, Popconfirm, Space, Tag, Row, Col, InputNumber } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SyncOutlined } from '@ant-design/icons';
import api from '@/api';

const { Option } = Select;

interface Workflow {
  id: number;
  projectId: number;
  name: string;
  assetType: string;
  workflowPath: string;
  defaultPrompt: string | null;
  defaultNegativePrompt: string | null;
  defaultWidth16_9: number;
  defaultHeight16_9: number;
  defaultWidth9_16: number;
  defaultHeight9_16: number;
  defaultSteps: number;
  defaultCfg: number;
  isEnabled: number;
  createdAt: string;
  updatedAt: string;
}

interface Project {
  id: number;
  name: string;
}

const assetTypeMap: Record<string, { text: string; color: string }> = {
  role: { text: '角色', color: 'blue' },
  scene: { text: '场景', color: 'green' },
  props: { text: '道具', color: 'orange' },
  storyboard: { text: '分镜', color: 'purple' },
};

const ComfyUIWorkflows: React.FC = () => {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editing, setEditing] = useState<Workflow | null>(null);
  const [form] = Form.useForm();

  // 筛选状态
  const [searchText, setSearchText] = useState('');
  const [assetTypeFilter, setAssetTypeFilter] = useState<string>('all');
  const [projectFilter, setProjectFilter] = useState<number | 'all'>('all');

  // 加载工作流列表
  const fetchWorkflows = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (assetTypeFilter !== 'all') params.assetType = assetTypeFilter;
      if (projectFilter !== 'all') params.projectId = projectFilter;

      const res = await api.get('/api/comfyui/workflows', { params });
      setWorkflows(res.data || []);
    } catch (error: any) {
      message.error(`加载失败：${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // 加载项目列表
  const fetchProjects = async () => {
    try {
      const res = await api.get('/project/getProject');
      setProjects(res.data || []);
    } catch (error) {
      console.error('加载项目失败:', error);
    }
  };

  useEffect(() => {
    fetchWorkflows();
    fetchProjects();
  }, [assetTypeFilter, projectFilter]);

  // 打开新增弹窗
  const showAddModal = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      projectId: 0,
      defaultWidth16_9: 1024,
      defaultHeight16_9: 576,
      defaultWidth9_16: 576,
      defaultHeight9_16: 1024,
      defaultSteps: 9,
      defaultCfg: 1.0,
      isEnabled: 1,
    });
    setModalVisible(true);
  };

  // 打开编辑弹窗
  const showEditModal = (record: Workflow) => {
    setEditing(record);
    form.setFieldsValue({
      ...record,
      projectId: record.projectId || 0,
    });
    setModalVisible(true);
  };

  // 删除工作流
  const handleDelete = async (id: number) => {
    try {
      await api.delete(`/api/comfyui/workflows/${id}`);
      message.success('删除成功');
      fetchWorkflows();
    } catch (error: any) {
      message.error(`删除失败：${error.message}`);
    }
  };

  // 提交表单
  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      
      if (editing) {
        // 更新
        await api.put(`/api/comfyui/workflows/${editing.id}`, values);
        message.success('更新成功');
      } else {
        // 新增
        await api.post('/api/comfyui/workflows', values);
        message.success('新增成功');
      }

      setModalVisible(false);
      fetchWorkflows();
    } catch (error: any) {
      if (error.response?.data?.message) {
        message.error(error.response.data.message);
      } else if (error.message) {
        message.error(error.message);
      }
    }
  };

  // 测试连接
  const handleTestConnection = async () => {
    try {
      const res = await api.get('/api/comfyui/test-connection');
      Modal.success({
        title: '✅ ComfyUI 连接成功',
        content: (
          <div>
            <p>服务器地址：{res.data.baseURL}</p>
            <p>状态：{res.data.status}</p>
            {res.data.systemStats && (
              <pre style={{ maxHeight: 200, overflow: 'auto' }}>
                {JSON.stringify(res.data.systemStats, null, 2)}
              </pre>
            )}
          </div>
        ),
        width: 600,
      });
    } catch (error: any) {
      Modal.error({
        title: '❌ ComfyUI 连接失败',
        content: error.message || '无法连接到 ComfyUI 服务器',
      });
    }
  };

  // 表格列定义
  const columns = [
    {
      title: '名称',
      dataIndex: 'name',
      key: 'name',
      ellipsis: true,
    },
    {
      title: '类型',
      dataIndex: 'assetType',
      key: 'assetType',
      render: (type: string) => {
        const info = assetTypeMap[type] || { text: type, color: 'default' };
        return <Tag color={info.color}>{info.text}</Tag>;
      },
    },
    {
      title: '分辨率 (16:9)',
      key: 'resolution',
      render: (_: any, record: Workflow) => `${record.defaultWidth16_9}×${record.defaultHeight16_9}`,
    },
    {
      title: '步数',
      dataIndex: 'defaultSteps',
      key: 'defaultSteps',
      width: 60,
    },
    {
      title: 'CFG',
      dataIndex: 'defaultCfg',
      key: 'defaultCfg',
      width: 60,
    },
    {
      title: '项目',
      dataIndex: 'projectId',
      key: 'projectId',
      width: 80,
      render: (projectId: number) => {
        if (!projectId || projectId === 0) return '全局';
        const project = projects.find(p => p.id === projectId);
        return project?.name || `项目${projectId}`;
      },
    },
    {
      title: '状态',
      dataIndex: 'isEnabled',
      key: 'isEnabled',
      width: 70,
      render: (isEnabled: number) => (
        <Tag color={isEnabled ? 'success' : 'default'}>
          {isEnabled ? '🟢 启用' : '🔴 禁用'}
        </Tag>
      ),
    },
    {
      title: '操作',
      key: 'action',
      width: 150,
      render: (_: any, record: Workflow) => (
        <Space>
          <Button
            type="link"
            icon={<EditOutlined />}
            onClick={() => showEditModal(record)}
          >
            编辑
          </Button>
          <Popconfirm
            title="确定删除此工作流吗？"
            onConfirm={() => handleDelete(record.id)}
            okText="确定"
            cancelText="取消"
          >
            <Button type="link" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div style={{ padding: 24 }}>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h1 style={{ margin: 0 }}>ComfyUI 工作流管理</h1>
        <Space>
          <Button icon={<SyncOutlined />} onClick={handleTestConnection}>
            测试连接
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={showAddModal}>
            新增工作流
          </Button>
        </Space>
      </div>

      {/* 筛选栏 */}
      <div style={{ marginBottom: 16, display: 'flex', gap: 12 }}>
        <Input
          placeholder="搜索名称..."
          style={{ width: 200 }}
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          allowClear
        />
        <Select
          style={{ width: 150 }}
          value={assetTypeFilter}
          onChange={setAssetTypeFilter}
        >
          <Option value="all">全部类型</Option>
          <Option value="role">角色</Option>
          <Option value="scene">场景</Option>
          <Option value="props">道具</Option>
          <Option value="storyboard">分镜</Option>
        </Select>
        <Select
          style={{ width: 150 }}
          value={projectFilter}
          onChange={setProjectFilter}
        >
          <Option value="all">全部项目</Option>
          <Option value="0">全局</Option>
          {projects.map(p => (
            <Option key={p.id} value={p.id}>{p.name}</Option>
          ))}
        </Select>
      </div>

      {/* 表格 */}
      <Table
        columns={columns}
        dataSource={workflows.filter(w => 
          !searchText || w.name.toLowerCase().includes(searchText.toLowerCase())
        )}
        loading={loading}
        rowKey="id"
        pagination={{
          pageSize: 10,
          showTotal: (total) => `共 ${total} 条记录`,
        }}
      />

      {/* 新增/编辑弹窗 */}
      <Modal
        title={editing ? '编辑工作流' : '新增工作流'}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={() => setModalVisible(false)}
        width={700}
        okText="保存"
        cancelText="取消"
      >
        <Form
          form={form}
          layout="vertical"
          style={{ maxHeight: 500, overflow: 'auto' }}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="name"
                label="名称"
                rules={[{ required: true, message: '请输入名称' }]}
              >
                <Input placeholder="如：z_image_turbo 角色图" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="assetType"
                label="资产类型"
                rules={[{ required: true, message: '请选择资产类型' }]}
              >
                <Select>
                  <Option value="role">角色</Option>
                  <Option value="scene">场景</Option>
                  <Option value="props">道具</Option>
                  <Option value="storyboard">分镜</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="workflowPath"
            label="工作流路径"
            rules={[{ required: true, message: '请输入工作流路径' }]}
          >
            <Input placeholder="D:/Comfui2/ComfyUI-aki-v1.4/user/default/workflows/..." />
          </Form.Item>

          <Form.Item
            name="defaultPrompt"
            label="默认提示词模板"
            tooltip="可用变量：{artStyle}, {name}, {prompt}, {propCategory}"
          >
            <Input.TextArea
              rows={4}
              placeholder="请根据以下参数生成角色标准四视图：&#10;画风风格：{artStyle}&#10;角色名称：{name}&#10;提示词：{prompt}"
            />
          </Form.Item>

          <Form.Item
            name="defaultNegativePrompt"
            label="负面提示词"
          >
            <Input.TextArea
              rows={2}
              placeholder="nsfw, nude, low quality, worst quality, blurry..."
            />
          </Form.Item>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item label="分辨率 (16:9)">
                <Row gutter={8}>
                  <Col span={12}>
                    <Form.Item name="defaultWidth16_9" noStyle>
                      <InputNumber placeholder="宽" style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="defaultHeight16_9" noStyle>
                      <InputNumber placeholder="高" style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                </Row>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item label="分辨率 (9:16)">
                <Row gutter={8}>
                  <Col span={12}>
                    <Form.Item name="defaultWidth9_16" noStyle>
                      <InputNumber placeholder="宽" style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col span={12}>
                    <Form.Item name="defaultHeight9_16" noStyle>
                      <InputNumber placeholder="高" style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                </Row>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="defaultSteps"
                label="采样步数"
              >
                <InputNumber min={1} max={100} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="defaultCfg"
                label="CFG"
              >
                <InputNumber min={0.1} max={20} step={0.1} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="projectId"
                label="所属项目"
              >
                <Select>
                  <Option value={0}>全局</Option>
                  {projects.map(p => (
                    <Option key={p.id} value={p.id}>{p.name}</Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="isEnabled"
            label="状态"
            valuePropName="checked"
          >
            <Select>
              <Option value={1}>🟢 启用</Option>
              <Option value={0}>🔴 禁用</Option>
            </Select>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default ComfyUIWorkflows;

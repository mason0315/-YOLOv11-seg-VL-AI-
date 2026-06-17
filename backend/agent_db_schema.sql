-- ============================================================
-- Agent 检测记录表 — PostgreSQL 16
-- 数据库: agent_db (用户: mason, 密码: 000315Xhy.)
-- ============================================================

CREATE TABLE IF NOT EXISTS agent_detection_records (
    -- 基础标识
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id       VARCHAR(64)  NOT NULL,              -- Agent 会话 ID，关联 Redis 会话记忆
    task_type        VARCHAR(20)  NOT NULL,              -- 'construction' | 'disaster'

    -- 原始图像
    filename         VARCHAR(256),                       -- 上传文件名
    image_width      INT,                                -- 图片宽度（像素）
    image_height     INT,                                -- 图片高度（像素）
    image_base64     TEXT,                               -- 原始图片 base64
    annotated_image_base64 TEXT,                          -- 标注后图片 base64

    -- 检测结果
    detections       JSONB        NOT NULL DEFAULT '[]', -- [{class_name, confidence, bbox, mask_area_pixels, ...}]
    class_distribution JSONB       NOT NULL DEFAULT '{}', -- {class_name: count}
    total_count      INT          NOT NULL DEFAULT 0,    -- 检测到的目标总数
    avg_confidence   FLOAT,                              -- 平均置信度

    -- 推理参数与性能
    conf_threshold   FLOAT,                              -- 推理置信度阈值
    iou_threshold    FLOAT,                              -- 推理 IoU 阈值
    inference_time_ms INT,                               -- 推理耗时（毫秒）
    model_version    VARCHAR(32),                        -- 模型版本/文件名

    -- 地理信息
    pixel_size_m     FLOAT         DEFAULT 0.5,          -- 地面采样距离 GSD（米/像素）
    location_name    VARCHAR(256),                       -- 地理名称

    -- 来源追溯
    created_by       VARCHAR(32)   DEFAULT 'user',       -- 'user' | 'agent'
    created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),

    -- 扩展
    meta             JSONB         DEFAULT '{}'
);

-- ===== 索引 =====
CREATE INDEX IF NOT EXISTS idx_detection_session    ON agent_detection_records(session_id);
CREATE INDEX IF NOT EXISTS idx_detection_task       ON agent_detection_records(task_type);
CREATE INDEX IF NOT EXISTS idx_detection_created    ON agent_detection_records(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_detection_created_by ON agent_detection_records(created_by);
CREATE INDEX IF NOT EXISTS idx_detection_task_time  ON agent_detection_records(task_type, created_at DESC);

-- ============================================================
-- Agent 对话记忆表（永久存储）
-- ============================================================

CREATE TABLE IF NOT EXISTS agent_conversation_memory (
    id            BIGSERIAL PRIMARY KEY,
    session_id    VARCHAR(64)  NOT NULL,
    role          VARCHAR(16)  NOT NULL,   -- 'user' | 'assistant' | 'system'
    content       TEXT         NOT NULL,
    meta          JSONB        DEFAULT '{}',
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_conv_session ON agent_conversation_memory(session_id, created_at);

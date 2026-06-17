import React, { useState, useEffect, useRef, useMemo } from 'react';
import './ThinkingChain.css';

function formatTime(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleTimeString('zh-CN', { hour12: false });
}

/* JSON 语法高亮 */
function JsonHighlight({ data }) {
  const raw = useMemo(() => JSON.stringify(data, null, 2), [data]);
  const html = useMemo(() => {
    return raw
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/("(?:\\.|[^"\\])*")\s*:/g, '<span class="tc-json-key">$1</span>:')
      .replace(/:\s*("(?:\\.|[^"\\])*")/g, ': <span class="tc-json-str">$1</span>')
      .replace(/:\s*(-?\d+\.?\d*)/g, ': <span class="tc-json-num">$1</span>')
      .replace(/:\s*(true|false|null)/g, ': <span class="tc-json-bool">$1</span>');
  }, [raw]);
  return <pre className="tc-json-block" dangerouslySetInnerHTML={{ __html: html }} />;
}

/* 各类型详情渲染器 */
function ToolCallDetail({ data }) {
  if (!data) return null;
  return (
    <div className="tc-detail-body">
      {data.tool && <div className="tc-detail-row"><span className="tc-detail-label">Tool</span><code className="tc-detail-value">{data.tool}</code></div>}
      {data.input && <div className="tc-detail-section"><span className="tc-detail-label">Input</span><JsonHighlight data={data.input} /></div>}
      {data.result && <div className="tc-detail-section"><span className="tc-detail-label">Result</span><div className="tc-detail-summary">{typeof data.result === 'string' ? data.result : JSON.stringify(data.result)}</div></div>}
      {data.error && <div className="tc-detail-error"><span>⚠</span>{String(data.error)}</div>}
    </div>
  );
}

function PlanDetail({ data }) {
  if (!data) return null;
  const steps = data.steps || data.plan || [];
  return (
    <div className="tc-detail-body">
      {steps.length > 0 && <div className="tc-detail-row"><span className="tc-detail-label">Steps</span><span className="tc-detail-value">{steps.length}</span></div>}
      {steps.length > 0 && <ol className="tc-plan-list">{steps.map((s, i) => <li key={i} className="tc-plan-item">{typeof s === 'string' ? s : s.description || JSON.stringify(s)}</li>)}</ol>}
      {data.summary && <p className="tc-detail-summary">{data.summary}</p>}
    </div>
  );
}

function AnalystDetail({ data }) {
  if (!data) return null;
  return (
    <div className="tc-detail-body">
      {data.risk_level && <div className="tc-detail-row"><span className="tc-detail-label">Risk</span><span className="tc-risk-badge" data-level={data.risk_level}>{data.risk_level}{data.risk_score != null && ` (${data.risk_score})`}</span></div>}
      {data.findings && <div className="tc-detail-section"><span className="tc-detail-label">Findings</span><div className="tc-detail-summary">{data.findings}</div></div>}
    </div>
  );
}

function CriticDetail({ data }) {
  if (!data) return null;
  return (
    <div className="tc-detail-body">
      {data.quality_score != null && <div className="tc-detail-row"><span className="tc-detail-label">Score</span><span className="tc-score-value">{data.quality_score}/5</span></div>}
      {data.suggestions && <div className="tc-detail-section"><span className="tc-detail-label">Suggestions</span><div className="tc-detail-summary">{data.suggestions}</div></div>}
    </div>
  );
}

/* 单步卡片 */
function StepCard({ step, isLast, isNewest }) {
  const [expanded, setExpanded] = useState(isNewest);
  const cardRef = useRef(null);

  useEffect(() => { setExpanded(isNewest); }, [isNewest]);
  useEffect(() => { if (isLast && cardRef.current) cardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [isLast]);

  const isError = step.type === 'error';
  const showDetail = expanded && step.data && ['tool_call', 'plan', 'analyst_insight', 'critic_feedback', 'final', 'error'].includes(step.type);

  return (
    <div ref={cardRef} className={`tc-step ${isError ? 'tc-step--error' : ''} ${expanded ? 'tc-step--expanded' : ''}`}>
      <div className="tc-node" style={{ '--node-color': step.color }}>
        <span className="tc-node-dot" />
        <span className="tc-node-icon">{step.icon}</span>
      </div>
      <div className="tc-card">
        <button className="tc-card-header" onClick={() => setExpanded(v => !v)}>
          <span className="tc-card-icon">{step.icon}</span>
          <span className="tc-card-label" style={{ color: step.color }}>{step.label}</span>
          {step.type === 'tool_call' && step.data?.tool && <code className="tc-card-tool-name">{step.data.tool}</code>}
          {step.type === 'plan' && step.data?.steps && <span className="tc-card-badge">{step.data.steps.length} 步</span>}
          {step.type === 'analyst_insight' && step.data?.risk_level && <span className="tc-card-badge tc-card-badge--risk">{step.data.risk_level}</span>}
          {step.type === 'critic_feedback' && step.data?.quality_score != null && <span className="tc-card-badge tc-card-badge--score">{step.data.quality_score}/5</span>}
          <span className="tc-card-time">{formatTime(step.timestamp)}</span>
          <span className={`tc-card-chevron ${expanded ? 'tc-card-chevron--open' : ''}`}>▾</span>
        </button>
        {showDetail && (
          <div className="tc-card-detail">
            {step.type === 'tool_call' && <ToolCallDetail data={step.data} />}
            {step.type === 'plan' && <PlanDetail data={step.data} />}
            {step.type === 'analyst_insight' && <AnalystDetail data={step.data} />}
            {step.type === 'critic_feedback' && <CriticDetail data={step.data} />}
            {step.type === 'final' && <div className="tc-detail-body"><div className="tc-detail-section"><span className="tc-detail-label">Answer</span><div className="tc-final-answer">{step.data.answer}</div></div></div>}
            {step.type === 'error' && <div className="tc-detail-body"><div className="tc-detail-error"><span>⚠</span>{step.data.message || String(step.data)}</div></div>}
          </div>
        )}
      </div>
    </div>
  );
}

/* 主组件 */
export default function ThinkingChain({ steps = [] }) {
  const containerRef = useRef(null);
  useEffect(() => { if (containerRef.current) containerRef.current.scrollTop = containerRef.current.scrollHeight; }, [steps.length]);

  if (!steps.length) {
    return (
      <div className="tc-empty">
        <span className="tc-empty-icon">💭</span>
        <span className="tc-empty-text">等待 Agent 开始推理...</span>
      </div>
    );
  }

  return (
    <div className="tc-container" ref={containerRef}>
      <div className="tc-timeline">
        {steps.map((step, i) => (
          <StepCard key={step.id} step={step} isLast={i === steps.length - 1} isNewest={i === steps.length - 1} />
        ))}
      </div>
    </div>
  );
}

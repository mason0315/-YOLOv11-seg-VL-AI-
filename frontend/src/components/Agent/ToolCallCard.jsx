import React, { useState, useMemo } from 'react';
import './ToolCallCard.css';

/* 递归 JSON 语法高亮 */
function HighlightedJSON({ data, indent = 0 }) {
  const pad = '  '.repeat(indent);
  const pad1 = '  '.repeat(indent + 1);

  if (data === null) return <span className="tcc-json-null">null</span>;
  if (typeof data === 'boolean') return <span className="tcc-json-bool">{String(data)}</span>;
  if (typeof data === 'number') return <span className="tcc-json-number">{data}</span>;
  if (typeof data === 'string') return <span className="tcc-json-string">"{data}"</span>;

  if (Array.isArray(data)) {
    if (data.length === 0) return <>[]</>;
    return (
      <>
        {'[\n'}
        {data.map((item, i) => (
          <React.Fragment key={i}>
            {pad1}<HighlightedJSON data={item} indent={indent + 1} />
            {i < data.length - 1 ? ',' : ''}{'\n'}
          </React.Fragment>
        ))}
        {pad}{']'}
      </>
    );
  }

  if (typeof data === 'object') {
    const keys = Object.keys(data);
    if (keys.length === 0) return <>{'{}'}</>;
    return (
      <>
        {'{\n'}
        {keys.map((key, i) => (
          <React.Fragment key={key}>
            {pad1}<span className="tcc-json-key">"{key}"</span>{': '}
            <HighlightedJSON data={data[key]} indent={indent + 1} />
            {i < keys.length - 1 ? ',' : ''}{'\n'}
          </React.Fragment>
        ))}
        {pad}{'}'}
      </>
    );
  }

  return <span>{String(data)}</span>;
}

/* 状态徽标 */
function StatusBadge({ status }) {
  if (status === 'running') return <span className="tcc-badge tcc-badge--running"><span className="tcc-pulse-dot" />运行中</span>;
  if (status === 'success') return <span className="tcc-badge tcc-badge--success">✓ 成功</span>;
  return <span className="tcc-badge tcc-badge--error">✕ 失败</span>;
}

const TOOL_ICONS = {
  detect_image: '🖼️', calculate_area: '📐', query_history: '🔍',
  generate_report: '📄', detect_video: '🎬', user_confirm: '✋',
};

const TRUNCATE_LENGTH = 300;

export default function ToolCallCard({ tool, input, output, error = null, duration = null, status = 'success' }) {
  const [expanded, setExpanded] = useState(status === 'running' || status === 'error');
  const [outputExpanded, setOutputExpanded] = useState(false);
  const icon = TOOL_ICONS[tool] || '🔧';

  const formattedDuration = useMemo(() => {
    if (duration == null) return null;
    return (duration / 1000).toFixed(1);
  }, [duration]);

  const outputString = useMemo(() => {
    if (output == null) return '';
    return typeof output === 'string' ? output : JSON.stringify(output, null, 2);
  }, [output]);

  const outputIsTruncated = outputString.length > TRUNCATE_LENGTH && !outputExpanded;
  const displayOutput = outputIsTruncated ? outputString.slice(0, TRUNCATE_LENGTH) : outputString;

  return (
    <div className={`tcc-card tcc-card--${status}`}>
      <div className="tcc-header" onClick={() => setExpanded(v => !v)} role="button" tabIndex={0}>
        <span className="tcc-header__icon">{icon}</span>
        <span className="tcc-header__tool-name">{tool}</span>
        <span className="tcc-header__spacer" />
        <StatusBadge status={status} />
        <span className={`tcc-chevron ${expanded ? 'tcc-chevron--open' : ''}`}>›</span>
      </div>

      {expanded && (
        <div className="tcc-body">
          {input != null && Object.keys(input).length > 0 && (
            <div className="tcc-section">
              <div className="tcc-section__label">输入参数</div>
              <pre className="tcc-json-block"><code><HighlightedJSON data={input} /></code></pre>
            </div>
          )}
          <div className="tcc-section">
            <div className="tcc-section__label">{error ? '错误' : '输出结果'}</div>
            {error ? (
              <div className="tcc-error">{error}</div>
            ) : (
              <>
                <pre className="tcc-json-block tcc-output-block"><code>{displayOutput}</code></pre>
                {outputString.length > TRUNCATE_LENGTH && (
                  <button className="tcc-expand-btn" onClick={e => { e.stopPropagation(); setOutputExpanded(v => !v); }}>
                    {outputExpanded ? '收起' : '展开更多'}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <div className="tcc-footer">
        {formattedDuration != null && <span className="tcc-footer__duration">⏱ {formattedDuration}s</span>}
        <span className="tcc-footer__status">{status === 'running' ? '运行中' : status === 'success' ? '成功' : '失败'}</span>
      </div>
    </div>
  );
}
